import type { BattleSubject } from "./battle-subjects.ts";
import type { BattleResolutionResult } from "./battle-state-execution.ts";
import type { AdmittedActiveInterruptProcedure } from "./battle-reducer/interrupt-lifecycle.ts";
import type { InterruptCheckpointIdentity } from "./battle-reducer/interrupt-checkpoint-identity.ts";

export type BattleProcedureRoute = {
  readonly id: string;
  readonly subject: BattleSubject;
  readonly checkpoint: InterruptCheckpointIdentity;
  readonly resolve: (
    admitted: AdmittedActiveInterruptProcedure,
  ) => BattleResolutionResult;
};
