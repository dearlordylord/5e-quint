import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { packageManagerIssue } from "./package-manager-policy.mjs";

const configured = "pnpm@10.29.3";
const command = fileURLToPath(
  new URL("./package-manager-policy.mjs", import.meta.url),
);

test("accepts pnpm lifecycle user agents without hardcoding the installed version", () => {
  for (const userAgent of [
    "pnpm/10.29.3 npm/? node/v24.20.0 linux arm64",
    "pnpm/11.0.0",
  ]) {
    assert.equal(packageManagerIssue({ configured, userAgent }), undefined);
  }
});

test("rejects npm, yarn, bun, absent and malformed install identities", () => {
  for (const userAgent of [
    undefined,
    "",
    "npm/11.0.0",
    "yarn/1.22.0",
    "bun/1.2.0",
    "pnpm/",
    "npm/pnpm/10.29.3",
  ]) {
    assert.match(
      packageManagerIssue({ configured, userAgent }),
      /pnpm install/,
    );
  }
});

test("a different or missing declared manager cannot silently relax the policy", () => {
  for (const value of [
    undefined,
    null,
    {},
    "pnpm@",
    "pnpm@ ",
    "npm@11",
    "yarn@1",
  ]) {
    assert.match(
      packageManagerIssue({ configured: value, userAgent: "pnpm/10.29.3" }),
      /must declare pnpm/,
    );
  }
});

test("the actual preinstall entrypoint exits nonzero for a rejected agent", () => {
  const rejected = spawnSync(process.execPath, [command], {
    cwd: tmpdir(),
    env: { ...process.env, npm_config_user_agent: "npm/11.0.0" },
    encoding: "utf8",
  });
  assert.equal(rejected.status, 1);
  assert.equal(rejected.error, undefined);
  assert.match(rejected.stderr, /pnpm install/);
  const accepted = spawnSync(process.execPath, [command], {
    cwd: tmpdir(),
    env: { ...process.env, npm_config_user_agent: "pnpm/10.29.3" },
    encoding: "utf8",
  });
  assert.equal(accepted.status, 0);
  assert.equal(accepted.error, undefined);
  assert.equal(accepted.stdout + accepted.stderr, "");
});

test("workspace installs invoke the guard through the root preinstall lifecycle", () => {
  const manifest = JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  );
  assert.equal(
    manifest.scripts.preinstall,
    "node scripts/package-manager-policy.mjs",
  );
});
