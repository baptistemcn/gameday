# ESPN API

Unofficial and undocumented: what follows was observed on 2027-01-01 with the Chiefs.

```text
https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/kc/schedule?season=2026&seasontype=2
```

## Season types

| `seasontype` | Games |
| --- | --- |
| 1 | Preseason (not fetched) |
| 2 | Regular season |
| 3 | Playoffs |

We always pass `seasontype`: without it, the 2026 call returned the regular season only.

## Playoffs

- Same URL with `seasontype=3`, same event format (checked on the 2023 and 2024 seasons).
- Without any playoff game, the answer is HTTP 200 with an empty `events` list. This is
  normal, not an error.
- `week.number` counts playoff rounds, from 1 (Wild Card) to 5 (Super Bowl).
- The Super Bowl has `neutralSite: true`.

## Things to know

- The season is the year it started: the January 2027 games belong to 2026.
- The top-level `season` field is the current season, not the requested one. Use the
  `season` of each event.
- Dates are UTC. With `timeValid: false`, the date is a placeholder (05:00 UTC for week 18
  of 2026, noted "Flex Game: 1/9 or 1/10"): the day is not certain either.
