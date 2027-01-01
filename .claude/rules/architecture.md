# Architecture

GitHub Actions every 6 h → fetch → filter followed teams → build `.ics` → publish to
GitHub Pages. No website and no database for now.

The schedule runs from `develop` (default branch); the publish workflow must check out
`master`, so subscribers only get released code.

Stack: strict TypeScript, pnpm (single package), Biome, Vitest, Zod.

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
