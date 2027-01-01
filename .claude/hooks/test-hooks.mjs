// Each guard is tested with cases that must be blocked and cases that must pass.
// Run: node .claude/hooks/test-hooks.mjs
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const hooks = dirname(fileURLToPath(import.meta.url));
const githooks = join(hooks, "..", "..", ".githooks");
const sandbox = mkdtempSync(join(tmpdir(), "gameday-hooks-"));
const gitEnv = {
  ...process.env,
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_SYSTEM: "/dev/null",
  GIT_AUTHOR_NAME: "test",
  GIT_AUTHOR_EMAIL: "test@example.invalid",
  GIT_COMMITTER_NAME: "test",
  GIT_COMMITTER_EMAIL: "test@example.invalid",
};
let total = 0;
let failed = 0;

function expect(label, actual, wanted) {
  total++;
  if (actual === wanted) return;
  failed++;
  console.error(`FAIL ${label}: expected ${wanted}, got ${actual}`);
}

function git(dir, ...args) {
  return spawnSync("git", ["-C", dir, ...args], { encoding: "utf8", env: gitEnv });
}

function repository(name, branch) {
  const dir = join(sandbox, name);
  mkdirSync(dir);
  execFileSync("git", ["init", "-q", "-b", "develop", dir], { env: gitEnv });
  git(dir, "commit", "-q", "--allow-empty", "-m", "chore: init");
  git(dir, "branch", "master");
  if (branch !== "develop") git(dir, "switch", "-q", "-c", branch);
  return dir;
}

const feature = repository("feature", "feature/GD-1");
const develop = repository("develop", "develop");
writeFileSync(join(feature, "package.json"), '{"name":"x","dependencies":{}}');

function guard(tool, input, cwd = feature) {
  const run = spawnSync("node", [join(hooks, "guard.mjs")], {
    input: JSON.stringify({ tool_name: tool, tool_input: input, cwd }),
    encoding: "utf8",
    env: gitEnv,
  });
  if (run.status === 2) return "deny";
  return run.stdout ? JSON.parse(run.stdout).hookSpecificOutput.permissionDecision : "pass";
}

const bash = (wanted, command, cwd) =>
  expect(
    `${command.replaceAll("\n", "\\n")}${cwd === develop ? " (on develop)" : ""}`,
    guard("Bash", { command }, cwd),
    wanted,
  );
const tool = (wanted, name, input) =>
  expect(`${name} ${JSON.stringify(input)}`, guard(name, input), wanted);

// .env files
bash("deny", "cat .env");
bash("deny", "rtk read .env.local");
bash("deny", "echo TOKEN=x >> ./.env");
bash("deny", "cp .env /tmp/copy");
bash("deny", "cat .e*");
bash("deny", "git show HEAD:.env");
bash("deny", `node -e "require('fs').readFileSync('.env')"`);
bash("deny", `bash -c "source .env"`);
bash("pass", "cat package.json");
bash("pass", "grep -r process.env src");
bash("pass", `git commit -m "chore: ignore .env files"`);
tool("deny", "Read", { file_path: ".env" });
tool("deny", "Write", { file_path: "config/.env.production", content: "x" });
tool("deny", "Grep", { pattern: "KEY", glob: ".env*" });
tool("pass", "Read", { file_path: "package.json" });
tool("pass", "Write", { file_path: "src/env.ts", content: "x" });

// Force push and direct push
bash("deny", "git push --force origin feature/GD-1");
bash("deny", "git push -f");
bash("deny", "git push --force-with-lease");
bash("deny", "git push origin +feature/GD-1");
bash("deny", "rtk git push --force");
bash("deny", "ls && git -C . push -uf origin feature/GD-1");
bash("deny", "git push origin develop");
bash("deny", "git push origin HEAD:master");
bash("deny", "git push", develop);
bash("pass", "git push -u origin feature/GD-1");
bash("pass", "git push origin v0.1.0");

// Commits on protected branches
bash("deny", `git commit -m "feat: x"`, develop);
bash("deny", `git switch develop && git commit -m "feat: x"`);
bash("deny", "git merge feature/GD-1", develop);
bash("pass", `git commit -m "feat(calendar): add stadium to events"`);
bash("pass", `git switch -c feature/GD-2 && git commit -m "feat: x"`, develop);
bash("pass", "git pull --ff-only", develop);

// --no-verify and hook bypass
bash("deny", `git commit --no-verify -m "feat: x"`);
bash("deny", `git commit -nm "feat: x"`);
bash("deny", "git push --no-verify");
bash("deny", `git -c core.hooksPath=/dev/null commit -m "feat: x"`);
bash("deny", "git config core.hooksPath /dev/null");
bash("pass", "git config core.hooksPath .githooks");
bash("pass", `git commit -m "docs: explain why --no-verify is blocked"`);
bash("pass", "git push -n origin feature/GD-1");

// rm -rf
bash("deny", "rm -rf dist");
bash("deny", "rm -r -f dist");
bash("deny", "sudo /bin/rm -fR /tmp/x");
bash("deny", "find . -name dist -exec rm -rf {} +");
bash("deny", "echo $(rm -rf dist)");
bash("deny", "bash <<EOF\nrm -rf dist\nEOF");
bash("pass", "rm dist/calendar.ics");
bash("pass", "rm -r dist");
bash("pass", "cat > notes.md <<EOF\nnever run rm -rf here\nEOF");

