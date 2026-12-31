import { describe, expect, it } from "vitest";
import { act, cardsOf, createGame, listeners, tick, type Ctx } from "@/game/engine";
import { CARD_COUNT, type Game } from "@/game/types";
import { viewFor } from "@/game/view";

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function setup(n: number, settings: Partial<Game["settings"]> = {}, seed = 1) {
  const ctx: Ctx = { now: 1_000_000, random: rng(seed) };
  const g = createGame("TEST", "p0", ctx);
  for (let i = 0; i < n; i++) act(g, `p${i}`, { type: "join", name: `Player ${i}`, color: i }, ctx);
  act(g, "p0", { type: "settings", settings }, ctx);
  return { g, ctx };
}

function started(n: number, settings = {}, seed = 1) {
  const s = setup(n, settings, seed);
  act(s.g, "p0", { type: "start" }, s.ctx);
  return s;
}

const hand = (g: Game, id: string) => g.players.find((p) => p.id === id)!.hand;
const score = (g: Game, id: string) => g.players.find((p) => p.id === id)!.score;

function tell(g: Game, ctx: Ctx) {
  act(g, g.tellerId!, { type: "clue", card: hand(g, g.tellerId!)[0]!, clue: "a quiet storm" }, ctx);
}
function playAll(g: Game, ctx: Ctx) {
  for (const id of listeners(g)) act(g, id, { type: "play", cards: hand(g, id).slice(0, g.seats.length === 3 ? 2 : 1) }, ctx);
}
function toVote(g: Game, ctx: Ctx) {
  tell(g, ctx);
  playAll(g, ctx);
}
function allCards(g: Game) {
  return [...g.deck, ...g.discard, ...g.table.map((t) => t.card), ...g.players.flatMap((p) => p.hand)];
}

describe("lobby", () => {
  it("only lets the game master start, and only with three players", () => {
    const { g, ctx } = setup(2);
    expect(() => act(g, "p0", { type: "start" }, ctx)).toThrow("at least 3");
    act(g, "p2", { type: "join", name: "Late", color: 0 }, ctx);
    expect(() => act(g, "p1", { type: "start" }, ctx)).toThrow("game master");
    act(g, "p0", { type: "start" }, ctx);
    expect(g.phase).toBe("clue");
  });

  it("refuses a ninth player, a double name and an empty name, and never repeats a colour", () => {
    const { g, ctx } = setup(7);
    expect(() => act(g, "x", { type: "join", name: " player 3 ", color: 0 }, ctx)).toThrow("already a");
    expect(() => act(g, "x", { type: "join", name: " \u200b ", color: 0 }, ctx)).toThrow("name");
    act(g, "x", { type: "join", name: "Eight", color: 3 }, ctx);
    expect(new Set(g.players.map((p) => p.color)).size).toBe(8);
    expect(() => act(g, "y", { type: "join", name: "Nine", color: 0 }, ctx)).toThrow("full");
  });

  it("ignores settings that do not exist", () => {
    const { g, ctx } = setup(3);
    act(g, "p0", { type: "settings", settings: { target: 1, timer: 7 } }, ctx);
    expect(g.settings).toEqual({ target: 30, timer: 0, drinks: false });
  });

  it("does not let strangers move", () => {
    const { g, ctx } = setup(3);
    expect(() => act(g, "stranger", { type: "start" }, ctx)).toThrow("not in this game");
  });
});

