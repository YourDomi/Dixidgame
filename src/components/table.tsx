"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import {
  MAX_CLUE, MAX_PLAYERS, MIN_PLAYERS, TARGETS, TIMERS, WATER_EVERY,
  type Action, type GameView, type PlayerView,
} from "@/game/types";
import { loadUser, saveUser, useGame } from "@/lib/client";
import { SITE } from "@/lib/site";
import { Boat, CardImage, Modal, Rules, SureButton, WhoFields, names } from "./bits";
import { Backdrop, Confetti, Crown, Glass, Island, Wave, usePreloadedScenes } from "./scenery";
import { Viewer } from "./viewer";

type Act = (a: Action) => Promise<boolean>;
interface Props {
  g: GameView;
  act: Act;
  busy: boolean;
}

const playerOf = (g: GameView, id: string | null | undefined) => g.players.find((p) => p.id === id);
const nameOf = (g: GameView, id: string | null | undefined) => playerOf(g, id)?.name ?? "Somebody who left";
const isHost = (g: GameView) => g.you?.id === g.hostId;
const isTeller = (g: GameView) => g.you?.id === g.tellerId;
const seated = (g: GameView) => playerOf(g, g.you?.id)?.seated ?? false;

function yourMove(g: GameView): boolean {
  const me = playerOf(g, g.you?.id);
  return Boolean(me?.seated && !me.done && ["clue", "play", "vote"].includes(g.phase));
}

export function Table({ id }: { id: string }) {
  const { view: g, endsAt, missing, offline, error, clearError, busy, act } = useGame(id);
  const [menu, setMenu] = useState(false);
  usePreloadedScenes();
  const phase = g?.you ? g.phase : "lobby";
  const move = g ? yourMove(g) : false;

  useEffect(() => {
    document.documentElement.dataset.phase = phase;
    return () => {
      delete document.documentElement.dataset.phase;
    };
  }, [phase]);

  // Every step starts at the top, where it says what to do.
  const step = g ? `${g.round}-${g.phase}` : "";
  useEffect(() => {
    // In braces: newer browsers return a promise here, which React would take for a clean-up.
    window.scrollTo(0, 0);
  }, [step]);

  useEffect(() => {
    document.title = move ? `Your turn · ${SITE}` : `Game ${id} · ${SITE}`;
  }, [move, id]);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(clearError, 5000);
    return () => clearTimeout(t);
  }, [error, clearError]);

  const scenery = <Backdrop phase={phase} />;
  if (missing) {
    return (
      <>{scenery}<main className="page narrow">
        <h1>No game {id}</h1>
        <p>There is no game with this id. Games are kept for three days. Check the four letters, or start a new one.</p>
        <Link className="button" href="/">Go to the start</Link>
      </main></>
    );
  }
  if (!g) {
    return <>{scenery}<main className="page narrow"><p role="status">{offline ? "No connection. Trying again…" : "Looking for the table…"}</p></main></>;
  }

  const props = { g, act, busy };
  return (
    <>
      {scenery}
      {offline && <p className="toast" role="status">No connection. Trying again…</p>}
      {error && <p className="toast bad" role="alert">{error}</p>}
      {!g.you ? <JoinForm {...props} /> : (
        <div className="table">
          <header className="bar">
            <Link href="/" className="wordmark">{SITE}</Link>
            <Invite id={g.id} />
            <button type="button" className="button quiet small" onClick={() => setMenu(true)}>Menu</button>
          </header>
          {g.phase !== "lobby" && <River g={g} />}
          {g.hostAway && !isHost(g) && (
            <p className="notice">
              <span>{nameOf(g, g.hostId)}, the game master, seems to be away.</span>
              <button type="button" className="button small" disabled={busy} onClick={() => act({ type: "takeover" })}>Take over</button>
            </p>
          )}
          <main className="felt" key={step}>
            {g.phase === "lobby" && <Lobby {...props} />}
            {["clue", "play", "vote"].includes(g.phase) && <Step {...props} endsAt={endsAt} />}
            {g.phase === "reveal" && <Reveal {...props} endsAt={endsAt} />}
            {g.phase === "over" && <Over {...props} />}
          </main>
          <Modal open={menu} onClose={() => setMenu(false)} label="Menu" className="sheet">
            <Menu {...props} onClose={() => setMenu(false)} />
          </Modal>
        </div>
      )}
    </>
  );
}

