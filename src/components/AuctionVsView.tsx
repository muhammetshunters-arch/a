import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { Coins, Crown, Gavel, RotateCcw, SkipForward, Swords } from 'lucide-react';
import { pickDeck } from '../engine/gameLogic';
import type { ArenaItem, AuctionRoundsOption, PlayerCount } from '../types/arena';
import { playBidSound, playSelectSound, playWinSound } from '../utils/sound';
import { preloadImages } from '../utils/preload';
import { ItemImage } from './ItemImage';

interface AuctionVsViewProps {
  pool: ArenaItem[];
  playerCount: PlayerCount;
  startingBudget: number;
  rounds: AuctionRoundsOption;
  muted: boolean;
  undoSignal: number;
  onCanUndoChange: (canUndo: boolean) => void;
  onVote: (itemId: string) => void;
  onPhaseChange: (phase: 'playing' | 'gameover') => void;
}

interface PlayerState {
  id: number;
  name: string;
  budget: number;
  items: Array<{ item: ArenaItem; paid: number }>;
}

interface AuctionSnapshot {
  players: PlayerState[];
  roundIdx: number;
  currentBid: number;
  highestBidderId: number | null;
  finished: boolean;
  winnerId: number | null;
}

function clonePlayers(list: PlayerState[]): PlayerState[] {
  return list.map((p) => ({ ...p, items: [...p.items] }));
}

const PLAYER_THEMES = [
  {
    name: 'amber',
    border: 'border-amber-500/70',
    glow: 'shadow-[0_0_24px_rgba(245,158,11,0.18)]',
    badgeBg: 'bg-amber-500 text-slate-950',
    softBg: 'bg-amber-500/15',
    text: 'text-amber-400',
    bar: 'bg-amber-500',
    btn: 'bg-amber-500/15 hover:bg-amber-500 text-amber-300 hover:text-slate-950 border-amber-500/30',
  },
  {
    name: 'cyan',
    border: 'border-cyan-500/70',
    glow: 'shadow-[0_0_24px_rgba(6,182,212,0.18)]',
    badgeBg: 'bg-cyan-400 text-slate-950',
    softBg: 'bg-cyan-500/15',
    text: 'text-cyan-400',
    bar: 'bg-cyan-400',
    btn: 'bg-cyan-500/15 hover:bg-cyan-400 text-cyan-300 hover:text-slate-950 border-cyan-500/30',
  },
  {
    name: 'emerald',
    border: 'border-emerald-500/70',
    glow: 'shadow-[0_0_24px_rgba(16,185,129,0.18)]',
    badgeBg: 'bg-emerald-400 text-slate-950',
    softBg: 'bg-emerald-500/15',
    text: 'text-emerald-400',
    bar: 'bg-emerald-400',
    btn: 'bg-emerald-500/15 hover:bg-emerald-400 text-emerald-300 hover:text-slate-950 border-emerald-500/30',
  },
  {
    name: 'rose',
    border: 'border-rose-500/70',
    glow: 'shadow-[0_0_24px_rgba(244,63,94,0.18)]',
    badgeBg: 'bg-rose-500 text-white',
    softBg: 'bg-rose-500/15',
    text: 'text-rose-400',
    bar: 'bg-rose-500',
    btn: 'bg-rose-500/15 hover:bg-rose-500 text-rose-300 hover:text-white border-rose-500/30',
  },
  {
    name: 'violet',
    border: 'border-violet-500/70',
    glow: 'shadow-[0_0_24px_rgba(139,92,246,0.18)]',
    badgeBg: 'bg-violet-500 text-white',
    softBg: 'bg-violet-500/15',
    text: 'text-violet-400',
    bar: 'bg-violet-500',
    btn: 'bg-violet-500/15 hover:bg-violet-500 text-violet-300 hover:text-white border-violet-500/30',
  },
  {
    name: 'orange',
    border: 'border-orange-500/70',
    glow: 'shadow-[0_0_24px_rgba(249,115,22,0.18)]',
    badgeBg: 'bg-orange-500 text-slate-950',
    softBg: 'bg-orange-500/15',
    text: 'text-orange-400',
    bar: 'bg-orange-500',
    btn: 'bg-orange-500/15 hover:bg-orange-500 text-orange-300 hover:text-slate-950 border-orange-500/30',
  },
];

