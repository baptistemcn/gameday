// PostToolUse hook: formats the edited file with Biome, once it is installed.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";

const FORMATTED = [".ts", ".tsx", ".js", ".mjs", ".cjs", ".json", ".jsonc"];

const event = JSON.parse(readFileSync(0, "utf8"));
const root = process.env.CLAUDE_PROJECT_DIR ?? event.cwd;
const target = event.tool_input?.file_path;
const biome = join(root, "node_modules", ".bin", "biome");

if (target && existsSync(biome) && FORMATTED.includes(extname(target))) {
  const file = resolve(root, target);
  if (existsSync(file) && !relative(root, file).startsWith("..")) {
    const run = spawnSync(biome, ["format", "--write", "--no-errors-on-unmatched", file], {
      cwd: root,
      encoding: "utf8",
    });
    if (run.status !== 0) {
      process.stderr.write(`Biome could not format ${target}:\n${run.stderr || run.stdout}`);
      process.exit(2);
    }
  }
}
