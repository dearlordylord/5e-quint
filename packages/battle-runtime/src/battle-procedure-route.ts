import type { BattleSubject } from "./battle-subjects.ts";
import type { BattleResolutionResult } from "./battle-state-execution.ts";
import type { AdmittedActiveInterruptProcedure } from "./battle-reducer/interrupt-lifecycle.ts";
import type { InterruptCheckpointIdentity } from "./battle-reducer/interrupt-checkpoint-identity.ts";
import type { CoreWaitBinding } from "./battle-core-wait.ts";

export type BattleProcedureSelection = {
  readonly id: string;
  readonly implementationId: string;
  readonly subject: BattleSubject;
};

export type BattleProcedureRoute = BattleProcedureSelection & {
  readonly checkpoint: InterruptCheckpointIdentity;
  readonly coreWaitBinding?: CoreWaitBinding;
  readonly resolve: (
    admitted: AdmittedActiveInterruptProcedure,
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
