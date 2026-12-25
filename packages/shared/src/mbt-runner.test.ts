import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  mbtReproductionCommand,
  mbtRunSettings,
} from "./mbt-runner.test-support.ts";
import { REPOSITORY_ROOT } from "./mbt-spec-cache.test-support.ts";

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

  it("refuses fewer samples than traces", () => {
    expect(() =>
      mbtRunSettings({ MBT_TRACES: "5", MBT_MAX_SAMPLES: "4" }),
    ).toThrow("MBT_MAX_SAMPLES (4) must be at least the number of traces (5)");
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
