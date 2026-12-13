#!/usr/bin/env node

// Keeps `.rgignore` honest. ripgrep prints each matching line whole, so one hit
// in a file with very long lines can fill an agent's search output, and large
// generated reports repeat what their sources already say. `.rgignore` keeps
// both out of default searches; every agent that searches with `rg` honours
// it, and `rg -uu` still searches them. Git applies the same gitignore rules,
// so this check asks git which tracked files the patterns match.

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const IGNORE_FILE = ".rgignore";
const LONG_LINE_BYTES = 32 * 1024;
const BINARY_PROBE_BYTES = 8 * 1024;
const NEWLINE = 0x0a;
const GIT_OUTPUT_BYTES = 64 * 1024 * 1024;

// Long-line files that agents must still find by default search, with the
// reason. `.rgignore` must not match them.
const SEARCHABLE_LONG_LINE_FILES = new Map([
  [
    "plans/raw-coverage/requirements.jsonl",
    "hand-maintained RAW requirement registry, searched by requirement id",
  ],
]);

function longestLineBytes(bytes) {
  let longest = 0;
  let start = 0;
  while (start <= bytes.length) {
    const found = bytes.indexOf(NEWLINE, start);
    const end = found === -1 ? bytes.length : found;
    longest = Math.max(longest, end - start);
    start = end + 1;
  }
  return longest;
}

// ripgrep skips files it detects as binary, so they cannot flood output.
function isBinary(bytes) {
  return bytes.subarray(0, BINARY_PROBE_BYTES).includes(0);
}

function hasLongLine(bytes) {
  return !isBinary(bytes) && longestLineBytes(bytes) > LONG_LINE_BYTES;
}

function ignorePatterns(text) {
  return (
    text
      .split("\n")
      // As gitignore reads a file: drop the CR and unescaped trailing spaces.
      // Git keeps them in a pattern passed with --exclude.
      .map((line) => line.replace(/\r$/, "").replace(/(?<!\\) +$/, ""))
      .filter((line) => line.trim().length > 0 && !line.startsWith("#"))
  );
}

function gitPaths(root, args) {
  // ripgrep matches case-sensitively; core.ignoreCase is on by default on
  // macOS and Windows clones.
  return execFileSync(
    "git",
    ["-c", "core.ignoreCase=false", "ls-files", "-z", ...args],
    {
      cwd: root,
      encoding: "utf8",
      maxBuffer: GIT_OUTPUT_BYTES,
    },
  )
    .split("\0")
    .filter(Boolean);
}

// Tracked files matching one gitignore pattern, as ripgrep would ignore them.
function trackedPathsMatching(root, pattern) {
  return gitPaths(root, ["--cached", "--ignored", `--exclude=${pattern}`]);
}

function searchIgnoreIssues({
  patterns,
  pathsByPattern,
  longLinePaths,
  searchablePaths,
}) {
  const ignored = new Set(
    patterns.flatMap((pattern) => pathsByPattern.get(pattern) ?? []),
  );
  const longLines = new Set(longLinePaths);
  return [
    ...patterns
      .filter((pattern) => pattern.startsWith("!"))
      .map(
        (pattern) =>
          `${IGNORE_FILE}: negated pattern ${pattern} is not supported; narrow the pattern it overrides`,
      ),
    ...patterns
      .filter((pattern) => !pattern.startsWith("!"))
      .filter((pattern) => (pathsByPattern.get(pattern) ?? []).length === 0)
      .map(
        (pattern) =>
          `${IGNORE_FILE}: ${pattern} matches no tracked file; remove or correct it`,
      ),
    ...longLinePaths
      .filter((file) => !ignored.has(file) && !searchablePaths.includes(file))
      .map(
        (file) =>
          `${file}: has a line over ${LONG_LINE_BYTES} bytes; add /${file} to ${IGNORE_FILE}, or keep it searchable with a reason in scripts/check-search-ignore.cjs`,
      ),
    ...searchablePaths
      .filter((file) => !longLines.has(file))
      .map(
        (file) =>
          `scripts/check-search-ignore.cjs: ${file} no longer has a line over ${LONG_LINE_BYTES} bytes; remove it from SEARCHABLE_LONG_LINE_FILES`,
      ),
    ...searchablePaths
      .filter((file) => ignored.has(file))
      .map(
        (file) =>
          `${file}: kept searchable but ${IGNORE_FILE} matches it; narrow the pattern`,
      ),
  ];
}

