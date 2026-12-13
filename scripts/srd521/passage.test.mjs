import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  truncateSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { findSrdPassages, readSrdPassage } from "./passage.mjs";

const command = fileURLToPath(new URL("./passage.mjs", import.meta.url));
const corpusPath = ".references/srd-5.2.1";
const temporaryRoot = (context) => {
  const root = mkdtempSync(join(tmpdir(), "srd-passage-test-"));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
};
const install = (root, file, text) => {
  const target = join(root, corpusPath, file);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, text);
  return target;
};

test("search includes ignored and hidden Markdown and direct reads verify exact bytes", (context) => {
  const root = temporaryRoot(context);
  execFileSync("git", ["init", "--quiet", root]);
  writeFileSync(join(root, ".gitignore"), ".references/\n");
  const file = install(
    root,
    ".hidden/source.md",
    "Synthetic heading\r\nneedle [literal].\r\nNeedle differs\r\n",
  );
  execFileSync("git", ["-C", root, "check-ignore", file]);
  const result = findSrdPassages({ root, query: "needle [literal]." });
  const sha256 = createHash("sha256").update(readFileSync(file)).digest("hex");
  assert.equal(result.status, "found");
  assert.equal(result.truncated, false);
  assert.deepEqual(result.matches, [
    {
      file: `${corpusPath}/.hidden/source.md`,
      line: 2,
      text: "needle [literal].",
      sha256,
    },
  ]);
  assert.deepEqual(result.sources, [
    { file: `${corpusPath}/.hidden/source.md`, sha256 },
  ]);
  const direct = readSrdPassage({
    root,
    file: result.matches[0].file,
    line: 2,
  });
  assert.deepEqual(direct, { status: "found", passage: result.matches[0] });
  assert.deepEqual(
    readSrdPassage({ root, file: result.matches[0].file, line: 4 }),
    {
      status: "no-match",
      file: result.matches[0].file,
      line: 4,
    },
  );
});

test("a linked worktree requires its own local corpus and supports independent discovery and reading", (context) => {
  const outer = temporaryRoot(context);
  const root = join(outer, "checkout");
  const worktree = join(outer, "linked");
  execFileSync("git", ["init", "--quiet", root]);
  writeFileSync(join(root, ".gitignore"), ".references/\n");
  execFileSync("git", ["-C", root, "add", ".gitignore"]);
  execFileSync("git", [
    "-C",
    root,
    "-c",
    "user.name=Passage Test",
    "-c",
    "user.email=passage@example.invalid",
    "-c",
    "commit.gpgsign=false",
    "commit",
    "--quiet",
    "-m",
    "synthetic discovery fixture",
  ]);
  execFileSync("git", [
    "-C",
    root,
    "worktree",
    "add",
    "--quiet",
    "--detach",
    worktree,
  ]);
  install(root, "source.md", "checkout-only-needle\n");
  assert.equal(
    findSrdPassages({ root: worktree, query: "needle" }).status,
    "unreadable",
  );
  install(worktree, ".hidden.md", "linked-only-needle\n");
  const found = findSrdPassages({
    root: worktree,
    query: "linked-only-needle",
  });
  assert.equal(found.status, "found");
  assert.deepEqual(
    readSrdPassage({ root: worktree, file: found.matches[0].file, line: 1 }),
    {
      status: "found",
      passage: found.matches[0],
    },
  );
  assert.equal(
    findSrdPassages({ root: worktree, query: "checkout-only-needle" }).status,
    "no-match",
  );
});

test("absence and unreadability are failures while a fully read nonmatching corpus is no-match", (context) => {
  const root = temporaryRoot(context);
  assert.equal(findSrdPassages({ root, query: "needle" }).status, "unreadable");
  const file = install(root, "source.md", "synthetic unrelated text\n");
  const noMatch = findSrdPassages({ root, query: "needle" });
  assert.equal(noMatch.status, "no-match");
  assert.equal(noMatch.sources.length, 1);
  assert.equal(noMatch.truncated, false);
  chmodSync(file, 0o000);
  assert.equal(findSrdPassages({ root, query: "needle" }).status, "unreadable");
  assert.equal(
    readSrdPassage({ root, file: `${corpusPath}/source.md`, line: 1 }).status,
    "unreadable",
  );
});

