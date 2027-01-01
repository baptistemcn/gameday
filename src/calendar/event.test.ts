import { describe, expect, it } from "vitest";
import type { Game } from "#/games/index.ts";
import { toEvent } from "./event.ts";

const game: Game = {
  id: "espn-1",
  season: 2026,
  phase: "regular",
  week: 12,
  kickoff: new Date("2026-11-27T01:20:00Z"),
  kickoffConfirmed: true,
  home: { abbreviation: "KC", name: "Kansas City Chiefs" },
  away: { abbreviation: "DEN", name: "Denver Broncos" },
  venue: { name: "GEHA Field at Arrowhead Stadium", city: "Kansas City", country: "USA" },
  neutralSite: false,
};

describe("toEvent", () => {
  it("shows the game, the date and the stadium", () => {
    expect(toEvent(game)).toEqual({
      uid: "espn-1@gameday",
      summary: "Kansas City Chiefs – Denver Broncos",
      description: "Saison régulière, semaine 12",
      location: "GEHA Field at Arrowhead Stadium, Kansas City, USA",
      time: {
        start: new Date("2026-11-27T01:20:00Z"),
        end: new Date("2026-11-27T04:20:00Z"),
      },
    });
  });

  it("shows no time when the kickoff is not set, on the US Eastern day", () => {
    const event = toEvent({
      ...game,
      kickoff: new Date("2027-01-10T02:00:00Z"),
      kickoffConfirmed: false,
    });

    expect(event.summary).toBe("Kansas City Chiefs – Denver Broncos (Horaire à confirmer)");
    expect(event.time).toEqual({ day: "2027-01-09" });
    expect(event.description).toContain("Date susceptible de changer");
  });

  it("keeps the same UID when the game is moved", () => {
    const moved = { ...game, kickoff: new Date("2026-11-29T18:00:00Z") };

    expect(toEvent(moved).uid).toBe(toEvent(game).uid);
  });

  it.each([
    [1, "Playoffs, Wild Card"],
    [5, "Playoffs, Super Bowl"],
    [9, "Playoffs"],
  ])("names playoff round %i", (week, expected) => {
    expect(toEvent({ ...game, phase: "postseason", week }).description).toBe(expected);
  });

  it("mentions a neutral site and a missing stadium", () => {
    const { venue: _, ...withoutVenue } = game;
    const event = toEvent({ ...withoutVenue, neutralSite: true });

    expect(event.location).toBeUndefined();
    expect(event.description).toBe(
      "Saison régulière, semaine 12\nTerrain neutre\nStade à confirmer",
    );
  });
});
