import type { BattleProcedureRoute } from "./battle-procedure-route.ts";
import { currentInterruptCheckpoint } from "./battle-reducer/battle-snapshot.ts";
import {
  interruptCheckpointIdentity,
  type InterruptCheckpointIdentity,
} from "./battle-reducer/interrupt-checkpoint-identity.ts";
import type {
  BattleInterruptCheckpoint,
  BattleResolutionResult,
  BattleState,
} from "./battle-state-execution.ts";
import { sameBattleSubject, type BattleSubject } from "./battle-subjects.ts";

export type NativeCoreReturn = Extract<
  BattleResolutionResult,
  { readonly tag: "resolved" }
>;

export type CoreWaitBinding = {
  readonly routeId: string;
  readonly subject: BattleSubject;
  readonly outerCheckpoint: InterruptCheckpointIdentity;
  readonly nativeCheckpoint: InterruptCheckpointIdentity;
};

type CorePause = {
  readonly resume: (result: NativeCoreReturn) => BattleResolutionResult;
};

export type BoundCorePause = {
  readonly kind: "boundCorePause";
  readonly binding: CoreWaitBinding;
  readonly pause: CorePause;
};

type CoreControl =
  | { readonly kind: "corePause"; readonly pause: CorePause }
  | BoundCorePause
  | { readonly kind: "deferredCoreReturn"; readonly binding: CoreWaitBinding };

// This control travels with an evaluation result, outside BattleState and saves.
const selectedCoreControl: unique symbol = Symbol("selectedCoreControl");

export function coreControl(
  result: BattleResolutionResult,
): CoreControl | undefined {
  return (
    result as BattleResolutionResult & { [selectedCoreControl]?: CoreControl }
  )[selectedCoreControl];
}

export function withCoreControl<T extends BattleResolutionResult>(
  result: T,
  control: CoreControl,
): T {
  return { ...result, [selectedCoreControl]: control };
}

export function withoutCoreControl(result: NativeCoreReturn): NativeCoreReturn {
  const { [selectedCoreControl]: _control, ...native } =
    result as NativeCoreReturn & {
      [selectedCoreControl]?: CoreControl;
    };
  return native;
}

export function isDeferredCoreReturn(result: BattleResolutionResult): boolean {
  return coreControl(result)?.kind === "deferredCoreReturn";
}

export function matchesCoreWaitOuter(
  checkpoint: BattleInterruptCheckpoint | null,
  binding: CoreWaitBinding,
): boolean {
  const active = checkpoint?.activeInterrupt;
  return (
    checkpoint != null &&
    active?.procedureRouteId === binding.routeId &&
    interruptCheckpointIdentity(checkpoint) === binding.outerCheckpoint &&
    sameBattleSubject(active.subject, binding.subject)
  );
}

export function coreWaitRemainsOpen(
  state: BattleState,
  binding: CoreWaitBinding,
): boolean {
  const checkpoints = state.interruptStack.flatMap((entry) =>
    entry.kind === "interruptCheckpoint" ? [entry.frame] : [],
  );
  const outer = checkpoints.findIndex((checkpoint) =>
    matchesCoreWaitOuter(checkpoint, binding),
  );
  return (
    outer >= 0 &&
    checkpoints
      .slice(outer + 1)
      .some(
        (checkpoint) =>
          interruptCheckpointIdentity(checkpoint) ===
            binding.nativeCheckpoint &&
          checkpoint.continuation.kind === "resolved" &&
          sameBattleSubject(checkpoint.continuation.subject, binding.subject),
      )
  );
}

export function bindCorePause(
  result: BattleResolutionResult,
  route: BattleProcedureRoute,
): BattleResolutionResult | undefined {
  const control = coreControl(result);
  if (control?.kind !== "corePause") return result;
  const native = nativeCoreWaitWindow(result, route.subject);
  if (native === undefined) return undefined;
  const binding: CoreWaitBinding = Object.freeze({
    routeId: route.id,
    subject: route.subject,
    outerCheckpoint: route.checkpoint,
    nativeCheckpoint: interruptCheckpointIdentity(native.checkpoint),
  });
  return coreWaitRemainsOpen(native.state, binding)
    ? withCoreControl(result, {
        kind: "boundCorePause",
        binding,
        pause: control.pause,
      })
    : undefined;
}

function nativeCoreWaitWindow(
  result: BattleResolutionResult,
  subject: BattleSubject,
):
  | {
      readonly checkpoint: BattleInterruptCheckpoint;
      readonly state: BattleState;
    }
  | undefined {
  if (
    result.tag !== "needsHoles" ||
    result.frontier.kind !== "interruptDecision"
  )
    return undefined;
  const native = currentInterruptCheckpoint(result.state);
  return native?.continuation.kind === "resolved" &&
    sameBattleSubject(native.continuation.subject, subject)
    ? { checkpoint: native, state: result.state }
    : undefined;
}
