import { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, RotateCcw } from 'lucide-react';
import { pickDeck } from '../engine/gameLogic';
import type { ArenaItem, DeckSize } from '../types/arena';
import { playSelectSound, playWinSound } from '../utils/sound';
import { preloadImages } from '../utils/preload';
import { ItemImage } from './ItemImage';

interface ThisOrThatViewProps {
  pool: ArenaItem[];
  deckSize: DeckSize;
  muted: boolean;
  undoSignal: number;
  onCanUndoChange: (canUndo: boolean) => void;
  onVote: (itemId: string) => void;
  onPhaseChange: (phase: 'playing' | 'gameover') => void;
}

interface ThisOrThatSnapshot {
  champion: ArenaItem | null;
  nextIndex: number;
  streaks: Record<string, number>;
  finished: boolean;
}

export function ThisOrThatView({
  pool,
  deckSize,
  muted,
  undoSignal,
  onCanUndoChange,
  onVote,
  onPhaseChange,
}: ThisOrThatViewProps) {
  const [deck, setDeck] = useState<ArenaItem[]>(() => pickDeck(pool, deckSize));
  const [champion, setChampion] = useState<ArenaItem | null>(() => deck[0] || null);
  const [nextIndex, setNextIndex] = useState(2);
  const [streaks, setStreaks] = useState<Record<string, number>>({});
  const [finished, setFinished] = useState(false);
  const [history, setHistory] = useState<ThisOrThatSnapshot[]>([]);
  const prevUndoSignal = useRef(undoSignal);

  const resetGame = useCallback(() => {
    const fresh = pickDeck(pool, deckSize);
    setDeck(fresh);
    setChampion(fresh[0] || null);
    setNextIndex(2);
    setStreaks({});
    setFinished(false);
    setHistory([]);
    onPhaseChange('playing');
  }, [pool, deckSize, onPhaseChange]);

  useEffect(() => {
    onCanUndoChange(history.length > 0);
  }, [history.length, onCanUndoChange]);

  const undoLast = useCallback(() => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    playSelectSound(muted);
    setChampion(prev.champion);
    setNextIndex(prev.nextIndex);
    setStreaks(prev.streaks);
    setFinished(prev.finished);
    setHistory((h) => h.slice(0, -1));
    onPhaseChange(prev.finished ? 'gameover' : 'playing');
  }, [history, muted, onPhaseChange]);

  useEffect(() => {
    if (undoSignal > prevUndoSignal.current) {
      prevUndoSignal.current = undoSignal;
      undoLast();
    }
  }, [undoSignal, undoLast]);

  useEffect(() => {
    if (finished) return;
    preloadImages(deck.slice(nextIndex, nextIndex + 4));
  }, [deck, nextIndex, finished]);

  const challenger = nextIndex <= deck.length ? deck[nextIndex - 1] : null;

  const choose = useCallback(
    (selected: ArenaItem) => {
      if (finished || !champion || !challenger) return;
      onVote(selected.id);
      setHistory((h) => [
        ...h,
        {
          champion,
          nextIndex,
          streaks: { ...streaks },
          finished,
        },
      ]);
      setStreaks((prev) => ({
        ...prev,
        [selected.id]: (prev[selected.id] || 0) + 1,
      }));
      setChampion(selected);

      if (nextIndex >= deck.length) {
        playWinSound(muted);
        setFinished(true);
        onPhaseChange('gameover');
      } else {
        playSelectSound(muted);
        setNextIndex((i) => i + 1);
      }
    },
    [finished, champion, challenger, nextIndex, streaks, deck.length, muted, onVote, onPhaseChange],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (finished || !champion || !challenger) return;
      if (e.key === '1' || e.key === 'ArrowLeft') {
        e.preventDefault();
        choose(champion);
      } else if (e.key === '2' || e.key === 'ArrowRight') {
        e.preventDefault();
        choose(challenger);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [finished, champion, challenger, choose]);

  if (finished && champion) {
    const topItems = [...deck]
      .filter((it) => (streaks[it.id] || 0) > 0)
      .sort((a, b) => (streaks[b.id] || 0) - (streaks[a.id] || 0))
      .slice(0, 6);

    return (
      <div className="flex-1 flex flex-col items-center justify-center px-4 py-8 max-w-4xl mx-auto w-full">
        <div className="w-full max-w-md rounded-2xl bg-[#141720] border border-amber-500/40 overflow-hidden shadow-2xl mb-6">
          <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-center gap-2 text-amber-400">
            <Flame className="w-5 h-5" />
            <span className="font-display font-bold text-base">Kazanan</span>
          </div>
          <div className="aspect-[4/3] w-full">
            <ItemImage item={champion} className="w-full h-full" />
          </div>
          <div className="p-5 text-center space-y-4">
            <h2 className="font-display text-2xl font-extrabold text-white">
              {champion.name}
            </h2>
            <button
              type="button"
              onClick={resetGame}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Tekrar Oyna</span>
            </button>
          </div>
        </div>

        {topItems.length > 0 && (
          <div className="w-full grid grid-cols-2 sm:grid-cols-3 gap-3">
            {topItems.map((it) => (
              <div
                key={it.id}
                className="flex items-center gap-3 p-2.5 rounded-xl bg-[#141720] border border-white/10"
              >
                <ItemImage item={it} className="w-12 h-12 rounded-lg shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-white truncate">{it.name}</div>
                  <div className="text-xs font-mono tabular-nums text-amber-400">
                    {streaks[it.id]} galibiyet
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (!champion || !challenger) return null;

  return (
    <div className="flex-1 flex flex-col max-w-6xl w-full mx-auto px-4 sm:px-6 py-5">
      <div className="flex items-center justify-between mb-5">
        <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
          O mu Bu mu
        </h2>
        <span className="font-mono tabular-nums text-sm text-slate-300">
          {nextIndex - 1} / {deck.length - 1}
        </span>
      </div>

      <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 items-stretch">
        {[champion, challenger].map((item, idx) => (
          <button
            key={item.id}
            type="button"
            onClick={() => choose(item)}
            className="group relative rounded-2xl bg-[#141720] border border-white/10 hover:border-amber-500/70 overflow-hidden flex flex-col text-left transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <div className="relative w-full aspect-[4/3] md:aspect-auto md:flex-1 min-h-[260px] sm:min-h-[340px]">
              <ItemImage
                item={item}
                className="w-full h-full group-hover:scale-[1.02] transition-transform duration-200"
              />
              {idx === 0 && (streaks[item.id] || 0) > 0 && (
                <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 font-mono tabular-nums text-xs font-bold">
                  {streaks[item.id]} seri
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/90 via-black/45 to-transparent pointer-events-none" />
              <div className="absolute inset-x-0 bottom-0 p-5">
                <h3 className="font-display text-xl sm:text-2xl font-bold text-white leading-snug">
                  {item.name}
                </h3>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
