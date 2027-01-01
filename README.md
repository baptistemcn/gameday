# gameday

> `gameday` is a code name.

A game calendar for French fans of the NFL and College Football. A program fetches the
followed teams' games and publishes an `.ics` file to subscribe to, with the date, time,
stadium, and the French TV channels and streaming platforms, free and paid.

**Status:** early development. There is no calendar to generate or subscribe to yet.

## Roadmap

| Version | Scope |
| --- | --- |
| v0.1 | Kansas City Chiefs, `.ics` generated manually (game, date, stadium) |
| v0.2 | Automatic publishing and subscription |
| v0.3 | French broadcasters |
| v0.4 | Multiple teams through a config file |
| v0.5 | College Football |
| v1.0 | Hardening, failure alerts, documentation |

## Prerequisites

- Git
- Node.js, in the version given in [`.nvmrc`](.nvmrc)
- pnpm, in the version given by `packageManager` in [`package.json`](package.json)

## Installation

```sh
git clone https://github.com/baptistemcn/gameday.git
cd gameday
pnpm install
git config core.hooksPath .githooks
```

The last command enables the project's git hooks. Run it once per clone.

## Commands

| Command | Description |
| --- | --- |
| `pnpm lint` | Check linting and formatting with Biome |
| `pnpm format` | Apply Biome fixes and formatting |
| `pnpm typecheck` | Type-check with TypeScript |
| `pnpm test` | Run the tests with Vitest |
| `node .claude/hooks/test-hooks.mjs` | Test the guard hooks |

## Contributing

Work is tracked in [`docs/tickets/`](docs/tickets/), not in GitHub issues. The project
follows GitFlow: one branch and one pull request per ticket, with
[Conventional Commits](https://www.conventionalcommits.org/). The full rules are in
[`CLAUDE.md`](CLAUDE.md).

## Data

The game data comes from an **unofficial ESPN API**. It is undocumented and may change or
stop working without notice. This project is not affiliated with ESPN, the NFL or the
NCAA.
