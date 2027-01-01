import { toIcs } from "#/calendar/ics/ics.ts";
import type { Game } from "#/games/index.ts";
import { toEvent } from "./event.ts";

export function buildCalendar(games: Game[], generatedAt: Date): string {
  if (games.length === 0) throw new Error("Refusing to build an empty calendar: no game received");

  return toIcs(games.map(toEvent), generatedAt);
}
