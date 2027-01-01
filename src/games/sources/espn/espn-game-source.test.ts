import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { chiefs } from "../../../teams/index.ts";
import { espnGameSource } from "./espn-game-source.ts";

const fixture = (name: string) =>
  JSON.parse(readFileSync(new URL(`./__fixtures__/${name}.json`, import.meta.url), "utf8"));

/** Answers the regular season call with the first body and the playoff call with the second. */
function stubEspn(regular: unknown, postseason: unknown) {
  const fetchStub = vi.fn(async (url: string) =>
    Response.json(url.endsWith("seasontype=3") ? postseason : regular),
  );
  vi.stubGlobal("fetch", fetchStub);
  return fetchStub;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("espnGameSource", () => {
  it("asks for the regular season and the playoffs of the team", async () => {
    const fetchStub = stubEspn(fixture("regular-season"), fixture("postseason-empty"));

    await espnGameSource.fetchGames(chiefs, 2026);

    const url = "https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/kc/schedule";
    expect(fetchStub.mock.calls.map(([called]) => called)).toEqual([
      `${url}?season=2026&seasontype=2`,
      `${url}?season=2026&seasontype=3`,
    ]);
  });

  it("maps a game", async () => {
    stubEspn(fixture("regular-season"), fixture("postseason-empty"));

    const games = await espnGameSource.fetchGames(chiefs, 2026);

    expect(games[0]).toEqual({
      id: "espn-401872931",
      season: 2026,
      phase: "regular",
      week: 1,
      kickoff: new Date("2026-09-15T00:15:00Z"),
      kickoffConfirmed: true,
      home: { abbreviation: "KC", name: "Kansas City Chiefs" },
      away: { abbreviation: "DEN", name: "Denver Broncos" },
      venue: { name: "Arrowhead Stadium", city: "Kansas City", country: "USA" },
      neutralSite: false,
    });
  });

  it("carries over an unset kickoff time", async () => {
    stubEspn(fixture("regular-season"), fixture("postseason-empty"));

    const games = await espnGameSource.fetchGames(chiefs, 2026);

    expect(games.at(-1)).toMatchObject({ id: "espn-401873178", kickoffConfirmed: false });
  });

  it("includes playoff games in kickoff order", async () => {
    // Recorded from two different seasons, and answered in reverse order on purpose.
    stubEspn(fixture("postseason"), fixture("regular-season"));

    const games = await espnGameSource.fetchGames(chiefs, 2024);

    expect(games).toHaveLength(7);
    expect(games.map(({ kickoff }) => kickoff.getTime())).toEqual(
      games.map(({ kickoff }) => kickoff.getTime()).toSorted((a, b) => a - b),
    );
    expect(games.find(({ id }) => id === "espn-401671889")).toMatchObject({
      phase: "postseason",
      season: 2024,
      neutralSite: true,
    });
  });

  it("names the faulty field of an unexpected response", async () => {
    const invalid = fixture("regular-season");
    delete invalid.events[0].timeValid;
    stubEspn(invalid, fixture("postseason-empty"));

    await expect(espnGameSource.fetchGames(chiefs, 2026)).rejects.toThrow(
      /Unexpected ESPN response[\s\S]*events\[0\]\.timeValid/,
    );
  });

  it("rejects a game without a home team", async () => {
    const invalid = fixture("regular-season");
    for (const competitor of invalid.events[0].competitions[0].competitors) {
      competitor.homeAway = "away";
    }
    stubEspn(invalid, fixture("postseason-empty"));

    await expect(espnGameSource.fetchGames(chiefs, 2026)).rejects.toThrow("has no home team");
  });

  it("reports an HTTP error with the URL", async () => {
    vi.stubGlobal("fetch", async () => new Response("oops", { status: 500 }));

    await expect(espnGameSource.fetchGames(chiefs, 2026)).rejects.toThrow(
      /ESPN request failed \(https:.*\): HTTP 500/,
    );
  });

  it("reports a response that is not JSON", async () => {
    vi.stubGlobal("fetch", async () => new Response("<html>"));

    await expect(espnGameSource.fetchGames(chiefs, 2026)).rejects.toThrow("ESPN request failed");
  });
});
