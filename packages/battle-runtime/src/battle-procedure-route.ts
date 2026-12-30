import type { BattleSubject } from "./battle-subjects.ts";
import type {
  AdmittedBattleResolutionInput,
  BattleInterruptCheckpoint,
  BattleInterruptRouteOptions,
  BattleResolutionResult,
  BattleState,
} from "./battle-state-execution.ts";
import {
  interruptCheckpointIdentity,
  type InterruptCheckpointIdentity,
} from "./battle-reducer/interrupt-checkpoint-identity.ts";
import type { CoreWaitBinding } from "./battle-core-wait.ts";

export type BattleProcedureSelection = {
  readonly id: string;
  readonly implementationId: string;
  readonly subject: BattleSubject;
};

/**
 * What an implementation can be selected for. Each way back into this one asks
 * the registry, and no other interrupt's does.
 */
export type ReadiedSpellRelease = Extract<
  BattleSubject,
  { readonly tag: "runtimeCommand"; readonly command: "releaseReadiedSpell" }
>;

export const isReadiedSpellRelease = (
  subject: BattleSubject,
): subject is ReadiedSpellRelease =>
  subject.tag === "runtimeCommand" && subject.command === "releaseReadiedSpell";

/** What a selected implementation is given at its first step and at each later one. */
export type AdmittedSelectedProcedure = {
  readonly input: AdmittedBattleResolutionInput;
  readonly interruptRouteOptions: BattleInterruptRouteOptions;
};

export type BattleProcedureRoute = BattleProcedureSelection & {
  readonly subject: ReadiedSpellRelease;
  readonly checkpoint: InterruptCheckpointIdentity;
  readonly resolve: (
    admitted: AdmittedSelectedProcedure,
  ) => BattleResolutionResult;
};

/**
 * What one operation brings to the selected procedures. The one that goes on is
 * not here: the open checkpoint says which one it is.
 */
export type SelectedProcedureStep = {
  /** The procedure that the operation begins. */
  readonly begins?: BattleProcedureRoute;
  /** The window that a waiting Core call opened. */
  readonly coreWait?: CoreWaitBinding;
};

/**
 * The routes that each checkpoint admitted, by the ID that its active interrupt
 * names. A route is kept with its checkpoint and nowhere else: no route of
 * another checkpoint can displace it, and it is gone when the checkpoint is.
 * The battle itself holds only the ID, so that it can be saved.
 */
const admittedRoutes = new WeakMap<
  InterruptCheckpointIdentity,
  ReadonlyMap<string, BattleProcedureRoute>
>();

export function admitProcedureRoute(route: BattleProcedureRoute): void {
  const admitted: BattleProcedureRoute = {
    ...route,
    // The registry calls every execution alike. This one is shown the step only.
    resolve: (step) => route.resolve(step),
  };
  admittedRoutes.set(
    route.checkpoint,
    new Map([
      ...(admittedRoutes.get(route.checkpoint) ?? []),
      [route.id, admitted],
    ]),
  );
}

/** The route that the checkpoint's active interrupt was given to. */
export function checkpointProcedureRoute(
  checkpoint: BattleInterruptCheckpoint,
): BattleProcedureRoute | undefined {
  const id = checkpoint.activeInterrupt?.procedureRouteId;
  return id === undefined
    ? undefined
    : admittedRoutes.get(interruptCheckpointIdentity(checkpoint))?.get(id);
}

/** The selected procedure that goes on next: the one of the innermost checkpoint. */
export function innermostProcedureRoute(
  state: BattleState,
): BattleProcedureRoute | undefined {
  return state.interruptStack
    .flatMap((entry) =>
      entry.kind === "interruptCheckpoint"
        ? (checkpointProcedureRoute(entry.frame) ?? [])
        : [],
    )
    .at(-1);
}

export type BattleProcedureDependencies = ReadonlyMap<
  string,
  BattleProcedureRoute["resolve"]
>;

export type SelectOfferedInterruptProcedure = (
  subject: ReadiedSpellRelease,
) => string | undefined;

export type BattleInterruptProcedureDeployment = {
  readonly selectOfferedInterruptProcedure: SelectOfferedInterruptProcedure;
  readonly dependencies: BattleProcedureDependencies;
};
