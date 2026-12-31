# Halftale

A party game of pictures and hints for 3 to 8 players, each on their own phone or computer.
One player gives a card a clue. The others lay a card of their own that fits it too.
Then everybody votes: which card did the storyteller mean?

## Playing

1. Fill in your name and press **Start a new game**. You are the game master.
2. Share the four-letter game id or the link. The others fill in their name and join. No account needed.
3. The game master chooses the length and the time per step, and starts the game.

The rules are in the app, under **Menu**. Good to know:

- With three players everybody lays two cards, from a hand of seven. Otherwise one card, from a hand of six.
- Somebody can join halfway. They play from the next round, level with whoever is last.
- The game master can go on without a slow player, and remove one. When the game master is away for a minute, another player can take over.
- Your seat belongs to the browser you joined with. Refreshing is fine, another browser is a new player.
- Games are deleted about three days after the last move.

## How it works

| Where | What |
| --- | --- |
| `src/game/engine.ts` | All rules, as plain functions without network or storage |
| `src/game/view.ts` | What one player may see. Hands, votes and owners stay on the server until the reveal |
| `src/server/games.ts` | Loads a game, applies a move, saves it. When two moves collide, the second is applied again on top of the first |
| `src/server/store.ts` | One JSON file per game: in a private Vercel Blob store, or in `.data/` on your own computer |
| `src/components/` | The screens. They ask the server for news every 1.3 seconds |
| `art/` | The 84 cards, drawn in code |

A player is a random secret in the browser. The other players only ever see a hash of it.

## Working on it

```bash
npm install
npm run dev      # needs no settings: games are saved in .data/
npm run check    # types, tests and build
```

A whole game in real browsers, with Playwright installed: `node e2e/play.mjs http://localhost:3000 7`

**The cards.** Each card is one line in `art/scenes.mjs`, built from the shapes in `art/kit.mjs`.
`npm run art` draws them all again, `npm run art -- 12` only card 12. Needs Playwright.

**Hosting.** Every push to `main` goes live on Vercel. The project needs one private Blob store connected to it, nothing else.