describe("a round", () => {
  it.each([[3, 7, 5], [4, 6, 4], [8, 6, 8]])("with %i players deals %i cards and puts %i on the table", (n, cards, table) => {
    const { g, ctx } = started(n);
    expect(g.players.every((p) => p.hand.length === cards)).toBe(true);
    toVote(g, ctx);
    expect(g.phase).toBe("vote");
    expect(g.table).toHaveLength(table);
  });

  it("gives storyteller and finders 3, and 1 for each vote on your card", () => {
    const { g, ctx } = started(5);
    toVote(g, ctx);
    const [a, b, c, d] = listeners(g) as [string, string, string, string];
    act(g, a, { type: "vote", card: g.tellerCard! }, ctx);
    act(g, b, { type: "vote", card: cardsOf(g, a)[0]! }, ctx);
    act(g, c, { type: "vote", card: cardsOf(g, a)[0]! }, ctx);
    expect(g.phase).toBe("vote");
    act(g, d, { type: "vote", card: cardsOf(g, b)[0]! }, ctx);
    expect(g.phase).toBe("reveal");
    expect([g.tellerId!, a, b, c, d].map((id) => score(g, id))).toEqual([3, 5, 1, 0, 0]);
  });

  it("gives the storyteller nothing when everybody finds the card", () => {
    const { g, ctx } = started(4);
    toVote(g, ctx);
    for (const id of listeners(g)) act(g, id, { type: "vote", card: g.tellerCard! }, ctx);
    expect(score(g, g.tellerId!)).toBe(0);
    expect(listeners(g).map((id) => score(g, id))).toEqual([2, 2, 2]);
  });

  it("gives the storyteller nothing when nobody finds the card", () => {
    const { g, ctx } = started(4);
    toVote(g, ctx);
    const [a, b, c] = listeners(g) as [string, string, string];
    act(g, a, { type: "vote", card: cardsOf(g, b)[0]! }, ctx);
    act(g, b, { type: "vote", card: cardsOf(g, a)[0]! }, ctx);
    act(g, c, { type: "vote", card: cardsOf(g, a)[0]! }, ctx);
    expect(score(g, g.tellerId!)).toBe(0);
    expect([a, b, c].map((id) => score(g, id))).toEqual([4, 3, 2]);
  });

  it("refuses moves that break the rules", () => {
    const { g, ctx } = started(4);
    const [a, b] = listeners(g) as [string, string];
    expect(() => act(g, a, { type: "clue", card: hand(g, a)[0]!, clue: "x" }, ctx)).toThrow("not your turn");
    expect(() => act(g, g.tellerId!, { type: "clue", card: hand(g, a)[0]!, clue: "x" }, ctx)).toThrow("not in your hand");
    expect(() => act(g, g.tellerId!, { type: "clue", card: hand(g, g.tellerId!)[0]!, clue: "  " }, ctx)).toThrow("clue");
    tell(g, ctx);
    expect(() => act(g, a, { type: "play", cards: [hand(g, b)[0]!] }, ctx)).toThrow("not in your hand");
    expect(() => act(g, a, { type: "play", cards: hand(g, a).slice(0, 2) }, ctx)).toThrow("one card");
    playAll(g, ctx);
    expect(() => act(g, a, { type: "vote", card: cardsOf(g, a)[0]! }, ctx)).toThrow("own card");
    expect(() => act(g, g.tellerId!, { type: "vote", card: cardsOf(g, a)[0]! }, ctx)).toThrow("not voting");
    act(g, a, { type: "vote", card: g.tellerCard! }, ctx);
    expect(() => act(g, a, { type: "vote", card: g.tellerCard! }, ctx)).toThrow("already voted");
    expect(() => act(g, "p0", { type: "next", round: 1 }, ctx)).toThrow("moved on");
  });
});

