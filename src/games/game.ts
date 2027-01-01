import type { Team } from "#/teams/index.ts";

export type Venue = {
  name: string;
  city?: string;
  country?: string;
};

export type Game = {
  id: string;
  season: number;
  phase: "regular" | "postseason";
  week: number;
  kickoff: Date;
  kickoffConfirmed: boolean;
  home: Team;
  away: Team;
  venue?: Venue;
  neutralSite: boolean;
};
