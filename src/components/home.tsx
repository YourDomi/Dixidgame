"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import type { GameView } from "@/game/types";
import { api, loadUser, saveUser } from "@/lib/client";
import { SITE } from "@/lib/site";
import { CardImage, Rules, WhoFields } from "./bits";
import { Backdrop } from "./scenery";

const FAN = [40, 5, 1, 38, 24];

export function Home() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [color, setColor] = useState(0);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const user = loadUser();
    setName(user.name);
    setColor(user.color);
  }, []);

  async function go(e: FormEvent, open: () => Promise<GameView>) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Fill in your name first.");
      return;
    }
    saveUser({ ...loadUser(), name: name.trim(), color });
    setBusy(true);
    setError(null);
    try {
      router.push(`/g/${(await open()).id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  }

  return (
    <>
    <Backdrop phase="lobby" />
    <main className="home">
      <header className="hero">
        <div className="fan" aria-hidden="true">
          {FAN.map((card) => <div key={card} className="card"><CardImage card={card} /></div>)}
        </div>
        <h1>{SITE}</h1>
        <p className="lead">Give your card a clue. Clear enough for some of your friends, not for all of them.</p>
      </header>

      <section className="start" aria-label="Start or join">
        <WhoFields name={name} color={color} onName={setName} onColor={setColor} />
        <div className="ways">
          <form onSubmit={(e) => go(e, () => api("", { name, color }))}>
            <h2>New game</h2>
            <p>You are the game master: you invite the others and start the game.</p>
            <button className="button" disabled={busy}>Start a new game</button>
          </form>
          <form
            onSubmit={(e) => go(e, async () => {
              const id = code.trim().toUpperCase();
              const seen = await api(`/${encodeURIComponent(id)}`);
              return seen.you ? seen : api(`/${id}`, { type: "join", name, color });
            })}
          >
            <h2>Join a game</h2>
            <label htmlFor="code">Game id, four letters</label>
            <div className="row">
              <input
                id="code" className="code" value={code} maxLength={4} required autoComplete="off" autoCapitalize="characters" spellCheck={false}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))}
              />
              <button className="button" disabled={busy || code.length !== 4}>Join</button>
            </div>
          </form>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
      </section>

      <section className="paper how">
        <h2>How it goes</h2>
        <Rules />
        <p className="small">3 to 8 players, about half an hour. Everybody plays on their own phone or computer, in one room or on a call. The game master can also turn it into a drinking game.</p>
      </section>
    </main>
    </>
  );
}
