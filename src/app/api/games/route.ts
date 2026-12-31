import { after } from "next/server";
import { GameError } from "@/game/engine";
import { games } from "@/server/games";
import { answer, bodyOf, whoIs } from "@/server/http";

export async function POST(req: Request) {
  return answer(async () => {
    const me = whoIs(req);
    if (!me) throw new GameError("Reload the page and try again.");
    const { name, color } = await bodyOf(req);
    const view = await games.create(me, String(name ?? ""), Number(color));
    after(() => games.cleanUp().catch((e) => console.error("clean-up failed", e)));
    return view;
  });
}
