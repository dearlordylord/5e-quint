import type { AttackRollMode } from "@dnd/shared-algebras/runtime-hole-algebra";
import type { Condition } from "@dnd/shared/types";
import type { Ability, Skill } from "@dnd/surface/surface/types";
import type { CombatantId } from "../identity.ts";
import type { BattleState } from "../battle-state-execution.ts";
/** Where an ability check's Advantage or Disadvantage comes from. */
export declare const ABILITY_CHECK_ROLL_MODE_SOURCES: readonly [
  "rollerCondition",
  "sizeChangeEffect",
  "ongoingFeature",
  "activeEffect",
  "markingCreatureRider",
  "markedTargetFinding",
  "temporaryRollModeEffect",
  "skillFeature",
  "conditionEndFeature",
  "initiativeFeature",
  "help",
];
export type AbilityCheckRollModeSource =
  (typeof ABILITY_CHECK_ROLL_MODE_SOURCES)[number];
export type AbilityCheckRollModeContribution = {
  readonly source: AbilityCheckRollModeSource;
  readonly mode: Exclude<AttackRollMode, "normal">;
};
type AbilityCheckContextBase = {
  readonly ability: Ability;
  /** The condition the check is made to end, when it is made to end one. */
  readonly endingCondition?: Condition;
};
/** A check of an ability alone, with no skill and nothing it looks for. */
export type AbilityOnlyCheckContext = AbilityCheckContextBase & {
  readonly skill?: never;
  readonly targetId?: never;
};
/** A check with a skill, which a Help benefit for that skill can reach. */
export type SkillAbilityCheckContext = AbilityCheckContextBase & {
  readonly skill: Skill;
  /** The creature the check looks for, when a source names one. */
  readonly targetId?: CombatantId;
};
/** What the check is: its ability, and what it names beyond that. */
export type AbilityCheckContext =
  | AbilityOnlyCheckContext
  | SkillAbilityCheckContext;
/**
 * Every source that reaches the roller's check, leaving out a Help benefit:
 * a check uses that benefit up, so only `abilityCheckRoll`, which also gives
 * the state after the check, counts it. An absent roller has none.
 */
export declare function abilityCheckRollModeContributions(
  state: BattleState,
  rollerId: CombatantId,
  context: AbilityCheckContext,
): readonly AbilityCheckRollModeContribution[];
/** The roll mode the contributions combine to, if any reaches the check. */
export declare function abilityCheckRollModeFromContributions(
  contributions: readonly AbilityCheckRollModeContribution[],
): AttackRollMode | undefined;
/** The roll mode of the roller's check, leaving out a Help benefit. */
export declare function collectedAbilityCheckRollMode(
  state: BattleState,
  rollerId: CombatantId,
  ability: Ability,
  skillCheck?: {
    readonly skill: Skill;
    readonly targetId?: CombatantId;
  },
): AttackRollMode | undefined;
/**
 * Every source that reaches a check with a skill, a Help benefit for the
 * skill included. Reading it doesn't use the benefit up: `abilityCheckRoll`
 * does that when the check is made.
 */
export declare function abilityCheckRollContributions(
  state: BattleState,
  rollerId: CombatantId,
  check: SkillAbilityCheckContext,
): readonly AbilityCheckRollModeContribution[];
/**
 * The roll mode of the combatant's Initiative, a Dexterity check. Surprise,
 * which gives Disadvantage on it, is the host's to set, so it isn't counted.
 */
export declare function initiativeRollMode(
  state: BattleState,
  combatantId: CombatantId,
): AttackRollMode | undefined;
/**
 * The roll mode of an ability check with a skill, and the state once it is
 * made: the one operation every check with a skill goes through, so a Help
 * benefit for the skill gives the check Advantage and is used up by it.
 * Whoever resolves the check continues from `stateAfterCheck`.
 */
export interface AbilityCheckRoll {
  readonly rollMode: AttackRollMode | undefined;
  readonly stateAfterCheck: BattleState;
}
export declare function abilityCheckRoll(
  state: BattleState,
  rollerId: CombatantId,
  check: SkillAbilityCheckContext,
): AbilityCheckRoll;
export {};
