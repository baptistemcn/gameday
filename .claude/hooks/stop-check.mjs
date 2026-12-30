// Stop hook: types, lint and tests must pass before Claude ends its turn.
// It blocks only once per turn (stop_hook_active), so it cannot loop forever.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const event = JSON.parse(readFileSync(0, "utf8"));
const root = process.env.CLAUDE_PROJECT_DIR ?? event.cwd;
const bin = (name) => join(root, "node_modules", ".bin", name);

const warn = (message) => {
  process.stdout.write(JSON.stringify({ systemMessage: `[stop-check] ${message}` }));
  process.exit(0);
};

// Not initialized yet: nothing to check.
if (!existsSync(join(root, "package.json"))) process.exit(0);
if (!existsSync(join(root, "node_modules"))) warn("Checks skipped: run pnpm install.");

const checks = [
  { name: "types", tool: "tsc", args: ["--noEmit"], needs: "tsconfig.json" },
  { name: "lint", tool: "biome", args: ["check", "."] },
  { name: "tests", tool: "vitest", args: ["run", "--passWithNoTests"] },
];

const failures = [];
for (const { name, tool, args, needs } of checks) {
  if (!existsSync(bin(tool)) || (needs && !existsSync(join(root, needs)))) continue;
  const run = spawnSync(bin(tool), args, {
    cwd: root,
    encoding: "utf8",
    timeout: 90_000,
    env: { ...process.env, CI: "true" },
  });
  if (run.status !== 0) {
    const output = `${run.stdout ?? ""}${run.stderr ?? ""}${run.error?.message ?? ""}`;
    failures.push(`## ${name} failed\n${output.slice(-3000)}`);
  }
}

if (failures.length) {
  if (event.stop_hook_active) warn("Checks are still failing. Do not consider the work done.");
  process.stdout.write(JSON.stringify({ decision: "block", reason: failures.join("\n") }));
}
