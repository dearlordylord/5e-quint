#!/usr/bin/env node

// Keeps files with very long lines out of default ripgrep searches. ripgrep
// prints each matching line whole, so one hit in such a file can fill an
// agent's search output. `.rgignore` lists them; every agent that searches
// with `rg` honours it, and `rg -uu` still searches them.

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const IGNORE_FILE = ".rgignore";
const LONG_LINE_BYTES = 32 * 1024;
const BINARY_PROBE_BYTES = 8 * 1024;
const NEWLINE = 0x0a;

// Long-line files that agents must still find by default search, with the
// reason. Entries here must not also appear in `.rgignore`.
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

function parseIgnoreEntries(text) {
  const lines = text
    .split("\n")
    .map((line) => line.trimEnd())
    .filter((line) => line.length > 0 && !line.startsWith("#"));
  const literal = /^\/[^*?[\]!\\]+$/;
  return {
    paths: lines
      .filter((line) => literal.test(line))
      .map((line) => line.slice(1)),
    issues: lines
      .filter((line) => !literal.test(line))
      .map(
        (line) =>
          `${IGNORE_FILE}: entry must be one root-anchored file path without globs: ${line}`,
      ),
  };
}

function searchIgnoreIssues({ longLinePaths, ignoredPaths, searchablePaths }) {
  const longLines = new Set(longLinePaths);
  const ignored = new Set(ignoredPaths);
  const searchable = new Set(searchablePaths);
  return [
    ...longLinePaths
      .filter((file) => !ignored.has(file) && !searchable.has(file))
      .map(
        (file) =>
          `${file}: has a line over ${LONG_LINE_BYTES} bytes; add /${file} to ${IGNORE_FILE}, or keep it searchable with a reason in scripts/check-search-ignore.cjs`,
      ),
    ...ignoredPaths
      .filter((file) => !longLines.has(file))
      .map(
        (file) =>
          `${IGNORE_FILE}: /${file} is not a tracked text file with a line over ${LONG_LINE_BYTES} bytes; remove the entry`,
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
          `${file}: listed both in ${IGNORE_FILE} and as searchable; keep one`,
      ),
  ];
}

function selfTest() {
  const line = (length) => Buffer.from(`${"x".repeat(length)}\n`);
  assert.equal(longestLineBytes(Buffer.from("")), 0);
  assert.equal(longestLineBytes(Buffer.from("ab\nabcd\nabc")), 4);
  assert.equal(longestLineBytes(Buffer.from("abc")), 3);
  assert.equal(hasLongLine(line(LONG_LINE_BYTES)), false);
  assert.equal(hasLongLine(line(LONG_LINE_BYTES + 1)), true);
  assert.equal(
    hasLongLine(Buffer.concat([Buffer.from([0]), line(LONG_LINE_BYTES + 1)])),
    false,
  );

  assert.deepEqual(
    parseIgnoreEntries("# note\n\n/generated/a.json\n/b.gen.ts\n"),
    { paths: ["generated/a.json", "b.gen.ts"], issues: [] },
  );
  // gitignore rules keep leading spaces in a pattern, so ripgrep would match
  // nothing for an indented entry.
  assert.deepEqual(parseIgnoreEntries("/a.json \r\n  \n").paths, ["a.json"]);
  for (const entry of [
    "generated/a.json",
    "/generated/*.json",
    "!/a.json",
    "  /a.json",
  ]) {
    assert.match(
      parseIgnoreEntries(entry).issues[0],
      /root-anchored file path without globs/,
    );
  }

  const valid = {
    longLinePaths: ["generated.json", "registry.jsonl"],
    ignoredPaths: ["generated.json"],
    searchablePaths: ["registry.jsonl"],
  };
  assert.deepEqual(searchIgnoreIssues(valid), []);
  assert.match(
    searchIgnoreIssues({ ...valid, ignoredPaths: [] })[0],
    /^generated\.json: has a line over/,
  );
  assert.match(
    searchIgnoreIssues({
      ...valid,
      ignoredPaths: ["generated.json", "gone.json"],
    })[0],
    /\/gone\.json is not a tracked text file/,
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
      ignoredPaths: ["generated.json", "registry.jsonl"],
    })[0],
    /registry\.jsonl: listed both/,
  );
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
  const longLinePaths = execFileSync("git", ["ls-files", "-z"], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  })
    .split("\0")
    .filter(Boolean)
    .filter((file) => {
      const absolute = path.join(root, file);
      return (
        fs.lstatSync(absolute, { throwIfNoEntry: false })?.isFile() === true &&
        hasLongLine(fs.readFileSync(absolute))
      );
    });
  const ignoreFile = path.join(root, IGNORE_FILE);
  const parsed = parseIgnoreEntries(
    fs.existsSync(ignoreFile) ? fs.readFileSync(ignoreFile, "utf8") : "",
  );
  const issues = [
    ...parsed.issues,
    ...searchIgnoreIssues({
      longLinePaths,
      ignoredPaths: parsed.paths,
      searchablePaths: [...SEARCHABLE_LONG_LINE_FILES.keys()],
    }),
  ];
  if (issues.length > 0) {
    process.stderr.write(`${issues.join("\n")}\n`);
    process.exitCode = 1;
    return;
  }
  process.stdout.write(
    `${IGNORE_FILE} excludes ${parsed.paths.length} tracked files with lines over ${LONG_LINE_BYTES} bytes; ${SEARCHABLE_LONG_LINE_FILES.size} kept searchable.\n`,
  );
}

main();
