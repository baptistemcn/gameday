import { describe, expect, it } from "vitest";
import { seasonFor } from "./season.ts";

describe("seasonFor", () => {
  it.each([
    ["2026-09-15T00:15:00Z", 2026],
    ["2026-12-31T23:59:59Z", 2026],
    ["2027-01-01T00:00:00Z", 2026],
    ["2027-02-28T23:59:59Z", 2026],
    ["2027-03-01T00:00:00Z", 2027],
  ])("puts %s in season %i", (date, season) => {
    expect(seasonFor(new Date(date))).toBe(season);
  });
});
