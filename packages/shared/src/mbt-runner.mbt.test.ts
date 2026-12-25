import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { defineDriver, stateCheck } from "@firfi/quint-connect";
import { Schema } from "effect";
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { MBT_TEST_TIMEOUT_MS, runMbt } from "./mbt-runner.test-support.ts";
import { REPOSITORY_ROOT } from "./mbt-spec-cache.test-support.ts";

/** Set in the child processes of the reproduction test, where the run must fail. */
const FAILING_RUN = "MBT_RUNNER_TEST_FAILING_RUN";
const isFailingRun = process.env[FAILING_RUN] !== undefined;
const STEPS = 3;

const specDirectory = mkdtempSync(path.join(tmpdir(), "mbt-runner-"));
afterAll(() => {
  rmSync(specDirectory, { recursive: true });
});

function sumSpec(name: string, initGuard: string): string {
  const spec = path.join(specDirectory, `${name}.mbt.qnt`);
  writeFileSync(
    spec,
    `module ${name} {
  var total: int
  action init = all { ${initGuard}, total' = 0 }
  action add = {
    nondet amount = 1.to(1000).oneOf()
    total' = total + amount
  }
  action step = any { add, }
}
`,
  );
  return spec;
}

/** Replays the spec and returns the amounts that each trace added. */
async function replaySums(
  spec: string,
  addToTotal: (total: bigint, amount: bigint) => bigint,
): Promise<readonly (readonly bigint[])[]> {
  const traces: bigint[][] = [];
  await runMbt({
    spec,
    init: "init",
    step: "step",
    maxSteps: STEPS,
    driver: defineDriver(
      { init: {}, add: { amount: Schema.toStandardSchemaV1(Schema.BigInt) } },
      () => {
        const amounts: bigint[] = [];
        traces.push(amounts);
        let total = 0n;
        return {
          init: () => {},
          add: ({ amount }) => {
            amounts.push(amount);
            total = addToTotal(total, amount);
          },
          getState: () => total,
        };
      },
    ),
    stateCheck: stateCheck(
      (raw) =>
        Schema.decodeUnknownSync(Schema.Struct({ total: Schema.BigInt }))(raw)
          .total,
      (spec, implementation) => {
        expect(implementation).toBe(spec);
        return true;
      },
    ),
  });
  return traces;
}

const add = (total: bigint, amount: bigint) => total + amount;

describe.skipIf(isFailingRun)("runMbt", () => {
  beforeEach(() => {
    for (const name of [
      "MBT_BACKEND",
      "MBT_MAX_SAMPLES",
      "MBT_STEPS",
      "MBT_TRACES",
      "QUINT_SEED",
    ]) {
      vi.stubEnv(name, undefined);
    }
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each(["rust", "typescript"])(
    "replays as many different traces as it asks for on %s",
    async (backend) => {
      vi.stubEnv("MBT_BACKEND", backend);
      vi.stubEnv("MBT_TRACES", "6");
      const traces = await replaySums(sumSpec("branching", "true"), add);
      expect(traces.map((amounts) => amounts.length)).toEqual(
        Array.from({ length: 6 }, () => STEPS),
      );
      expect(new Set(traces.map(String)).size).toBe(6);
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "fails when the spec has no trace",
    async () => {
      await expect(
        replaySums(sumSpec("disabled", "false"), add),
      ).rejects.toThrow();
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "prints a line that fails in the same way",
    () => {
      const first = runInRepositoryRoot(
        "pnpm --dir packages/shared exec vitest run src/mbt-runner.mbt.test.ts",
      );
      expect(first.status).toBe(1);
      const [, reproduction] =
        /\[mbt\] Failed\. Reproduce: (.+)/.exec(first.output) ?? [];
      expect(reproduction).toBeDefined();

      const second = runInRepositoryRoot(String(reproduction));
      expect(second.status).toBe(1);
      expect(mismatch(first.output)).toMatch(/expected \d+n to be \d+n/);
      expect(mismatch(second.output)).toBe(mismatch(first.output));
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

it.runIf(isFailingRun)(
  "fails on a driver that drops an amount",
  async () => {
    await replaySums(sumSpec("branching", "true"), (total) => total);
  },
  MBT_TEST_TIMEOUT_MS,
);

function runInRepositoryRoot(command: string) {
  const { status, stdout, stderr } = spawnSync("sh", ["-c", command], {
    cwd: REPOSITORY_ROOT,
    encoding: "utf8",
    env: { ...process.env, [FAILING_RUN]: "1", NO_COLOR: "1" },
  });
  return { status, output: `${stdout}\n${stderr}` };
}

function mismatch(output: string): string | undefined {
  return /AssertionError: .+/.exec(output)?.[0];
}
