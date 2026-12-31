"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Action, GameView } from "@/game/types";

export interface User {
  secret: string;
  name: string;
  color: number;
}

const KEY = "halftale.user";
let memory: User | null = null;

/** Who you are on this device. Made on the first visit, kept in the browser. */
export function loadUser(): User {
  if (memory) return memory;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as User | null;
    if (saved?.secret) return (memory = saved);
  } catch {}
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  const secret = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return saveUser({ secret, name: "", color: Math.floor(Math.random() * 8) });
}

export function saveUser(user: User): User {
  memory = user;
  try {
    localStorage.setItem(KEY, JSON.stringify(user));
  } catch {}
  return user;
}

const SEAT = "halftale.game";

/** The game you last sat down at, so the start page can bring you back to it. */
export function loadSeat(): string | null {
  try {
    return localStorage.getItem(SEAT);
  } catch {
    return null;
  }
}

export function keepSeat(id: string, seated: boolean) {
  try {
    if (seated) localStorage.setItem(SEAT, id);
    else if (localStorage.getItem(SEAT) === id) localStorage.removeItem(SEAT);
  } catch {}
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function api(path: string, body?: unknown): Promise<GameView> {
  let res: Response;
  try {
    res = await fetch(`/api/games${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: { "x-player": loadUser().secret, ...(body !== undefined && { "Content-Type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new ApiError("No connection. Check your internet.", 0);
  }
  const data = (await res.json().catch(() => null)) as (GameView & { error?: string }) | null;
  if (!res.ok || !data) throw new ApiError(data?.error ?? "Something went wrong. Try again.", res.status);
  return data;
}

const FAST = 1300;
const SLOW = 5000;

export function useGame(id: string) {
  const [view, setView] = useState<GameView | null>(null);
  /** When the clock of this step runs out, on the clock of this device. */
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [missing, setMissing] = useState(false);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const latest = useRef(0);
  const acting = useRef<Promise<unknown> | null>(null);

  const take = useCallback((next: GameView) => {
    // An answer that was overtaken by a newer one is old news.
    if (next.v < latest.current) return;
    latest.current = next.v;
    keepSeat(next.id, next.you !== null);
    setView(next);
    setEndsAt(next.left === null ? null : Date.now() + next.left);
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    let running = false;
    const poll = async () => {
      if (stopped || running || document.hidden) return;
      running = true;
      clearTimeout(timer);
      let wait = FAST;
      try {
        const next = await api(`/${id}`);
        if (stopped) return;
        take(next);
        setOffline(false);
        if (next.phase === "over" || !next.you) wait = SLOW;
      } catch (e) {
        if (stopped) return;
        if (e instanceof ApiError && e.status === 404) {
          keepSeat(id, false);
          setMissing(true);
          return;
        }
        setOffline(true);
        wait = SLOW / 2;
      } finally {
        running = false;
      }
      timer = setTimeout(poll, wait);
    };
    void poll();
    document.addEventListener("visibilitychange", poll);
    window.addEventListener("online", poll);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", poll);
      window.removeEventListener("online", poll);
    };
  }, [id, take]);

  const act = useCallback(async (action: Action): Promise<boolean> => {
    // A second press on the same button is dropped. Settings are quick to press in a row, so those wait in line.
    while (acting.current) {
      if (action.type !== "settings") return false;
      await acting.current;
    }
    let done = () => {};
    acting.current = new Promise<void>((resolve) => (done = resolve));
    setBusy(true);
    setError(null);
    try {
      take(await api(`/${id}`, action));
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
      return false;
    } finally {
      acting.current = null;
      setBusy(false);
      done();
    }
  }, [id, take]);

  return { view, endsAt, missing, offline, error, clearError: useCallback(() => setError(null), []), busy, act };
}
