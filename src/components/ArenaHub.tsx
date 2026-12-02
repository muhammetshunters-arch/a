import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Cookie,
  Eye,
  Film,
  Layers,
  MapPin,
  RefreshCw,
  Shuffle,
  Sparkles,
  Swords,
  Trophy,
  Tv,
  Utensils,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CATEGORIES, getCategoryMeta } from '../data/categories';
import type {
  AuctionRoundsOption,
  BlindSize,
  CategoryId,
  DeckSize,
  GameModeId,
  PlayerCount,
  TournamentSize,
} from '../types/arena';
import { preloadImages } from '../utils/preload';
import { playSelectSound } from '../utils/sound';
import { ItemImage } from './ItemImage';

interface ArenaHubProps {
  category: CategoryId;
  mode: GameModeId;
  deckSize: DeckSize;
  tournamentSize: TournamentSize;
  blindSize: BlindSize;
  playerCount: PlayerCount;
  auctionBudget: number;
  auctionRounds: AuctionRoundsOption;
  muted: boolean;
  onToggleMute: () => void;
  onSelectCategory: (cat: CategoryId) => void;
  onSelectMode: (mode: GameModeId) => void;
  onSelectDeckSize: (size: DeckSize) => void;
  onSelectTournamentSize: (size: TournamentSize) => void;
  onSelectBlindSize: (size: BlindSize) => void;
  onSelectPlayerCount: (count: PlayerCount) => void;
  onSelectAuctionBudget: (budget: number) => void;
  onSelectAuctionRounds: (rounds: AuctionRoundsOption) => void;
  onStart: () => void;
  onOpenCatalog: (cat: CategoryId) => void;
}

const CATEGORY_ICONS: Record<CategoryId, typeof Utensils> = {
  food: Utensils,
  movie: Film,
  snack: Cookie,
  city: MapPin,
  cartoon: Tv,
  character: Sparkles,
};

const MODES: Array<{
  id: GameModeId;
  label: string;
  icon: typeof Trophy;
}> = [
  { id: 'tournament', label: 'En İyisi Turnuvası', icon: Trophy },
  { id: 'this-or-that', label: 'O mu Bu mu?', icon: Shuffle },
  { id: 'blind-ranking', label: 'Kör Sıralama', icon: Eye },
  { id: 'tier-list', label: 'Tier List', icon: Layers },
  { id: 'auction-vs', label: 'Açık Arttırma VS', icon: Swords },
];

const BASE_SIZES = [16, 32, 64, 128];
const BLIND_SIZES: BlindSize[] = [5, 10];
const PLAYER_COUNTS: PlayerCount[] = [2, 3, 4, 5, 6];
const AUCTION_BUDGETS: number[] = [20, 30, 40, 50];
const AUCTION_ROUNDS: AuctionRoundsOption[] = [6, 8, 10, 12, 16];

