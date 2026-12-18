import { Result } from "effect";
import { type ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { ConditionState } from "@dnd/shared-algebras/conditions-algebra";
import {
  type BattleId,
  type BattleExecutionScopeOrdinal,
  type CombatantId,
  type InitiativeScore,
} from "../identity.ts";
import type {
  BattleCreatureAdmissionInit,
  BattlePositiveHpUnconscious,
} from "../battle-init.ts";
import type {
  BattleStatBlockPresentationSource,
  CharacterBattleRuntimeContext,
} from "../battle-runtime-context.ts";
import type { BattleUnitSupportProfileIssue } from "../unit-feature-support.ts";
import {
  type BattleCreatureKnockOutLifecycle,
  type BattleCreatureState,
  type BattleHidePrerequisite,
  type BattleState,
  type BattleStateInitIssue,
  type BattleStateInitLeafIssue,
  type CharacterBattleCreatureState,
  type StatBlockBattleCreatureState,
} from "../battle-state-execution.ts";
import type { BattleProjectedCombatantAdmissionLeafIssue } from "../battle-initialization-issue.ts";
export {
  activeConditions,
  activeOngoingFeatureOccurrencesForCombatant,
  battleCreatureStateWithDamageProjection,
  battleCreatureStateWithKnockOutPreservedConditions,
  battleCreatureStateWithoutKnockOut,
  battleSubjectActorId,
  characterResourceSnapshot,
  closeLegendaryActionWindow,
  combatantCanTakeActions,
  combatantCanTakeReactions,
  combatantOriginSnapshot,
  combatantSnapshot,
  combatantZeroHpLifecycleSnapshot,
  consumeLegendaryActionWindow,
  isCharacterBattleCreatureState,
  isLegendaryAttackSubject,
  knockedOutConditionState,
  knockedOutOneHp,
  nonKnockOutLifecycleFields,
  normalizeEarlyEndedOngoingFeatures,
  ongoingFeatureProfileForSourceKey,
  statBlockLegendaryActionWindowIsOpen,
} from "./creature-state-execution.ts";
export declare function battleCreatureStateAdmissionFromInit(
  battleId: BattleId,
  input: BattleCreatureAdmissionInit,
  startingScopeOrdinal: BattleExecutionScopeOrdinal,
):
  | {
      readonly tag: "admitted";
      readonly creature: CharacterBattleCreatureState;
      readonly nextScopeOrdinal: BattleExecutionScopeOrdinal;
      readonly runtimeContext: CharacterBattleRuntimeContext;
    }
  | {
      readonly tag: "admitted";
      readonly creature: StatBlockBattleCreatureState;
      readonly nextScopeOrdinal: BattleExecutionScopeOrdinal;
      readonly statBlockPresentation: BattleStatBlockPresentationSource;
    }
  | {
      readonly tag: "invalid";
      readonly issues: ReadonlyNonEmptyArray<
        | BattleUnitSupportProfileIssue
        | BattleProjectedCombatantAdmissionLeafIssue
      >;
    };
export type HidePrerequisiteReferenceCombatantsIssue = {
  readonly kind: "unknownCombatant" | "selfReference";
  readonly combatantId: CombatantId;
  readonly referencedCombatantId?: CombatantId;
  readonly issue: BattleStateInitLeafIssue;
};
export declare function hidePrerequisitesReferenceCombatantsIssues(
  hidePrerequisites: ReadonlyMap<CombatantId, BattleHidePrerequisite>,
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
): readonly HidePrerequisiteReferenceCombatantsIssue[];
export declare function hidePrerequisitesReferenceCombatantsIssue(
  hidePrerequisites: ReadonlyMap<CombatantId, BattleHidePrerequisite>,
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
): Result.Result<never, BattleStateInitIssue> | null;
export declare function hidePrerequisiteReferencedCombatantIds(
  combatantId: CombatantId,
  prerequisite: BattleHidePrerequisite,
): readonly CombatantId[];
export declare function combatantInitiativeInsertionIndex(
  state: BattleState,
  initiative: InitiativeScore,
  tieOrderIndex?: number,
): number;
export declare function positiveHpUnconsciousInitIssue(
  input: BattleCreatureAdmissionInit,
): Result.Result<never, BattleStateInitIssue> | null;
export declare function initialKnockOutLifecycleFields(
  creatureInit: BattleCreatureAdmissionInit["creatureInit"],
  conditions: ConditionState,
): BattleCreatureKnockOutLifecycle;
export declare function combatantKnockedOutUnconscious(
  combatant: BattleCreatureState,
): Result.Result<BattlePositiveHpUnconscious | null, BattleStateInitIssue>;
