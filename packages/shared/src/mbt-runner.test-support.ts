import { randomBytes } from "node:crypto";
import { appendFileSync } from "node:fs";
import path from "node:path";

import {
  run,
  type SimpleActionMap,
  type SimpleRunOptions,
} from "@firfi/quint-connect";
import { expect } from "vitest";

import {
  compileMbtSpec,
  MBT_CACHE_DIR,
  MBT_QUINT_BIN,
  REPOSITORY_ROOT,
  type MbtSpec,
} from "./mbt-spec-cache.test-support.ts";

export const MBT_TEST_TIMEOUT_MS = 120_000;

const DEFAULT_TRACES = 4;
const SAMPLES_PER_TRACE = 4;
/**
 * Quint keeps the longest traces that it samples. Where a spec can stop early, 16 samples
 * gave shorter traces than the test's bound, and 200 gave full ones.
 */
const MINIMUM_DEFAULT_SAMPLES = 200;
const SEED_BYTES = 6;

/**
 * Quint records a step that no `any` chose as "step". Quint Connect skips such a step, with its
 * state check, when the driver has no action of that name.
 */
const UNNAMED_STEP = {
  picks: {},
  handler: () => {
    throw new Error(
      'Quint recorded this step as "step", because no `any` chose it, and the driver has no such action. Put each branch of the step action in `any { ... }`.',
    );
  },
};

/** What Quint Connect reports for the Rust evaluator when init is false, too. */
const INVARIANT_VIOLATION = "found an invariant violation";

type Environment = Readonly<Record<string, string | undefined>>;

export type MbtRunSettings = {
  readonly backend: "rust" | "typescript";
  readonly seed: string;
  readonly nTraces: number;
  readonly maxSamples: number;
  /** Undefined means that the test's own bound applies. */
  readonly requestedSteps: number | undefined;
};

export type MbtSampling =
  | {
      /**
       * For a fixed walk: `MBT_STEPS` does not lower `maxSteps`, and a trace that stops
       * before `maxSteps` fails the test. Every sample is replayed, because Quint would
       * otherwise drop the short traces and keep the long ones.
       */
      readonly needsAllSteps: true;
      readonly minimumSamples?: undefined;
    }
  | {
      readonly needsAllSteps?: false;
      /** Raises the default samples for an action that few samples reach. */
      readonly minimumSamples?: number | undefined;
    };

export type MbtRunOptions<S, Actions extends SimpleActionMap> = MbtSpec &
  Pick<SimpleRunOptions<S, Actions>, "driver"> & {
    readonly stateCheck: NonNullable<
      SimpleRunOptions<S, Actions>["stateCheck"]
    >;
    /** The most steps that the test supports. `MBT_STEPS` can only lower it. */
    readonly maxSteps: number;
    /** Raises the default traces for a rule that few traces reach. */
    readonly minimumTraces?: number | undefined;
  } & MbtSampling;

export function mbtRunSettings(
  environment: Environment,
  {
    needsAllSteps = false,
    minimumSamples = 0,
    minimumTraces = 0,
  }: Partial<
    Pick<MbtSampling, "minimumSamples" | "needsAllSteps"> & {
      readonly minimumTraces: number | undefined;
    }
  > = {},
): MbtRunSettings {
  const nTraces =
    positiveIntegerFromEnvironment(environment, "MBT_TRACES") ??
    Math.max(DEFAULT_TRACES, minimumTraces);
  const requestedSamples =
    positiveIntegerFromEnvironment(environment, "MBT_MAX_SAMPLES") ??
    Math.max(
      nTraces * SAMPLES_PER_TRACE,
      MINIMUM_DEFAULT_SAMPLES,
      minimumSamples,
    );
  if (requestedSamples < nTraces) {
    throw new Error(
      `MBT_MAX_SAMPLES (${requestedSamples}) must be at least the number of traces (${nTraces}): one sample gives at most one trace.`,
    );
  }
  return {
    backend: backendFromEnvironment(environment),
    seed: seedFromEnvironment(environment),
    nTraces,
    maxSamples: needsAllSteps ? nTraces : requestedSamples,
    requestedSteps: positiveIntegerFromEnvironment(environment, "MBT_STEPS"),
  };
}

/** One shell line, for the repository root, that runs `testPath` again with the same traces. */
export function mbtReproductionCommand(
  settings: MbtRunSettings,
  testPath: string,
): string {
  const [packages = "", packageName = "", ...file] = path
    .relative(REPOSITORY_ROOT, testPath)
    .split(path.sep);
  return [
    `QUINT_SEED=${settings.seed}`,
    `MBT_BACKEND=${settings.backend}`,
    `MBT_TRACES=${settings.nTraces}`,
    `MBT_MAX_SAMPLES=${settings.maxSamples}`,
    ...(settings.requestedSteps === undefined
      ? []
      : [`MBT_STEPS=${settings.requestedSteps}`]),
    `pnpm --dir ${packages}/${packageName} exec vitest run ${file.join("/")}`,
  ].join(" ");
}

/**
 * Replay traces of a Quint spec against a driver.
 *
 * The environment sets what a run explores: `MBT_TRACES`, `MBT_MAX_SAMPLES`, `MBT_STEPS` and
 * `QUINT_SEED`. `MBT_BACKEND=typescript` replaces the Rust evaluator and its compiled specs.
 */
