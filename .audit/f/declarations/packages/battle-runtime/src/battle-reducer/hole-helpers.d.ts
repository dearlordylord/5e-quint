import type { EscapableConditionEffect } from "./spell-condition-effects-helpers.ts";
import type { SpellBonusActionStandardAction } from "../active-effect/types.ts";
import { type SkillAbilityCheckContext } from "./ability-check-roll-mode-collector.ts";
import {
  type DifficultyClass,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type {
  BattleEffectExecutionRef,
  BattleProcedureExecutionRef,
  CombatantId,
} from "../identity.ts";
import {
  type BattleMovementSpeedKind,
  type BattleSubject,
  type EscapeGrappleSkill,
} from "../battle-subjects.ts";
import {
  type UnitFeatureProcedureExecution,
  type UnitSupportProcedureExecution,
} from "../character-execution-queries.ts";
import {
  type BoundSupportedAttackActionOption,
  type SupportedAttackActionOption,
} from "../battle-action-options.ts";
import { type CharacterBattleUseCountResourceState } from "../character-battle-resource-execution.ts";
import { type AlternateActionCostAction } from "../unit-feature-execution-constants.ts";
import {
  type BattleActDiscoveryCandidate,
  type BattleAbilityCheckHole,
  type BattleFill,
  type BattleCreatureState,
  type BattleGrappleLink,
  type BattleGrappleOutcomeHole,
  type BattleShoveOutcomeHole,
  type BattleHole,
  type BattleState,
  type BattleTargetChoiceHole,
} from "../battle-state-execution.ts";
export type BattleHoleFamilyKind = BattleHole["kind"];
export declare function battleHoleFamilyKind(
  hole: BattleHole,
): BattleHoleFamilyKind;
/**
 * Matches a fill to a Hole's protocol kind. Hole identity and fill value
 * validation remain owned by the procedure that consumes the pair.
 */
export declare function battleHoleAcceptsFill(
  hole: BattleHole,
  fill: BattleFill,
): boolean;
export declare function bonusActionDashSubjectForSpeedKind(
  actorId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
  speedKind: BattleMovementSpeedKind,
): Extract<
  BattleSubject,
  {
    readonly tag: "bonusActionStandardAction";
  }
>;
/**
 * An ability check with a skill: the hole that asks for it, and the state once
 * the check is made. A Help benefit for the skill gives the check Advantage and
 * is used up by it, so the hole's roll mode and the used-up benefit come from
 * this one operation. Whoever resolves the check continues from
 * `stateAfterCheck`.
 */
export interface BattleSkillCheck {
  readonly hole: BattleAbilityCheckHole;
  /** The state after the check, without the Help benefits it used up. */
  readonly stateAfterCheck: BattleState;
}
export declare function hideSkillCheck(
  state: BattleState,
  actorId: CombatantId,
): BattleSkillCheck;
/** Search's Wisdom (Perception) check, looking for the target if it has one. */
export declare function searchAbilityCheck(
  targetId?: CombatantId,
): SkillAbilityCheckContext;
export declare function searchSkillCheck(
  dc: DifficultyClass,
  state: BattleState,
  actorId: CombatantId,
  targetId?: CombatantId,
): BattleSkillCheck;
export declare function escapeSpellRestraintSkillCheck(
  state: BattleState,
  effect: EscapableConditionEffect,
  input: {
    readonly actorId: CombatantId;
    readonly targetId: CombatantId;
  },
): BattleSkillCheck;
/**
 * The Influence Charisma (Intimidation) check that a temporary ability-check
 * roll mode (Booming Voice) applies to. The host resolves it, then continues
 * from `stateAfterCheck`.
 */
export declare function temporaryAbilityCheckRollModeInfluenceSkillCheck(
  state: BattleState,
  actorId: CombatantId,
  dc: DifficultyClass,
): BattleSkillCheck;
export declare function passivePerceptionModifierDelta(
  state: BattleState,
  actorId: CombatantId,
): number;
export declare function deduplicateBattleHolesById<Hole extends BattleHole>(
  holes: ReadonlyNonEmptyArray<Hole>,
): ReadonlyNonEmptyArray<Hole>;
export declare function deduplicateBattleHolesById<Hole extends BattleHole>(
  holes: readonly Hole[],
): readonly Hole[];
export declare function attackTargetHole(
  state: BattleState,
  actorId: CombatantId,
  attack: BoundSupportedAttackActionOption,
): BattleTargetChoiceHole & {
  readonly attack: NonNullable<BattleTargetChoiceHole["attack"]>;
};
export declare function ordinaryAttackTargetHole(
  state: BattleState,
  actorId: CombatantId,
  attack: BoundSupportedAttackActionOption,
): BattleTargetChoiceHole;
export declare function ordinaryObjectAttackOptionIsSupported(
  state: BattleState,
  actorId: CombatantId,
  attack: BoundSupportedAttackActionOption,
): boolean;
export declare function searchTargetHole(
  state: BattleState,
  actorId: CombatantId,
): BattleTargetChoiceHole;
/** The target contract shared by Attack and readied Unarmed Strike options. */
export declare function unarmedStrikeOptionTargetHole(
  state: BattleState,
  actorId: CombatantId,
  action: Extract<
    BattleSubject,
    {
      readonly tag: "action";
      readonly action: "grapple" | "shove";
    }
  >["action"],
): BattleTargetChoiceHole;
export declare function grappleTargetHole(
  state: BattleState,
  actorId: CombatantId,
): BattleTargetChoiceHole;
export declare function shoveTargetHole(
  state: BattleState,
  actorId: CombatantId,
): BattleTargetChoiceHole;
export declare function hitPointBudgetConditionShakeAwakeTargetHole(
  state: BattleState,
  actorId: CombatantId,
): BattleTargetChoiceHole;
export declare function saveGatedAreaControlShakeAwakeTargetHole(
  state: BattleState,
  actorId: CombatantId,
): BattleTargetChoiceHole;
/**
 * The hole for a grapple's saving throw: the Grapple option's own, or a
 * hole a use that grapples asks for (Punch and Grab's).
 */
export declare function grappleOutcomeHole(
  state: BattleState,
  link: BattleGrappleLink,
  keys?: Pick<BattleGrappleOutcomeHole, "holeId" | "holeInstanceKey">,
): Extract<
  BattleGrappleOutcomeHole,
  {
    readonly mode: "grappleSave";
  }
>;
export declare function shoveOutcomeHole(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly targetId: CombatantId;
  readonly dc: DifficultyClass;
}): BattleShoveOutcomeHole;
/**
 * The check a Grappled creature makes to escape with the skill it chose: a
 * Strength (Athletics) or Dexterity (Acrobatics) check against the grapple's
 * escape DC that ends the Grappled condition on a success (SRD 5.2.1
 * Grappling, "Ending a Grapple"). Whoever resolves it continues from
 * `stateAfterCheck`.
 */
