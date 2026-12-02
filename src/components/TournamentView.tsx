import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, Trophy } from 'lucide-react';
import { buildOpeningRound, buildPairs, getRoundLabel, pickDeck } from '../engine/gameLogic';
import type { ArenaItem, TournamentSize } from '../types/arena';
import { playAdvanceSound, playSelectSound, playWinSound } from '../utils/sound';
import { preloadImages } from '../utils/preload';
import { ItemImage } from './ItemImage';

interface TournamentViewProps {
  pool: ArenaItem[];
  size: TournamentSize;
  muted: boolean;
  undoSignal: number;
  onCanUndoChange: (canUndo: boolean) => void;
  onVote: (itemId: string) => void;
  onPhaseChange: (phase: 'playing' | 'gameover') => void;
}

interface TournamentRoundState {
  pairs: Array<[ArenaItem, ArenaItem]>;
  byes: ArenaItem[];
  isPreliminary: boolean;
}

interface TournamentSnapshot {
  roundState: TournamentRoundState;
  matchIndex: number;
  winners: ArenaItem[];
  champion: ArenaItem | null;
}

export function TournamentView({
  pool,
  size,
  muted,
  undoSignal,
  onCanUndoChange,
  onVote,
  onPhaseChange,
}: TournamentViewProps) {
  const [roundState, setRoundState] = useState<TournamentRoundState>(() =>
    buildOpeningRound(pickDeck(pool, size)),
  );
  const [matchIndex, setMatchIndex] = useState(0);
  const [winners, setWinners] = useState<ArenaItem[]>([]);
  const [champion, setChampion] = useState<ArenaItem | null>(null);
  const [history, setHistory] = useState<TournamentSnapshot[]>([]);
  const prevUndoSignal = useRef(undoSignal);

  const resetGame = useCallback(() => {
    setRoundState(buildOpeningRound(pickDeck(pool, size)));
    setMatchIndex(0);
    setWinners([]);
    setChampion(null);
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
    setRoundState(prev.roundState);
    setMatchIndex(prev.matchIndex);
    setWinners(prev.winners);
    setChampion(prev.champion);
    setHistory((h) => h.slice(0, -1));
    onPhaseChange(prev.champion ? 'gameover' : 'playing');
  }, [history, muted, onPhaseChange]);

  useEffect(() => {
    if (undoSignal > prevUndoSignal.current) {
      prevUndoSignal.current = undoSignal;
      undoLast();
    }
  }, [undoSignal, undoLast]);

  useEffect(() => {
    if (champion) return;
    const upcoming = roundState.pairs
      .slice(matchIndex + 1, matchIndex + 5)
      .flat();
    preloadImages(upcoming);
  }, [roundState, matchIndex, champion]);

  const currentPair = roundState.pairs[matchIndex];

  const choose = useCallback(
    (selected: ArenaItem) => {
      if (champion || !currentPair) return;
      onVote(selected.id);
      setHistory((h) => [
        ...h,
        {
          roundState,
          matchIndex,
          winners,
          champion,
        },
      ]);
      const nextWinners = [...winners, selected];

      if (matchIndex + 1 < roundState.pairs.length) {
        playSelectSound(muted);
        setWinners(nextWinners);
        setMatchIndex((i) => i + 1);
      } else {
        const advancing = [...nextWinners, ...roundState.byes];
        if (advancing.length === 1) {
          playWinSound(muted);
          setChampion(advancing[0]);
          onPhaseChange('gameover');
        } else {
          playAdvanceSound(muted);
          setRoundState({
            pairs: buildPairs(advancing),
            byes: [],
            isPreliminary: false,
          });
          setWinners([]);
          setMatchIndex(0);
        }
      }
    },
    [champion, currentPair, winners, matchIndex, roundState, muted, onVote, onPhaseChange],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!currentPair || champion) return;
      if (e.key === '1' || e.key === 'ArrowLeft') {
        e.preventDefault();
        choose(currentPair[0]);
      } else if (e.key === '2' || e.key === 'ArrowRight') {
        e.preventDefault();
        choose(currentPair[1]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentPair, champion, choose]);

  if (champion) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-4 py-8">
        <div className="w-full max-w-md rounded-2xl bg-[#141720] border border-amber-500/40 overflow-hidden shadow-2xl">
          <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-center gap-2 text-amber-400">
            <Trophy className="w-5 h-5" />
            <span className="font-display font-bold text-base">Şampiyon</span>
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
      </div>
    );
  }

  if (!currentPair) return null;

  return (
    <div className="flex-1 flex flex-col max-w-6xl w-full mx-auto px-4 sm:px-6 py-5">
      <div className="flex items-center justify-between mb-5">
        <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
          {getRoundLabel(roundState.pairs.length, roundState.isPreliminary)}
        </h2>
        <span className="font-mono tabular-nums text-sm text-slate-300">
          {matchIndex + 1} / {roundState.pairs.length}
        </span>
      </div>

      <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 items-stretch">
        {currentPair.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => choose(item)}
            className="group relative rounded-2xl bg-[#141720] border border-white/10 hover:border-amber-500/70 overflow-hidden flex flex-col text-left transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <div className="relative w-full aspect-[4/3] md:aspect-auto md:flex-1 min-h-[280px] sm:min-h-[360px]">
              <ItemImage
                item={item}
                className="w-full h-full group-hover:scale-[1.02] transition-transform duration-200"
              />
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
