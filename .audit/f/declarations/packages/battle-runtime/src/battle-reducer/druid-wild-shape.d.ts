import type { CombatantConditionsBattle } from "./combatant-conditions.ts";
import { type ArmorClassState } from "@dnd/shared-algebras/armor-class-algebra";
import { type D6RollResult } from "@dnd/shared/types";
import {
  type Ability,
  type Size,
  type Skill,
} from "@dnd/surface/surface/types";
import { type StatBlockExecutionAdmission } from "../stat-block-execution-state.ts";
import type { BattleDruidWildShapeKnownFormRuntime } from "../druid-wild-shape-known-form-runtime.ts";
import type {
  BattleActiveEffect,
  BattleCreatureState,
  BattleState,
  CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import type { BattleDruidWildShapeKnownFormSupportProfile } from "../druid-wild-shape-support-execution.ts";
import type {
  BattleProcedureExecutionRef,
  BattleResourcePoolExecutionRef,
  BattleStatBlockProcedureExecutionRef,
  CombatantId,
} from "../identity.ts";
import type {
  ActiveWildShapeEquipmentDisposition,
  WildShapeFormLimbObjectHandlingWitness,
} from "./wild-shape-equipment.ts";
import type { ActiveDruidWildShape } from "./druid-wild-shape-types.ts";
import type { OngoingFeatureSizeSetting } from "../unit-feature-execution-constants.ts";
export type { ActiveDruidWildShape } from "./druid-wild-shape-types.ts";
export declare function druidWildShapeAvailableFormsIssueForProfile(
  forms: readonly BattleDruidWildShapeKnownFormRuntime[] | undefined,
  profile: BattleDruidWildShapeKnownFormSupportProfile,
): string | null;
export declare function activeDruidWildShapeEffect(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState | undefined,
): Extract<
  BattleActiveEffect,
  {
    readonly kind: "druidWildShapeForm";
  }
> | null;
export declare function combatantHasActiveDruidWildShape(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState | undefined,
): boolean;
export declare function activeDruidWildShapeForm(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState | undefined,
): BattleDruidWildShapeKnownFormRuntime | null;
export declare function activeDruidWildShape(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState | undefined,
): ActiveDruidWildShape | null;
/** The combatant's size, with any size its active ongoing feature sets. */
export declare function combatantEffectiveSize(
  state: BattleState,
  combatant: BattleCreatureState,
): Size;
/**
 * The combatant's size with a given set size (ASSUMPTIONS.md A76): the set
 * size replaces the creature's own size, or its Wild Shape form's, and an
 * active spell's one-step size change then applies. A Wild Shape form ends a
 * species trait's ongoing feature (A77), so no species trait sets the size of
 * a creature in a form.
 */
export declare function combatantSizeWithSizeSetting(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
  sizeSetting: OngoingFeatureSizeSetting | null,
): Size;
export declare function combatantDruidWildShapeArmorClassState(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
): ArmorClassState | null;
export declare function combatantD20ProficiencyBonus(
  combatant: BattleCreatureState,
): number;
export declare function combatantD20AbilityScore(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
  ability: Ability,
): number;
export declare function combatantD20AbilityModifier(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
  ability: Ability,
): number;
export declare function combatantAbilityCheckModifier(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
  input: {
    readonly ability: Ability;
    readonly skill?: Skill;
  },
): number;
export declare function combatantSkillModifier(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
  skill: Skill,
): number;
/**
 * The skills a combatant is proficient in, in canonical skill order. A
 * character's own proficiencies join an active Wild Shape form's ("you also
 * retain your skill and saving throw proficiencies ... in addition to gaining
 * the proficiencies of the creature"); a Stat Block's Skills entry "specifies
 * a monster's skill proficiencies".
 */
export declare function combatantSkillProficiencies(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
): readonly Skill[];
export declare function combatantSavingThrowModifier(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
  ability: Ability,
): number;
export declare function removeEndedDruidWildShapeEffects(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
): BattleCreatureState["activeEffects"];
export declare function assumeDruidWildShapeForm(input: {
  readonly state: BattleState;
  readonly actor: CharacterBattleCreatureState;
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly formAdmission: StatBlockExecutionAdmission<BattleDruidWildShapeKnownFormRuntime>;
  readonly formLimbs: WildShapeFormLimbObjectHandlingWitness;
  readonly equipmentDisposition: readonly ActiveWildShapeEquipmentDisposition[];
  readonly profile: BattleDruidWildShapeKnownFormSupportProfile;
}): BattleState;
export declare function spendActiveDruidWildShapeProcedureResources(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
  procedureRef: BattleStatBlockProcedureExecutionRef,
): BattleCreatureState;
export declare function applyActiveDruidWildShapeRechargeRolls(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
  rolls: readonly {
    readonly target: BattleResourcePoolExecutionRef;
    readonly roll: D6RollResult;
  }[],
): BattleCreatureState;
export declare function refreshActiveDruidWildShapeStartTurnExecution(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
): BattleCreatureState;
export declare function dismissDruidWildShapeForm(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
}): BattleState;
export declare function revertDruidWildShapeForm(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
}): BattleState;
