# GD-1 Set up repository and Claude Code configuration

- **Version:** v0.1
- **Status:** done

## Description

Record the project context and working rules, and add the guards, skills and CI needed
before any application code is written.

## Acceptance criteria

- [x] `CLAUDE.md` covers goal, architecture, roadmap, commands, structure, conventions
      and working rules
- [x] `.env` access, force push, commits to protected branches, `--no-verify`, `rm -rf`
      and attribution are blocked
- [x] Adding a dependency or changing a workflow asks for confirmation
- [x] Edited files are formatted; the Stop hook checks types, lint and tests
- [x] `ticket` and `release` skills exist
- [x] CI runs on every pull request into `develop` and `master`
- [x] Branch protection steps are documented
- [x] `node .claude/hooks/test-hooks.mjs` passes
