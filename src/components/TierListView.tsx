import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, LayoutGrid, RotateCcw } from 'lucide-react';
import { pickDeck } from '../engine/gameLogic';
import type { ArenaItem, DeckSize, TierKey } from '../types/arena';
import { playSelectSound, playWinSound } from '../utils/sound';
import { preloadImages } from '../utils/preload';
import { ItemImage } from './ItemImage';

interface TierListViewProps {
  pool: ArenaItem[];
  deckSize: DeckSize;
  muted: boolean;
  undoSignal: number;
  onCanUndoChange: (canUndo: boolean) => void;
  onVote: (itemId: string) => void;
  onPhaseChange: (phase: 'playing' | 'gameover') => void;
}

const TIERS: Array<{ key: TierKey; bg: string; text: string }> = [
  { key: 'S', bg: 'bg-rose-500', text: 'text-white' },
  { key: 'A', bg: 'bg-amber-500', text: 'text-slate-950' },
  { key: 'B', bg: 'bg-emerald-500', text: 'text-slate-950' },
  { key: 'C', bg: 'bg-sky-500', text: 'text-slate-950' },
  { key: 'D', bg: 'bg-slate-600', text: 'text-white' },
];

type TierMap = Record<TierKey, ArenaItem[]>;

interface TierSnapshot {
  queue: ArenaItem[];
  tiers: TierMap;
  selectedMoving: { item: ArenaItem; from: TierKey } | null;
  finished: boolean;
}

function emptyTiers(): TierMap {
  return { S: [], A: [], B: [], C: [], D: [] };
}

function cloneTiers(t: TierMap): TierMap {
  return { S: [...t.S], A: [...t.A], B: [...t.B], C: [...t.C], D: [...t.D] };
}

