# Data

- Unofficial ESPN API, e.g.
  `https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/kc/schedule?season=2026`
- Dates are UTC. `"timeValid": false` means the kickoff time is not set.
- That call returns the regular season only: playoffs need `&seasontype=3`
  (see `docs/espn-api.md`).
- A season spans two calendar years (January games belong to the previous season):
  compute it, do not hardcode it.
- No reliable per-game French broadcaster source: time-slot rules plus manual overrides.
