import type { Game, Venue } from "#/games/game.ts";
import type { Team } from "#/teams/index.ts";
import type { EspnEvent } from "./schema.ts";

export function toGame(event: EspnEvent): Game {
  const [competition] = event.competitions;

  const team = (side: "home" | "away"): Team => {
    const competitor = competition.competitors.find(({ homeAway }) => homeAway === side);

    if (!competitor) throw new Error(`ESPN event ${event.id} has no ${side} team`);

    const { abbreviation, displayName } = competitor.team;

    return { abbreviation, name: displayName };
  };

  const game: Game = {
    id: `espn-${event.id}`,
    season: event.season.year,
    phase: event.seasonType.type === 3 ? "postseason" : "regular",
    week: event.week.number,
    kickoff: new Date(event.date),
    kickoffConfirmed: event.timeValid,
    home: team("home"),
    away: team("away"),
    neutralSite: competition.neutralSite,
  };

  if (competition.venue) {
    const { fullName, address } = competition.venue;
    const venue: Venue = { name: fullName };

    if (address?.city) venue.city = address.city;
    if (address?.country) venue.country = address.country;

    game.venue = venue;
  }

  return game;
}
