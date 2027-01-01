import type { Team } from "../teams/index.ts";
import type { Game } from "./game.ts";

export interface GameSource {
  /** Regular season and playoff games of a team, in kickoff order. */
  fetchGames(team: Team, season: number): Promise<Game[]>;
}
