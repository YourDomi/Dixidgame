import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { BlobError, BlobPreconditionFailedError, del, get, list, put } from "@vercel/blob";
import type { Game } from "@/game/types";

export interface Stored {
  game: Game;
  etag: string;
}

/** One JSON document per game. Writes only succeed on the version that was read. */
export interface Store {
  read(id: string): Promise<Stored | null>;
  /** False when the id is already in use. */
  create(game: Game): Promise<boolean>;
  /** The new etag, or null when somebody else wrote first. */
  write(game: Game, etag: string): Promise<string | null>;
  cleanUp(before: Date): Promise<number>;
}

const PREFIX = "games/";
const pathOf = (id: string) => `${PREFIX}${id}.json`;

/**
 * A response that was compressed on the way has a weak ETag (`W/"..."`), which
 * never matches on a write: from then on nobody could make a move.
 */
export const strongEtag = (etag: string) => etag.replace(/^W\//, "");

const blobStore: Store = {
  async read(id) {
    const res = await get(pathOf(id), { access: "private", useCache: false, headers: { "accept-encoding": "identity" } });
    if (!res || res.statusCode !== 200) return null;
    return { game: (await new Response(res.stream).json()) as Game, etag: strongEtag(res.blob.etag) };
  },
  async create(game) {
    try {
      await put(pathOf(game.id), JSON.stringify(game), {
        access: "private", addRandomSuffix: false, allowOverwrite: false, contentType: "application/json",
      });
      return true;
    } catch (e) {
      if (e instanceof BlobPreconditionFailedError) return false;
      if (e instanceof BlobError && /already exists/i.test(e.message)) return false;
      throw e;
    }
  },
  async write(game, etag) {
    try {
      const res = await put(pathOf(game.id), JSON.stringify(game), {
        access: "private", addRandomSuffix: false, allowOverwrite: true, ifMatch: etag, contentType: "application/json",
      });
      return res.etag;
    } catch (e) {
      if (e instanceof BlobPreconditionFailedError) return null;
      throw e;
    }
  },
  async cleanUp(before) {
    const { blobs } = await list({ prefix: PREFIX, limit: 1000 });
    const old = blobs.filter((b) => b.uploadedAt < before).map((b) => b.pathname);
    if (old.length) await del(old);
    return old.length;
  },
};

/** For `npm run dev` and `npm start` on your own computer. One process only. */
export function fileStore(dir: string): Store {
  const file = (id: string) => path.join(dir, `${id}.json`);
  const tag = (body: string) => createHash("sha1").update(body).digest("hex");
  let queue: Promise<unknown> = Promise.resolve();
  const oneByOne = <T>(fn: () => Promise<T>): Promise<T> => {
    const next = queue.then(fn, fn);
    queue = next.catch(() => {});
    return next;
  };
  const body = (id: string) => readFile(file(id), "utf8").catch(() => null);
  const save = async (id: string, text: string) => {
    await mkdir(dir, { recursive: true });
    const temp = `${file(id)}.${randomUUID()}`;
    await writeFile(temp, text);
    await rename(temp, file(id));
  };
  return {
    async read(id) {
      const text = await body(id);
      return text === null ? null : { game: JSON.parse(text) as Game, etag: tag(text) };
    },
    create: (game) =>
      oneByOne(async () => {
        if ((await body(game.id)) !== null) return false;
        await save(game.id, JSON.stringify(game));
        return true;
      }),
    write: (game, etag) =>
      oneByOne(async () => {
        const current = await body(game.id);
        if (current === null || tag(current) !== etag) return null;
        const text = JSON.stringify(game);
        await save(game.id, text);
        return tag(text);
      }),
    async cleanUp(before) {
      let count = 0;
      for (const name of await readdir(dir).catch(() => [] as string[])) {
        const full = path.join(dir, name);
        const info = await stat(full).catch(() => null);
        if (info && info.mtime < before) {
          await rm(full, { force: true });
          count += 1;
        }
      }
      return count;
    },
  };
}

const hasBlob = Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
if (process.env.VERCEL && !hasBlob && process.env.NEXT_PHASE !== "phase-production-build") {
  console.error("No Blob store is connected to this project, so games cannot be saved.");
}

export const store: Store = hasBlob ? blobStore : fileStore(path.join(process.cwd(), ".data"));
