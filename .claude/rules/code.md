# Code rules

- Only `src/games/sources/espn/` knows the ESPN format. Validate every response with Zod.
- Each game has a stable ID derived from the ESPN event ID, never from date or teams.
- Never publish an empty or abnormally incomplete calendar: fail the run and keep the
  previously published file. The threshold is set in the v0.2 plan.
- Imports use the `.ts` extension, and reach another folder through `#/`
  (`#/teams/index.ts`), never `../`.
- Tests sit next to the code (`*.test.ts`) and use recorded fixtures, never the network.
- No comments in the code: make names explicit, and put explanations in `docs/`.
- Space the code out: separate logical steps with blank lines.
