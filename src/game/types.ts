export const CARD_COUNT = 84;
export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 8;
export const MAX_NAME = 16;
export const MAX_CLUE = 120;
export const TARGETS = [15, 30, 45] as const;
/** Seconds per step. 0 means nobody is rushed. */
export const TIMERS = [0, 60, 120] as const;
/** A player who has not polled for this long is shown as away. */
export const AWAY_AFTER = 60_000;
/** However many votes your card gets, you never hand out more sips than this. */
export const MAX_GIVE = 3;
/** Every so many rounds of a drinking game, everybody has water. */
export const WATER_EVERY = 5;

export type Phase = "lobby" | "clue" | "play" | "vote" | "reveal" | "over";

export interface Settings {
  target: number;
  timer: number;
  /** Drinking game: the reveal also says who takes a sip. */
  drinks: boolean;
}

export interface Player {
  id: string;
  name: string;
  color: number;
  score: number;
  hand: number[];
  lastSeen: number;
  sips: number;
}

export interface TableCard {
  card: number;
  owner: string;
}

export type Outcome = "some" | "all" | "none";

export interface Gain {
  /** Points for the storyteller, or for finding the storyteller's card. */
  story: number;
  /** Points for votes that landed on your own card. */
  decoy: number;
}

export interface Sips {
  /** Sips to take yourself. */
  drink: number;
  /** Sips to hand out, and to whom they went so far. */
  give: number;
  to: string[];
}

export interface RoundResult {
  outcome: Outcome;
  gains: Record<string, Gain>;
  /** Only in a drinking game. */
  sips?: Record<string, Sips>;
}

/** Everything the server knows. Never sent to a browser: see view.ts. */
export interface Game {
  id: string;
  v: number;
  createdAt: number;
  phase: Phase;
  hostId: string;
  settings: Settings;
  players: Player[];
  /** Who takes part in this round. Late arrivals wait for the next one. */
  seats: string[];
  round: number;
  tellerId: string | null;
  /** Set when the storyteller left after the reveal: the seat that was next. */
  nextTellerId: string | null;
  tellerCard: number | null;
  clue: string;
  deck: number[];
  discard: number[];
  table: TableCard[];
  votes: Record<string, number>;
  result: RoundResult | null;
  deadline: number | null;
}

export type Action =
  | { type: "join"; name: string; color: number }
  | { type: "settings"; settings: Partial<Settings> }
  | { type: "start" }
  | { type: "clue"; card: number; clue: string }
  | { type: "play"; cards: number[] }
  | { type: "vote"; card: number }
  | { type: "skip"; round: number; phase: Phase }
  | { type: "give"; to: string; round: number }
  | { type: "next"; round: number }
  | { type: "leave" }
  | { type: "kick"; id: string }
  | { type: "takeover" }
  | { type: "again" };

export interface PlayerView {
  id: string;
  name: string;
  color: number;
  score: number;
  sips: number;
  away: boolean;
  /** Takes part in the current round. */
  seated: boolean;
  /** Has nothing left to do in this step. */
  done: boolean;
}

export interface TableView {
  card: number;
  mine: boolean;
  /** Only filled in once the round is revealed. */
  owner?: string;
  voters?: string[];
}

export interface GameView {
  id: string;
  v: number;
  phase: Phase;
  hostId: string;
  hostAway: boolean;
  settings: Settings;
  players: PlayerView[];
  round: number;
  tellerId: string | null;
  clue: string;
  table: TableView[];
  result: RoundResult | null;
  /** Milliseconds left on the clock, counted by the server. */
  left: number | null;
  /** Null for somebody who opened the link but has not joined. */
  you: { id: string; hand: number[]; played: number[]; vote: number | null; cardsToPlay: number } | null;
}