export function TierListView({
  pool,
  deckSize,
  muted,
  undoSignal,
  onCanUndoChange,
  onVote,
  onPhaseChange,
}: TierListViewProps) {
  const [queue, setQueue] = useState<ArenaItem[]>(() => pickDeck(pool, deckSize));
  const [tiers, setTiers] = useState<TierMap>(emptyTiers);
  const [selectedMoving, setSelectedMoving] = useState<{
    item: ArenaItem;
    from: TierKey;
  } | null>(null);
  const [finished, setFinished] = useState(false);
  const [history, setHistory] = useState<TierSnapshot[]>([]);
  const prevUndoSignal = useRef(undoSignal);

  const resetGame = useCallback(() => {
    setQueue(pickDeck(pool, deckSize));
    setTiers(emptyTiers());
    setSelectedMoving(null);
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
    setQueue(prev.queue);
    setTiers(prev.tiers);
    setSelectedMoving(prev.selectedMoving);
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
    preloadImages(queue.slice(1, 5));
  }, [queue, finished]);

  const activeItem = selectedMoving?.item || queue[0] || null;

  const assignToTier = useCallback(
    (targetTier: TierKey) => {
      if (selectedMoving) {
        setHistory((h) => [
          ...h,
          { queue: [...queue], tiers: cloneTiers(tiers), selectedMoving, finished },
        ]);
        playSelectSound(muted);
        setTiers((prev) => {
          const next = { ...prev };
          next[selectedMoving.from] = next[selectedMoving.from].filter(
            (i) => i.id !== selectedMoving.item.id,
          );
          next[targetTier] = [...next[targetTier], selectedMoving.item];
          return next;
        });
        setSelectedMoving(null);
        return;
      }

      if (!queue[0]) return;
      const item = queue[0];
      if (targetTier === 'S') onVote(item.id);
      setHistory((h) => [
        ...h,
        { queue: [...queue], tiers: cloneTiers(tiers), selectedMoving, finished },
      ]);
      setTiers((prev) => ({
        ...prev,
        [targetTier]: [...prev[targetTier], item],
      }));
      const remaining = queue.slice(1);
      setQueue(remaining);

      if (remaining.length === 0) {
        playWinSound(muted);
        setFinished(true);
        onPhaseChange('gameover');
      } else {
        playSelectSound(muted);
      }
    },
    [selectedMoving, queue, tiers, finished, muted, onVote, onPhaseChange],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!activeItem) return;
      const key = e.key.toUpperCase();
      if (key === 'S' || key === '1') {
        e.preventDefault();
        assignToTier('S');
      } else if (key === 'A' || key === '2') {
        e.preventDefault();
        assignToTier('A');
      } else if (key === 'B' || key === '3') {
        e.preventDefault();
        assignToTier('B');
      } else if (key === 'C' || key === '4') {
        e.preventDefault();
        assignToTier('C');
      } else if (key === 'D' || key === '5') {
        e.preventDefault();
        assignToTier('D');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeItem, assignToTier]);

  const totalPlaced = Object.values(tiers).reduce((sum, list) => sum + list.length, 0);

  return (
    <div className="flex-1 flex flex-col max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 gap-5">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <LayoutGrid className="w-5 h-5 text-amber-400" />
          <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
            Tier List
          </h2>
          <span className="text-sm font-mono tabular-nums text-slate-400">
            {totalPlaced} / {totalPlaced + queue.length}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {!finished && totalPlaced > 0 && (
            <button
              type="button"
              onClick={() => {
                setHistory((h) => [
                  ...h,
                  { queue: [...queue], tiers: cloneTiers(tiers), selectedMoving, finished },
                ]);
                playWinSound(muted);
                setFinished(true);
                onPhaseChange('gameover');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1A1E29] hover:bg-[#232938] border border-white/10 text-xs font-semibold text-white cursor-pointer"
            >
              <Check className="w-4 h-4 text-emerald-400" />
              <span>Tamamla</span>
            </button>
          )}
          <button
            type="button"
            onClick={resetGame}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Sıfırla</span>
          </button>
        </div>
      </div>

      {/* Current Card to Place */}
      {activeItem && !finished && (
        <div className="rounded-2xl bg-[#141720] border border-white/10 p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0 w-full sm:w-auto">
            <ItemImage
              item={activeItem}
              className="w-20 h-20 rounded-xl shrink-0"
            />
            <h3 className="font-display text-lg sm:text-xl font-bold text-white truncate">
              {activeItem.name}
            </h3>
          </div>

          <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
            {TIERS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => assignToTier(t.key)}
                className={`w-11 h-11 rounded-xl font-display font-extrabold text-base ${t.bg} ${t.text} hover:opacity-90 transition-opacity cursor-pointer`}
              >
                {t.key}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Tier Rows */}
      <div className="space-y-2.5">
        {TIERS.map((tier) => (
          <div
            key={tier.key}
            className="flex items-stretch rounded-xl bg-[#141720] border border-white/10 overflow-hidden min-h-[82px]"
          >
            <button
              type="button"
              disabled={!activeItem}
              onClick={() => activeItem && assignToTier(tier.key)}
              className={`w-14 sm:w-16 shrink-0 flex items-center justify-center font-display font-extrabold text-xl ${tier.bg} ${tier.text} ${
                activeItem ? 'cursor-pointer hover:brightness-110' : 'cursor-default'
              }`}
            >
              {tier.key}
            </button>

            <div className="flex-1 p-2 flex flex-wrap gap-2 items-center">
              {tiers[tier.key].map((item) => {
                const isSelected = selectedMoving?.item.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      setSelectedMoving(
                        isSelected ? null : { item, from: tier.key },
                      )
                    }
                    className={`group flex items-center gap-2 pr-2.5 rounded-lg bg-[#1A1F2C] border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-amber-400'
                        : 'border-white/10 hover:border-white/30'
                    }`}
                  >
                    <ItemImage
                      item={item}
                      className="w-11 h-11 rounded-l-lg shrink-0"
                    />
                    <span className="text-xs font-medium text-slate-100 max-w-[120px] truncate">
                      {item.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
