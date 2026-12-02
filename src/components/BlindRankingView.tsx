import { useCallback, useEffect, useRef, useState } from 'react';
import { ListOrdered, RotateCcw } from 'lucide-react';
import { pickDeck } from '../engine/gameLogic';
import type { ArenaItem, BlindSize } from '../types/arena';
import { playSelectSound, playWinSound } from '../utils/sound';
import { preloadImages } from '../utils/preload';
import { ItemImage } from './ItemImage';

interface BlindRankingViewProps {
  pool: ArenaItem[];
  size: BlindSize;
  muted: boolean;
  undoSignal: number;
  onCanUndoChange: (canUndo: boolean) => void;
  onVote: (itemId: string) => void;
  onPhaseChange: (phase: 'playing' | 'gameover') => void;
}

interface BlindSnapshot {
  slots: Array<ArenaItem | null>;
  index: number;
}

export function BlindRankingView({
  pool,
  size,
  muted,
  undoSignal,
  onCanUndoChange,
  onVote,
  onPhaseChange,
}: BlindRankingViewProps) {
  const [deck, setDeck] = useState<ArenaItem[]>(() => pickDeck(pool, size));
  const [slots, setSlots] = useState<Array<ArenaItem | null>>(() =>
    Array.from({ length: size }, () => null),
  );
  const [index, setIndex] = useState(0);
  const [history, setHistory] = useState<BlindSnapshot[]>([]);
  const prevUndoSignal = useRef(undoSignal);

  const resetGame = useCallback(() => {
    setDeck(pickDeck(pool, size));
    setSlots(Array.from({ length: size }, () => null));
    setIndex(0);
    setHistory([]);
    onPhaseChange('playing');
  }, [pool, size, onPhaseChange]);

  useEffect(() => {
    onCanUndoChange(history.length > 0);
  }, [history.length, onCanUndoChange]);

  const undoLast = useCallback(() => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    playSelectSound(muted);
    setSlots(prev.slots);
    setIndex(prev.index);
    setHistory((h) => h.slice(0, -1));
    onPhaseChange(prev.index >= deck.length ? 'gameover' : 'playing');
  }, [history, muted, deck.length, onPhaseChange]);

  useEffect(() => {
    if (undoSignal > prevUndoSignal.current) {
      prevUndoSignal.current = undoSignal;
      undoLast();
    }
  }, [undoSignal, undoLast]);

  useEffect(() => {
    preloadImages(deck.slice(index + 1, index + 5));
  }, [deck, index]);

  const finished = index >= deck.length;
  const current = !finished ? deck[index] : null;

  const placeInSlot = useCallback(
    (slotIdx: number) => {
      if (finished || !current || slots[slotIdx]) return;
      if (slotIdx === 0) onVote(current.id);

      setHistory((h) => [...h, { slots: [...slots], index }]);
      const nextSlots = [...slots];
      nextSlots[slotIdx] = current;
      setSlots(nextSlots);

      if (index + 1 >= deck.length) {
        playWinSound(muted);
        setIndex(deck.length);
        onPhaseChange('gameover');
      } else {
        playSelectSound(muted);
        setIndex((i) => i + 1);
      }
    },
    [finished, current, slots, index, deck.length, muted, onVote, onPhaseChange],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (finished || !current) return;
      const num = e.key === '0' && size === 10 ? 10 : Number(e.key);
      if (Number.isInteger(num) && num >= 1 && num <= size) {
        e.preventDefault();
        placeInSlot(num - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [finished, current, size, placeInSlot]);

  return (
    <div className="flex-1 flex flex-col max-w-6xl w-full mx-auto px-4 sm:px-6 py-5">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2.5">
          <ListOrdered className="w-5 h-5 text-amber-400" />
          <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
            Kör Sıralama
          </h2>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-mono tabular-nums text-sm text-slate-300">
            {Math.min(index + 1, deck.length)} / {deck.length}
          </span>
          {finished && (
            <button
              type="button"
              onClick={resetGame}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Tekrar Oyna</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {!finished && current && (
          <div className="lg:col-span-5 rounded-2xl bg-[#141720] border border-white/10 overflow-hidden">
            <div className="aspect-[4/3] w-full relative">
              <ItemImage item={current} className="w-full h-full" />
              <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-4">
                <h3 className="font-display text-xl font-bold text-white">
                  {current.name}
                </h3>
              </div>
            </div>
          </div>
        )}

        <div className={finished ? 'lg:col-span-12' : 'lg:col-span-7'}>
          <div
            className={`grid gap-2.5 ${
              finished && size === 10
                ? 'grid-cols-1 sm:grid-cols-2'
                : 'grid-cols-1'
            }`}
          >
            {slots.map((placed, sIdx) => (
              <button
                key={sIdx}
                type="button"
                disabled={Boolean(placed) || finished}
                onClick={() => placeInSlot(sIdx)}
                className={`flex items-center gap-3.5 p-2.5 rounded-xl border text-left transition-all ${
                  placed
                    ? 'bg-[#171B26] border-white/10 cursor-default'
                    : 'bg-[#141720] border-white/10 hover:border-amber-500/70 hover:bg-[#1A202D] cursor-pointer'
                }`}
              >
                <span
                  className={`w-9 h-9 rounded-lg font-mono tabular-nums font-bold text-sm flex items-center justify-center shrink-0 ${
                    sIdx === 0
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-[#0E1015] text-slate-300 border border-white/10'
                  }`}
                >
                  {sIdx + 1}
                </span>

                {placed ? (
                  <>
                    <ItemImage
                      item={placed}
                      className="w-12 h-12 rounded-lg shrink-0"
                    />
                    <span className="font-semibold text-sm sm:text-base text-white truncate">
                      {placed.name}
                    </span>
                  </>
                ) : (
                  <span className="text-sm text-slate-500">Sıra {sIdx + 1}</span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
