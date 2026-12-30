---
name: release
description: Release a gameday version with GitFlow (tests, version bump, changelog, tag).
argument-hint: "<x.y.z>"
disable-model-invocation: true
---

Release version: $ARGUMENTS (roadmap v0.1 is `0.1.0`; a hotfix bumps the patch).

Stop at the first failure and report it.

## Prepare

1. Every ticket of the version in `docs/tickets/` is `done`; otherwise list them and stop.
2. Clean tree, then `git switch develop && git pull --ff-only`.
3. `git switch -c release/x.y.z`.
4. Run `pnpm lint`, `pnpm typecheck`, `pnpm test`. All must pass.
5. Set `version` in `package.json`.
6. Add a `CHANGELOG.md` section (Keep a Changelog format) from
   `git log <last-tag>..HEAD --no-merges` (all history for the first release).
7. Commit `chore(release): x.y.z`.
8. Ask before pushing. Open a PR into `master` titled `chore(release): x.y.z`.
9. **Wait for the user to merge it** (merge commit).

## Tag and merge back

1. `git switch master && git pull --ff-only`.
2. `git tag -a vx.y.z -m "vx.y.z"`, then ask before `git push origin vx.y.z`.
3. Open a PR from `release/x.y.z` into `develop` with the same title.
4. Once both are merged, delete the release branch.

For a hotfix, the version bump and changelog are already on `hotfix/GD-<n>`: only do the
tag step after its merge into `master`.