test("empty and non-Markdown-only corpora refuse negative evidence", (context) => {
  const root = temporaryRoot(context);
  mkdirSync(join(root, corpusPath), { recursive: true });
  const expected = {
    status: "unreadable",
    corpus: corpusPath,
    issue: { file: corpusPath, code: "empty-corpus" },
  };
  assert.deepEqual(findSrdPassages({ root, query: "needle" }), expected);
  install(root, "unrelated.txt", "needle\n");
  assert.deepEqual(findSrdPassages({ root, query: "needle" }), expected);
  install(root, "empty.md", "");
  const readSource = findSrdPassages({ root, query: "needle" });
  assert.equal(readSource.status, "no-match");
  assert.equal(readSource.sources.length, 1);
});

test("a match limit is explicit truncation and never hides a later unreadable source", (context) => {
  const root = temporaryRoot(context);
  install(root, "first.md", "needle\nneedle\nneedle\n");
  const found = findSrdPassages({ root, query: "needle", limit: 1 });
  assert.equal(found.status, "found");
  assert.equal(found.matches.length, 1);
  assert.equal(found.totalMatches, 3);
  assert.equal(found.truncated, true);
  const bad = install(root, "last.md", "needle\n");
  chmodSync(bad, 0o000);
  assert.equal(
    findSrdPassages({ root, query: "needle", limit: 1 }).status,
    "unreadable",
  );
});

test("unreadable corpus directories and oversized files cannot produce absence evidence", (context) => {
  const root = temporaryRoot(context);
  const file = install(root, "source.md", "needle\n");
  const corpus = join(root, corpusPath);
  chmodSync(corpus, 0o000);
  assert.equal(findSrdPassages({ root, query: "needle" }).status, "unreadable");
  assert.equal(
    readSrdPassage({ root, file: `${corpusPath}/source.md`, line: 1 }).status,
    "unreadable",
  );
  chmodSync(corpus, 0o700);
  truncateSync(file, 16 * 1_024 * 1_024 + 1);
  assert.equal(findSrdPassages({ root, query: "needle" }).status, "unreadable");
  assert.equal(
    readSrdPassage({ root, file: `${corpusPath}/source.md`, line: 1 }).status,
    "unreadable",
  );
});

test("output caps, empty sources and literal case-sensitive matching are explicit", (context) => {
  const root = temporaryRoot(context);
  install(
    root,
    "source.md",
    Array.from({ length: 101 }, () => "a.b").join("\n"),
  );
  install(root, "empty.md", "");
  install(root, "not-authority.txt", "outside-needle");
  const result = findSrdPassages({ root, query: "a.b", limit: 1_000 });
  assert.equal(result.status, "found");
  assert.equal(result.requestedLimit, 1_000);
  assert.equal(result.effectiveLimit, 100);
  assert.equal(result.matches.length, 100);
  assert.equal(result.totalMatches, 101);
  assert.equal(result.truncated, true);
  assert.equal(findSrdPassages({ root, query: "A.B" }).status, "no-match");
  assert.equal(findSrdPassages({ root, query: "a.*b" }).status, "no-match");
  assert.equal(
    findSrdPassages({ root, query: "outside-needle" }).status,
    "no-match",
  );
  assert.equal(
    readSrdPassage({ root, file: `${corpusPath}/empty.md`, line: 1 }).status,
    "no-match",
  );
});

