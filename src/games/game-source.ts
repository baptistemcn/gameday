import type { Team } from "#/teams/index.ts";
import type { Game } from "./game.ts";

export interface GameSource {
  fetchGames(team: Team, season: number): Promise<Game[]>;
}