export function ArenaHub({
  category,
  mode,
  deckSize,
  tournamentSize,
  blindSize,
  playerCount,
  auctionBudget,
  auctionRounds,
  muted,
  onToggleMute,
  onSelectCategory,
  onSelectMode,
  onSelectDeckSize,
  onSelectTournamentSize,
  onSelectBlindSize,
  onSelectPlayerCount,
  onSelectAuctionBudget,
  onSelectAuctionRounds,
  onStart,
  onOpenCatalog,
}: ArenaHubProps) {
  const activeMeta = getCategoryMeta(category);
  const maxPool = activeMeta.items.length;
  const [previewOffset, setPreviewOffset] = useState(0);

  const previewsByCat = useMemo(() => {
    const map = {} as Record<CategoryId, typeof activeMeta.items>;
    for (const cat of CATEGORIES) {
      const len = cat.items.length;
      const start = (previewOffset * 4) % len;
      const slice: typeof cat.items = [];
      for (let i = 0; i < Math.min(4, len); i++) {
        slice.push(cat.items[(start + i) % len]);
      }
      map[cat.id] = slice;
    }
    return map;
  }, [previewOffset]);

  useEffect(() => {
    preloadImages(CATEGORIES.flatMap((cat) => previewsByCat[cat.id] || cat.items.slice(0, 4)));
  }, [previewsByCat]);

  return (
    <main className="min-h-screen w-full px-4 sm:px-6 lg:px-8 py-5 max-w-[1380px] mx-auto">
      <div className="flex flex-col lg:flex-row gap-5 items-start">
        {/* Left Control Panel */}
        <aside className="w-full lg:w-[320px] shrink-0 lg:sticky lg:top-5 rounded-2xl bg-[#131720] border border-white/10 p-5 space-y-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
            <button
              type="button"
              onClick={() => {
                playSelectSound(muted);
                setPreviewOffset((n) => n + 1);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#191E29] hover:bg-[#222837] border border-white/10 text-xs font-semibold text-slate-200 hover:text-white transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
              <span>Yenile</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Sesi Aç' : 'Sesi Kapat'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#191E29] hover:bg-[#222837] border border-white/10 text-xs font-semibold text-slate-200 hover:text-white transition-colors cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-3.5 h-3.5 text-rose-400" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-amber-400" />
              )}
              <span>{muted ? 'Sessiz' : 'Ses'}</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-3">
            <h1 className="font-display text-xl font-extrabold text-white truncate">
              {activeMeta.label}
            </h1>
            <button
              type="button"
              onClick={() => onOpenCatalog(category)}
              className="font-mono tabular-nums text-sm font-bold text-amber-400 hover:text-amber-300 transition-colors cursor-pointer"
            >
              {maxPool}
            </button>
          </div>

          {mode === 'tournament' && (
            <div className="space-y-2.5">
              <div className="text-xs font-medium text-slate-400">
                Turnuva Boyutu
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {BASE_SIZES.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => onSelectTournamentSize(size)}
                    className={`py-2.5 rounded-lg text-xs font-mono tabular-nums font-bold border transition-colors cursor-pointer ${
                      tournamentSize === size
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-[#191E29] text-slate-200 border-white/10 hover:border-white/25'
                    }`}
                  >
                    {size}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => onSelectTournamentSize(maxPool)}
                  className={`py-2.5 rounded-lg text-xs font-mono tabular-nums font-bold border transition-colors cursor-pointer ${
                    tournamentSize === maxPool
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-[#191E29] text-slate-200 border-white/10 hover:border-white/25'
                  }`}
                >
                  {maxPool}
                </button>
              </div>
            </div>
          )}

          {(mode === 'this-or-that' || mode === 'tier-list') && (
            <div className="space-y-2.5">
              <div className="text-xs font-medium text-slate-400">
                Kart Sayısı
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {BASE_SIZES.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => onSelectDeckSize(size)}
                    className={`py-2.5 rounded-lg text-xs font-mono tabular-nums font-bold border transition-colors cursor-pointer ${
                      deckSize === size
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-[#191E29] text-slate-200 border-white/10 hover:border-white/25'
                    }`}
                  >
                    {size}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => onSelectDeckSize(maxPool)}
                  className={`py-2.5 rounded-lg text-xs font-mono tabular-nums font-bold border transition-colors cursor-pointer ${
                    deckSize === maxPool
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-[#191E29] text-slate-200 border-white/10 hover:border-white/25'
                  }`}
                >
                  {maxPool}
                </button>
              </div>
            </div>
          )}

          {mode === 'blind-ranking' && (
            <div className="space-y-2.5">
              <div className="text-xs font-medium text-slate-400">
                Sıralama Boyutu
              </div>
              <div className="grid grid-cols-2 gap-2">
                {BLIND_SIZES.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => onSelectBlindSize(size)}
                    className={`py-2.5 rounded-lg text-xs font-mono tabular-nums font-bold border transition-colors cursor-pointer ${
                      blindSize === size
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-[#191E29] text-slate-200 border-white/10 hover:border-white/25'
                    }`}
                  >
                    Top {size}
                  </button>
                ))}
              </div>
            </div>
          )}

          {mode === 'auction-vs' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="text-xs font-medium text-slate-400">
                  Kişi Sayısı
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {PLAYER_COUNTS.map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => onSelectPlayerCount(cnt)}
                      className={`py-2 rounded-lg text-xs font-mono tabular-nums font-bold border transition-colors cursor-pointer ${
                        playerCount === cnt
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-[#191E29] text-slate-200 border-white/10 hover:border-white/25'
                      }`}
                    >
                      {cnt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-medium text-slate-400">
                  Başlangıç Parası
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {AUCTION_BUDGETS.map((budget) => (
                    <button
                      key={budget}
                      type="button"
                      onClick={() => onSelectAuctionBudget(budget)}
                      className={`py-2 rounded-lg text-xs font-mono tabular-nums font-bold border transition-colors cursor-pointer ${
                        auctionBudget === budget
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-[#191E29] text-slate-200 border-white/10 hover:border-white/25'
                      }`}
                    >
                      {budget}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-medium text-slate-400">
                  Tur Sayısı
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {AUCTION_ROUNDS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => onSelectAuctionRounds(r)}
                      className={`py-2 rounded-lg text-xs font-mono tabular-nums font-bold border transition-colors cursor-pointer ${
                        auctionRounds === r
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-[#191E29] text-slate-200 border-white/10 hover:border-white/25'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={onStart}
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-base transition-colors cursor-pointer"
            >
              <span>Başlat</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onOpenCatalog(category)}
              className="w-full py-2.5 px-4 rounded-xl bg-[#191E29] hover:bg-[#202635] border border-white/10 text-xs font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              Listeyi Gör ({maxPool})
            </button>
          </div>
        </aside>

        {/* Right Main Area */}
        <div className="flex-1 w-full space-y-5">
          {/* 2-Column Category Grid with 4 Preview Images */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {CATEGORIES.map((cat) => {
              const Icon = CATEGORY_ICONS[cat.id];
              const selected = cat.id === category;
              const previews = previewsByCat[cat.id] || cat.items.slice(0, 4);

              return (
                <div
                  key={cat.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectCategory(cat.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectCategory(cat.id);
                    }
                  }}
                  className={`rounded-2xl p-3.5 border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    selected
                      ? 'bg-[#161B25] border-amber-500 shadow-[0_0_0_1px_rgba(245,158,11,0.35)]'
                      : 'bg-[#131720] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-3 px-0.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon
                        className="w-4 h-4 shrink-0"
                        style={{ color: cat.accent }}
                      />
                      <span className="font-display font-bold text-sm sm:text-base text-white truncate">
                        {cat.label}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenCatalog(cat.id);
                      }}
                      className="text-xs font-mono tabular-nums font-semibold text-slate-400 hover:text-amber-400 transition-colors cursor-pointer px-1.5 py-0.5 rounded"
                    >
                      {cat.items.length}
                    </button>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    {previews.map((item) => (
                      <div
                        key={item.id}
                        className="aspect-square rounded-lg overflow-hidden border border-white/10 bg-[#0E1015]"
                      >
                        <ItemImage item={item} className="w-full h-full" />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* 2-Column Mode Selector Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {MODES.map((m) => {
              const Icon = m.icon;
              const selected = m.id === mode;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMode(m.id)}
                  className={`flex items-center gap-3.5 px-4 py-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                    selected
                      ? 'bg-[#161B25] border-amber-500 shadow-[0_0_0_1px_rgba(245,158,11,0.3)]'
                      : 'bg-[#131720] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      selected
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-[#1C212D] text-slate-300'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="font-display font-bold text-sm sm:text-base text-white truncate">
                    {m.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </main>
  );
}
