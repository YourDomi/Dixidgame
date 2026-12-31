import { cardsOf, cardsToPlay, isAway, listeners } from "./engine";
import type { Game, GameView } from "./types";

/**
 * What one person may see. Hands, who laid which card and who voted for what
 * stay on the server until the round is revealed.
 */
export function viewFor(g: Game, me: string | null, now: number): GameView {
  const mine = g.players.find((p) => p.id === me);
  const shown = g.phase === "reveal" || g.phase === "over";
  const waitingFor = new Set(
    g.phase === "clue" ? [g.tellerId]
    : g.phase === "play" ? listeners(g).filter((id) => cardsOf(g, id).length === 0)
    : g.phase === "vote" ? listeners(g).filter((id) => g.votes[id] === undefined)
    : [],
  );
  const host = g.players.find((p) => p.id === g.hostId);
  const table =
    mine && (g.phase === "vote" || shown)
      ? g.table.map((t) => ({
          card: t.card,
          mine: t.owner === me,
          ...(shown && {
            owner: t.owner,
            voters: Object.keys(g.votes).filter((v) => g.votes[v] === t.card),
          }),
        }))
      : [];

  return {
    id: g.id, v: g.v, phase: g.phase, hostId: g.hostId,
    hostAway: !host || isAway(host, now),
    settings: g.settings,
    players: g.players.map((p) => ({
      id: p.id, name: p.name, color: p.color, score: p.score, sips: p.sips ?? 0,
      away: p.id !== me && isAway(p, now),
      seated: g.seats.includes(p.id),
      done: !waitingFor.has(p.id),
    })),
    round: g.round, tellerId: g.tellerId,
    clue: mine ? g.clue : "",
    table,
    result: shown ? g.result : null,
    left: g.deadline === null ? null : Math.max(0, g.deadline - now),
    you: mine
      ? {
          id: mine.id,
          hand: mine.hand,
          played: cardsOf(g, mine.id),
          vote: g.votes[mine.id] ?? null,
          cardsToPlay: cardsToPlay(g),
        }
      : null,
  };
}