function gitMatchingSelfTest() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "search-ignore-"));
  try {
    for (const file of ["a/report.json", "a/notes.md", "b/report.json"]) {
      fs.mkdirSync(path.join(root, path.dirname(file)), { recursive: true });
      fs.writeFileSync(path.join(root, file), "x\n");
    }
    execFileSync("git", ["init", "-q"], { cwd: root });
    execFileSync("git", ["add", "."], { cwd: root });
    assert.deepEqual(trackedPathsMatching(root, "/a/*.json"), [
      "a/report.json",
    ]);
    assert.deepEqual(trackedPathsMatching(root, "report.json"), [
      "a/report.json",
      "b/report.json",
    ]);
    // gitignore keeps leading spaces in a pattern, as ripgrep does.
    assert.deepEqual(trackedPathsMatching(root, "  /a/report.json"), []);
    // ripgrep matches case-sensitively, whatever git's core.ignoreCase says.
    execFileSync("git", ["config", "core.ignoreCase", "true"], { cwd: root });
    assert.deepEqual(trackedPathsMatching(root, "/A/report.json"), []);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

function selfTest() {
  const line = (length) => Buffer.from(`${"x".repeat(length)}\n`);
  assert.equal(longestLineBytes(Buffer.from("")), 0);
  assert.equal(longestLineBytes(Buffer.from("ab\nabcd\nabc")), 4);
  assert.equal(hasLongLine(line(LONG_LINE_BYTES)), false);
  assert.equal(hasLongLine(line(LONG_LINE_BYTES + 1)), true);
  assert.equal(
    hasLongLine(Buffer.concat([Buffer.from([0]), line(LONG_LINE_BYTES + 1)])),
    false,
  );
  assert.deepEqual(
    ignorePatterns("# note\n\n/a.json \r\n  \n/b/*.json\n/c\\ \n"),
    ["/a.json", "/b/*.json", "/c\\ "],
  );

  const valid = {
    patterns: ["/generated.json", "/reports/*.json"],
    pathsByPattern: new Map([
      ["/generated.json", ["generated.json"]],
      ["/reports/*.json", ["reports/a.json", "reports/b.json"]],
    ]),
    longLinePaths: ["generated.json", "registry.jsonl"],
    searchablePaths: ["registry.jsonl"],
  };
  assert.deepEqual(searchIgnoreIssues(valid), []);
  assert.match(
    searchIgnoreIssues({ ...valid, patterns: ["/reports/*.json"] })[0],
    /^generated\.json: has a line over/,
  );
  assert.match(
    searchIgnoreIssues({
      ...valid,
      patterns: [...valid.patterns, "/gone.json"],
    })[0],
    /\/gone\.json matches no tracked file/,
  );
  assert.match(
    searchIgnoreIssues({
      ...valid,
      patterns: [...valid.patterns, "!/reports/a.json"],
    })[0],
    /negated pattern/,
  );
  assert.match(
    searchIgnoreIssues({
      ...valid,
      searchablePaths: ["registry.jsonl", "short.md"],
    })[0],
    /short\.md no longer has a line over/,
  );
  assert.match(
    searchIgnoreIssues({
      ...valid,
      patterns: [...valid.patterns, "*.jsonl"],
      pathsByPattern: new Map([
        ...valid.pathsByPattern,
        ["*.jsonl", ["registry.jsonl"]],
      ]),
    })[0],
    /registry\.jsonl: kept searchable but/,
  );
  gitMatchingSelfTest();
}

function main() {
  if (process.argv.includes("--self-test")) {
    selfTest();
    process.stdout.write("Search ignore checker self-test passed.\n");
    return;
  }

  const root = execFileSync("git", ["rev-parse", "--show-toplevel"], {
    encoding: "utf8",
  }).trim();
  const ignoreFile = path.join(root, IGNORE_FILE);
  const patterns = ignorePatterns(
    fs.existsSync(ignoreFile) ? fs.readFileSync(ignoreFile, "utf8") : "",
  );
  const pathsByPattern = new Map(
    patterns.map((pattern) => [pattern, trackedPathsMatching(root, pattern)]),
  );
  const longLinePaths = gitPaths(root, []).filter((file) => {
    const absolute = path.join(root, file);
    return (
      fs.lstatSync(absolute, { throwIfNoEntry: false })?.isFile() === true &&
      hasLongLine(fs.readFileSync(absolute))
    );
  });
  const issues = searchIgnoreIssues({
    patterns,
    pathsByPattern,
    longLinePaths,
    searchablePaths: [...SEARCHABLE_LONG_LINE_FILES.keys()],
  });
  if (issues.length > 0) {
    process.stderr.write(`${issues.join("\n")}\n`);
    process.exitCode = 1;
    return;
  }
  const ignoredCount = new Set([...pathsByPattern.values()].flat()).size;
  process.stdout.write(
    `${IGNORE_FILE}: ${patterns.length} patterns exclude ${ignoredCount} tracked files; ${SEARCHABLE_LONG_LINE_FILES.size} long-line file kept searchable.\n`,
  );
}

main();
