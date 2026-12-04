import { Effect, Option } from "effect";
import { spawn } from "node:child_process";
import { closeSync, constants, openSync } from "node:fs";

export const PUBLICATION_LEAF = "publication";
export const LEASE_FAILURE_PHASES = ["acquire", "hold", "release"] as const;
type LeasePhase = (typeof LEASE_FAILURE_PHASES)[number];

type LeaseIdentity = {
  readonly canonicalParent: string;
  readonly logicalLeaf: typeof PUBLICATION_LEAF;
};

export type LeaseFailure = {
  readonly kind: "lease";
  readonly phase: LeasePhase;
  readonly cause:
    | {
        readonly kind: "unsupportedPlatform";
        readonly platform: NodeJS.Platform;
      }
    | {
        readonly kind: "system";
        readonly operation: string;
        readonly error: unknown;
      }
    | { readonly kind: "contended"; readonly milliseconds: number }
    | { readonly kind: "acquisitionDeadline"; readonly milliseconds: number }
    | {
        readonly kind: "processExit";
        readonly code: number | null;
        readonly signal: NodeJS.Signals | null;
      }
    | { readonly kind: "reapDeadline"; readonly pid: number | undefined };
};

export interface PublicationLease {
  readonly hold: <A, E>(
    identity: LeaseIdentity,
    operation: Effect.Effect<A, E>,
  ) => Effect.Effect<A, E | LeaseFailure>;
}

const ACQUISITION_MILLISECONDS = 10_000;
const SUPERVISOR_GRACE_MILLISECONDS = 1_000;
const TERM_GRACE_MILLISECONDS = 200;
const KILL_GRACE_MILLISECONDS = 1_000;
const CONTENTION_EXIT_CODE = 75;
const INHERITED_LEASE_DESCRIPTOR = 3;

function failure(
  phase: LeasePhase,
  cause: LeaseFailure["cause"],
): LeaseFailure {
  return { kind: "lease", phase, cause };
}

function systemOperation<A>(
  phase: LeasePhase,
  operation: string,
  run: () => A,
) {
  return Effect.try({
    try: run,
    catch: (error) => failure(phase, { kind: "system", operation, error }),
  });
}

function startAcquisition(
  executable: string,
  descriptor: number,
  milliseconds: number,
) {
  const child = spawn(
    executable,
    [
      "--exclusive",
      "--timeout",
      String(milliseconds / 1_000),
      "--conflict-exit-code",
      String(CONTENTION_EXIT_CODE),
      String(INHERITED_LEASE_DESCRIPTOR),
    ],
    { stdio: ["ignore", "ignore", "ignore", descriptor] },
  );
  type Outcome = {
    readonly code: number | null;
    readonly signal: NodeJS.Signals | null;
    readonly error: Option.Option<Error>;
  };
  let closed = false;
  let processError = Option.none<Error>();
  const outcome = new Promise<Outcome>((resolve) => {
    child.on("error", (error) => {
      processError = Option.some(error);
    });
    child.once("close", (code, signal) => {
      closed = true;
      resolve({ code, signal, error: processError });
    });
  });
  function wait(milliseconds: number) {
    return Effect.promise(
      () =>
        new Promise<Option.Option<Outcome>>((resolve) => {
          const timer = setTimeout(() => resolve(Option.none()), milliseconds);
          void outcome.then((result) => {
            clearTimeout(timer);
            resolve(Option.some(result));
          });
        }),
    );
  }
  return { child, isClosed: () => closed, wait };
}

type Acquisition = ReturnType<typeof startAcquisition>;

function awaitAcquisition(process: Acquisition, milliseconds: number) {
  return Effect.gen(function* () {
    const watchdog = milliseconds + SUPERVISOR_GRACE_MILLISECONDS;
    const outcome = yield* process.wait(watchdog);
    if (Option.isNone(outcome)) {
      return yield* Effect.fail(
        failure("acquire", {
          kind: "acquisitionDeadline",
          milliseconds: watchdog,
        }),
      );
    }
    const { code, signal, error } = outcome.value;
    if (Option.isSome(error)) {
      return yield* Effect.fail(
        failure("acquire", {
          kind: "system",
          operation: "spawn",
          error: error.value,
        }),
      );
    }
    if (code === 0) return;
    if (code === CONTENTION_EXIT_CODE) {
      return yield* Effect.fail(
        failure("acquire", { kind: "contended", milliseconds }),
      );
    }
    return yield* Effect.fail(
      failure("acquire", { kind: "processExit", code, signal }),
    );
  });
}

function terminateAcquisition(process: Acquisition) {
  return Effect.gen(function* () {
    if (process.isClosed()) return;
    const term = yield* Effect.result(
      systemOperation("release", "TERM", () => process.child.kill("SIGTERM")),
    );
    if (Option.isSome(yield* process.wait(TERM_GRACE_MILLISECONDS))) {
      if (term._tag === "Failure") return yield* Effect.fail(term.failure);
      return;
    }
    const kill = yield* Effect.result(
      systemOperation("release", "KILL", () => process.child.kill("SIGKILL")),
    );
    if (Option.isNone(yield* process.wait(KILL_GRACE_MILLISECONDS))) {
      return yield* Effect.fail(
        failure("release", { kind: "reapDeadline", pid: process.child.pid }),
      );
    }
    if (kill._tag === "Failure") return yield* Effect.fail(kill.failure);
    if (term._tag === "Failure") return yield* Effect.fail(term.failure);
  });
}

export function makeLinuxPublicationLease(
  options: {
    readonly executable?: string;
    readonly acquisitionMilliseconds?: number;
  } = {},
): PublicationLease {
  const executable = options.executable ?? "flock";
  const milliseconds =
    options.acquisitionMilliseconds ?? ACQUISITION_MILLISECONDS;
  return {
    hold: ({ canonicalParent }, operation) => {
      if (process.platform !== "linux") {
        return Effect.fail(
          failure("acquire", {
            kind: "unsupportedPlatform",
            platform: process.platform,
          }),
        );
      }
      // There is one fixed publication leaf per parent. Its canonical parent
      // inode is stable across public-link swaps and needs no lease file.
      return Effect.acquireUseRelease(
        systemOperation("acquire", "open", () =>
          openSync(
            canonicalParent,
            constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_DIRECTORY,
          ),
        ),
        (descriptor) =>
          Effect.acquireUseRelease(
            systemOperation("acquire", "spawn", () =>
              startAcquisition(executable, descriptor, milliseconds),
            ),
            (child) => awaitAcquisition(child, milliseconds),
            terminateAcquisition,
          ).pipe(Effect.andThen(operation)),
        (descriptor) =>
          systemOperation("release", "close", () => closeSync(descriptor)),
      );
    },
  };
}

export const linuxPublicationLease = makeLinuxPublicationLease();
