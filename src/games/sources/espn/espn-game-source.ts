import { z } from "zod";
import type { Team } from "../../../teams/index.ts";
import type { Game } from "../../game.ts";
import type { GameSource } from "../../game-source.ts";
import { toGame } from "./mapping.ts";
import { scheduleSchema } from "./schema.ts";

const BASE_URL = "https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams";
/** ESPN season types: 2 is the regular season, 3 the playoffs. */
const SEASON_TYPES = [2, 3];
const TIMEOUT_MS = 20_000;

async function fetchSchedule(team: Team, season: number, seasonType: number): Promise<Game[]> {
  const url = `${BASE_URL}/${team.abbreviation.toLowerCase()}/schedule?season=${season}&seasontype=${seasonType}`;

  let body: unknown;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    body = await response.json();
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`ESPN request failed (${url}): ${reason}`, { cause: error });
  }

  const schedule = scheduleSchema.safeParse(body);
  if (!schedule.success) {
    throw new Error(`Unexpected ESPN response (${url}):\n${z.prettifyError(schedule.error)}`);
  }
  return schedule.data.events.map(toGame);
}

export const espnGameSource: GameSource = {
  async fetchGames(team, season) {
    const schedules = await Promise.all(
      SEASON_TYPES.map((seasonType) => fetchSchedule(team, season, seasonType)),
    );
    return schedules.flat().sort((a, b) => a.kickoff.getTime() - b.kickoff.getTime());
  },
};
