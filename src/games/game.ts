import type { Team } from "../teams/index.ts";

export type Venue = {
  name: string;
  city?: string;
  country?: string;
};

export type Game = {
  /** Stable across runs, even when the game is rescheduled. */
  id: string;
  /** Year the season started: January games belong to the previous one. */
  season: number;
  phase: "regular" | "postseason";
  week: number;
  /** In UTC. A placeholder when `kickoffConfirmed` is false: even the day may change. */
  kickoff: Date;
  kickoffConfirmed: boolean;
  home: Team;
  away: Team;
  venue?: Venue;
  neutralSite: boolean;
};
