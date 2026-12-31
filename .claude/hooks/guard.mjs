// PreToolUse guard: inspects commands and file accesses before they run.
// It is a safety net against mistakes, not a sandbox.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { basename, resolve } from "node:path";

const PROTECTED_BRANCHES = ["develop", "master", "main"];
const SHELL_TOOLS = ["Bash", "Monitor"];
const WRITE_TOOLS = ["Edit", "Write", "NotebookEdit"];
const DEPENDENCY_KEYS = [
  "dependencies",
  "devDependencies",
  "peerDependencies",
  "optionalDependencies",
];
const ENV_FILE = /^\.env($|\.|rc$)/i;
const GUARDED_PATH =
  /(^|\/)(\.github(\/workflows(\/.*)?)?\/?$|\.github\/workflows\/|\.claude\/(settings[^/]*\.json|hooks(\/|$))|\.githooks(\/|$))/;
const ATTRIBUTION = [
  /(^|\n|["'=])[ \t]*co-authored-by[ \t]*[:=]/i,
  /generated with \[?claude/i,
  /claude-session[ \t]*:/i,
  /claude\.ai\/code\//i,
];

const findings = [];
const deny = (reason) => findings.push({ decision: "deny", reason });
const ask = (reason) => findings.push({ decision: "ask", reason });

// ---------- Shell parsing ----------

// Removes heredoc bodies (they are data), keeping those fed to a shell.
function stripHeredocs(source, nested) {
  const lines = source.split("\n");
  const kept = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    kept.push(line);
    const markers = [...line.matchAll(/(?<!<)<<(?!<)-?[ \t]*\\?(["']?)([A-Za-z_]\w*)\1/g)];
    for (const marker of markers) {
      const body = [];
      while (i + 1 < lines.length && lines[i + 1].trim() !== marker[2]) body.push(lines[++i]);
      i++;
      if (/(^|[|;&\s/])(ba|z|da)?sh(\s|$)/.test(line)) nested.push(body.join("\n"));
    }
  }
  return kept.join("\n");
}

// Returns the index of the parenthesis closing the one opened just before `start`.
function closingParen(source, start) {
  let depth = 1;
  let quote = "";
  for (let i = start; i < source.length; i++) {
    const c = source[i];
    if (c === "\\" && quote !== "'") i++;
    else if (quote) quote = c === quote ? "" : quote;
    else if (c === "'" || c === '"') quote = c;
    else if (c === "(") depth++;
    else if (c === ")" && --depth === 0) return i;
  }
  return source.length;
}

// Splits a command line into segments of words and redirections.
function parse(input) {
  const nested = [];
  const source = stripHeredocs(input, nested);
  const segments = [];
  let segment = { words: [], redirects: [] };
  let word = null;
  let redirect = "";

  const add = (text, glob = false) => {
    word ??= { value: "", glob: false };
    word.value += text;
    word.glob ||= glob;
  };
  const endWord = () => {
    if (!word) return;
    if (redirect) segment.redirects.push({ op: redirect, ...word });
    else segment.words.push(word);
    word = null;
    redirect = "";
  };
  const endSegment = () => {
    endWord();
    if (segment.words.length || segment.redirects.length) segments.push(segment);
    segment = { words: [], redirects: [] };
  };
  // Reads `$(...)` or backticks starting at i; returns the last index consumed.
  const substitution = (i) => {
    const isParen = source[i] === "$";
    const start = i + (isParen ? 2 : 1);
    const found = isParen ? closingParen(source, start) : source.indexOf("`", start);
    const end = found < 0 ? source.length : found;
    nested.push(source.slice(start, end));
    add("$()");
    return end;
  };
  const isSubstitution = (i) => source[i] === "`" || (source[i] === "$" && source[i + 1] === "(");

  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (c === "\\") {
      if (source[i + 1] !== "\n") add(source[i + 1] ?? "");
      i++;
    } else if (c === "'") {
      const found = source.indexOf("'", i + 1);
      const end = found < 0 ? source.length : found;
      add(source.slice(i + 1, end));
      i = end;
    } else if (c === '"') {
      add("");
      for (i++; i < source.length && source[i] !== '"'; i++) {
        if (source[i] === "\\" && '"\\$`'.includes(source[i + 1])) add(source[++i]);
        else if (isSubstitution(i)) i = substitution(i);
        else add(source[i]);
      }
    } else if (isSubstitution(i)) {
      i = substitution(i);
    } else if (c === "#" && !word) {
      while (i + 1 < source.length && source[i + 1] !== "\n") i++;
    } else if (c === " " || c === "\t") {
      endWord();
    } else if (c === ">" || c === "<" || (c === "&" && source[i + 1] === ">")) {
      if (word && /^\d+$/.test(word.value)) word = null;
      endWord();
      let op = c;
      while (">&|<".includes(source[i + 1] ?? " ")) op += source[++i];
      redirect = op;
    } else if (";\n&|()".includes(c)) {
      endSegment();
    } else {
      add(c, "*?[".includes(c));
    }
  }
  endSegment();
  return { segments, nested };
}

// ---------- Rules ----------

function globMatchesEnv(name) {
  const pattern = name
    .replace(/[.+^${}()|\\]/g, "\\$&")
    .replace(/\*/g, ".*")
    .replace(/\?/g, ".");
  try {
    const regex = new RegExp(`^${pattern}$`, "i");
    return [".env", ".env.local", ".envrc"].some((file) => regex.test(file));
  } catch {
    return false;
  }
}

function refersToEnv(value, glob = false) {
  return value.split(/[=:@]/).some((part) => {
    const name = part.replace(/\/+$/, "").split("/").pop();
    if (ENV_FILE.test(name)) return true;
    return glob && name.startsWith(".") && /[*?[]/.test(name) && globMatchesEnv(name);
  });
}

function currentBranch(context) {
  if (context.branch !== undefined) return context.branch;
  try {
    return execFileSync("git", ["-C", context.dir, "symbolic-ref", "--short", "-q", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
}

function isLocalBranch(dir, name) {
  try {
    execFileSync("git", ["-C", dir, "rev-parse", "--verify", "-q", `refs/heads/${name}`], {
      stdio: "ignore",
    });
    return true;
  } catch {
    return false;
  }
}

// True when a short-option cluster such as -anm contains `flag`.
function hasShortFlag(word, flag, takesValue = "") {
  if (!/^-[A-Za-z]/.test(word)) return false;
  for (const letter of word.slice(1)) {
    if (letter === flag) return true;
    if (takesValue.includes(letter)) return false;
  }
  return false;
}

function checkPush(args, context) {
  const forced = args.some(
    (a) => /^--(force|mirror)/.test(a) || hasShortFlag(a, "f", "o") || /^\+./.test(a),
  );
  if (forced) deny("Force push is forbidden.");
  if (args.includes("--all")) deny("git push --all would push protected branches.");

  const positional = args.filter((a) => !a.startsWith("-"));
  const refspecs = positional.slice(1);
  if (!refspecs.length) {
    if (!args.includes("--tags") && PROTECTED_BRANCHES.includes(currentBranch(context)))
      deny("Direct push to a protected branch is forbidden: open a pull request.");
    return;
  }
  for (const refspec of refspecs) {
    let target = refspec.replace(/^\+/, "").split(":").pop();
    if (target === "HEAD" || target === "@") target = currentBranch(context);
    if (PROTECTED_BRANCHES.includes(target.replace(/^refs\/heads\//, "")))
      deny(`Direct push to ${target} is forbidden: open a pull request.`);
  }
}

function checkGit(words, context) {
  let i = 1;
  const local = { ...context };
  for (; i < words.length && words[i].startsWith("-"); i++) {
    const option = words[i];
    if (option === "-C") {
      local.dir = resolve(local.dir, words[++i] ?? ".");
      local.branch = undefined;
    } else if (option === "-c") {
      if (/^core\.hookspath=/i.test(words[++i] ?? "")) deny("Overriding git hooks is forbidden.");
    } else if (option === "--git-dir" || option === "--work-tree") i++;
  }
  const sub = words[i];
  const args = words.slice(i + 1);
  if (!sub) return;

  if (args.some((a) => a.startsWith("--no-veri"))) deny("--no-verify is forbidden.");
  if (sub === "commit" && args.some((a) => hasShortFlag(a, "n", "mFCct")))
    deny("git commit -n (--no-verify) is forbidden.");
  if (sub === "push") checkPush(args, local);

  if (sub === "config") {
    const key = args.findIndex((a) => /^core\.hookspath$/i.test(a));
    const value = args[key + 1];
    if (key >= 0 && (args.includes("--unset") || (value && value !== ".githooks")))
      deny("Changing core.hooksPath would disable the git hooks.");
  }

  if (sub === "switch" || sub === "checkout") {
    const create = args.findIndex((a) => /^-[cCbB]$|^--(force-)?create$/.test(a));
    const positional = args.filter((a) => !a.startsWith("-"));
    if (create >= 0) context.branch = args[create + 1];
    else if (!args.includes("--") && positional.length === 1) {
      if (isLocalBranch(local.dir, positional[0])) context.branch = positional[0];
    }
    return;
  }

  const writesHistory =
    ["commit", "cherry-pick", "revert", "am", "rebase"].includes(sub) ||
    ((sub === "merge" || sub === "pull") && !args.includes("--ff-only"));
  if (writesHistory && !args.includes("--abort")) {
    const branch = currentBranch(local);
    if (PROTECTED_BRANCHES.includes(branch))
      deny(`git ${sub} on ${branch} is forbidden: work on a feature, release or hotfix branch.`);
  }
}

function checkPackageManager(words) {
  const args = [];
  for (let i = 1; i < words.length; i++) {
    if (["--filter", "-F", "-C", "--dir", "--prefix"].includes(words[i])) i++;
    else if (!words[i].startsWith("-")) args.push(words[i]);
  }
  const [sub, next] = args;
  const adds =
    sub === "add" ||
    (sub === "global" && next === "add") ||
    (["install", "i", "in"].includes(sub) && args.length > 1) ||
    (sub === "pkg" && next === "set" && words.some((w) => /dependencies/i.test(w)));
  if (adds) ask("This command adds a dependency.");
}

function checkGuardedPaths(command, words, redirects) {
  if (redirects.some((r) => r.op.includes(">") && GUARDED_PATH.test(r.value)))
    ask("This command writes to workflows or guard configuration.");
  const args = words.slice(1);
  if (!args.some((a) => GUARDED_PATH.test(a))) return;
  const readOnly =
    [
      "cat",
      "ls",
      "grep",
      "rg",
      "head",
      "tail",
      "less",
      "wc",
      "diff",
      "stat",
      "node",
      "read",
    ].includes(command) ||
    (command === "git" &&
      ["add", "diff", "log", "show", "status", "blame", "commit", "config"].includes(args[0])) ||
    (command === "sed" && !args.some((a) => a.startsWith("-i"))) ||
    (command === "find" && !args.some((a) => a === "-delete" || a.startsWith("-exec")));
  if (!readOnly) ask("This command may change workflows or guard configuration.");
}

const WRAPPERS = [
  "sudo",
  "env",
  "command",
  "builtin",
  "exec",
  "nohup",
  "nice",
  "time",
  "timeout",
  "stdbuf",
  "xargs",
  "rtk",
  "noglob",
  "corepack",
  "caffeinate",
];
const KEYWORDS = ["then", "do", "else", "elif", "if", "while", "until", "!", "{", "}"];
const OPTIONS_WITH_VALUE = ["-u", "-n", "-I", "-P", "-L", "-s", "-E", "-d"];

function unwrap(words) {
  let rest = [...words];
  for (;;) {
    while (rest.length && (KEYWORDS.includes(rest[0]) || /^\w+\+?=/.test(rest[0]))) rest.shift();
    if (!rest.length || !WRAPPERS.includes(basename(rest[0]))) return rest;
    const wrapper = basename(rest.shift());
    while (rest.length && rest[0].startsWith("-")) {
      const option = rest.shift();
      if (OPTIONS_WITH_VALUE.includes(option)) rest.shift();
    }
    if (wrapper === "timeout") rest.shift();
    if (wrapper === "rtk") {
      while (["bypass", "proxy", "test", "err", "summary", "run"].includes(rest[0])) rest.shift();
      while (rest[0]?.startsWith("-")) rest.shift();
      if (rest.length === 1 && rest[0].includes(" ")) rest = rest[0].split(/\s+/);
    }
  }
}

function checkSegment({ words, redirects }, context, depth) {
  const all = words.map((w) => w.value);
  const rest = unwrap(all);
  const command = rest.length ? basename(rest[0]) : "";

  // Commit messages and pull request texts may mention .env files.
  const textOptions = ["-m", "--message", "--title", "--body", "-t", "-b"];
  const hasText = command === "git" || command === "gh";
  const touched = [
    ...words.filter((_, i) => !(hasText && textOptions.includes(words[i - 1]?.value))),
    ...redirects,
  ];
  if (touched.some((w) => refersToEnv(w.value, w.glob))) deny("Access to .env files is forbidden.");

  if (/^(node|bun|deno|python3?|ruby|perl|php|awk|osascript)$/.test(command)) {
    if (rest.some((a) => /(^|[/'"` (])\.env(\.[\w-]+)?(['"` )]|$)/i.test(a)))
      deny("Access to .env files is forbidden.");
  }

  if (command === "cd" && rest[1]) {
    context.dir = resolve(context.dir, rest[1]);
    context.branch = undefined;
  }
  if (command === "rm") {
    const recursive = rest.some((a) => a === "--recursive" || /^-[A-Za-z]*[rR]/.test(a));
    const force = rest.some((a) => a === "--force" || /^-[A-Za-z]*f/.test(a));
    if (recursive && force) deny("rm -rf is forbidden.");
  }
  if (command === "git") checkGit(rest, context);
  if (["pnpm", "npm", "yarn", "bun"].includes(command)) checkPackageManager(rest);
  checkGuardedPaths(command, rest, redirects);

  if (/^(ba|z|da)?sh$/.test(command)) {
    const flag = rest.findIndex((a) => /^-[a-z]*c[a-z]*$/.test(a));
    if (flag >= 0 && rest[flag + 1]) checkCommand(rest[flag + 1], context, depth + 1);
  }
  if (command === "eval") checkCommand(rest.slice(1).join(" "), context, depth + 1);
  if (command === "find") {
    const start = rest.findIndex((a) => a === "-exec" || a === "-execdir");
    if (start >= 0) {
      const inner = rest.slice(start + 1).map((value) => ({ value, glob: false }));
      checkSegment({ words: inner, redirects: [] }, context, depth + 1);
    }
  }
}

function checkCommand(command, context, depth = 0) {
  if (depth > 5) return ask("Command is too deeply nested to be inspected.");
  const { segments, nested } = parse(command);
  for (const inner of nested) checkCommand(inner, { ...context }, depth + 1);
  for (const segment of segments) checkSegment(segment, context, depth);
}

function checkAttribution(command) {
  const writesText = /\bgit\b[^\n]*\b(commit|merge|tag|notes)\b|\bgh\s+(pr|release)\b/.test(
    command,
  );
  if (writesText && ATTRIBUTION.some((pattern) => pattern.test(command)))
    deny("No signature or attribution in commits or pull requests.");
}

// ---------- File tools ----------

function dependencies(text) {
  const json = JSON.parse(text);
  return JSON.stringify(DEPENDENCY_KEYS.map((key) => Object.entries(json[key] ?? {}).sort()));
}

function changesDependencies(tool, input, path) {
  try {
    const before = existsSync(path) ? readFileSync(path, "utf8") : "{}";
    let after = input.content;
    if (tool === "Edit") {
      const { old_string: from, new_string: to, replace_all: every } = input;
      after = every ? before.split(from).join(to) : before.replace(from, () => to);
    }
    return dependencies(before) !== dependencies(after);
  } catch {
    return true;
  }
}

function checkFileTool(tool, input, cwd) {
  const target = input.file_path ?? input.notebook_path ?? input.path;
  const patterns = tool === "Glob" ? [input.pattern] : tool === "Grep" ? [input.glob] : [];
  if (patterns.some((p) => p && refersToEnv(p, true))) deny("Access to .env files is forbidden.");
  if (!target) return;

  const path = resolve(cwd, target);
  const real = existsSync(path) ? realpathSync(path) : path;
  if (refersToEnv(path) || refersToEnv(real)) deny("Access to .env files is forbidden.");
  if (!WRITE_TOOLS.includes(tool)) return;

  if (/\/\.git\//.test(real)) deny("Writing inside .git is forbidden.");
  if (GUARDED_PATH.test(real)) ask("This edits workflows or guard configuration.");
  if (basename(real) === "package.json" && !real.includes("/node_modules/")) {
    if (changesDependencies(tool, input, real)) ask("This edit changes dependencies.");
  }
}

// ---------- Entry point ----------

try {
  const event = JSON.parse(readFileSync(0, "utf8"));
  const { tool_name: tool, tool_input: input = {} } = event;
  const cwd = event.cwd ?? process.cwd();

  if (SHELL_TOOLS.includes(tool) || tool.startsWith("mcp__terminal__")) {
    const command = input.command ?? "";
    checkAttribution(command);
    checkCommand(command, { dir: resolve(cwd, input.cwd ?? "."), branch: undefined });
  } else {
    checkFileTool(tool, input, cwd);
  }

  const result = findings.find((f) => f.decision === "deny") ?? findings[0];
  if (result) {
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: result.decision,
          permissionDecisionReason: `[guard] ${result.reason}`,
        },
      }),
    );
  }
} catch (error) {
  // Fail closed: a broken guard must not let commands through.
  process.stderr.write(`[guard] failed to inspect the call: ${error.message}\n`);
  process.exit(2);
}
