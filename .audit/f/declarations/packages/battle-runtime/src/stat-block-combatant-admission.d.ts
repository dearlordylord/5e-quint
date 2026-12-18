import type { SurfaceCondition } from "@dnd/shared/game-facts";
import { PositiveInteger } from "@dnd/shared/types";
import { Brand, Result } from "effect";
import type {
  BattleStateInitLeafIssue,
  BattleStatBlockInitializationIssue,
} from "./battle-state-execution.ts";
import {
  type BattleExecutionScopeOrdinal,
  type CombatantId,
  type StatBlockSpellInvocationRef,
} from "./identity.ts";
import type {
  AdmittedBattleStatBlockCombatant,
  BattleStatBlockCombatantInitialization,
} from "./stat-block-combatant-execution-state.ts";
import {
  type BattleStatBlockCombatantFacts,
  type BattleStatBlockExecutionSource,
  type BattleStatBlockExecutionSourceInput,
  type BattleStatBlockRuntimeResource,
} from "./stat-block-execution-state.ts";
import { statBlockExecutionAdmissionCohort } from "./stat-block-execution.ts";
declare const AdmittedBattleStatBlockCombatant: Brand.Constructor<AdmittedBattleStatBlockCombatant>;
export type BattleStatBlockCombatantSource = {
  readonly id: BattleStatBlockExecutionSource["id"];
  readonly challengeRating: BattleStatBlockExecutionSource["challengeRating"];
  readonly statBlock: BattleStatBlockCombatantFacts;
  readonly procedures: BattleStatBlockExecutionSource["procedures"];
  readonly resources: readonly BattleStatBlockRuntimeResource[];
  readonly legendaryActionUses?: NonNullable<
    BattleStatBlockExecutionSource["legendaryActionUses"]
  >;
} & Brand.Brand<"BattleStatBlockCombatantSource">;
type StatBlockCombatantAdmissionIssue = Extract<
  BattleStateInitLeafIssue,
  | {
      readonly tag: "battleStateInitIssue";
    }
  | {
      readonly tag: "statBlockResourceGraphIssue";
    }
>;
export type StatBlockResourceGraphCombatantAdmissionIssue = Extract<
  StatBlockCombatantAdmissionIssue,
  {
    readonly tag: "statBlockResourceGraphIssue";
  }
>;
export declare function statBlockInitialConditionImmunityIssue(
  source: BattleStatBlockCombatantSource,
  conditions: readonly SurfaceCondition[],
  combatantId: CombatantId,
): BattleStatBlockInitializationIssue | null;
export declare function admitBattleStatBlockCombatant(input: {
  readonly battleId: Parameters<typeof statBlockExecutionAdmissionCohort>[0];
  readonly combatantId: CombatantId;
  readonly statBlock: BattleStatBlockExecutionSource;
  readonly startingScopeOrdinal: BattleExecutionScopeOrdinal;
}): Result.Result<
  AdmittedBattleStatBlockCombatant,
  StatBlockCombatantAdmissionIssue
>;
export declare function admitBattleStatBlockCombatantSource(input: {
  readonly battleId: Parameters<typeof statBlockExecutionAdmissionCohort>[0];
  readonly combatantId: CombatantId;
  readonly source: BattleStatBlockCombatantSource;
  readonly startingScopeOrdinal: BattleExecutionScopeOrdinal;
}): Result.Result<
  AdmittedBattleStatBlockCombatant,
  StatBlockCombatantAdmissionIssue
>;
/** Derive evidence from the same bound invocations and Armor Class used at initialization. */
export declare function statBlockArmorClassInitializationEvidence(input: {
  readonly execution: AdmittedBattleStatBlockCombatant["origin"]["execution"];
  readonly armorClass: BattleStatBlockCombatantInitialization["armorClass"];
}): {
  readonly armorClass: BattleStatBlockCombatantInitialization["armorClass"];
  readonly includedEffects: readonly {
    readonly invocationRef: StatBlockSpellInvocationRef;
    readonly deltaOrdinal: PositiveInteger;
  }[];
};
export declare function battleStatBlockCombatantSource(
  statBlock: BattleStatBlockExecutionSourceInput,
): Result.Result<
  BattleStatBlockCombatantSource,
  StatBlockCombatantAdmissionIssue
>;
export {};