function JoinForm({ g, act, busy }: Props) {
  const taken = g.players.map((p) => p.color);
  const [name, setName] = useState("");
  const [color, setColor] = useState(0);
  const takenKey = taken.join();
  useEffect(() => {
    const user = loadUser();
    setName((n) => n || user.name);
    setColor(user.color);
  }, []);
  const used = takenKey ? takenKey.split(",").map(Number) : [];
  const free = used.includes(color) ? [0, 1, 2, 3, 4, 5, 6, 7].find((i) => !used.includes(i)) ?? 0 : color;
  const full = g.players.length >= MAX_PLAYERS;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    saveUser({ ...loadUser(), name: name.trim(), color: free });
    void act({ type: "join", name, color: free });
  };

  return (
    <main className="page narrow">
      <h1>Game {g.id}</h1>
      <p>{g.players.length ? `${names(g.players.map((p) => p.name))} ${g.players.length === 1 ? "is" : "are"} at the table.` : "The table is empty."}</p>
      {g.phase === "over" || full ? (
        <>
          <p>{full ? `This game is full: ${MAX_PLAYERS} players.` : "This game has ended."}</p>
          <Link className="button" href="/">Go to the start</Link>
        </>
      ) : (
        <form className="paper" onSubmit={submit}>
          {g.phase !== "lobby" && <p>The game has started. You play from the next round, level with whoever is last.</p>}
          <WhoFields name={name} color={free} taken={used} onName={setName} onColor={setColor} />
          <button className="button" disabled={busy || !name.trim()}>Join the game</button>
        </form>
      )}
    </main>
  );
}

function useInvite(id: string) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);
  const share = async () => {
    const url = `${location.origin}/g/${id}`;
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title: `Join game ${id} on ${SITE}`, url });
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      window.prompt("Copy this link", url);
    }
  };
  return { copied, share };
}

function Invite({ id }: { id: string }) {
  const { copied, share } = useInvite(id);
  return (
    <button type="button" className="invite" onClick={share} aria-label={`Game ${id}. Share the link`}>
      <span className="code">{id}</span>
      <span aria-live="polite">{copied ? "Link copied" : "Share"}</span>
    </button>
  );
}

/** The score: everybody sails to the other side. */
function River({ g }: { g: GameView }) {
  const seen: Record<number, number> = {};
  return (
    <section className="river" aria-label={`Score, first to ${g.settings.target}`}>
      <div className="water"><Wave kind="far" length={120} /><Wave kind="mid" length={96} /><div className="lane">
        <Island target={g.settings.target} />
        {g.players.map((p, i) => {
          const spot = Math.min(p.score, g.settings.target);
          const stack = (seen[spot] = (seen[spot] ?? -1) + 1);
          const far = Math.min(1, p.score / g.settings.target);
          return (
            <span key={p.id} className="sailor" style={{ left: `calc(${far} * (100% - 88px))`, transform: `translate(${stack * 11}px, ${-(stack % 3) * 5}px)`, zIndex: 10 - stack, "--i": i } as CSSProperties}>
              <Boat color={p.color} size={40} label={[...p.name][0]?.toUpperCase()} />
            </span>
          );
        })}
      </div><Wave kind="near" length={72} /></div>
      <ul className="crew">
        {g.players.map((p) => (
          <li key={p.id} className={`${p.away ? "away" : ""} ${p.id === g.you?.id ? "me" : ""} ${stateOf(g, p)}`}>
            <Boat color={p.color} size={20} />
            <span className="who">{p.name}</span>
            <b>{p.score}</b>
            <State g={g} p={p} />
          </li>
        ))}
      </ul>
    </section>
  );
}

