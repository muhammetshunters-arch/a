export type CategoryId = 'food' | 'movie' | 'character' | 'city' | 'cartoon' | 'snack';

export type GameModeId =
  | 'tournament'
  | 'this-or-that'
  | 'blind-ranking'
  | 'tier-list'
  | 'auction-vs';

export type DeckSize = number;
export type TournamentSize = number;
export type BlindSize = 5 | 10;
export type PlayerCount = 2 | 3 | 4 | 5 | 6;
export type AuctionRoundsOption = 6 | 8 | 10 | 12 | 16;

export interface ArenaItem {
  id: string;
  name: string;
  image: string;
  category: CategoryId;
  searchQuery?: string;
}

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  accent: string;
  items: ArenaItem[];
}

export type TierKey = 'S' | 'A' | 'B' | 'C' | 'D';
