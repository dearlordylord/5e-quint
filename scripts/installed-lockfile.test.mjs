import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { installedLockfileIssue } from "./installed-lockfile.mjs";

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "dnd-installed-lock-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "node_modules/.pnpm"), { recursive: true });
  return root;
}

test("accepts the exact frozen pnpm lockfile installed for this checkout", (t) => {
  const root = fixture(t);
  const lock = "lockfileVersion: '9.0'\nimporters: {}\n";
  writeFileSync(join(root, "pnpm-lock.yaml"), lock);
  writeFileSync(join(root, "node_modules/.pnpm/lock.yaml"), lock);
  assert.equal(installedLockfileIssue(root), undefined);
});

test("rejects a stale installation before verification can qualify it", (t) => {
  const root = fixture(t);
  writeFileSync(join(root, "pnpm-lock.yaml"), "effect: 4.1.4\n");
  writeFileSync(
    join(root, "node_modules/.pnpm/lock.yaml"),
    "effect: 4.0.0-rc.112\n",
  );
  assert.match(installedLockfileIssue(root), /differs from pnpm-lock.yaml/);
});

test("missing or unreadable installation metadata cannot pass", (t) => {
  const root = fixture(t);
  writeFileSync(join(root, "pnpm-lock.yaml"), "lockfileVersion: '9.0'\n");
  assert.match(installedLockfileIssue(root), /Cannot verify/);
  mkdirSync(join(root, "node_modules/.pnpm/lock.yaml"));
  assert.match(installedLockfileIssue(root), /Cannot verify/);
});
