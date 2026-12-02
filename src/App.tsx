import { useCallback, useEffect, useState } from 'react';
import { Home, RefreshCw, Undo2, Volume2, VolumeX } from 'lucide-react';
import { getCategoryMeta } from './data/categories';
import type {
  AuctionRoundsOption,
  BlindSize,
  CategoryId,
  DeckSize,
  GameModeId,
  PlayerCount,
  TournamentSize,
} from './types/arena';
import { ArenaHub } from './components/ArenaHub';
import { TournamentView } from './components/TournamentView';
import { ThisOrThatView } from './components/ThisOrThatView';
import { BlindRankingView } from './components/BlindRankingView';
import { TierListView } from './components/TierListView';
import { AuctionVsView } from './components/AuctionVsView';
import { CatalogModal } from './components/CatalogModal';

type AppScreen = 'title' | 'playing';

export default function App() {
  const [screen, setScreen] = useState<AppScreen>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return 'playing';
      }
    }
    return 'title';
  });

  const [category, setCategory] = useState<CategoryId>('food');
  const [mode, setMode] = useState<GameModeId>('tournament');
  const [deckSize, setDeckSize] = useState<DeckSize>(16);
  const [tournamentSize, setTournamentSize] = useState<TournamentSize>(16);
  const [blindSize, setBlindSize] = useState<BlindSize>(10);
  const [playerCount, setPlayerCount] = useState<PlayerCount>(3);
  const [auctionBudget, setAuctionBudget] = useState<number>(30);
  const [auctionRounds, setAuctionRounds] = useState<AuctionRoundsOption>(10);
  const [muted, setMuted] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [gameSeed, setGameSeed] = useState(0);
  const [undoSignal, setUndoSignal] = useState(0);
  const [canUndo, setCanUndo] = useState(false);

  const activeMeta = getCategoryMeta(category);
  const activePool = activeMeta.items;

  const setBodyState = useCallback((stateName: 'title' | 'playing' | 'gameover') => {
    if (typeof document !== 'undefined') {
      document.body.dataset.state = stateName;
    }
  }, []);

  useEffect(() => {
    if (screen === 'title') {
      setBodyState('title');
      setCanUndo(false);
    }
  }, [screen, setBodyState]);

  const startArena = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setCanUndo(false);
    setGameSeed((s) => s + 1);
    setBodyState('playing');
    setScreen('playing');
  }, [setBodyState]);

  const handleUndo = useCallback(() => {
    if (!canUndo) return;
    setUndoSignal((s) => s + 1);
  }, [canUndo]);

  const handleRestartGame = useCallback(() => {
    setCanUndo(false);
    setGameSeed((s) => s + 1);
    setBodyState('playing');
  }, [setBodyState]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (catalogOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (screen === 'title' && (e.key === 'Enter' || e.key === ' ')) {
        if (tag !== 'BUTTON' && tag !== 'INPUT') {
          e.preventDefault();
          startArena();
        }
      } else if (e.key.toLowerCase() === 'm' && tag !== 'INPUT') {
        setMuted((prev) => !prev);
      } else if (
        screen === 'playing' &&
        tag !== 'INPUT' &&
        (e.key === 'Backspace' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z'))
      ) {
        if (canUndo) {
          e.preventDefault();
          handleUndo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, catalogOpen, startArena, canUndo, handleUndo]);

  const recordVote = useCallback((itemId: string) => {
    fetch('/api/votes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId }),
    }).catch(() => {});
  }, []);

  const handlePhaseChange = useCallback(
    (phase: 'playing' | 'gameover') => {
      setBodyState(phase);
    },
    [setBodyState],
  );

  const effectiveTournamentSize = Math.min(tournamentSize, activePool.length);
  const effectiveDeckSize = Math.min(deckSize, activePool.length);

  return (
    <div className="min-h-screen flex flex-col bg-[#0E1015] text-[#F5F7FA]">
      {screen === 'title' ? (
        <ArenaHub
          category={category}
          mode={mode}
          deckSize={effectiveDeckSize}
          tournamentSize={effectiveTournamentSize}
          blindSize={blindSize}
          playerCount={playerCount}
          auctionBudget={auctionBudget}
          auctionRounds={auctionRounds}
          muted={muted}
          onToggleMute={() => setMuted((prev) => !prev)}
          onSelectCategory={(nextCat) => {
            const prevPoolLen = activePool.length;
            const nextPoolLen = getCategoryMeta(nextCat).items.length;
            setCategory(nextCat);
            if (tournamentSize === prevPoolLen || tournamentSize > nextPoolLen) {
              setTournamentSize(nextPoolLen);
            }
            if (deckSize === prevPoolLen || deckSize > nextPoolLen) {
              setDeckSize(nextPoolLen);
            }
          }}
          onSelectMode={setMode}
          onSelectDeckSize={setDeckSize}
          onSelectTournamentSize={setTournamentSize}
          onSelectBlindSize={setBlindSize}
          onSelectPlayerCount={setPlayerCount}
          onSelectAuctionBudget={setAuctionBudget}
          onSelectAuctionRounds={setAuctionRounds}
          onStart={startArena}
          onOpenCatalog={(cat) => {
            setCategory(cat);
            setCatalogOpen(true);
          }}
        />
      ) : (
        <div className="min-h-screen flex flex-col">
          <header className="border-b border-white/10 bg-[#0E1015]/90 backdrop-blur px-3 sm:px-6 py-3 flex items-center justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setScreen('title')}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium text-slate-200 bg-white/5 hover:text-white hover:bg-white/10 border border-white/10 transition-colors cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>Ana Menü</span>
              </button>

              <button
                type="button"
                disabled={!canUndo}
                onClick={handleUndo}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium text-slate-200 bg-white/5 hover:text-white hover:bg-white/10 border border-white/10 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              >
                <Undo2 className="w-4 h-4" />
                <span>Geri</span>
              </button>
            </div>

            <span className="font-display font-bold text-sm sm:text-base text-white truncate text-center">
              {activeMeta.label}
            </span>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={handleRestartGame}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium text-slate-200 bg-white/5 hover:text-white hover:bg-white/10 border border-white/10 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span className="hidden sm:inline">Yenile</span>
              </button>

              <button
                type="button"
                onClick={() => setMuted((prev) => !prev)}
                aria-label={muted ? 'Sesi Aç' : 'Sesi Kapat'}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium text-slate-200 bg-white/5 hover:text-white hover:bg-white/10 border border-white/10 transition-colors cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-amber-400" />}
                <span className="hidden sm:inline">{muted ? 'Sessiz' : 'Ses'}</span>
              </button>
            </div>
          </header>

          {mode === 'tournament' && (
            <TournamentView
              key={`${category}-tournament-${gameSeed}`}
              pool={activePool}
              size={effectiveTournamentSize}
              muted={muted}
              undoSignal={undoSignal}
              onCanUndoChange={setCanUndo}
              onVote={recordVote}
              onPhaseChange={handlePhaseChange}
            />
          )}

          {mode === 'this-or-that' && (
            <ThisOrThatView
              key={`${category}-this-or-that-${gameSeed}`}
              pool={activePool}
              deckSize={effectiveDeckSize}
              muted={muted}
              undoSignal={undoSignal}
              onCanUndoChange={setCanUndo}
              onVote={recordVote}
              onPhaseChange={handlePhaseChange}
            />
          )}

          {mode === 'blind-ranking' && (
            <BlindRankingView
              key={`${category}-blind-ranking-${gameSeed}`}
              pool={activePool}
              size={blindSize}
              muted={muted}
              undoSignal={undoSignal}
              onCanUndoChange={setCanUndo}
              onVote={recordVote}
              onPhaseChange={handlePhaseChange}
            />
          )}

          {mode === 'tier-list' && (
            <TierListView
              key={`${category}-tier-list-${gameSeed}`}
              pool={activePool}
              deckSize={effectiveDeckSize}
              muted={muted}
              undoSignal={undoSignal}
              onCanUndoChange={setCanUndo}
              onVote={recordVote}
              onPhaseChange={handlePhaseChange}
            />
          )}

          {mode === 'auction-vs' && (
            <AuctionVsView
              key={`${category}-auction-vs-${gameSeed}`}
              pool={activePool}
              playerCount={playerCount}
              startingBudget={auctionBudget}
              rounds={auctionRounds}
              muted={muted}
              undoSignal={undoSignal}
              onCanUndoChange={setCanUndo}
              onVote={recordVote}
              onPhaseChange={handlePhaseChange}
            />
          )}
        </div>
      )}

      <CatalogModal
        open={catalogOpen}
        meta={activeMeta}
        onClose={() => setCatalogOpen(false)}
      />
    </div>
  );
}
