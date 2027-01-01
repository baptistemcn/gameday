import { describe, expect, it } from "vitest";
import type { Game } from "#/games/index.ts";
import { buildCalendar } from "./index.ts";

const generatedAt = new Date("2027-01-01T10:00:00Z");

const game: Game = {
  id: "espn-1",
  season: 2026,
  phase: "regular",
  week: 12,
  kickoff: new Date("2026-11-27T01:20:00Z"),
  kickoffConfirmed: true,
  home: { abbreviation: "KC", name: "Kansas City Chiefs" },
  away: { abbreviation: "DEN", name: "Denver Broncos" },
  neutralSite: false,
};

describe("buildCalendar", () => {
  it("writes one event per game", () => {
    const ics = buildCalendar([game, { ...game, id: "espn-2" }], generatedAt);

    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain("UID:espn-1@gameday");
    expect(ics).toContain("UID:espn-2@gameday");
  });

  it("refuses an empty calendar", () => {
    expect(() => buildCalendar([], generatedAt)).toThrow("empty calendar");
  });
});
