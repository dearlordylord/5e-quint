import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { run } from "@firfi/quint-connect";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";

import {
  mbtReproductionCommand,
  mbtRunSettings,
  runMbt,
  type MbtSampling,
} from "./mbt-runner.test-support.ts";
import { REPOSITORY_ROOT } from "./mbt-spec-cache.test-support.ts";

vi.mock("@firfi/quint-connect", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@firfi/quint-connect")>()),
  run: vi.fn(),
}));

describe("mbtRunSettings", () => {
  it("uses the Rust evaluator, four traces and a new seed by default", () => {
    const settings = mbtRunSettings({});
    expect(settings).toMatchObject({
      backend: "rust",
      nTraces: 4,
      maxSamples: 200,
      requestedSteps: undefined,
    });
    expect(settings.seed).not.toBe(mbtRunSettings({}).seed);
  });

  it("raises the samples with the traces", () => {
    expect(mbtRunSettings({ MBT_TRACES: "100" }).maxSamples).toBe(400);
  });

  it.each([
    [2000, 2000],
    [50, 200],
  ])(
    "with minimumSamples %i samples %i times",
    (minimumSamples, maxSamples) => {
      expect(mbtRunSettings({}, { minimumSamples }).maxSamples).toBe(
        maxSamples,
      );
    },
  );

  it("lets MBT_MAX_SAMPLES win over minimumSamples", () => {
    expect(
      mbtRunSettings({ MBT_MAX_SAMPLES: "30" }, { minimumSamples: 2000 })
        .maxSamples,
    ).toBe(30);
  });

  it.each([
    [80, 80, 320],
    [2, 4, 200],
  ])(
    "with minimumTraces %i replays %i traces of %i samples",
    (minimumTraces, nTraces, maxSamples) => {
      expect(mbtRunSettings({}, { minimumTraces })).toMatchObject({
        nTraces,
        maxSamples,
      });
    },
  );

  it("lets MBT_TRACES win over minimumTraces", () => {
    expect(
      mbtRunSettings({ MBT_TRACES: "6" }, { minimumTraces: 80 }).nTraces,
    ).toBe(6);
  });

  it("refuses fewer samples than traces", () => {
    expect(() =>
      mbtRunSettings({ MBT_TRACES: "5", MBT_MAX_SAMPLES: "4" }),
    ).toThrow("MBT_MAX_SAMPLES (4) must be at least the number of traces (5)");
  });

  it("accepts one sample for each trace", () => {
    expect(
      mbtRunSettings({ MBT_TRACES: "5", MBT_MAX_SAMPLES: "5" }).maxSamples,
    ).toBe(5);
  });

  it("reads the backend and a decimal seed", () => {
    expect(
      mbtRunSettings({ MBT_BACKEND: "typescript", QUINT_SEED: "42" }),
    ).toMatchObject({ backend: "typescript", seed: "42" });
  });

  it.each([
    [{ MBT_TRACES: "0" }, "MBT_TRACES"],
    [{ MBT_MAX_SAMPLES: "many" }, "MBT_MAX_SAMPLES"],
    [{ MBT_STEPS: "1.5" }, "MBT_STEPS"],
    [{ MBT_BACKEND: "Rust" }, "MBT_BACKEND"],
    [{ QUINT_SEED: "1; ls" }, "QUINT_SEED"],
  ])("refuses the malformed setting %o", (environment, name) => {
    expect(() => mbtRunSettings(environment)).toThrow(name);
  });
});

it("writes the whole run into the reproduction command", () => {
  const settings = mbtRunSettings({
    QUINT_SEED: "0x2a",
    MBT_TRACES: "2",
    MBT_STEPS: "9",
  });
  expect(
    mbtReproductionCommand(
      settings,
      path.join(REPOSITORY_ROOT, "packages/shared/src/sample.mbt.test.ts"),
    ),
  ).toBe(
    "QUINT_SEED=0x2a MBT_BACKEND=rust MBT_TRACES=2 MBT_MAX_SAMPLES=200 MBT_STEPS=9 pnpm --dir packages/shared exec vitest run src/sample.mbt.test.ts",
  );
});

