# gameday (code name)

Architecture, code and data rules are in `.claude/rules/`.

## Goal

A French NFL and College Football fan's game calendar. A program fetches the followed
teams' games and publishes an `.ics` file to subscribe to: date, time, stadium, French
TV channels and streaming platforms (free and paid, list them all). Other people will
subscribe to it.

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
sources directly (no build step).

```sh
pnpm install
pnpm lint        # biome check .
pnpm format      # biome check --write .
pnpm typecheck   # tsc --noEmit
pnpm test        # vitest run
node .claude/hooks/test-hooks.mjs      # guard tests
git config core.hooksPath .githooks    # once per clone
```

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
