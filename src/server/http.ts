import { GameError } from "@/game/engine";
import { NotFound, playerId } from "./games";

const headers = { "Cache-Control": "no-store" };

export const whoIs = (req: Request) => playerId(req.headers.get("x-player"));

export async function answer(fn: () => Promise<unknown>): Promise<Response> {
  try {
    return Response.json(await fn(), { headers });
  } catch (e) {
    if (e instanceof NotFound) return Response.json({ error: "There is no game with this id." }, { status: 404, headers });
    if (e instanceof GameError) return Response.json({ error: e.message }, { status: 409, headers });
    console.error("request failed", e);
    return Response.json({ error: "Something went wrong on our side. Try again." }, { status: 500, headers });
  }
}

/** The body as an object, whatever was sent. The engine checks every field it uses. */
export async function bodyOf(req: Request): Promise<Record<string, unknown>> {
  const text = (await req.text()).slice(0, 4000);
  try {
    const data: unknown = JSON.parse(text);
    return data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
