import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import plan from "./quality-milestone-plan.cjs";

const { scripts } = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
);

test("public lint owns once while Quality uses the asserting full body", () => {
  assert.match(
    scripts.lint,
    /with_resource_lock_owner scripts\/with-broad-workspace-lock.sh pnpm run lint:body$/,
  );
  assert.match(
    scripts["lint:body"],
    /^scripts\/assert-resource-lock.sh broad && node scripts\/run-oxlint.mjs && prettier --check /,
  );
  assert.doesNotMatch(
    scripts["lint:body"],
    /with_resource_lock_owner|lint:oxlint/,
  );
  assert.match(
    scripts["lint:oxlint"],
    /with_resource_lock_owner scripts\/with-broad-workspace-lock.sh node scripts\/run-oxlint.mjs$/,
  );
  assert.deepEqual(
    plan.QUALITY_MILESTONE_PLAN.find((entry) => entry.id === "lint").args,
    ["lint:body"],
  );
  assert.ok(
    scripts["lint:body"].includes(
      '"packages/**/*.{ts,tsx,mts,cts,js,mjs,cjs}"',
    ),
  );
  assert.ok(
    scripts["lint:body"].includes('"scripts/**/*.{ts,tsx,mts,cts,js,mjs,cjs}"'),
  );
  assert.ok(
    scripts["lint:body"].endsWith(
      "prettier --check --parser json .madgerc cyclomatic-complexity-baseline.json",
    ),
  );
});