describe("the drinking game", () => {
  function voted(pick: (g: Game, id: string, others: string[]) => number, drinks = true) {
    const s = started(5, { drinks });
    toVote(s.g, s.ctx);
    const ids = listeners(s.g);
    for (const id of ids) act(s.g, id, { type: "vote", card: pick(s.g, id, ids.filter((x) => x !== id)) }, s.ctx);
    return s;
  }

  it("makes everybody drink who fell for a bluff, and lets the bluffer hand out sips", () => {
    // The first listener finds it, the others all fall for the card of the first.
    const { g, ctx } = voted((g, id, others) => (id === listeners(g)[0] ? g.tellerCard! : cardsOf(g, others[0]!)[0]!));
    const [a, b, c, d] = listeners(g) as [string, string, string, string];
    const sips = g.result!.sips!;
    expect([g.tellerId!, a, b, c, d].map((id) => sips[id]!.drink)).toEqual([0, 0, 1, 1, 1]);
    expect(sips[a]!.give).toBe(3);
    expect(() => act(g, a, { type: "give", to: a, round: 1 }, ctx)).toThrow("somebody else");
    expect(() => act(g, b, { type: "give", to: a, round: 1 }, ctx)).toThrow("no sips");
    act(g, a, { type: "give", to: b, round: 1 }, ctx);
    act(g, a, { type: "give", to: b, round: 1 }, ctx);
    act(g, a, { type: "give", to: g.tellerId!, round: 1 }, ctx);
    expect(() => act(g, a, { type: "give", to: b, round: 1 }, ctx)).toThrow("no sips");
    expect(viewFor(g, a, ctx.now).players.find((p) => p.id === b)!.sips).toBe(3);
  });

  it("makes only the storyteller drink when the clue was too clear", () => {
    const { g } = voted((g) => g.tellerCard!);
    expect(g.seats.map((id) => g.result!.sips![id]!.drink).reduce((x, y) => x + y)).toBe(2);
    expect(g.result!.sips![g.tellerId!]!.drink).toBe(2);
  });

  it("pours nothing in a normal game", () => {
    const { g, ctx } = voted((g) => g.tellerCard!, false);
    expect(g.result!.sips).toBeUndefined();
    expect(() => act(g, g.tellerId!, { type: "give", to: g.seats[0]!, round: 1 }, ctx)).toThrow("no sips");
  });
});

describe("whole games", () => {
  it.each([3, 4, 5, 6, 7, 8])("plays to the end with %i players and never loses or doubles a card", (n) => {
    const { g, ctx } = started(n, { target: 45 }, n);
    const tellers: string[] = [];
    let rounds = 0;
    while (g.phase !== "over") {
      expect(rounds++).toBeLessThan(200);
      tellers.push(g.tellerId!);
      toVote(g, ctx);
      for (const id of listeners(g)) {
        const options = g.table.filter((t) => t.owner !== id);
        act(g, id, { type: "vote", card: options[Math.floor(ctx.random() * options.length)]!.card }, ctx);
      }
      const cards = allCards(g);
      expect(cards).toHaveLength(CARD_COUNT);
      expect(new Set(cards).size).toBe(CARD_COUNT);
      act(g, "p0", { type: "next", round: g.round }, ctx);
    }
    expect(Math.max(...g.players.map((p) => p.score))).toBeGreaterThanOrEqual(45);
    expect(new Set(tellers.slice(0, n)).size).toBe(n);
    act(g, "p0", { type: "again" }, ctx);
    expect(g.phase).toBe("lobby");
    act(g, "p0", { type: "start" }, ctx);
    expect(g.players.every((p) => p.score === 0)).toBe(true);
    expect(new Set(allCards(g)).size).toBe(CARD_COUNT);
  });
});