export async function runMbt<S, Actions extends SimpleActionMap>({
  driver,
  stateCheck,
  maxSteps,
  needsAllSteps = false,
  minimumSamples,
  minimumTraces,
  ...spec
}: MbtRunOptions<S, Actions>): Promise<void> {
  const settings = mbtRunSettings(process.env, {
    needsAllSteps,
    minimumSamples,
    minimumTraces,
  });
  const { testPath } = expect.getState();
  if (testPath === undefined) {
    throw new Error("runMbt must run inside a Vitest test.");
  }
  const reproduction = mbtReproductionCommand(settings, testPath);

  // Outside the try block, because no seed changes whether a spec compiles.
  const compileStart = performance.now();
  const compiled =
    settings.backend === "rust" ? await compileMbtSpec(spec) : undefined;
  const simulationStart = performance.now();
  try {
    let replayStart: number | undefined;
    let statesChecked = 0;
    let declaredActions: readonly string[] = [];
    const reachedActions = new Set<string>();
    const { tracesReplayed } = await run({
      ...spec,
      // Quint has finished all traces when the first driver is created.
      driver: async () => {
        replayStart ??= performance.now();
        const { actions, ...hooks } = await driver();
        declaredActions = Object.keys(actions);
        return {
          ...hooks,
          actions: {
            step: UNNAMED_STEP,
            ...recordReach(actions, reachedActions),
          },
        };
      },
      stateCheck: {
        ...stateCheck,
        deserializeState: (raw) => {
          statesChecked += 1;
          return stateCheck.deserializeState(raw);
        },
      },
      quintBin: MBT_QUINT_BIN,
      seed: settings.seed,
      nTraces: settings.nTraces,
      maxSamples: settings.maxSamples,
      maxSteps: needsAllSteps
        ? maxSteps
        : Math.min(settings.requestedSteps ?? maxSteps, maxSteps),
      ...(compiled === undefined
        ? { backend: "typescript" }
        : { compiledCacheDir: MBT_CACHE_DIR }),
    });
    if (tracesReplayed !== settings.nTraces) {
      throw new Error(
        `Asked for ${settings.nTraces} traces of ${spec.spec}, but replayed ${tracesReplayed}.`,
      );
    }
    if (statesChecked === 0) throw noInitialState(spec);
    // Each trace checks its initial state once.
    if (statesChecked <= tracesReplayed) {
      throw new Error(
        `No trace of ${spec.spec} got past init, so no step was checked. Is ${spec.step ?? "step"} ever enabled?`,
      );
    }
    // No trace checks more than its initial state and one for each step.
    if (needsAllSteps && statesChecked < tracesReplayed * (maxSteps + 1)) {
      throw new Error(
        `A trace of ${spec.spec} stopped before its ${maxSteps} steps: ${tracesReplayed} traces checked ${statesChecked} states.`,
      );
    }
    const reachFile = process.env["MBT_REACH_FILE"];
    if (reachFile !== undefined) {
      appendFileSync(
        reachFile,
        `${JSON.stringify({
          file: path.relative(REPOSITORY_ROOT, testPath),
          actions: declaredActions,
          reached: [...reachedActions],
        })}\n`,
      );
    }
    const replayed = replayStart ?? simulationStart;
    const compilation =
      compiled === undefined
        ? "no cache"
        : `cache ${compiled.cacheHit ? "hit" : "miss"} ${milliseconds(compileStart, simulationStart)}`;
    console.info(
      `[mbt] ${path.basename(spec.spec)}: ${tracesReplayed} traces, ${compilation}, simulation ${milliseconds(simulationStart, replayed)}, replay ${milliseconds(replayed, performance.now())}. Repeat from the repository root: ${reproduction}`,
    );
  } catch (error) {
    console.error(
      `[mbt] Failed. Reproduce from the repository root: ${reproduction}`,
    );
    throw error instanceof Error &&
      error.message.includes(INVARIANT_VIOLATION) &&
      (spec.invariants ?? []).length === 0
      ? noInitialState(spec, error)
      : error;
  }
}

/** The same actions, which also add their name to `reached` when a trace takes them. */
function recordReach(
  actions: SimpleActionMap,
  reached: Set<string>,
): SimpleActionMap {
  return Object.fromEntries(
    Object.entries(actions).map(([name, action]) => [
      name,
      {
        ...action,
        handler: (...parameters: Parameters<typeof action.handler>) => {
          reached.add(name);
          return action.handler(...parameters);
        },
      },
    ]),
  );
}

function noInitialState(spec: MbtSpec, cause?: Error): Error {
  return new Error(
    `${spec.spec} has no initial state: ${spec.init ?? "init"} is never true.`,
    { cause },
  );
}

/** The path of a spec that lies next to the `src` directory of the calling test. */
export function mbtSpecPath(
  importMetaDirname: string,
  specFileName: string,
): string {
  return path.resolve(importMetaDirname, "..", specFileName);
}

export function positiveIntegerFromEnvironment(
  environment: Environment,
  name: "MBT_MAX_SAMPLES" | "MBT_STEPS" | "MBT_TRACES",
): number | undefined {
  const raw = environment[name];
  if (raw === undefined) return undefined;
  const parsed = Number(raw);
  if (Number.isSafeInteger(parsed) && parsed > 0) return parsed;
  throw new Error(`Expected positive integer ${name}.`);
}

function milliseconds(start: number, end: number): string {
  return `${Math.round(end - start)} ms`;
}

function backendFromEnvironment(
  environment: Environment,
): MbtRunSettings["backend"] {
  const raw = environment["MBT_BACKEND"] ?? "rust";
  if (raw === "rust" || raw === "typescript") return raw;
  throw new Error(`Expected MBT_BACKEND to be rust or typescript, not ${raw}.`);
}

function seedFromEnvironment(environment: Environment): string {
  const raw = environment["QUINT_SEED"];
  if (raw === undefined) return `0x${randomBytes(SEED_BYTES).toString("hex")}`;
  if (/^(?:0x[0-9a-f]+|\d+)$/i.test(raw)) return raw;
  throw new Error("Expected QUINT_SEED to be a decimal or 0x integer.");
}
