import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_MEDIA_HOSTS = new Set([
  'upload.wikimedia.org',
  'thumb.wikimedia.org',
  'images.openfoodfacts.org',
  'static.tvmaze.com',
  'is1-ssl.mzstatic.com',
  'is2-ssl.mzstatic.com',
  'is3-ssl.mzstatic.com',
  'is4-ssl.mzstatic.com',
  'is5-ssl.mzstatic.com',
  'cdn.myanimelist.net',
  's4.anilist.co',
  'www.themealdb.com',
  'i.ytimg.com',
  'xilam.com',
  'static.wikia.nocookie.net',
]);

type CachedImage = {
  buffer: Buffer;
  contentType: string;
};

const CACHE_DIR = path.resolve(__dirname, '.media-cache');
if (!fs.existsSync(CACHE_DIR)) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
}

const imageCache = new Map<string, CachedImage>();
const inFlightFetches = new Map<string, Promise<CachedImage | null>>();
const resolvedSearchCache = new Map<string, string | null>();
const MAX_CACHE_ENTRIES = 2000;

interface HostLimiter {
  maxConcurrent: number;
  cooldownMs: number;
  active: number;
  queue: Array<() => void>;
}

const hostLimiters = new Map<string, HostLimiter>();

function getHostLimiter(hostname: string): HostLimiter {
  const isWikimedia =
    hostname === 'upload.wikimedia.org' || hostname === 'thumb.wikimedia.org';
  const bucketKey = isWikimedia ? 'wikimedia' : hostname;
  let limiter = hostLimiters.get(bucketKey);
  if (!limiter) {
    limiter = {
      maxConcurrent: isWikimedia ? 8 : 20,
      cooldownMs: 0,
      active: 0,
      queue: [],
    };
    hostLimiters.set(bucketKey, limiter);
  }
  return limiter;
}

function getDiskCachePaths(url: string): { dataPath: string; metaPath: string } {
  const hash = crypto.createHash('sha256').update(url).digest('hex');
  return {
    dataPath: path.join(CACHE_DIR, `${hash}.bin`),
    metaPath: path.join(CACHE_DIR, `${hash}.json`),
  };
}

function readDiskCache(url: string): CachedImage | null {
  try {
    const { dataPath, metaPath } = getDiskCachePaths(url);
    if (fs.existsSync(dataPath) && fs.existsSync(metaPath)) {
      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as { contentType?: string };
      const buffer = fs.readFileSync(dataPath);
      if (buffer.length > 0) {
        return { buffer, contentType: meta.contentType || 'image/jpeg' };
      }
    }
  } catch {
    // Ignore disk cache read errors
  }
  return null;
}

function writeDiskCache(url: string, entry: CachedImage): void {
  try {
    const { dataPath, metaPath } = getDiskCachePaths(url);
    fs.writeFileSync(dataPath, entry.buffer);
    fs.writeFileSync(metaPath, JSON.stringify({ contentType: entry.contentType }));
  } catch {
    // Ignore disk cache write errors
  }
}

function acquireSlot(limiter: HostLimiter): Promise<void> {
  if (limiter.active < limiter.maxConcurrent) {
    limiter.active += 1;
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    limiter.queue.push(() => {
      limiter.active += 1;
      resolve();
    });
  });
}

function releaseSlot(limiter: HostLimiter): void {
  limiter.active = Math.max(0, limiter.active - 1);
  const next = limiter.queue.shift();
  if (next) {
    if (limiter.cooldownMs > 0) {
      setTimeout(next, limiter.cooldownMs);
    } else {
      next();
    }
  }
}

async function fetchMediaWithRetry(
  targetUrl: string,
  hostname: string,
): Promise<CachedImage | null> {
  const limiter = getHostLimiter(hostname);
  await acquireSlot(limiter);
  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      const response = await fetch(targetUrl, {
        headers: {
          'User-Agent': 'SecimArenasi/1.0 (https://secimarenasi.app; contact@secimarenasi.app)',
          Accept: 'image/webp,image/apng,image/*,*/*;q=0.8',
        },
        signal: AbortSignal.timeout(12000),
      });

      if ((response.status === 429 || response.status === 503) && attempt < 3) {
        const retryAfter = Number(response.headers.get('retry-after'));
        const delayMs =
          Number.isFinite(retryAfter) && retryAfter > 0
            ? Math.min(retryAfter * 1000, 4000)
            : 500 * Math.pow(2, attempt);
        await new Promise((r) => setTimeout(r, delayMs));
        continue;
      }

      if (!response.ok) {
        return null;
      }

      const contentType = response.headers.get('content-type') || 'image/jpeg';
      if (!contentType.startsWith('image/')) {
        return null;
      }

      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      if (buffer.length < 512) {
        return null;
      }

      if (imageCache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = imageCache.keys().next().value;
        if (oldestKey) {
          imageCache.delete(oldestKey);
        }
      }
      const entry: CachedImage = { buffer, contentType };
      imageCache.set(targetUrl, entry);
      writeDiskCache(targetUrl, entry);
      return entry;
    }
    return null;
  } catch {
    return null;
  } finally {
    releaseSlot(limiter);
  }
}

