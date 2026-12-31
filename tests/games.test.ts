import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { NotFound, gameService, playerId } from "@/server/games";
import { fileStore, strongEtag } from "@/server/store";

const service = () => gameService(fileStore(mkdtempSync(path.join(tmpdir(), "halftale-"))));
const id = (n: number) => playerId(`secret-secret-secret-${n}`)!;

describe("the game service", () => {
  it("creates, joins and starts a game", async () => {
    const s = service();
    const game = await s.create(id(0), "Ada", 0);
    expect(game.id).toMatch(/^[A-Z]{4}$/);
    await s.act(game.id.toLowerCase(), id(1), { type: "join", name: "Bo", color: 1 });
    await s.act(game.id, id(2), { type: "join", name: "Cy", color: 2 });
    const view = await s.act(game.id, id(0), { type: "start" });
    expect(view.phase).toBe("clue");
    expect((await s.view(game.id, id(1))).you!.hand).toHaveLength(7);
  });

  it("keeps every move when seven people act at the same moment", async () => {
    const s = service();
    const game = await s.create(id(0), "Player 0", 0);
    const all = [1, 2, 3, 4, 5, 6, 7];
    await Promise.all(all.map((n) => s.act(game.id, id(n), { type: "join", name: `Player ${n}`, color: n })));
    const start = await s.act(game.id, id(0), { type: "start" });
    expect(start.players).toHaveLength(8);
    const views = await Promise.all([0, ...all].map(async (n) => ({ n, view: await s.view(game.id, id(n)) })));
    const teller = views.find((v) => v.view.tellerId === id(v.n))!;
    await s.act(game.id, id(teller.n), { type: "clue", card: teller.view.you!.hand[0]!, clue: "home" });
    const others = views.filter((v) => v !== teller);
    await Promise.all(others.map((v) => s.act(game.id, id(v.n), { type: "play", cards: [v.view.you!.hand[0]!] })));
    const after = await s.view(game.id, id(0));
    expect(after.phase).toBe("vote");
    expect(after.table).toHaveLength(8);
  });

  it("still shows the table when who is there cannot be written down", async () => {
    const store = fileStore(mkdtempSync(path.join(tmpdir(), "halftale-")));
    const game = await gameService(store).create(id(0), "Ada", 0);
    const stored = (await store.read(game.id))!;
    stored.game.players[0]!.lastSeen = 0;
    await store.write(stored.game, stored.etag);
    const busy = gameService({ ...store, write: async () => null });
    expect((await busy.view(game.id, id(0))).phase).toBe("lobby");
    await expect(busy.act(game.id, id(1), { type: "join", name: "Bo", color: 1 })).rejects.toThrow("busy");
  });

  it("writes with the ETag of the document, not of its compressed copy", () => {
    expect(strongEtag('W/"abc"')).toBe('"abc"');
    expect(strongEtag('"abc"')).toBe('"abc"');
  });

  it("does not know games that are not there", async () => {
    const s = service();
    await expect(s.view("BCDF", id(0))).rejects.toBeInstanceOf(NotFound);
    await expect(s.view("../../etc", id(0))).rejects.toBeInstanceOf(NotFound);
  });

  it("only takes a real secret as a player", () => {
    expect(playerId(null)).toBeNull();
    expect(playerId("short")).toBeNull();
    expect(playerId("x".repeat(36))).toMatch(/^[0-9a-f]{16}$/);
  });
});
