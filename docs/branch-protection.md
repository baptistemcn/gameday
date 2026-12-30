# Protecting `develop` and `master`

Branch rules and GitHub Pages need a public repository, or a paid plan for a private one.

Do this once the setup pull request is merged and CI has run at least once (status checks
can only be selected after their first run). `master` does not have the workflow until
the first release.

## Repository settings

1. **General → Default branch:** `develop`.
2. **General → Pull Requests:** allow merge commits only (disable squash and rebase).
3. **General → Pull Requests:** keep "Automatically delete head branches" **off**: a
   release branch is needed for its second pull request.

## Branch ruleset

**Settings → Rules → Rulesets → New ruleset → New branch ruleset**

- Name: `protected-branches`, enforcement: **Active**, bypass list: empty.
- Target branches: include `develop` and `master`.
- Enable:
  - Restrict deletions
  - Block force pushes
  - Require a pull request before merging (0 approvals while you work alone)
  - Require status checks to pass: `guards`, `conventions`, `quality`

## Tag ruleset

**New tag ruleset**, target `v*`: enable Restrict updates and Restrict deletions.

## Verify

A direct `git push origin develop` with a new commit must be rejected by GitHub (use
`--no-verify` yourself to get past the local hook for this test).