test("search and direct reads refuse symbolic links and path traversal", (context) => {
  const root = temporaryRoot(context);
  const outside = join(root, "outside.md");
  writeFileSync(outside, "outside-needle\n");
  install(root, "safe.md", "safe-needle\n");
  symlinkSync(outside, join(root, corpusPath, "escape.md"));
  assert.equal(findSrdPassages({ root, query: "needle" }).status, "unreadable");
  assert.equal(
    readSrdPassage({ root, file: `${corpusPath}/escape.md`, line: 1 }).status,
    "invalid-input",
  );
  assert.equal(
    readSrdPassage({ root, file: `${corpusPath}/../../outside.md`, line: 1 })
      .status,
    "invalid-input",
  );
  assert.equal(
    readSrdPassage({
      root,
      file: `${corpusPath}/../srd-5.2.1/safe.md`,
      line: 1,
    }).status,
    "invalid-input",
  );
  assert.equal(
    readSrdPassage({ root, file: outside, line: 1 }).status,
    "invalid-input",
  );
});

test("a symlinked corpus and nonregular source cannot be searched", (context) => {
  const root = temporaryRoot(context);
  mkdirSync(join(root, ".references"));
  symlinkSync(root, join(root, corpusPath));
  assert.equal(findSrdPassages({ root, query: "needle" }).status, "unreadable");
  rmSync(join(root, corpusPath));
  mkdirSync(join(root, corpusPath));
  execFileSync("mkfifo", [join(root, corpusPath, "source.md")]);
  assert.equal(findSrdPassages({ root, query: "needle" }).status, "unreadable");
  assert.equal(
    readSrdPassage({ root, file: `${corpusPath}/source.md`, line: 1 }).status,
    "unreadable",
  );
});

test("binary, invalid UTF-8, overlong lines and excessive directory inventories refuse evidence", (context) => {
  const root = temporaryRoot(context);
  const file = install(root, "source.md", Buffer.from([0xff]));
  assert.equal(findSrdPassages({ root, query: "needle" }).status, "unreadable");
  writeFileSync(file, "needle\0");
  assert.equal(findSrdPassages({ root, query: "needle" }).status, "unreadable");
  writeFileSync(file, "n".repeat(16_385));
  assert.equal(findSrdPassages({ root, query: "n" }).status, "unreadable");
  rmSync(file);
  for (let index = 0; index < 2_049; index += 1)
    install(root, `${index}.md`, "");
  assert.equal(findSrdPassages({ root, query: "needle" }).status, "unreadable");
});

test("boundary validation and CLI exit codes preserve structured failure distinctions", (context) => {
  const root = temporaryRoot(context);
  install(root, "source.md", "needle\n");
  for (const query of ["", " ", "a\nb", "a\0b", 1, "x".repeat(513)])
    assert.equal(findSrdPassages({ root, query }).status, "invalid-input");
  for (const limit of [0, -1, 1.1, Number.MAX_SAFE_INTEGER + 1, "1"])
    assert.equal(
      findSrdPassages({ root, query: "needle", limit }).status,
      "invalid-input",
    );
  for (const value of [null, undefined, 1]) {
    assert.equal(findSrdPassages(value).status, "invalid-input");
    assert.equal(readSrdPassage(value).status, "invalid-input");
  }
  for (const [args, status, exit] of [
    [["--root", root, "--query", "needle"], "found", 0],
    [["--root", root, "--query", "missing"], "no-match", 1],
    [["--root", root, "--query", "needle", "--limit", "0"], "invalid-input", 2],
    [
      ["--root", root, "--query", "needle", "--query", "other"],
      "invalid-input",
      2,
    ],
    [
      ["--root", root, "--query", "needle", "--web", "true"],
      "invalid-input",
      2,
    ],
    [["--root"], "invalid-input", 2],
  ]) {
    const result = spawnSync(process.execPath, [command, ...args], {
      encoding: "utf8",
    });
    assert.equal(result.status, exit);
    assert.equal(JSON.parse(result.stdout).status, status);
    assert.equal(result.stderr, "");
  }
});