const stateOf = (g: GameView, p: PlayerView) =>
  !p.seated || !["clue", "play", "vote"].includes(g.phase) ? "" : p.id === g.tellerId ? "teller" : g.phase !== "clue" && p.done ? "done" : "";

function State({ g, p }: { g: GameView; p: PlayerView }) {
  if (p.away) return <span className="tag">away</span>;
  if (!["clue", "play", "vote"].includes(g.phase)) return null;
  if (!p.seated) return <span className="tag">next round</span>;
  if (p.id === g.tellerId) return <span className="tag">tells</span>;
  if (g.phase === "clue") return null;
  return p.done ? <span className="tag">ready</span> : <span className="tag">thinking</span>;
}

function Clock({ endsAt }: { endsAt: number | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (endsAt === null) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [endsAt]);
  if (endsAt === null) return null;
  const left = Math.max(0, Math.ceil((endsAt - now) / 1000));
  return <span className={`clock ${left <= 10 ? "late" : ""}`} role="timer">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</span>;
}

function Lobby({ g, act, busy }: Props) {
  const host = isHost(g);
  const { copied, share } = useInvite(g.id);
  const short = MIN_PLAYERS - g.players.length;
  return (
    <div className="lobby">
      <section className="ask">
        <p>Tell your friends this game id, or send them the link.</p>
        <p className="giant code"><span className="sr">{g.id}</span>{[...g.id].map((c, i) => <span key={i} className="tile" aria-hidden="true">{c}</span>)}</p>
        <button type="button" className="button light" onClick={share}>{copied ? "Link copied" : "Share the link"}</button>
      </section>
      <section className="paper">
        <h2>At the table <span className="count">{g.players.length} of {MAX_PLAYERS}</span></h2>
        <ul className="people">
          {g.players.map((p) => (
            <li key={p.id} className={p.away ? "away" : ""}>
              <Boat color={p.color} size={34} />
              <span className="who">{p.name}</span>
              {p.id === g.hostId && <span className="tag">game master</span>}
              {p.id === g.you?.id && <span className="tag">you</span>}
              {p.away && <span className="tag">away</span>}
              {host && p.id !== g.you?.id && (
                <SureButton className="button quiet small" sure="Sure?" disabled={busy} onSure={() => act({ type: "kick", id: p.id })}>Remove</SureButton>
              )}
            </li>
          ))}
        </ul>
        <div className="settings">
          <Choice label="Play to" options={TARGETS.map((t) => [t, `${t} points`])} value={g.settings.target} disabled={!host} onChange={(target) => act({ type: "settings", settings: { target } })} />
          <Choice label="Time per step" options={TIMERS.map((t) => [t, t ? `${t / 60} min` : "No limit"])} value={g.settings.timer} disabled={!host} onChange={(timer) => act({ type: "settings", settings: { timer } })} />
          <Choice label="Game" options={[[0, "Normal"], [1, "Drinking game"]]} value={g.settings.drinks ? 1 : 0} disabled={!host} onChange={(on) => act({ type: "settings", settings: { drinks: on === 1 } })} />
          {g.settings.drinks && <p className="small pour"><Glass /> The game says who takes a sip after every round. Alcohol is for adults only, and anything without it works just as well.</p>}
        </div>
        {host ? (
          <>
            <button type="button" className="button wide" disabled={busy || short > 0} onClick={() => act({ type: "start" })}>Start the game</button>
            {short > 0 && <p className="small">{short === 1 ? "One more player" : `${short} more players`} and you can start.</p>}
          </>
        ) : (
          <p role="status"><b>{nameOf(g, g.hostId)}</b> starts the game when everybody is here.</p>
        )}
      </section>
      <details className="paper help">
        <summary>How do you play?</summary>
        <Rules drinks={g.settings.drinks} />
      </details>
    </div>
  );
}

