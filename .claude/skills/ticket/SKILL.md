---
name: ticket
description: Propose, create, start or close a gameday ticket (docs/tickets/GD-<n>.md) and its GitFlow branch. Use whenever work is planned, begins or ends.
argument-hint: "new <version> | start GD-<n> [chore|hotfix] | close GD-<n>"
---

Request: $ARGUMENTS

Tickets live only in `docs/tickets/` (no GitHub issues). Statuses: `todo`,
`in progress`, `done`.

## new

1. Read the roadmap in `CLAUDE.md` and the existing tickets.
2. Propose the tickets in the conversation (title, description, acceptance criteria).
3. **Stop and wait for the user's approval.**
4. Number them after the highest existing `GD-<n>`, with at least two digits (`GD-02`),
   and create one file each from [template.md](template.md), status `todo`.

Ticket files are committed on a `feature/GD-<n>` or `chore/GD-<n>` branch, like any change: the files of a
new version can travel with its first ticket.

## start

1. Read the ticket. Check the working tree is clean; if not, stop and ask.
2. `git switch develop && git pull --ff-only && git switch -c <type>/GD-<n>`, where
   `<type>` is `feature`, or `chore` for tooling and configuration.
   Hotfix: same from `master`, branch `hotfix/GD-<n>`.
3. Set the status to `in progress`.
4. Present an implementation plan and **wait for approval before writing code**.

## close

1. Check each acceptance criterion and tick it. If one fails, stop and report it.
2. Run `pnpm lint`, `pnpm typecheck`, `pnpm test` (and the guard tests if `.claude/` or
   `.githooks/` changed).
3. Set the status to `done` (it takes effect when the pull request is merged).
4. Commit with Conventional Commits, without the ticket key and without attribution.
5. Ask before pushing. Open the pull request titled `GD-<n> <summary>`:
   - feature or chore: base `develop`;
   - hotfix: base `master`, then a second one into `develop`. Bump the patch version and
     update `CHANGELOG.md` on the hotfix branch, and tag it with the `release` skill.
6. Use `gh pr create` if available; otherwise give the user the link
   `https://github.com/<owner>/<repo>/compare/<base>...<branch>?expand=1`.

The user merges. Never merge or enable auto-merge yourself.