export declare function escapeGrappleCheck(
  state: BattleState,
  link: BattleGrappleLink,
  actorId: CombatantId,
  skill: EscapeGrappleSkill,
): {
  readonly hole: BattleGrappleOutcomeHole;
  readonly stateAfterCheck: BattleState;
};
export declare function attackTargetChoices(
  state: BattleState,
  actorId: CombatantId,
  attack: SupportedAttackActionOption,
): readonly CombatantId[];
export declare function hiddenSearchTargetChoices(
  state: BattleState,
  actorId: CombatantId,
): readonly CombatantId[];
export declare function revealHidden(
  state: BattleState,
  combatantId: CombatantId,
): BattleState;
export declare function bonusActionStandardActionActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[];
/** A spell effect that lets its caster take one standard action as a Bonus Action. */
type SpellEffectBonusActionStandardActionSource = {
  readonly kind: "spellEffect";
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly effectRef: BattleEffectExecutionRef;
  readonly action: SpellBonusActionStandardAction;
};
export declare function alternateActionCostProfilesForActor(
  combatant: BattleCreatureState | undefined,
): readonly {
  readonly source:
    | {
        readonly kind: "procedure";
        readonly procedureRef: BattleProcedureExecutionRef;
      }
    | SpellEffectBonusActionStandardActionSource;
  readonly profile: Extract<
    UnitSupportProcedureExecution,
    {
      readonly kind: "alternateActionCost";
    }
  >;
}[];
export declare function bonusActionDashTemporaryHitPointsProfilesForActor(
  combatant: BattleCreatureState | undefined,
): readonly {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly profile: Extract<
    UnitFeatureProcedureExecution | UnitSupportProcedureExecution,
    {
      readonly kind: "bonusActionDashTemporaryHitPoints";
    }
  >;
  readonly resource: CharacterBattleUseCountResourceState;
}[];
export declare function alternateActionCostActionAvailable(
  state: BattleState,
  actorId: CombatantId,
  action: AlternateActionCostAction,
): boolean;
export declare function canHideInCurrentCircumstances(
  state: BattleState,
  combatantId: CombatantId,
): boolean;
export declare function grappleTargetChoices(
  state: BattleState,
  actorId: CombatantId,
): readonly CombatantId[];
export declare function shoveTargetChoices(
  state: BattleState,
  actorId: CombatantId,
): readonly CombatantId[];
export {};