function Choice({ label, options, value, disabled, onChange }: {
  label: string; options: [number, string][]; value: number; disabled: boolean; onChange: (v: number) => Promise<unknown>;
}) {
  // Shown at once, while the server is still being told.
  const [wish, setWish] = useState<number | null>(null);
  return (
    <fieldset className="choice" disabled={disabled}>
      <legend>{label}</legend>
      <div>
        {options.map(([v, text]) => (
          <label key={v}>
            <input type="radio" name={label} checked={(wish ?? value) === v} onChange={() => { setWish(v); void onChange(v).finally(() => setWish(null)); }} />
            <span>{text}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Clue, play and vote: the same table, with something else to do. */
function Step({ g, act, busy, endsAt }: Props & { endsAt: number | null }) {
  const you = g.you!;
  const [open, setOpen] = useState<number | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const [clue, setClue] = useState("");
  const teller = nameOf(g, g.tellerId);
  const mayMove = yourMove(g);
  const voting = g.phase === "vote";
  const need = you.cardsToPlay;
  const tableCards = useMemo(() => g.table.map((t) => t.card), [g.table]);
  const cards = voting ? tableCards : you.hand;
  const own = (card: number) => voting && g.table.some((t) => t.card === card && t.mine);

  const send = async (a: Action) => {
    await act(a);
    // Also when it was refused: the message shows on the table, under the dialog.
    setOpen(null);
  };

  let title: string, text: string;
  if (g.phase === "clue") {
    title = isTeller(g) ? "Your turn to tell" : `${teller} is looking for a story`;
    text = isTeller(g) ? "Tap a card, look at it closely, and give it a clue. Tell half." : "Have a look at your own cards in the meantime.";
  } else if (g.phase === "play") {
    title = mayMove ? (need === 1 ? "Which of your cards fits?" : `Which ${need} of your cards fit?`)
      : isTeller(g) ? "Now the others bluff" : seated(g) ? "Your card is on the table" : "You play from the next round";
    text = mayMove ? `Make the others think it is ${teller}'s.` : "";
  } else {
    title = mayMove ? `Which one is ${teller}'s?` : isTeller(g) ? "Keep a straight face" : seated(g) ? "Your vote is in" : "You play from the next round";
    text = mayMove ? "Tap a card to see it up close and vote." : "";
  }

  return (
    <>
      {g.phase !== "clue" && <Clue g={g} />}
      {g.phase === "play" && <Pile g={g} />}
      <div className="say">
        <div>
          <h1 className={g.phase === "clue" ? "" : "second"}>{title}</h1>
          {text && <p>{text}</p>}
        </div>
        <Clock endsAt={endsAt} />
      </div>

      <ul className={`cards ${voting ? "laid" : `hand ${g.phase === "clue" ? "dealt" : ""}`} n${cards.length}`} aria-label={voting ? "Cards on the table" : "Your hand"}>
        {cards.map((card, i) => (
          <li key={card} style={place(i, cards.length)}>
            <button type="button" className={`card ${picked.includes(card) || you.vote === card ? "picked" : ""} ${own(card) ? "own" : ""}`} onClick={() => setOpen(card)}>
              <CardImage card={card} />
              {own(card) && <span className="flag">Yours</span>}
              {you.vote === card && <span className="flag strong">Your vote</span>}
              {picked.includes(card) && <span className="flag strong">Picked</span>}
            </button>
          </li>
        ))}
      </ul>

      {mayMove && g.phase === "play" && need > 1 && (
        <div className="dock">
          <span>{picked.length} of {need} picked</span>
          <button type="button" className="button" disabled={busy || picked.length !== need} onClick={() => act({ type: "play", cards: picked })}>Play these cards</button>
        </div>
      )}
      <Waiting g={g} act={act} busy={busy} />

      <Viewer cards={cards} card={open} onCard={setOpen}>
        {mayMove && open !== null && (
          g.phase === "clue" ? (
            <form className="tell" onSubmit={(e) => { e.preventDefault(); void send({ type: "clue", card: open, clue }); }}>
              <label htmlFor="clue">Your clue for this card</label>
              <div className="row">
                <input id="clue" value={clue} maxLength={MAX_CLUE} autoComplete="off" enterKeyHint="send" onChange={(e) => setClue(e.target.value)} />
                <button className="button" disabled={busy || !clue.trim()}>Tell it</button>
              </div>
            </form>
          ) : g.phase === "play" ? (
            need === 1 ? (
              <button type="button" className="button wide" disabled={busy} onClick={() => send({ type: "play", cards: [open] })}>Play this card</button>
            ) : picked.includes(open) ? (
              <button type="button" className="button light wide" onClick={() => { setPicked(picked.filter((c) => c !== open)); setOpen(null); }}>Put it back</button>
            ) : (
              <button type="button" className="button wide" disabled={picked.length >= need} onClick={() => { setPicked([...picked, open]); setOpen(null); }}>
                {picked.length >= need ? `You already picked ${need}` : "Pick this card"}
              </button>
            )
          ) : own(open) ? <p>This is your own card.</p> : (
            <button type="button" className="button wide" disabled={busy} onClick={() => send({ type: "vote", card: open })}>Vote for this card</button>
          )
        )}
      </Viewer>
    </>
  );
}

/** Where a card sits in the fan: -2.5 is far left, 2.5 far right. */
const place = (i: number, n: number) => ({ "--i": i, "--o": i - (n - 1) / 2 }) as CSSProperties;

/** What has been played so far, face down. */
function Pile({ g }: { g: GameView }) {
  const each = g.you?.cardsToPlay || 1;
  const count = 1 + each * g.players.filter((p) => p.seated && p.done && p.id !== g.tellerId).length;
  return (
    <div className="pile" role="img" aria-label={`${count} ${count === 1 ? "card" : "cards"} face down on the table`}>
      {Array.from({ length: count }, (_, i) => <i key={i} style={{ rotate: `${((i * 47) % 23) - 11}deg` }} />)}
    </div>
  );
}

function Clue({ g }: { g: GameView }) {
  return (
    <figure className="clue">
      <figcaption>{isTeller(g) ? "You told" : `${nameOf(g, g.tellerId)} tells`}</figcaption>
      <blockquote><span>{g.clue}</span></blockquote>
    </figure>
  );
}

function Waiting({ g, act, busy }: Props) {
  const late = g.players.filter((p) => p.seated && !p.done && p.id !== g.you?.id);
  if (!late.length) return null;
  const phase = g.phase;
  return (
    <div className="waiting" role="status">
      <span>Waiting for {names(late.map((p) => p.name))}</span>
      {isHost(g) && (
        <SureButton
          className="button quiet small"
          sure={phase === "clue" ? "Sure? The next player tells" : phase === "play" ? "Sure? A random card is played" : "Sure? They lose their vote"}
          disabled={busy}
          onSure={() => act({ type: "skip", round: g.round, phase })}
        >
          Go on without them
        </SureButton>
      )}
    </div>
  );
}

function Reveal({ g, act, busy, endsAt }: Props & { endsAt: number | null }) {
  const [open, setOpen] = useState<number | null>(null);
  const table = useMemo(() => [...g.table].sort((a, b) => Number(b.owner === g.tellerId) - Number(a.owner === g.tellerId)), [g.table, g.tellerId]);
  const cards = useMemo(() => table.map((t) => t.card), [table]);
  const teller = nameOf(g, g.tellerId);
  const found = table.filter((t) => t.owner === g.tellerId).flatMap((t) => t.voters ?? []);
  const r = g.result!;
  const title =
    r.outcome === "all" ? "Everybody found it" : r.outcome === "none" ? "Nobody found it" : `${names(found.map((id) => nameOf(g, id)))} found it`;
  const text =
    r.outcome === "all" ? `Too clear: nothing for ${teller}, 2 points for the others.`
    : r.outcome === "none" ? `Too vague: nothing for ${teller}, 2 points for the others.`
    : `3 points for ${found.length === 1 ? nameOf(g, found[0]) : "each of them"}, and 3 for ${teller}.`;
  const last = g.players.some((p) => p.score >= g.settings.target);

  return (
    <>
      <Clue g={g} />
      <div className="say">
        <div>
          <h1 className="second">{title}</h1>
          <p>{text}</p>
        </div>
        <Clock endsAt={endsAt} />
      </div>
      <ul className={`cards shown n${cards.length}`} aria-label="Whose card is whose">
        {table.map((t, i) => (
          <li key={t.card} className={t.owner === g.tellerId ? "truth" : ""} style={{ "--i": i } as CSSProperties}>
            <button type="button" className="card" onClick={() => setOpen(t.card)}><CardImage card={t.card} /></button>
            <p className="owner"><Boat color={playerOf(g, t.owner)?.color ?? 0} size={20} />{nameOf(g, t.owner)}</p>
            {t.voters!.length > 0 && (
              <p className="voters"><span className="sr">Votes from </span>{t.voters!.map((v, n) => <span key={v} className="tag" style={{ "--n": n } as CSSProperties}><Boat color={playerOf(g, v)?.color ?? 0} size={16} />{nameOf(g, v)}</span>)}</p>
            )}
          </li>
        ))}
      </ul>
      <div className="after">
      {r.sips && <Round g={g} act={act} busy={busy} />}
      <section className="paper gains">
        <h2>This round</h2>
        <ul>
          {[...g.players].filter((p) => r.gains[p.id]).sort((a, b) => sum(r.gains[b.id]!) - sum(r.gains[a.id]!)).map((p) => {
            const gain = r.gains[p.id]!;
            return (
              <li key={p.id}>
                <Boat color={p.color} size={24} />
                <span className="who">{p.name}</span>
                <span className="why">{[gain.story && (p.id === g.tellerId ? "told it well" : r.outcome === "some" ? "found it" : "easy points"), gain.decoy && `${gain.decoy} ${gain.decoy === 1 ? "vote" : "votes"} on their card`].filter(Boolean).join(", ")}</span>
                <b><i>+</i>{sum(gain)}</b>
              </li>
            );
          })}
        </ul>
        {isHost(g)
          ? <button type="button" className="button wide" disabled={busy} onClick={() => act({ type: "next", round: g.round })}>{last ? "See who won" : "Next round"}</button>
          : <p role="status"><b>{nameOf(g, g.hostId)}</b> {last ? "shows who won." : "starts the next round."}</p>}
      </section>
      </div>
      <Viewer cards={cards} card={open} onCard={setOpen} />
    </>
  );
}

/** Who drinks. A round, in both meanings. */
function Round({ g, act, busy }: Props) {
  const sips = g.result!.sips!;
  const me = g.you!.id;
  const mine = sips[me];
  const givers = g.players.filter((p) => sips[p.id]?.to.length);
  const got = (id: string) => Object.values(sips).reduce((n, s) => n + s.to.filter((x) => x === id).length, 0);
  const total = (id: string) => (sips[id]?.drink ?? 0) + got(id);
  const count = (n: number) => `${n} ${n === 1 ? "sip" : "sips"}`;
  const left = mine ? mine.give - mine.to.length : 0;
  const drinkers = g.players.filter((p) => total(p.id)).sort((a, b) => total(b.id) - total(a.id));
  const slow = g.players.filter((p) => p.id !== me && (sips[p.id]?.give ?? 0) > (sips[p.id]?.to.length ?? 0));
  const why = (id: string): ReactNode => [
    sips[id]?.drink && (id === g.tellerId ? (g.result!.outcome === "all" ? "too clear" : "too vague") : "wrong card"),
    ...givers.filter((p) => sips[p.id]!.to.includes(id)).map((p) => `from ${p.name}`),
  ].filter(Boolean).join(", ");
  return (
    <section className="paper drinks">
      <h2>Who drinks</h2>
      <p className="mine" role="status">{total(me) ? <>{Array.from({ length: Math.min(total(me), 8) }, (_, i) => <Glass key={i} size={30} />)} You drink {count(total(me))}</> : "Nothing for you"}</p>
      {left > 0 && (
        <div className="give">
          <p><b>You fooled {mine!.give === 1 ? "somebody" : "them"}.</b> Hand out {count(left)}:</p>
          <div>
            {g.players.filter((p) => p.id !== me).map((p) => (
              <button key={p.id} type="button" className="button light small" disabled={busy} onClick={() => act({ type: "give", to: p.id, round: g.round })}>
                <Boat color={p.color} size={20} /> {p.name}
              </button>
            ))}
          </div>
        </div>
      )}
      {drinkers.length > 0 && (
        <ul>
          {drinkers.map((p) => (
            <li key={p.id}>
              <Boat color={p.color} size={24} />
              <span className="who">{p.name}</span>
              <span className="why">{why(p.id)}</span>
              <b>{total(p.id)}</b>
            </li>
          ))}
        </ul>
      )}
      {slow.length > 0 && <p className="small">{names(slow.map((p) => p.name))} can still hand out sips.</p>}
      {g.round % WATER_EVERY === 0 && <p className="waterround"><b>Round {g.round}: water.</b> Everybody has a glass before the next round.</p>}
    </section>
  );
}

const sum = (gain: { story: number; decoy: number }) => gain.story + gain.decoy;

function Over({ g, act, busy }: Props) {
  const list = [...g.players].sort((a, b) => b.score - a.score);
  const top = list[0]?.score ?? 0;
  const winners = list.filter((p) => p.score === top);
  const finished = top >= g.settings.target;
  const won = winners.some((p) => p.id === g.you?.id);
  const rank = (p: PlayerView) => 1 + list.filter((x) => x.score > p.score).length;
  const steps = [list[1], list[0], list[2]].filter((p): p is PlayerView => Boolean(p));
  return (
    <div className="over">
      {finished && <Confetti />}
      <h1>{!finished ? "The table got too empty" : won && winners.length === 1 ? "You won!" : `${names(winners.map((p) => p.name))} ${winners.length > 1 ? "share the win" : "wins"}`}</h1>
      <p>{finished ? `${g.round} rounds, ${top} points.` : `You need at least ${MIN_PLAYERS} players to go on. This is where everybody stood.`}</p>
      {finished && (
        <div className="podium" aria-hidden="true">
          {steps.map((p) => (
            <div key={p.id} className={`p${rank(p)}`}>
              {rank(p) === 1 && <Crown />}
              <Boat color={p.color} size={76} label={[...p.name][0]?.toUpperCase()} />
              <span className="who">{p.name}</span>
              <i>{rank(p)}</i>
            </div>
          ))}
        </div>
      )}
      <ol className="paper standings">
        {list.map((p) => (
          <li key={p.id} className={finished && p.score === top ? "first" : ""}>
            <Boat color={p.color} size={38} />
            <span className="who">{p.name}</span>
            {g.settings.drinks && <span className="why">{p.sips} {p.sips === 1 ? "sip" : "sips"}</span>}
            <b>{p.score}</b>
          </li>
        ))}
      </ol>
      {g.settings.drinks && <p className="small">Have some water, and leave the car where it is.</p>}
      {isHost(g)
        ? <button type="button" className="button" disabled={busy} onClick={() => act({ type: "again" })}>Play again with this table</button>
        : <p role="status"><b>{nameOf(g, g.hostId)}</b> can start another game with this table.</p>}
    </div>
  );
}

function Menu({ g, act, busy, onClose }: Props & { onClose: () => void }) {
  const router = useRouter();
  const host = isHost(g);
  return (
    <div className="menu">
      <header>
        <h2>Game {g.id}</h2>
        <button type="button" className="round" aria-label="Close" onClick={onClose}>×</button>
      </header>
      {host && g.phase !== "lobby" && g.players.length > 1 && (
        <section>
          <h3>Players</h3>
          <ul className="people">
            {g.players.filter((p) => p.id !== g.you?.id).map((p) => (
              <li key={p.id}>
                <Boat color={p.color} size={28} />
                <span className="who">{p.name}</span>
                <SureButton className="button quiet small" sure="Sure?" disabled={busy} onSure={() => act({ type: "kick", id: p.id })}>Remove</SureButton>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h3>The rules</h3>
        <Rules drinks={g.settings.drinks} />
      </section>
      <SureButton
        sure="Sure? You lose your points"
        disabled={busy}
        onSure={async () => {
          if (await act({ type: "leave" })) router.push("/");
        }}
      >
        Leave the game
      </SureButton>
    </div>
  );
}
