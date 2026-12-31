import {
  AWAY_AFTER, CARD_COUNT, MAX_CLUE, MAX_GIVE, MAX_NAME, MAX_PLAYERS, MIN_PLAYERS, TARGETS, TIMERS,
  type Action, type Gain, type Game, type Player, type RoundResult, type Sips,
} from "./types";

/** A move that is not allowed. The message is shown to the player as it is. */
export class GameError extends Error {}

export interface Ctx {
  now: number;
  /** 0 <= n < 1 */
  random: () => number;
}

const REVEAL_SECONDS = 45;

function shuffle<T>(list: T[], random: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export function createGame(id: string, hostId: string, ctx: Ctx): Game {
  return {
    id, v: 1, createdAt: ctx.now, phase: "lobby", hostId,
    settings: { target: 30, timer: 0, drinks: false },
    players: [], seats: [], round: 0, tellerId: null, nextTellerId: null, tellerCard: null, clue: "",
    deck: [], discard: [], table: [], votes: {}, result: null, deadline: null,
  };
}

/** With three players everybody but the storyteller plays two cards, from a hand of seven. */
export const cardsToPlay = (g: Game) => (g.seats.length === 3 ? 2 : 1);
const handSize = (g: Game) => (g.seats.length === 3 ? 7 : 6);

export const listeners = (g: Game) => g.seats.filter((id) => id !== g.tellerId);
export const cardsOf = (g: Game, id: string) => g.table.filter((t) => t.owner === id).map((t) => t.card);
export const isAway = (p: Player, now: number) => now - p.lastSeen > AWAY_AFTER;

const find = (g: Game, id: string) => g.players.find((p) => p.id === id);

function setPhase(g: Game, phase: Game["phase"], ctx: Ctx) {
  g.phase = phase;
  const timed = g.settings.timer > 0 && ["clue", "play", "vote", "reveal"].includes(phase);
  const seconds = phase === "reveal" ? REVEAL_SECONDS : g.settings.timer;
  g.deadline = timed ? ctx.now + seconds * 1000 : null;
}

function draw(g: Game, ctx: Ctx): number | undefined {
  if (!g.deck.length) {
    g.deck = shuffle(g.discard, ctx.random);
    g.discard = [];
  }
  return g.deck.pop();
}

/** Who tells next: the first player after the last storyteller, in seating order. */
function tellerAfter(g: Game, previous: string | null): string {
  const at = g.players.findIndex((p) => p.id === previous);
  return g.players[(at + 1) % g.players.length]!.id;
}

function beginRound(g: Game, tellerId: string, ctx: Ctx) {
  g.discard.push(...g.table.map((t) => t.card));
  g.table = [];
  g.votes = {};
  g.result = null;
  g.clue = "";
  g.tellerCard = null;
  g.nextTellerId = null;
  if (g.players.length < MIN_PLAYERS) {
    setPhase(g, "over", ctx);
    return;
  }
  g.round += 1;
  g.seats = g.players.map((p) => p.id);
  g.tellerId = tellerId;
  for (const p of g.players) {
    while (p.hand.length < handSize(g)) {
      const card = draw(g, ctx);
      if (card === undefined) break;
      p.hand.push(card);
    }
  }
  setPhase(g, "clue", ctx);
}

function playCards(g: Game, p: Player, cards: number[]) {
  p.hand = p.hand.filter((c) => !cards.includes(c));
  g.table.push(...cards.map((card) => ({ card, owner: p.id })));
}

function maybeStartVote(g: Game, ctx: Ctx) {
  if (listeners(g).some((id) => cardsOf(g, id).length === 0)) return;
  g.table = shuffle(g.table, ctx.random);
  setPhase(g, "vote", ctx);
}

function maybeReveal(g: Game, ctx: Ctx) {
  if (listeners(g).some((id) => g.votes[id] === undefined)) return;
  reveal(g, ctx);
}

export function scoreRound(g: Game): RoundResult {
  const voters = listeners(g).filter((id) => g.votes[id] !== undefined);
  const found = voters.filter((id) => g.votes[id] === g.tellerCard);
  const outcome = found.length === 0 ? "none" : found.length === voters.length ? "all" : "some";
  const gains: Record<string, Gain> = {};
  for (const id of g.seats) {
    const own = cardsOf(g, id);
    const isTeller = id === g.tellerId;
    // Too easy or too hard: the storyteller gets nothing, everybody who voted gets two.
    const story =
      outcome === "some" ? (isTeller || found.includes(id) ? 3 : 0)
      : !isTeller && voters.includes(id) ? 2 : 0;
    const decoy = isTeller ? 0 : voters.filter((v) => own.includes(g.votes[v]!)).length;
    gains[id] = { story, decoy };
  }
  return { outcome, gains };
}

/** Who drinks: a storyteller who was too clear or too vague, otherwise whoever fell for a bluff. */
export function pourRound(g: Game, r: RoundResult): Record<string, Sips> {
  return Object.fromEntries(g.seats.map((id) => {
    const missed = g.votes[id] !== undefined && g.votes[id] !== g.tellerCard;
    const drink = r.outcome === "some" ? (id !== g.tellerId && missed ? 1 : 0) : id === g.tellerId ? 2 : 0;
    return [id, { drink, give: Math.min(MAX_GIVE, r.gains[id]?.decoy ?? 0), to: [] }];
  }));
}

function reveal(g: Game, ctx: Ctx) {
  g.result = scoreRound(g);
  if (g.settings.drinks) {
    g.result.sips = pourRound(g, g.result);
    for (const p of g.players) p.sips = (p.sips ?? 0) + (g.result.sips[p.id]?.drink ?? 0);
  }
  for (const p of g.players) {
    const gain = g.result.gains[p.id];
    if (gain) p.score += gain.story + gain.decoy;
  }
  setPhase(g, "reveal", ctx);
}

function afterReveal(g: Game, ctx: Ctx) {
  if (g.players.some((p) => p.score >= g.settings.target)) setPhase(g, "over", ctx);
  else beginRound(g, g.nextTellerId ?? tellerAfter(g, g.tellerId), ctx);
}

/** Go on without the people we are waiting for. */
function goOn(g: Game, ctx: Ctx) {
  if (g.phase === "clue") {
    beginRound(g, tellerAfter(g, g.tellerId), ctx);
  } else if (g.phase === "play") {
    for (const id of listeners(g)) {
      const p = find(g, id);
      if (p && cardsOf(g, id).length === 0) {
        playCards(g, p, shuffle(p.hand, ctx.random).slice(0, cardsToPlay(g)));
      }
    }
    maybeStartVote(g, ctx);
  } else if (g.phase === "vote") {
    reveal(g, ctx);
  } else if (g.phase === "reveal") {
    afterReveal(g, ctx);
  }
}

function removePlayer(g: Game, id: string, ctx: Ctx) {
  const p = find(g, id);
  if (!p) return;
  const running = g.phase !== "lobby" && g.phase !== "over";
  const nextTeller = g.players.length > 1 ? tellerAfter(g, id) : null;
  const wasTeller = g.tellerId === id;
  g.players = g.players.filter((x) => x.id !== id);
  g.discard.push(...p.hand);
  if (g.hostId === id && g.players.length) {
    g.hostId = (g.players.find((x) => !isAway(x, ctx.now)) ?? g.players[0]!).id;
  }
  if (!running) return;

  if (g.players.length < MIN_PLAYERS) {
    setPhase(g, "over", ctx);
    return;
  }
  // Their cards stay on the table once the vote is open: others may have picked them.
  if (g.phase === "play") {
    g.discard.push(...cardsOf(g, id));
    g.table = g.table.filter((t) => t.owner !== id);
  }
  if (g.phase === "reveal") {
    // The revealed round stays as it is. The turn still passes to the seat after theirs.
    if (wasTeller || g.nextTellerId === id) g.nextTellerId = nextTeller;
    return;
  }
  const wasSeated = g.seats.includes(id);
  g.seats = g.seats.filter((s) => s !== id);
  delete g.votes[id];
  if (wasTeller && nextTeller) beginRound(g, nextTeller, ctx);
  else if (wasSeated && g.phase === "play") maybeStartVote(g, ctx);
  else if (wasSeated && g.phase === "vote") maybeReveal(g, ctx);
}

/** Move on when the clock ran out. Says whether anything changed. */
export function tick(g: Game, ctx: Ctx): boolean {
  if (g.deadline === null || ctx.now < g.deadline) return false;
  goOn(g, ctx);
  g.v += 1;
  return true;
}

export const cleanText = (s: unknown, max: number) =>
  String(s ?? "").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim().slice(0, max).trim();

/** Apply a move to the game in place. Throws GameError when the move is not allowed. */
export function act(g: Game, me: string, a: Action, ctx: Ctx): void {
  const p = find(g, me);
  if (a.type === "join") {
    join(g, me, a, ctx);
    g.v += 1;
    return;
  }
  if (!p) throw new GameError("You are not in this game.");
  const mustHost = () => {
    if (g.hostId !== me) throw new GameError("Only the game master can do that.");
  };
  const mustPhase = (phase: Game["phase"]) => {
    if (g.phase !== phase) throw new GameError("Too late, the game has moved on.");
  };

  switch (a.type) {
    case "settings": {
      mustHost();
      mustPhase("lobby");
      const { target, timer, drinks } = a.settings ?? {};
      if (typeof drinks === "boolean") g.settings.drinks = drinks;
      if (target !== undefined && (TARGETS as readonly number[]).includes(target)) g.settings.target = target;
      if (timer !== undefined && (TIMERS as readonly number[]).includes(timer)) g.settings.timer = timer;
      break;
    }
    case "start": {
      mustHost();
      mustPhase("lobby");
      if (g.players.length < MIN_PLAYERS) throw new GameError(`You need at least ${MIN_PLAYERS} players.`);
      g.players = shuffle(g.players, ctx.random).map((x) => ({ ...x, score: 0, sips: 0, hand: [] }));
      g.deck = shuffle(Array.from({ length: CARD_COUNT }, (_, i) => i + 1), ctx.random);
      g.discard = [];
      g.table = [];
      g.round = 0;
      beginRound(g, g.players[0]!.id, ctx);
      break;
    }
    case "clue": {
      mustPhase("clue");
      if (g.tellerId !== me) throw new GameError("It is not your turn to tell.");
      const clue = cleanText(a.clue, MAX_CLUE);
      if (!clue) throw new GameError("Give your card a clue first.");
      if (!p.hand.includes(a.card)) throw new GameError("That card is not in your hand.");
      g.clue = clue;
      g.tellerCard = a.card;
      playCards(g, p, [a.card]);
      setPhase(g, "play", ctx);
      break;
    }
    case "play": {
      mustPhase("play");
      if (!listeners(g).includes(me)) throw new GameError("You are not playing a card this round.");
      if (cardsOf(g, me).length) throw new GameError("You already played.");
      const cards = Array.isArray(a.cards) ? [...new Set(a.cards)] : [];
      const need = cardsToPlay(g);
      if (cards.length !== need) throw new GameError(need === 1 ? "Pick one card." : `Pick ${need} cards.`);
      if (cards.some((c) => !p.hand.includes(c))) throw new GameError("That card is not in your hand.");
      playCards(g, p, cards);
      maybeStartVote(g, ctx);
      break;
    }
    case "vote": {
      mustPhase("vote");
      if (!listeners(g).includes(me)) throw new GameError("You are not voting this round.");
      if (g.votes[me] !== undefined) throw new GameError("You already voted.");
      const pick = g.table.find((t) => t.card === a.card);
      if (!pick) throw new GameError("That card is not on the table.");
      if (pick.owner === me) throw new GameError("You cannot vote for your own card.");
      g.votes[me] = a.card;
      maybeReveal(g, ctx);
      break;
    }
    case "skip":
      mustHost();
      // Sent with what the game master saw, so a late press never skips the next step.
      if (a.round !== g.round || a.phase !== g.phase || !["clue", "play", "vote"].includes(g.phase)) {
        throw new GameError("Too late, the game has moved on.");
      }
      goOn(g, ctx);
      break;
    case "give": {
      mustPhase("reveal");
      const mine = g.result?.sips?.[me];
      const other = find(g, a.to);
      if (a.round !== g.round || !mine || mine.to.length >= mine.give) throw new GameError("You have no sips to hand out.");
      if (!other || other.id === me) throw new GameError("Pick somebody else at the table.");
      mine.to.push(other.id);
      other.sips = (other.sips ?? 0) + 1;
      break;
    }
    case "next":
      mustHost();
      mustPhase("reveal");
      if (a.round !== g.round) throw new GameError("Too late, the game has moved on.");
      afterReveal(g, ctx);
      break;
    case "leave":
      removePlayer(g, me, ctx);
      break;
    case "kick":
      mustHost();
      if (a.id === me) throw new GameError("Leave the game instead.");
      removePlayer(g, a.id, ctx);
      break;
    case "takeover": {
      const host = find(g, g.hostId);
      if (host && !isAway(host, ctx.now)) throw new GameError("The game master is still here.");
      g.hostId = me;
      break;
    }
    case "again":
      mustHost();
      mustPhase("over");
      Object.assign(g, {
        seats: [], round: 0, tellerId: null, nextTellerId: null, tellerCard: null, clue: "",
        deck: [], discard: [], table: [], votes: {}, result: null,
      });
      for (const x of g.players) Object.assign(x, { score: 0, sips: 0, hand: [] });
      setPhase(g, "lobby", ctx);
      break;
    default:
      throw new GameError("Unknown move.");
  }
  g.v += 1;
}

function join(g: Game, me: string, a: { name: string; color: number }, ctx: Ctx) {
  if (find(g, me)) throw new GameError("You are already in this game.");
  if (g.phase === "over") throw new GameError("This game has ended.");
  if (g.players.length >= MAX_PLAYERS) throw new GameError(`This game is full: ${MAX_PLAYERS} players.`);
  const name = cleanText(a.name, MAX_NAME);
  if (!name) throw new GameError("Fill in your name first.");
  if (g.players.some((x) => x.name.toLowerCase() === name.toLowerCase())) {
    throw new GameError(`There is already a ${name} in this game. Pick another name.`);
  }
  const taken = new Set(g.players.map((x) => x.color));
  const wish = Number.isInteger(a.color) && a.color >= 0 && a.color < MAX_PLAYERS ? a.color : 0;
  let color = wish;
  while (taken.has(color)) color = (color + 1) % MAX_PLAYERS;
  // Late arrivals start level with whoever is last.
  const score = g.phase === "lobby" ? 0 : Math.min(...g.players.map((x) => x.score));
  g.players.push({ id: me, name, color, score, sips: 0, hand: [], lastSeen: ctx.now });
}
