import type { IcsEvent, IcsTime } from "#/calendar/ics/ics.ts";
import type { Game } from "#/games/index.ts";

const GAME_DURATION_MS = 3 * 60 * 60 * 1000;

const ROUNDS: Record<number, string> = {
  1: "Wild Card",
  2: "Tour de division",
  3: "Finale de conférence",
  5: "Super Bowl",
};

const usEasternDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function time(game: Game): IcsTime {
  if (!game.kickoffConfirmed) return { day: usEasternDay.format(game.kickoff) };

  return { start: game.kickoff, end: new Date(game.kickoff.getTime() + GAME_DURATION_MS) };
}

function stage(game: Game): string {
  if (game.phase === "regular") return `Saison régulière, semaine ${game.week}`;

  const round = ROUNDS[game.week];

  return round ? `Playoffs, ${round}` : "Playoffs";
}

function location(game: Game): string | undefined {
  if (!game.venue) return undefined;

  const { name, city, country } = game.venue;

  return [name, city, country].filter(Boolean).join(", ");
}

export function toEvent(game: Game): IcsEvent {
  const matchup = `${game.home.name} – ${game.away.name}`;
  const description = [stage(game)];

  if (game.neutralSite) description.push("Terrain neutre");
  if (!game.venue) description.push("Stade à confirmer");
  if (!game.kickoffConfirmed) description.push("Date susceptible de changer");

  const event: IcsEvent = {
    uid: `${game.id}@gameday`,
    summary: game.kickoffConfirmed ? matchup : `${matchup} (Horaire à confirmer)`,
    description: description.join("\n"),
    time: time(game),
  };

  const place = location(game);

  if (place) event.location = place;

  return event;
}
