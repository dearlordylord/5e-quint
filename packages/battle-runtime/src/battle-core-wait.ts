import type { BattleProcedureRoute } from "./battle-procedure-route.ts";
import { currentInterruptCheckpoint } from "./battle-reducer/battle-snapshot.ts";
import {
  interruptCheckpointIdentity,
  type InterruptCheckpointIdentity,
} from "./battle-reducer/interrupt-checkpoint-identity.ts";
import type {
  BattleAttackRollResult,
  BattlePendingAttackDamageReduction,
  BattleInterruptCheckpoint,
  BattleResolutionResult,
  BattleState,
} from "./battle-state-execution.ts";
import { sameBattleSubject, type BattleSubject } from "./battle-subjects.ts";

export type NativeCoreReturn = Extract<
  BattleResolutionResult,
  { readonly tag: "resolved" }
>;

export type CoreAttackHitReturn = {
  readonly roll: BattleAttackRollResult;
  readonly damageReductions?: readonly BattlePendingAttackDamageReduction[];
};

export type CoreWaitBinding = {
  readonly routeId: string;
  readonly subject: BattleSubject;
  readonly outerCheckpoint: InterruptCheckpointIdentity;
  readonly nativeCheckpoint: InterruptCheckpointIdentity;
  readonly window: "call" | "attackHit" | "question";
};

export type CoreQuestionResolver = BattleProcedureRoute["resolve"];

type CorePause = {
  readonly returns?: "attackDefense";
  readonly question?: CoreQuestionResolver;
  readonly resume: (
    result: NativeCoreReturn,
    attackHit?: CoreAttackHitReturn,
  ) => BattleResolutionResult;
};

export type BoundCorePause = {
  readonly kind: "boundCorePause";
  readonly binding: CoreWaitBinding;
  readonly pause: CorePause;
};

type CoreControl =
  | { readonly kind: "corePause"; readonly pause: CorePause }
  | BoundCorePause
  | {
      readonly kind: "deferredCoreReturn";
      readonly binding: CoreWaitBinding;
      readonly attackHit?: CoreAttackHitReturn;
    };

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
  if (binding.window === "call") return outer >= 0;
  if (binding.window === "question") {
    const checkpoint = checkpoints[outer];
    return (
      checkpoint !== undefined && matchesCoreWaitWindow(checkpoint, binding)
    );
  }
  return (
    outer >= 0 &&
    checkpoints
      .slice(outer + 1)
      .some((checkpoint) => matchesCoreWaitWindow(checkpoint, binding))
  );
}

export function matchesCoreWaitWindow(
  checkpoint: BattleInterruptCheckpoint,
  binding: CoreWaitBinding,
): boolean {
  return (
    interruptCheckpointIdentity(checkpoint) === binding.nativeCheckpoint &&
    (binding.window === "question"
      ? matchesCoreWaitOuter(checkpoint, binding)
      : coreWaitWindowKind(
          checkpoint,
          binding.subject,
          binding.window === "attackHit" ? "attackDefense" : undefined,
        ) === binding.window)
  );
}

function coreWaitWindowKind(
  checkpoint: BattleInterruptCheckpoint,
  subject: BattleSubject,
  returns: "attackDefense" | undefined,
): CoreWaitBinding["window"] | undefined {
  if (returns === undefined) return "call";
  const continuation = checkpoint.continuation;
  if (
    checkpoint.trigger === "attackHit" &&
    continuation.kind === "replay" &&
    sameBattleSubject(continuation.subject, subject)
  )
    return "attackHit";
  return undefined;
}

export function bindCorePause(
  result: BattleResolutionResult,
  route: BattleProcedureRoute,
): BattleResolutionResult | undefined {
  const control = coreControl(result);
  if (control?.kind !== "corePause") return result;
  const native = nativeCoreWaitWindow(
    result,
    route.subject,
    control.pause.question !== undefined,
    control.pause.returns,
  );
  if (native === undefined) return undefined;
  const binding: CoreWaitBinding = Object.freeze({
    routeId: route.id,
    subject: route.subject,
    outerCheckpoint: route.checkpoint,
    nativeCheckpoint: interruptCheckpointIdentity(native.checkpoint),
    window: native.window,
  });
  return (binding.window !== "call" ||
    binding.nativeCheckpoint !== binding.outerCheckpoint) &&
    coreWaitRemainsOpen(native.state, binding)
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
  acceptsQuestion: boolean,
  returns: "attackDefense" | undefined,
):
  | {
      readonly checkpoint: BattleInterruptCheckpoint;
      readonly state: BattleState;
      readonly window: CoreWaitBinding["window"];
    }
  | undefined {
  if (result.tag !== "needsHoles") return undefined;
  const native = currentInterruptCheckpoint(result.state);
  if (native === null) return undefined;
  if (result.frontier.kind === "holes")
    return acceptsQuestion &&
      sameBattleSubject(result.frontier.replaySubject, subject)
      ? { checkpoint: native, state: result.state, window: "question" }
      : undefined;
  const window = coreWaitWindowKind(native, subject, returns);
  return window === undefined
    ? undefined
    : { checkpoint: native, state: result.state, window };
}
