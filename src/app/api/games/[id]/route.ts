import { GameError } from "@/game/engine";
import type { Action } from "@/game/types";
import { games } from "@/server/games";
import { answer, bodyOf, whoIs } from "@/server/http";

type Params = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Params) {
  return answer(async () => games.view((await params).id, whoIs(req)));
}

export async function POST(req: Request, { params }: Params) {
  return answer(async () => {
    const me = whoIs(req);
    if (!me) throw new GameError("Reload the page and try again.");
    return games.act((await params).id, me, (await bodyOf(req)) as unknown as Action);
  });
}
