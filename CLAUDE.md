# gameday (code name)

## Goal

A French NFL and College Football fan's game calendar. A program fetches the followed
teams' games and publishes an `.ics` file to subscribe to: date, time, stadium, French
TV channels and streaming platforms (free and paid, list them all). Other people will
subscribe to it.

## Architecture

GitHub Actions every 6 h → fetch → filter followed teams → build `.ics` → publish to
GitHub Pages. No website and no database for now.

The schedule runs from `develop` (default branch); the publish workflow must check out
`master`, so subscribers only get released code.

Stack: strict TypeScript, pnpm (single package), Biome, Vitest, Zod.

## Roadmap

| Version | Scope |
| --- | --- |
| v0.1 | Kansas City Chiefs, `.ics` generated manually (game, date, stadium) |
| v0.2 | Automatic publishing and subscription |
| v0.3 | French broadcasters |
| v0.4 | Multiple teams through a config file |
| v0.5 | College Football |
| v1.0 | Hardening, failure alerts, documentation |

## Commands

Node version in `.nvmrc`, pnpm version in `packageManager`. Node runs the TypeScript
sources directly (no build step): imports use the `.ts` extension, and
reach another folder through `#/` (`#/teams/index.ts`), never `../`.

```sh
pnpm install
pnpm lint        # biome check .
pnpm format      # biome check --write .
pnpm typecheck   # tsc --noEmit
pnpm test        # vitest run
node .claude/hooks/test-hooks.mjs      # guard tests
git config core.hooksPath .githooks    # once per clone
```

## Structure

The code is organized by business domain. Each data source lives under the domain it
feeds, behind an interface owned by that domain (adapter pattern).

```text
src/games/              what a game is
  game.ts
  game-source.ts        interface the sources implement
  sources/espn/         ESPN client, Zod schemas, mapping
src/teams/              followed teams (config file source in v0.4)
src/broadcasters/       who airs a game in France (v0.3): rules and manual overrides
src/calendar/           turns games into events
  ics/                  output format
src/main.ts             picks the sources and connects the domains
docs/tickets/           GD-<n>.md, the single source of truth for work
.claude/                settings, hooks, skills
.githooks/              git hooks
```

- Each domain has one public entry point (`index.ts`); other domains import only that,
  never a `sources/` folder. Only `main.ts` may pick a source.
- Dependencies go one way, without cycles: `calendar` uses `games` and `broadcasters`,
  `broadcasters` uses `games`, `games` uses `teams`.
- Domains call each other directly (no event bus). Prefer pure functions; no factory or
  dependency injection container.
- Create a domain only in the version that needs it.

Tests sit next to the code (`*.test.ts`) and use recorded fixtures, never the network.

## Data

- Unofficial ESPN API, e.g.
  `https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/kc/schedule?season=2026`
- Dates are UTC. `"timeValid": false` means the kickoff time is not set.
- That call returns the regular season only. Open point: playoffs.
- A season spans two calendar years (January games belong to the previous season):
  compute it, do not hardcode it.
- No reliable per-game French broadcaster source: time-slot rules plus manual overrides.

## Code rules

- Only `src/games/sources/espn/` knows the ESPN format. Validate every response with Zod.
- Each game has a stable ID derived from the ESPN event ID, never from date or teams.
- Never publish an empty or abnormally incomplete calendar: fail the run and keep the
  previously published file. The threshold is set in the v0.2 plan.

## Working rules

- One version at a time. Present a plan and wait for approval before writing any code.
- Code, commits, tickets and docs in English. Calendar events in French.
- Never present an unconfirmed channel or kickoff time as confirmed; say so in the event
  (e.g. "Horaire à confirmer", "Diffuseur à confirmer").
- Propose a version's tickets and wait for approval before creating the files.
- Keep ticket statuses up to date. Tag a version once all its tickets are done.
- Use the `ticket` and `release` skills.

## Git (GitFlow)

| Branch | From | Pull request into |
| --- | --- | --- |
| `develop` (default, integration) | | |
| `master` (released code, tags) | | |
| `feature/GD-<n>` | `develop` | `develop` |
| `chore/GD-<n>` (tooling, configuration) | `develop` | `develop` |
| `release/x.y.z` | `develop` | `master`, then `develop` |
| `hotfix/GD-<n>` | `master` | `master`, then `develop` |

- One branch and one pull request per ticket. Releases have no ticket.
- Ticket numbers have at least two digits: `GD-02`, `GD-12` (`GD-1` predates this).
- Never commit or push directly to `develop` or `master`; never force push.
- Conventional Commits without the ticket key: `feat(calendar): add stadium to events`.
  The subject is entirely lowercase (acronyms included), with no final period.
- One logical change per commit: split a commit that does several things.
- PR title: `GD-12 <summary>`; for releases: `chore(release): 0.1.0`.
- Merge pull requests with a merge commit (no squash, no rebase).
- No signature or attribution in commits or pull requests: no `Co-Authored-By`, no
  "Generated with Claude Code".
- GitHub issues are not used.