// Attribution
bash("deny", `git commit -m "feat: x" -m "Co-Authored-By: Claude <a@b.c>"`);
bash("deny", `git commit -m "$(cat <<'EOF'\nfeat: x\n\nGenerated with [Claude Code]\nEOF\n)"`);
bash("deny", `git commit --trailer "Co-Authored-By=Claude" -m "feat: x"`);
bash("deny", `gh pr create --title "GD-1 x" --body "Generated with Claude Code"`);
bash("pass", `git commit -m "ci: reject co-author trailers"`);
bash("pass", `gh pr create --title "GD-1 Set up" --body "Adds the guards."`);

// Dependencies and workflows: ask
bash("ask", "pnpm add zod");
bash("ask", "rtk pnpm --filter x add -D vitest");
bash("ask", "npm install lodash");
bash("pass", "pnpm install --frozen-lockfile");
bash("pass", "pnpm test");
bash("ask", "echo x > .github/workflows/ci.yml");
bash("ask", "sed -i '' s/a/b/ .claude/settings.json");
bash("pass", "cat .github/workflows/ci.yml");
bash("pass", "node .claude/hooks/test-hooks.mjs");
tool("ask", "Edit", { file_path: ".github/workflows/ci.yml", old_string: "a", new_string: "b" });
tool("ask", "Write", { file_path: "package.json", content: '{"dependencies":{"zod":"4"}}' });
tool("pass", "Write", { file_path: "package.json", content: '{"name":"y","dependencies":{}}' });
expect("Monitor is inspected", guard("Monitor", { command: "rm -rf x" }), "deny");
expect(
  "terminal is inspected",
  guard("mcp__terminal__run_in_terminal", { command: "git push -f" }),
  "deny",
);

// Format and Stop hooks, with stand-in tools
function hook(script, root, event) {
  return spawnSync("node", [join(hooks, script)], {
    input: JSON.stringify({ cwd: root, ...event }),
    encoding: "utf8",
    env: { ...process.env, CLAUDE_PROJECT_DIR: root },
  });
}

function stub(root, name, body) {
  const file = join(root, "node_modules", ".bin", name);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `#!/bin/sh\n${body}\n`);
  chmodSync(file, 0o755);
}

const project = join(sandbox, "project");
mkdirSync(project);
const edited = { tool_input: { file_path: join(project, "a.ts") } };
writeFileSync(edited.tool_input.file_path, "");
expect("stop passes when not initialized", hook("stop-check.mjs", project, {}).stdout, "");
expect("format passes when not initialized", hook("format.mjs", project, edited).status, 0);

writeFileSync(join(project, "package.json"), "{}");
stub(project, "vitest", "exit 0");
stub(project, "biome", "exit 0");
expect("stop passes when checks pass", hook("stop-check.mjs", project, {}).stdout, "");
expect("format passes on a valid file", hook("format.mjs", project, edited).status, 0);

stub(project, "vitest", "echo boom; exit 1");
stub(project, "biome", "exit 1");
const first = JSON.parse(hook("stop-check.mjs", project, {}).stdout);
expect("stop blocks when checks fail", first.decision, "block");
const second = JSON.parse(hook("stop-check.mjs", project, { stop_hook_active: true }).stdout);
expect("stop does not block twice", second.decision, undefined);
expect("format reports a failure", hook("format.mjs", project, edited).status, 2);

// Git hooks, on a real repository and remote
const remote = join(sandbox, "remote.git");
execFileSync("git", ["init", "-q", "--bare", remote], { env: gitEnv });
const clone = repository("clone", "develop");
git(clone, "remote", "add", "origin", remote);
git(clone, "push", "-q", "origin", "develop", "master");
git(clone, "config", "core.hooksPath", githooks);
const commit = (message) => git(clone, "commit", "-q", "--allow-empty", "-m", message).status;

expect("git: commit on develop is rejected", commit("feat: x"), 1);
git(clone, "switch", "-q", "-c", "feature/GD-9");
expect("git: commit on a feature branch passes", commit("feat: x"), 0);
expect("git: attribution is rejected", commit("feat: x\n\nCo-Authored-By: A <a@b.c>") !== 0, true);
expect("git: uppercase subject is rejected", commit("feat: Add x") !== 0, true);
expect("git: ticket key in subject is rejected", commit("feat: GD-9 x") !== 0, true);
expect("git: lowercase ticket key is rejected", commit("docs: align gd-04") !== 0, true);
expect("git: final period is rejected", commit("feat: x.") !== 0, true);
expect("git: free-form subject is rejected", commit("add x") !== 0, true);
expect("git: uppercase in the body passes", commit("feat(calendar): x\n\nUses ESPN."), 0);
expect(
  "git: push of a feature branch passes",
  git(clone, "push", "-q", "origin", "feature/GD-9").status,
  0,
);
git(clone, "commit", "-q", "--amend", "--allow-empty", "-m", "feat: rewritten");
expect(
  "git: force push is rejected",
  git(clone, "push", "-q", "--force", "origin", "feature/GD-9").status !== 0,
  true,
);
expect(
  "git: direct push to master is rejected",
  git(clone, "push", "-q", "origin", "feature/GD-9:master").status !== 0,
  true,
);
git(clone, "switch", "-q", "develop");
expect(
  "git: merge into develop is rejected",
  git(clone, "merge", "--no-ff", "-q", "feature/GD-9").status !== 0,
  true,
);

rmSync(sandbox, { recursive: true, force: true });
console.log(`${total - failed}/${total} cases passed`);
process.exit(failed ? 1 : 0);
