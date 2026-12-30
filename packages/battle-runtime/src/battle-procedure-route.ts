import type { BattleSubject } from "./battle-subjects.ts";
import type {
  AdmittedBattleResolutionInput,
  BattleInterruptRouteOptions,
  BattleResolutionResult,
} from "./battle-state-execution.ts";
import type { InterruptCheckpointIdentity } from "./battle-reducer/interrupt-checkpoint-identity.ts";
import type { CoreWaitBinding } from "./battle-core-wait.ts";

export type BattleProcedureSelection = {
  readonly id: string;
  readonly implementationId: string;
  readonly subject: BattleSubject;
};

/** What a selected implementation is given at its first step and at each later one. */
export type AdmittedSelectedProcedure = {
  readonly input: AdmittedBattleResolutionInput;
  readonly interruptRouteOptions: BattleInterruptRouteOptions;
};

export type BattleProcedureRoute = BattleProcedureSelection & {
  readonly checkpoint: InterruptCheckpointIdentity;
  readonly coreWaitBinding?: CoreWaitBinding;
  readonly resolve: (
    admitted: AdmittedSelectedProcedure,
  ) => BattleResolutionResult;
};

export type BattleProcedureDependencies = ReadonlyMap<
  string,
  BattleProcedureRoute["resolve"]
>;

export type SelectOfferedInterruptProcedure = (
  subject: BattleSubject,
) => string | undefined;

export type BattleInterruptProcedureDeployment = {
  readonly selectOfferedInterruptProcedure: SelectOfferedInterruptProcedure;
  readonly dependencies: BattleProcedureDependencies;
};
