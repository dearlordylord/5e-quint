import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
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
  onTestFinished,
  vi,
} from "vitest";

import {
  MBT_TEST_TIMEOUT_MS,
  runMbt,
  type MbtSampling,
} from "./mbt-runner.test-support.ts";
import {
  compileMbtSpec,
  REPOSITORY_ROOT,
} from "./mbt-spec-cache.test-support.ts";

/** Set in the child processes of the reproduction test, where the run must fail. */
const FAILING_RUN = "MBT_RUNNER_TEST_FAILING_RUN";
const isFailingRun = process.env[FAILING_RUN] !== undefined;
const STEPS = 3;

const specDirectory = mkdtempSync(path.join(tmpdir(), "mbt-runner-"));
afterAll(() => {
  rmSync(specDirectory, { recursive: true });
});

function sumSpec(
  name: string,
  guards: {
    readonly init?: string;
    readonly step?: string;
    readonly choice?: string;
  } = {},
): string {
  const spec = path.join(specDirectory, `${name}.mbt.qnt`);
  writeFileSync(
    spec,
    `module ${name} {
  var total: int
  action init = all { ${guards.init ?? "true"}, total' = 0 }
  action add = {
    nondet amount = 1.to(1000).oneOf()
    all { ${guards.step ?? "true"}, total' = total + amount }
  }
  action step = ${guards.choice ?? "any { add, }"}
}
`,
  );
  return spec;
}

type AddToTotal = (total: bigint, amount: bigint) => bigint;

/** `traces` receives the amounts that each trace added. */
function sumReplay(addToTotal: AddToTotal) {
  const traces: bigint[][] = [];
  const driver = defineDriver(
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
  );
  const check = stateCheck(
    (raw) =>
      Schema.decodeUnknownSync(Schema.Struct({ total: Schema.BigInt }))(raw)
        .total,
    (spec, implementation) => {
      expect(implementation).toBe(spec);
      return true;
    },
  );
  return { driver, stateCheck: check, traces };
}

async function replaySums(
  spec: string,
  addToTotal: AddToTotal,
  sampling: MbtSampling = {},
): Promise<readonly (readonly bigint[])[]> {
  const { traces, ...replay } = sumReplay(addToTotal);
  await runMbt({
    spec,
    init: "init",
    step: "step",
    maxSteps: STEPS,
    ...sampling,
    ...replay,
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
      const traces = await replaySums(sumSpec("branching"), add);
      expect(traces.map((amounts) => amounts.length)).toEqual(
        Array.from({ length: 6 }, () => STEPS),
      );
      expect(new Set(traces.map(String)).size).toBe(6);
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it.each(["rust", "typescript"])(
    "fails when the spec has no initial state on %s",
    async (backend) => {
      vi.stubEnv("MBT_BACKEND", backend);
      await expect(
        replaySums(sumSpec("disabled", { init: "false" }), add),
      ).rejects.toThrow(/disabled\.mbt\.qnt has no initial state: init/);
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it.each(["rust", "typescript"])(
    "fails on a step that Quint Connect would skip on %s",
    async (backend) => {
      vi.stubEnv("MBT_BACKEND", backend);
      const choice = "if (total == 0) any { add, } else total' = total + 1";
      await expect(
        replaySums(sumSpec("unnamed", { choice }), add),
      ).rejects.toThrow(/recorded this step as "step"/);
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it.each(["rust", "typescript"])(
    "fails when no step is ever enabled on %s",
    async (backend) => {
      vi.stubEnv("MBT_BACKEND", backend);
      await expect(
        replaySums(sumSpec("stuck", { step: "total < 0" }), add),
      ).rejects.toThrow(/No trace of .+stuck\.mbt\.qnt got past init/);
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it.each(["rust", "typescript"])(
    "finds the traces that stop early among full ones on %s",
    async (backend) => {
      vi.stubEnv("MBT_BACKEND", backend);
      vi.stubEnv("MBT_TRACES", "32");
      // Half of the traces stop after their first step.
      const spec = sumSpec("halfStop", { step: "total % 2 == 0" });
      await expect(
        replaySums(spec, add, { needsAllSteps: true }),
      ).rejects.toThrow(/halfStop\.mbt\.qnt stopped before its 3 steps/);
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "names the evaluator and the other backend when Quint cannot download it",
    async () => {
      const offline = path.join(specDirectory, "offline.cjs");
      writeFileSync(
        offline,
        'globalThis.fetch = () => Promise.reject(new TypeError("fetch failed"));',
      );
      vi.stubEnv("NODE_OPTIONS", `--require=${offline}`);
      vi.stubEnv("QUINT_HOME", path.join(specDirectory, "quint-home"));
      const report = vi.spyOn(console, "error");
      onTestFinished(() => {
        report.mockRestore();
      });
      await expect(replaySums(sumSpec("branching"), add)).rejects.toThrow(
        /quint_evaluator.+MBT_BACKEND=typescript/,
      );
      expect(report).not.toHaveBeenCalledWith(
        expect.stringContaining("QUINT_SEED"),
      );
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "hits the cache entry that the warm-up compiled from the source",
    async () => {
      // A new name for each run, so only the warm-up can have compiled the spec.
      const name = `warm_${randomUUID().replaceAll("-", "_")}`;
      const spec = sumSpec(name);
      const caller = path.join(specDirectory, "src", `${name}.ts`);
      mkdirSync(path.dirname(caller));
      writeFileSync(
        caller,
        `import { mbtSpecPath, runMbt } from ${JSON.stringify(path.join(import.meta.dirname, "mbt-runner.test-support.ts"))};
export const replay = (driver, stateCheck) =>
  runMbt({
    spec: mbtSpecPath(import.meta.dirname, "${name}.mbt.qnt"),
    init: "init",
    step: "step",
    maxSteps: 3,
    driver,
    stateCheck,
  });
`,
      );
      onTestFinished(async () => {
        const entry = await compileMbtSpec({
          spec,
          init: "init",
          step: "step",
        });
        rmSync(entry.compiledInputPath);
      });

      const warmUp = runInRepositoryRoot(
        `node scripts/mbt-warm-cache.mjs ${caller}`,
      );
      expect(warmUp.output).toContain("1 specs: 0 cached, 1 compiled");
      const report = vi.spyOn(console, "info");
      onTestFinished(() => {
        report.mockRestore();
      });
      const { driver, stateCheck: check } = sumReplay(add);
      const { replay } = await import(caller);
      await replay(driver, check);
      expect(report).toHaveBeenCalledWith(expect.stringContaining("cache hit"));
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
        /\[mbt\] Failed\. Reproduce from the repository root: (.+)/.exec(
          first.output,
        ) ?? [];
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
    await replaySums(sumSpec("branching"), (total) => total);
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
