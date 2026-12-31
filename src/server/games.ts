import { createHash, randomInt } from "node:crypto";
import { GameError, act, createGame, tick, type Ctx } from "@/game/engine";
import type { Action, Game, GameView } from "@/game/types";
import { viewFor } from "@/game/view";
import { store as defaultStore, type Store, type Stored } from "./store";

export class NotFound extends Error {}
class Busy extends GameError {}

/** No vowels, so an id never spells a word. */
const LETTERS = "BCDFGHJKLMNPQRSTVWXZ";
const ID = new RegExp(`^[${LETTERS}]{4}$`);
const SEEN_EVERY = 20_000;
const KEEP_FOR = 3 * 24 * 60 * 60 * 1000;
/** Several players poll the same game: let them share one read. */
const SHARE_READ = 500;

const context = (): Ctx => ({ now: Date.now(), random: () => randomInt(2 ** 32) / 2 ** 32 });
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/**
 * A player is whoever holds the secret in their browser. The public id is a
 * hash of it, so nothing that is sent to other players can be used to act.
 */
export function playerId(secret: string | null): string | null {
  if (!secret || !/^[\w-]{20,64}$/.test(secret)) return null;
  return createHash("sha256").update(secret).digest("hex").slice(0, 16);
}

export function gameService(store: Store = defaultStore) {
  const recent = new Map<string, { at: number; stored: Promise<Stored | null> }>();

  async function readShared(id: string) {
    const hit = recent.get(id);
    if (hit && Date.now() - hit.at < SHARE_READ) return hit.stored;
    if (recent.size > 500) recent.clear();
    const stored = store.read(id);
    recent.set(id, { at: Date.now(), stored });
    stored.catch(() => recent.delete(id));
    return stored;
  }

  /** Read, change, write. When somebody else was first: again, on their version. */
  async function changeNow(id: string, fn: (g: Game, ctx: Ctx) => void, tries: number): Promise<Game> {
    for (let attempt = 0; attempt < tries; attempt++) {
      const stored = await store.read(id);
      if (!stored) throw new NotFound();
      const game = structuredClone(stored.game);
      fn(game, context());
      const etag = await store.write(game, stored.etag);
      if (etag) {
        recent.set(id, { at: Date.now(), stored: Promise.resolve({ game, etag }) });
        return game;
      }
      await pause(40 * (attempt + 1) * (0.5 + Math.random()));
    }
    if (tries > 2) console.error(`gave up on a write after ${tries} tries`);
    throw new Busy("It is busy at the table. Try again.");
  }

  /** Moves that reach the same server wait in line, so they do not clash with each other. */
  const lines = new Map<string, Promise<unknown>>();
  function change(id: string, fn: (g: Game, ctx: Ctx) => void, tries = 10): Promise<Game> {
    const run = () => changeNow(id, fn, tries);
    const mine = (lines.get(id) ?? Promise.resolve()).then(run, run);
    lines.set(id, mine);
    const done = () => { if (lines.get(id) === mine) lines.delete(id); };
    mine.then(done, done);
    return mine;
  }

  function touch(g: Game, me: string, now: number) {
    const p = g.players.find((x) => x.id === me);
    if (p) p.lastSeen = now;
  }

  return {
    async create(me: string, name: string, color: number): Promise<GameView> {
      for (let attempt = 0; attempt < 20; attempt++) {
        const id = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join("");
        const ctx = context();
        const game = createGame(id, me, ctx);
        act(game, me, { type: "join", name, color }, ctx);
        if (await store.create(game)) return viewFor(game, me, ctx.now);
      }
      throw new GameError("No free game id was found. Try again.");
    },

    async view(rawId: string, me: string | null): Promise<GameView> {
      const id = normaliseId(rawId);
      const stored = await readShared(id);
      if (!stored) throw new NotFound();
      const now = Date.now();
      const player = stored.game.players.find((p) => p.id === me);
      const late = stored.game.deadline !== null && now >= stored.game.deadline;
      if (me && player && (late || now - player.lastSeen > SEEN_EVERY)) {
        try {
          const game = await change(id, (g, ctx) => {
            tick(g, ctx);
            touch(g, me, ctx.now);
          }, 2);
          return viewFor(game, me, now);
        } catch (e) {
          // Looking at the table must work, also when it is too busy to write down who is there.
          if (!(e instanceof Busy)) throw e;
        }
      }
      return viewFor(stored.game, me, now);
    },

    async act(rawId: string, me: string, action: Action): Promise<GameView> {
      const id = normaliseId(rawId);
      const game = await change(id, (g, ctx) => {
        tick(g, ctx);
        act(g, me, action, ctx);
        touch(g, me, ctx.now);
      });
      return viewFor(game, me, Date.now());
    },

    cleanUp: () => store.cleanUp(new Date(Date.now() - KEEP_FOR)),
  };
}

export function normaliseId(raw: string): string {
  const id = raw.trim().toUpperCase();
  if (!ID.test(id)) throw new NotFound();
  return id;
}

export const games = gameService();