describe("people who wander off", () => {
  it("passes the turn when the storyteller is skipped, and plays for slow players", () => {
    const { g, ctx } = started(4);
    const first = g.tellerId;
    act(g, "p0", { type: "skip", round: g.round, phase: "clue" }, ctx);
    expect(g.tellerId).not.toBe(first);
    tell(g, ctx);
    act(g, "p0", { type: "skip", round: g.round, phase: "play" }, ctx);
    expect(g.phase).toBe("vote");
    expect(g.table).toHaveLength(4);
    act(g, listeners(g)[0]!, { type: "vote", card: g.tellerCard! }, ctx);
    act(g, "p0", { type: "skip", round: g.round, phase: "vote" }, ctx);
    // One vote, and it was right: everybody who voted found it.
    expect(g.result!.outcome).toBe("all");
    expect(listeners(g).map((id) => score(g, id))).toEqual([2, 0, 0]);
    expect(() => act(g, "p0", { type: "skip", round: g.round, phase: "vote" }, ctx)).toThrow("moved on");
  });

  it("moves on by itself when the clock runs out", () => {
    const { g, ctx } = started(4, { timer: 60 });
    tell(g, ctx);
    expect(tick(g, ctx)).toBe(false);
    ctx.now += 60_000;
    expect(tick(g, ctx)).toBe(true);
    expect(g.phase).toBe("vote");
  });

  it.each(["clue", "play", "vote", "reveal"])("survives the storyteller leaving during %s", (phase) => {
    const { g, ctx } = started(5);
    if (phase !== "clue") tell(g, ctx);
    if (phase === "vote" || phase === "reveal") playAll(g, ctx);
    if (phase === "reveal") for (const id of listeners(g)) act(g, id, { type: "vote", card: g.tellerCard! }, ctx);
    expect(g.phase).toBe(phase);
    const at = g.players.findIndex((p) => p.id === g.tellerId);
    const next = g.players[(at + 1) % 5]!.id;
    act(g, g.tellerId!, { type: "leave" }, ctx);
    if (phase === "reveal") act(g, g.hostId, { type: "next", round: g.round }, ctx);
    expect(g.phase).toBe("clue");
    expect(g.tellerId).toBe(next);
    expect(new Set(allCards(g)).size).toBe(CARD_COUNT);
    expect(allCards(g)).toHaveLength(CARD_COUNT);
  });

  it("does not keep waiting for a player who left", () => {
    const { g, ctx } = started(5);
    tell(g, ctx);
    const slow = listeners(g).at(-1)!;
    for (const id of listeners(g)) if (id !== slow) act(g, id, { type: "play", cards: [hand(g, id)[0]!] }, ctx);
    act(g, slow, { type: "leave" }, ctx);
    expect(g.phase).toBe("vote");
    const [a, b, gone] = listeners(g) as [string, string, string];
    act(g, a, { type: "vote", card: g.tellerCard! }, ctx);
    act(g, b, { type: "vote", card: cardsOf(g, gone)[0]! }, ctx);
    act(g, gone, { type: "leave" }, ctx);
    expect(g.phase).toBe("reveal");
  });

  it("ends the game when fewer than three are left", () => {
    const { g, ctx } = started(3);
    act(g, "p2", { type: "leave" }, ctx);
    expect(g.phase).toBe("over");
  });

  it("hands over the game master role, but only when they are away", () => {
    const { g, ctx } = started(4);
    expect(() => act(g, "p1", { type: "takeover" }, ctx)).toThrow("still here");
    ctx.now += 61_000;
    act(g, "p1", { type: "takeover" }, ctx);
    expect(g.hostId).toBe("p1");
    act(g, "p1", { type: "kick", id: "p0" }, ctx);
    expect(g.players).toHaveLength(3);
  });

  it("lets somebody join halfway, from the next round and level with the last", () => {
    const { g, ctx } = started(4);
    tell(g, ctx);
    act(g, "late", { type: "join", name: "Late", color: 0 }, ctx);
    playAll(g, ctx);
    expect(g.phase).toBe("vote");
    for (const id of listeners(g)) act(g, id, { type: "vote", card: g.tellerCard! }, ctx);
    act(g, "p0", { type: "next", round: g.round }, ctx);
    expect(g.seats).toContain("late");
    expect(hand(g, "late")).toHaveLength(6);
  });
});

describe("what a browser gets to see", () => {
  it("never shows whose card is whose before the reveal", () => {
    const { g, ctx } = started(5);
    toVote(g, ctx);
    const [a, b] = listeners(g) as [string, string];
    act(g, b, { type: "vote", card: g.tellerCard! }, ctx);
    const v = viewFor(g, a, ctx.now);
    expect(v.table).toHaveLength(5);
    expect(v.table.every((t) => Object.keys(t).sort().join() === "card,mine")).toBe(true);
    expect(JSON.stringify(v)).not.toMatch(/tellerCard|votes|deck|"owner"/);
    expect(v.you!.hand).toEqual(hand(g, a));
  });

  it("shows nothing on the table while cards are still being played", () => {
    const { g, ctx } = started(5);
    tell(g, ctx);
    expect(viewFor(g, g.tellerId, ctx.now).table).toEqual([]);
  });

  it("shows a visitor who is playing, but no cards and no clue", () => {
    const { g, ctx } = started(4);
    toVote(g, ctx);
    const v = viewFor(g, "visitor", ctx.now);
    expect(v.you).toBeNull();
    expect(v.table).toEqual([]);
    expect(v.clue).toBe("");
    expect(v.players).toHaveLength(4);
  });
});