function createPlayers(count: PlayerCount, budget: number): PlayerState[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: idx + 1,
    name: `Oyuncu ${idx + 1}`,
    budget,
    items: [],
  }));
}

export function AuctionVsView({
  pool,
  playerCount,
  startingBudget,
  rounds,
  muted,
  undoSignal,
  onCanUndoChange,
  onVote,
  onPhaseChange,
}: AuctionVsViewProps) {
  const [deck, setDeck] = useState<ArenaItem[]>(() => pickDeck(pool, rounds));
  const [players, setPlayers] = useState<PlayerState[]>(() =>
    createPlayers(playerCount, startingBudget),
  );
  const [roundIdx, setRoundIdx] = useState(0);
  const [currentBid, setCurrentBid] = useState(0);
  const [highestBidderId, setHighestBidderId] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const [winnerId, setWinnerId] = useState<number | null>(null);
  const [history, setHistory] = useState<AuctionSnapshot[]>([]);
  const prevUndoSignal = useRef(undoSignal);

  const resetGame = useCallback(() => {
    setDeck(pickDeck(pool, rounds));
    setPlayers(createPlayers(playerCount, startingBudget));
    setRoundIdx(0);
    setCurrentBid(0);
    setHighestBidderId(null);
    setFinished(false);
    setWinnerId(null);
    setHistory([]);
    onPhaseChange('playing');
  }, [pool, rounds, playerCount, startingBudget, onPhaseChange]);

  useEffect(() => {
    onCanUndoChange(history.length > 0);
  }, [history.length, onCanUndoChange]);

  const undoLast = useCallback(() => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    playSelectSound(muted);
    setPlayers(prev.players);
    setRoundIdx(prev.roundIdx);
    setCurrentBid(prev.currentBid);
    setHighestBidderId(prev.highestBidderId);
    setFinished(prev.finished);
    setWinnerId(prev.winnerId);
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
    preloadImages(deck.slice(roundIdx + 1, roundIdx + 5));
  }, [deck, roundIdx, finished]);

  const currentItem = !finished && roundIdx < deck.length ? deck[roundIdx] : null;

  const placeBid = (playerId: number, increment: number) => {
    if (!currentItem || finished) return;
    const bidder = players.find((p) => p.id === playerId);
    if (!bidder) return;
    const nextBid = currentBid === 0 ? Math.max(1, increment) : currentBid + increment;
    if (bidder.budget < nextBid) return;

    setHistory((h) => [
      ...h,
      {
        players: clonePlayers(players),
        roundIdx,
        currentBid,
        highestBidderId,
        finished,
        winnerId,
      },
    ]);
    playBidSound(muted);
    setCurrentBid(nextBid);
    setHighestBidderId(playerId);
  };

  const advanceRound = (sold: boolean) => {
    if (!currentItem || finished) return;

    setHistory((h) => [
      ...h,
      {
        players: clonePlayers(players),
        roundIdx,
        currentBid,
        highestBidderId,
        finished,
        winnerId,
      },
    ]);

    if (sold && highestBidderId !== null && currentBid > 0) {
      onVote(currentItem.id);
      setPlayers((prev) =>
        prev.map((p) =>
          p.id === highestBidderId
            ? {
                ...p,
                budget: p.budget - currentBid,
                items: [...p.items, { item: currentItem, paid: currentBid }],
              }
            : p,
        ),
      );
    }

    if (roundIdx + 1 >= deck.length) {
      playWinSound(muted);
      setFinished(true);
      onPhaseChange('gameover');
    } else {
      playSelectSound(muted);
      setRoundIdx((i) => i + 1);
      setCurrentBid(0);
      setHighestBidderId(null);
    }
  };

  if (finished) {
    return (
      <div className="flex-1 flex flex-col max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <Swords className="w-5 h-5" />
            </div>
            <h2 className="font-display text-2xl font-extrabold text-white">
              VS Kadro Karşılaştırması
            </h2>
          </div>

          <button
            type="button"
            onClick={resetGame}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Tekrar Oyna</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {players.map((p, idx) => {
            const theme = PLAYER_THEMES[idx % PLAYER_THEMES.length];
            const isWinner = winnerId === p.id;
            const totalSpent = p.items.reduce((sum, x) => sum + x.paid, 0);

            return (
              <div
                key={p.id}
                className={`rounded-2xl bg-[#131720] border p-4 flex flex-col gap-3.5 transition-all ${
                  isWinner ? `${theme.border} ${theme.glow}` : 'border-white/10'
                }`}
              >
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-lg font-mono tabular-nums font-extrabold text-xs flex items-center justify-center shrink-0 ${theme.badgeBg}`}
                    >
                      P{p.id}
                    </span>
                    <span className={`font-display font-bold text-base truncate ${theme.text}`}>
                      {p.name}
                    </span>
                    {isWinner && <Crown className="w-4 h-4 text-amber-400 shrink-0" />}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      playWinSound(muted);
                      setWinnerId(p.id);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      isWinner
                        ? theme.badgeBg
                        : 'bg-[#1C2230] text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    {isWinner ? 'Şampiyon' : 'Kazanan Seç'}
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-[#0E1015] py-2 px-1">
                    <div className="text-[11px] text-slate-400">Kart</div>
                    <div className={`font-mono tabular-nums font-bold text-base ${theme.text}`}>
                      {p.items.length}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#0E1015] py-2 px-1">
                    <div className="text-[11px] text-slate-400">Harcanan</div>
                    <div className="font-mono tabular-nums font-bold text-base text-white">
                      {totalSpent}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#0E1015] py-2 px-1">
                    <div className="text-[11px] text-slate-400">Kalan</div>
                    <div className="font-mono tabular-nums font-bold text-base text-emerald-400">
                      {p.budget}
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  {p.items.map(({ item, paid }) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-2.5 p-2 rounded-xl bg-[#1A1F2C] border border-white/5"
                    >
                      <ItemImage
                        item={item}
                        className="w-12 h-12 rounded-lg shrink-0"
                      />
                      <span className="text-xs font-semibold text-white truncate flex-1">
                        {item.name}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md font-mono tabular-nums text-xs font-bold ${theme.softBg} ${theme.text}`}
                      >
                        {paid}
                      </span>
                    </div>
                  ))}
                  {p.items.length === 0 && (
                    <div className="text-xs text-slate-500 py-5 text-center">
                      Kart alınmadı
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (!currentItem) return null;

  const highestBidderIdx = players.findIndex((p) => p.id === highestBidderId);
  const highestBidder = highestBidderIdx >= 0 ? players[highestBidderIdx] : null;
  const leaderTheme =
    highestBidderIdx >= 0
      ? PLAYER_THEMES[highestBidderIdx % PLAYER_THEMES.length]
      : null;

  return (
    <div className="flex-1 flex flex-col max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 gap-5">
      {/* Top VS Scoreboard Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#131720] border border-white/10 p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          {players.map((p, idx) => {
            const theme = PLAYER_THEMES[idx % PLAYER_THEMES.length];
            const isLeader = highestBidderId === p.id;
            return (
              <Fragment key={p.id}>
                <div
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border transition-all ${
                    isLeader
                      ? `${theme.softBg} ${theme.border}`
                      : 'bg-[#0E1015] border-white/10'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-md font-mono tabular-nums font-extrabold text-[11px] flex items-center justify-center ${theme.badgeBg}`}
                  >
                    {p.id}
                  </span>
                  <span className={`text-xs font-bold truncate max-w-[80px] ${theme.text}`}>
                    {p.name}
                  </span>
                  <span className="font-mono tabular-nums text-xs font-bold text-white">
                    {p.budget}
                  </span>
                  <span className={`font-mono tabular-nums text-[11px] font-bold ${theme.text}`}>
                    ({p.items.length})
                  </span>
                </div>
                {idx < players.length - 1 && (
                  <span className="font-display font-black text-xs text-rose-500/90 px-0.5 select-none">
                    VS
                  </span>
                )}
              </Fragment>
            );
          })}
        </div>

        <div className="px-3 py-1.5 rounded-lg bg-[#0E1015] border border-white/10 font-mono tabular-nums text-xs font-bold text-amber-400">
          Tur {roundIdx + 1} / {deck.length}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Featured VS Auction Spotlight */}
        <div
          className={`lg:col-span-5 rounded-2xl bg-[#131720] border overflow-hidden transition-all ${
            leaderTheme ? `${leaderTheme.border} ${leaderTheme.glow}` : 'border-white/10'
          }`}
        >
          <div className="aspect-[4/3] w-full relative">
            <ItemImage item={currentItem} className="w-full h-full" />
            <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-black/75 border border-white/15 flex items-center gap-1.5">
              <Swords className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-display font-extrabold text-xs text-white">VS</span>
            </div>

            <div className="absolute top-3 right-3 px-3.5 py-1.5 rounded-xl bg-black/80 border border-white/15 flex items-center gap-2">
              <Coins className="w-4 h-4 text-amber-400" />
              <span
                className={`font-mono tabular-nums font-extrabold text-xl ${
                  leaderTheme ? leaderTheme.text : 'text-amber-400'
                }`}
              >
                {currentBid}
              </span>
            </div>

            <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/95 via-black/50 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-4">
              <h3 className="font-display text-xl sm:text-2xl font-extrabold text-white leading-tight">
                {currentItem.name}
              </h3>
            </div>
          </div>

          <div className="p-4 flex items-center justify-between gap-3 border-t border-white/10 bg-[#11151E]">
            <div className="min-w-0 flex items-center gap-2">
              {highestBidder && leaderTheme ? (
                <>
                  <span
                    className={`px-2 py-0.5 rounded-md font-mono tabular-nums text-xs font-extrabold ${leaderTheme.badgeBg}`}
                  >
                    P{highestBidder.id}
                  </span>
                  <span className={`font-display font-bold text-sm truncate ${leaderTheme.text}`}>
                    {highestBidder.name}
                  </span>
                </>
              ) : (
                <span className="text-sm text-slate-400">Teklif bekleniyor</span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => advanceRound(false)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#1D2230] hover:bg-[#262D40] text-slate-200 text-xs font-bold transition-colors cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
                <span>Pas</span>
              </button>
              <button
                type="button"
                disabled={!highestBidder}
                onClick={() => advanceRound(true)}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-display font-bold text-xs transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                  leaderTheme
                    ? leaderTheme.badgeBg
                    : 'bg-amber-500 text-slate-950'
                }`}
              >
                <Gavel className="w-3.5 h-3.5" />
                <span>Sat</span>
              </button>
            </div>
          </div>
        </div>

        {/* Colorful Player Bidding Cards (2..6 players) */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {players.map((p, idx) => {
            const theme = PLAYER_THEMES[idx % PLAYER_THEMES.length];
            const isLeader = highestBidderId === p.id;
            const budgetPct = Math.max(
              0,
              Math.min(100, (p.budget / Math.max(1, startingBudget)) * 100),
            );

            return (
              <div
                key={p.id}
                className={`rounded-2xl bg-[#131720] border p-4 flex flex-col gap-3 transition-all ${
                  isLeader ? `${theme.border} ${theme.glow}` : 'border-white/10'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-lg font-mono tabular-nums font-extrabold text-xs flex items-center justify-center shrink-0 ${theme.badgeBg}`}
                    >
                      P{p.id}
                    </span>
                    <input
                      type="text"
                      value={p.name}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPlayers((prev) =>
                          prev.map((pl) =>
                            pl.id === p.id ? { ...pl, name: val } : pl,
                          ),
                        );
                      }}
                      maxLength={18}
                      className={`bg-transparent font-display font-bold text-base focus:outline-none border-b border-transparent focus:border-white/25 w-32 truncate ${theme.text}`}
                    />
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`px-2 py-0.5 rounded-md font-mono tabular-nums text-xs font-bold ${theme.softBg} ${theme.text}`}
                    >
                      {p.items.length} kart
                    </span>
                    <span className="px-2.5 py-0.5 rounded-md bg-[#0E1015] border border-white/10 font-mono tabular-nums text-sm font-extrabold text-white">
                      {p.budget}
                    </span>
                  </div>
                </div>

                {/* Budget bar */}
                <div className="h-1.5 w-full rounded-full bg-[#0E1015] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${theme.bar}`}
                    style={{ width: `${budgetPct}%` }}
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {[1, 2, 5].map((step) => {
                    const targetBid = currentBid === 0 ? step : currentBid + step;
                    const disabled = p.budget < targetBid || isLeader;
                    return (
                      <button
                        key={step}
                        type="button"
                        disabled={disabled}
                        onClick={() => placeBid(p.id, step)}
                        className={`py-2.5 rounded-xl border font-mono tabular-nums text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${theme.btn}`}
                      >
                        {currentBid === 0 ? `${step}` : `+${step}`} → {targetBid}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