describe("runMbt", () => {
  beforeEach(() => {
    vi.stubEnv("MBT_BACKEND", "typescript");
    vi.stubEnv("MBT_TRACES", "4");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  const replay = (options: MbtSampling = {}) =>
    runMbt({
      ...options,
      spec: "sample.mbt.qnt",
      maxSteps: 3,
      driver: () => ({ actions: {} }),
      stateCheck: { deserializeState: () => 0, compareState: () => true },
    });

  /** Quint Connect checks two states in each trace that it replays. */
  function replaysTraces(tracesReplayed: number) {
    vi.mocked(run).mockImplementation(({ stateCheck }) => {
      for (let state = 0; state < tracesReplayed * 2; state += 1) {
        stateCheck?.deserializeState({});
      }
      return Promise.resolve({ tracesReplayed, seed: "0x1" });
    });
  }

  it.each([
    ["9", 3],
    ["2", 2],
  ])("with MBT_STEPS=%s asks for %i steps", async (requested, maxSteps) => {
    vi.stubEnv("MBT_STEPS", requested);
    replaysTraces(4);
    await replay();
    expect(run).toHaveBeenLastCalledWith(expect.objectContaining({ maxSteps }));
  });

  /**
   * Samples as Quint does: the samples take these numbers of steps in turn, up to
   * `maxSteps`, and only the longest traces come back.
   */
  function samplesTraces(...stepsOfSamples: readonly number[]) {
    vi.mocked(run).mockImplementation(
      ({ stateCheck, maxSamples = 0, maxSteps = 0, nTraces = 0 }) => {
        const traces = Array.from({ length: maxSamples }, (_, sample) =>
          Math.min(
            stepsOfSamples[sample % stepsOfSamples.length] ?? 0,
            maxSteps,
          ),
        )
          .sort((left, right) => right - left)
          .slice(0, nTraces);
        for (const steps of traces) {
          for (let state = 0; state <= steps; state += 1) {
            stateCheck?.deserializeState({});
          }
        }
        return Promise.resolve({ tracesReplayed: traces.length, seed: "0x1" });
      },
    );
  }

  it("replays every sample in full when a test needs all steps", async () => {
    const report = vi.spyOn(console, "info").mockReturnValue(undefined);
    onTestFinished(() => {
      report.mockRestore();
    });
    vi.stubEnv("MBT_STEPS", "1");
    vi.stubEnv("MBT_MAX_SAMPLES", "2000");
    samplesTraces(3);
    await replay({ needsAllSteps: true });
    expect(run).toHaveBeenLastCalledWith(
      expect.objectContaining({ maxSteps: 3, maxSamples: 4, nTraces: 4 }),
    );
    expect(report).toHaveBeenCalledWith(
      expect.stringContaining("MBT_TRACES=4 MBT_MAX_SAMPLES=4 "),
    );
  });

  it.each([
    ["every trace stops early", undefined, [1], 8],
    ["a short trace is among long ones", undefined, [3, 3, 1, 3], 14],
    ["a trace stops early with MBT_STEPS=1", "1", [3, 1], 12],
  ])(
    "fails a test that needs all steps when %s",
    async (_case, requestedSteps, stepsOfSamples, states) => {
      const report = vi.spyOn(console, "error").mockReturnValue(undefined);
      onTestFinished(() => {
        report.mockRestore();
      });
      vi.stubEnv("MBT_STEPS", requestedSteps);
      samplesTraces(...stepsOfSamples);
      await expect(replay({ needsAllSteps: true })).rejects.toThrow(
        `stopped before its 3 steps: 4 traces checked ${states} states.`,
      );
      expect(report).toHaveBeenCalledWith(
        expect.stringContaining("MBT_TRACES=4 MBT_MAX_SAMPLES=4 "),
      );
    },
  );

  it("runs and reports the samples that minimumSamples raised", async () => {
    const report = vi.spyOn(console, "info").mockReturnValue(undefined);
    onTestFinished(() => {
      report.mockRestore();
    });
    replaysTraces(4);
    await replay({ minimumSamples: 2000 });
    expect(run).toHaveBeenLastCalledWith(
      expect.objectContaining({ maxSamples: 2000 }),
    );
    expect(report).toHaveBeenCalledWith(
      expect.stringContaining("MBT_MAX_SAMPLES=2000 "),
    );
  });

  it("fails when fewer traces come back", async () => {
    const report = vi.spyOn(console, "error").mockReturnValue(undefined);
    onTestFinished(() => {
      report.mockRestore();
    });
    replaysTraces(3);
    await expect(replay()).rejects.toThrow(
      "Asked for 4 traces of sample.mbt.qnt, but replayed 3.",
    );
    expect(report).toHaveBeenCalledWith(
      expect.stringContaining("Reproduce from the repository root: QUINT_SEED"),
    );
  });

  describe("with MBT_REACH_FILE", () => {
    function reachFile() {
      const directory = mkdtempSync(path.join(tmpdir(), "mbt-reach-"));
      onTestFinished(() => {
        rmSync(directory, { recursive: true });
      });
      const file = path.join(directory, "reach.jsonl");
      vi.stubEnv("MBT_REACH_FILE", file);
      return file;
    }

    /** Each trace takes only `add`, with the amount 5. */
    function takesAdd(tracesReplayed: number) {
      vi.mocked(run).mockImplementation(async ({ driver, stateCheck }) => {
        for (let trace = 0; trace < tracesReplayed; trace += 1) {
          const { actions } = await driver();
          stateCheck?.deserializeState({});
          await actions["add"]?.handler({ amount: 5 });
          stateCheck?.deserializeState({});
        }
        return { tracesReplayed, seed: "0x1" };
      });
    }

    const replayAdd = (added: unknown[]) =>
      runMbt({
        spec: "sample.mbt.qnt",
        maxSteps: 3,
        driver: () => ({
          actions: {
            add: {
              picks: {},
              handler: (picks: unknown) => {
                added.push(picks);
              },
            },
            remove: { picks: {}, handler: () => {} },
          },
        }),
        stateCheck: { deserializeState: () => 0, compareState: () => true },
      });

    it("records the driver's actions and those that a trace took", async () => {
      const file = reachFile();
      takesAdd(4);
      const added: unknown[] = [];
      await replayAdd(added);
      await replayAdd(added);
      expect(added).toEqual(Array.from({ length: 8 }, () => ({ amount: 5 })));
      const record = {
        file: "packages/shared/src/mbt-runner.test.ts",
        actions: ["add", "remove"],
        reached: ["add"],
      };
      expect(
        readFileSync(file, "utf8")
          .trimEnd()
          .split("\n")
          .map((line): unknown => JSON.parse(line)),
      ).toEqual([record, record]);
    });

    it("records nothing for a call that fails", async () => {
      const file = reachFile();
      const report = vi.spyOn(console, "error").mockReturnValue(undefined);
      onTestFinished(() => {
        report.mockRestore();
      });
      takesAdd(3);
      await expect(replayAdd([])).rejects.toThrow("but replayed 3");
      expect(existsSync(file)).toBe(false);
    });
  });
});