async function resolveFallbackImage(query: string, category: string): Promise<string | null> {
  const cacheKey = `${category}::${query}`;
  if (resolvedSearchCache.has(cacheKey)) {
    return resolvedSearchCache.get(cacheKey) ?? null;
  }

  let resolvedUrl: string | null = null;
  try {
    if (category === 'cartoon') {
      const tvRes = await fetch(
        `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(query)}`,
        { signal: AbortSignal.timeout(6000) },
      );
      if (tvRes.ok) {
        const list = (await tvRes.json()) as Array<{ show?: { image?: { original?: string; medium?: string } } }>;
        const match = list.find((entry) => entry.show?.image?.original || entry.show?.image?.medium);
        resolvedUrl = match?.show?.image?.original || match?.show?.image?.medium || null;
      }
    }

    if (!resolvedUrl && category === 'snack') {
      const offRes = await fetch(
        `https://search.openfoodfacts.org/search?q=${encodeURIComponent(query)}&page_size=5`,
        {
          headers: { 'User-Agent': 'SecimArenasi/1.0 (https://secimarenasi.app; contact@secimarenasi.app)' },
          signal: AbortSignal.timeout(6000),
        },
      );
      if (offRes.ok) {
        const data = (await offRes.json()) as {
          hits?: Array<{ image_front_url?: string; image_url?: string }>;
        };
        const prod = data.hits?.find((p) => p.image_front_url || p.image_url);
        const raw = prod?.image_front_url || prod?.image_url || null;
        resolvedUrl = raw ? raw.replace(/\.400\.jpg$/, '.full.jpg') : null;
      }
    }

    if (!resolvedUrl) {
      const lang = category === 'food' || category === 'snack' || category === 'cartoon' ? 'tr' : 'en';
      for (const wikiLang of [lang, lang === 'tr' ? 'en' : 'tr']) {
        const wikiRes = await fetch(
          `https://${wikiLang}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrlimit=5&prop=pageimages&piprop=thumbnail&pithumbsize=960&pilicense=any&format=json`,
          {
            headers: { 'User-Agent': 'SecimArenasi/1.0 (https://secimarenasi.app; contact@secimarenasi.app)' },
            signal: AbortSignal.timeout(6000),
          },
        );
        if (wikiRes.ok) {
          const data = (await wikiRes.json()) as {
            query?: { pages?: Record<string, { thumbnail?: { source?: string } }> };
          };
          const pages = Object.values(data.query?.pages || {});
          const found = pages.find(
            (p) =>
              p.thumbnail?.source &&
              !/\.(svg|pdf)(\?|$)/i.test(p.thumbnail.source),
          )?.thumbnail?.source;
          if (found) {
            resolvedUrl = found;
            break;
          }
        }
      }
    }
  } catch {
    resolvedUrl = null;
  }

  resolvedSearchCache.set(cacheKey, resolvedUrl);
  return resolvedUrl;
}

const voteCounts = new Map<string, number>();

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/media', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    if (!rawUrl) {
      res.status(400).send('Missing url');
      return;
    }

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).send('Invalid url');
      return;
    }

    if (parsed.protocol !== 'https:' || !ALLOWED_MEDIA_HOSTS.has(parsed.hostname)) {
      res.status(403).send('Disallowed media host');
      return;
    }

    const normalizedUrl = parsed.toString();
    const cached = imageCache.get(normalizedUrl) || readDiskCache(normalizedUrl);
    if (cached) {
      imageCache.set(normalizedUrl, cached);
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
      res.send(cached.buffer);
      return;
    }

    let pending = inFlightFetches.get(normalizedUrl);
    if (!pending) {
      pending = fetchMediaWithRetry(normalizedUrl, parsed.hostname).finally(() => {
        inFlightFetches.delete(normalizedUrl);
      });
      inFlightFetches.set(normalizedUrl, pending);
    }

    const result = await pending;
    if (!result) {
      res.status(404).send('Image unavailable');
      return;
    }

    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
    res.send(result.buffer);
  });

  app.get('/api/media-fallback', async (req, res) => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const category = typeof req.query.cat === 'string' ? req.query.cat.trim() : '';
    if (!query) {
      res.status(400).send('Missing query');
      return;
    }

    const url = await resolveFallbackImage(query, category);
    if (!url) {
      res.status(404).send('No fallback image found');
      return;
    }

    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      res.status(404).send('Invalid fallback url');
      return;
    }

    if (!ALLOWED_MEDIA_HOSTS.has(parsed.hostname)) {
      res.status(404).send('Unsupported host');
      return;
    }

    const cached = imageCache.get(url) || readDiskCache(url);
    if (cached) {
      imageCache.set(url, cached);
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(cached.buffer);
      return;
    }

    const result = await fetchMediaWithRetry(url, parsed.hostname);
    if (!result) {
      res.status(404).send('Fallback fetch failed');
      return;
    }

    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(result.buffer);
  });

  app.get('/api/votes', (_req, res) => {
    const counts: Record<string, number> = {};
    for (const [id, count] of voteCounts.entries()) {
      counts[id] = count;
    }
    res.json({ counts });
  });

  app.post('/api/votes', (req, res) => {
    const body = req.body as { itemId?: unknown } | undefined;
    const itemId = typeof body?.itemId === 'string' ? body.itemId.trim() : '';
    if (!itemId || itemId.length > 64) {
      res.status(400).json({ error: 'Invalid itemId' });
      return;
    }
    const nextCount = (voteCounts.get(itemId) || 0) + 1;
    voteCounts.set(itemId, nextCount);
    res.json({ itemId, count: nextCount });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Secim Arenasi server running on http://localhost:${port}`);
  });
}

startServer();
