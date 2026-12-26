import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { readVerificationBudget } from "./verification-budget.mjs";

const machine = (gibibytes, cores) => ({
  memory: gibibytes * 1024 ** 3,
  cores,
});
const HOST = machine(58, 12);
const need = (command, env = {}, host = HOST) =>
  readVerificationBudget(command, env, host).needGib;

test("the budget follows memory, and the number of commands follows cores", () => {
  assert.deepEqual(readVerificationBudget("x", {}, HOST), {
    budgetGib: 43,
    commands: 3,
    needGib: 3,
  });
  assert.deepEqual(readVerificationBudget("x", {}, machine(2, 2)), {
    budgetGib: 1,
    commands: 1,
    needGib: 1,
  });
});

test("CI runs one command unless the operator sets another number", () => {
  assert.equal(readVerificationBudget("x", { CI: "true" }, HOST).commands, 1);
  const env = { CI: "true", DND_VERIFICATION_COMMANDS: "2" };
  assert.equal(readVerificationBudget("x", env, HOST).commands, 2);
});

test("a machine with 30 GiB runs one full suite beside short runs, not two", () => {
  const { budgetGib, needGib } = readVerificationBudget(
    "pnpm --filter @dnd/mcp test",
    {},
    machine(30, 16),
  );
  assert(needGib + 2 * need("x") <= budgetGib);
  assert(2 * needGib > budgetGib);
});

test("known heavy commands state their need, and focused ones do not", () => {
  const { scripts } = JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  );
  for (const [name, expected] of [
    ["typecheck", 6],
    ["typecheck:affected", 6],
    ["test", 15],
    ["coverage", 15],
    ["coverage:diagnose", 15],
    ["quality:milestone", 15],
    ["quality:repair", 15],
    ["mbt:warm-cache", 3],
  ])
    assert.equal(need(scripts[name].split("-lock.sh ").at(-1)), expected, name);
  assert.equal(need("pnpm --filter @dnd/battle-runtime test"), 15);
  assert.equal(need("pnpm --filter @dnd/battle-runtime test src/a.test.ts"), 3);
  assert.equal(need("pnpm --filter @dnd/character-battle-runtime test"), 3);
  assert.equal(
    need("pnpm --filter @dnd/surface exec vitest run --coverage"),
    9,
  );
  assert.equal(
    need("node scripts/workspace-quality-harness.mjs coverage --shard surface"),
    9,
  );
});

test("a stated need wins, and never exceeds the budget", () => {
  const stated = (value) =>
    need("pnpm run test:turbo", { DND_VERIFICATION_NEED_GIB: value });
  assert.equal(stated("2"), 2);
  assert.equal(stated("all"), 43);
  assert.equal(stated("500"), 43);
});

test("malformed settings are rejected", () => {
  for (const name of [
    "DND_VERIFICATION_BUDGET_GIB",
    "DND_VERIFICATION_COMMANDS",
    "DND_VERIFICATION_NEED_GIB",
  ])
    for (const value of ["", "0", "-1", "1.5", "99999", "none"])
      assert.throws(
        () => readVerificationBudget("x", { [name]: value }, HOST),
        new RegExp(name),
      );
});
