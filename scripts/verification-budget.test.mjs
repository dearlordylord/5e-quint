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
    commands: 2,
    needGib: 6,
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

test("CI=0 and CI=false are not CI", () => {
  for (const CI of ["", "0", "false"])
    assert.equal(readVerificationBudget("x", { CI }, HOST).commands, 2);
});

test("a machine with 30 GiB runs one full suite beside short runs, not two", () => {
  const { budgetGib, needGib } = readVerificationBudget(
    "pnpm --filter @dnd/mcp test",
    {},
    machine(30, 16),
  );
  assert(needGib + 2 * need("vitest run src/a.test.ts") <= budgetGib);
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
    ["coverage:merge", 15],
    ["quality:milestone", 15],
    ["quality:repair", 15],
    ["mbt:warm-cache", 4],
    ["mbt", 4],
  ])
    assert.equal(need(scripts[name].split("-lock.sh ").at(-1)), expected, name);
  assert.equal(
    need("pnpm --filter @dnd/surface exec vitest run --coverage"),
    9,
  );
  assert.equal(
    need("node scripts/workspace-quality-harness.mjs coverage --shard surface"),
    9,
  );
});

test("a test run that names no test file is a full suite", () => {
  for (const [command, expected] of [
    ["pnpm --filter @dnd/battle-runtime test", 4],
    ["pnpm --filter @dnd/battle-runtime test 2>&1 | tail -5", 4],
    ["pnpm --filter @dnd/battle-runtime test > log", 4],
    ["pnpm -C packages/battle-runtime test", 4],
    ["pnpm --filter @dnd/battle-runtime --filter @dnd/mcp test", 15],
    ["pnpm --filter @dnd/battle-runtime exec vitest run", 15],
    ["pnpm --filter @dnd/character-battle-runtime test", 15],
    ["pnpm --filter @dnd/mcp test --reporter=dot", 15],
    ["pnpm --filter @dnd/mcp test -t 'one name'", 15],
    ["pnpm -r test", 15],
    ["pnpm test --filter @dnd/mcp", 15],
    ["pnpm --filter @dnd/mcp t", 15],
    ["npm --prefix packages/mcp test", 15],
    ["pnpm --filter @dnd/mcp test > mcp.test.ts.log 2>&1", 15],
    ["pnpm exec vitest run --exclude src/slow.test.ts", 15],
    ["pnpm exec vitest run --exclude **/*.mbt.test.ts", 15],
    ["pnpm --filter @dnd/battle-runtime test src/a.test.ts", 3],
    ["pnpm --filter @dnd/mcp exec vitest run src/a.test.ts 2>&1 | tail", 3],
    ["vitest run src/a.mbt.test.ts -t 'one name'", 3],
    ["node --test scripts/a.test.mjs", 3],
    ["pnpm --filter @dnd/app test -- src/a.test.tsx --maxWorkers=1", 4],
    [
      "vitest run scripts/raw-swarm/sdk-player/consumer-distribution.test.ts",
      7,
    ],
  ])
    assert.equal(need(command), expected, command);
});

test("a chain needs what its largest known step needs, or 6 GiB", () => {
  for (const [command, expected] of [
    ["sh -c pnpm --filter @dnd/battle-runtime typecheck", 4],
    [
      "bash -c set -e\npnpm --filter @dnd/app typecheck; vitest run a.test.ts",
      4,
    ],
    ["sh -c vitest run a.test.ts && pnpm --filter @dnd/mcp test", 15],
    ["pnpm -r typecheck", 6],
    ["pnpm --filter @dnd/app --filter @dnd/mcp typecheck", 6],
    ["pnpm --filter ...@dnd/shared typecheck", 6],
    ["pnpm --filter './packages/*' typecheck", 6],
    ["turbo run typecheck", 6],
    ["pnpm lint && pnpm typecheck", 6],
    ["pnpm --filter @dnd/surface typecheck", 4],
    ["pnpm exec tsc --noEmit -p tsconfig.workspace.json", 7],
    ["pnpm mbt", 4],
    ["pnpm mbt:warm-cache", 4],
    ["bash -c set -e; git status; node scripts/x.mjs", 6],
    ["bash /somewhere/latest/run.sh", 6],
    ["pnpm run check:x:self-test", 6],
  ])
    assert.equal(need(command), expected, command);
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
