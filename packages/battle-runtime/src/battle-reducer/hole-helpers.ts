// KERNEL-COVERAGE: runtime-owner BATTLE.ABILITY_CHECK.CHOICE_AND_SEARCH_HOLES
// KERNEL-COVERAGE: runtime-owner BATTLE.HELP.ABILITY_CHECK_ASSIST
// KERNEL-COVERAGE: runtime-owner BATTLE.PROTOCOL.HOLE_FAMILY_VOCABULARY
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.ORDINARY_OBJECT_PROCEDURE BATTLE.DAMAGE.OBJECT_DAMAGE_TRANSITION
// KERNEL-COVERAGE: runtime-owner BATTLE.D20_TEST.DIE_MINIMUM
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.hide-action-obscurement-permission
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-conjure-woodland-beings-moving-emanation
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.d20-test-die-minimum
import { attackRequiresObjectFlammability } from "./burning.ts";
import { attackDamageTakenReactionRequestsField } from "./damage-taken-reaction-requests.ts";
import { attackTargetFactRequests } from "./attack-target-fact-requests.ts";
import { attackerHoldsLetAttackTarget } from "./attacker-holds.ts";
import { hitGrantedAttackTargetLimit } from "./stat-block-hit-granted-attack.ts";
import { projectileDeflectionRequest } from "./projectile-deflection.ts";
import { weaponAttackIsThrown } from "./thrown-weapon-attack.ts";
import { combatantsOnBattlefield } from "./away-from-battlefield.ts";
import type { EscapableConditionEffect } from "./spell-condition-effects-helpers.ts";
import type {
  SpellBonusActionStandardAction,
  IllusoryImageActiveEffect,
  PhantasmActiveEffect,
  WoundActiveEffect,
} from "../active-effect/types.ts";
import {
  abilityCheckRoll,
  type SkillAbilityCheckContext,
} from "./ability-check-roll-mode-collector.ts";
import {
  abilityCheckD20RollModifierHoleField,
  d20RollModifierTermFixedNumber,
  d20RollModifierEffectTerms,
} from "./d20-roll-modifier-terms.ts";
import { wornItemAbilityCheckTerms } from "./worn-items.ts";
import { optionalProperty } from "../optional-property.ts";
import { Match } from "effect";
import { canSpendBonusAction } from "@dnd/shared-algebras/action-economy-algebra";
import {
  holeId,
  holeInstanceKey,
  type HoleInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { battleFillKind } from "../battle-protocol-kinds.ts";
import {
  difficultyClass,
  type DifficultyClass,
  type ReadonlyNonEmptyArray,
  type MovementFeet,
} from "@dnd/shared/types";
import type { Skill } from "@dnd/surface/surface/types";
import { isPresentSpawnedCompanionCombatant } from "../spawned-companion-state.ts";
import { spellActiveEffectExecutionRef } from "../effect-execution-ref.ts";
import type {
  BattleEffectExecutionRef,
  BattleProcedureExecutionRef,
  CombatantId,
} from "../identity.ts";
import {
  abilityPresentationName,
  SKILL_ABILITIES,
} from "../skill-abilities.ts";
import {
  ESCAPE_GRAPPLE_SKILL_NAMES,
  type BattleMovementSpeedKind,
  type BattleSubject,
  type EscapeGrappleSkill,
} from "../battle-subjects.ts";
import {
  type UnitFeatureProcedureExecution,
  type UnitSupportProcedureExecution,
} from "../character-execution-queries.ts";
import {
  attackExecutionSelectionForOption,
  type BoundCharacterWeaponAttackActionOption,
  type BoundSupportedAttackActionOption,
  type SupportedAttackActionOption,
  type StatBlockAttackActionOption,
} from "../battle-action-options.ts";
import {
  resourceHasUsesRemaining,
  type CharacterBattleUseCountResourceState,
} from "../character-battle-resource-execution.ts";
import { ongoingFeatureEnemyRelationshipDecisionRequired } from "./attack-roll.ts";
import {
  BONUS_ACTION_DASH_TEMPORARY_HIT_POINTS_SUPPORT_PROFILE,
  HIDE_ACTION_OBSCUREMENT_PERMISSION_SUPPORT_PROFILE,
  type AlternateActionCostAction,
  type HideActionObscurementPermissionProfile,
} from "../unit-feature-execution-constants.ts";
import {
  type BattleActDiscoveryCandidate,
  type BattleAbilityCheckHole,
  type BattleAbilityCheckSpatialFact,
  type BattleFill,
  type BattleHoleId,
  type BattleCreatureState,
  type BattleGrappleLink,
  type BattleGrappleOutcomeHole,
  type BattleShoveOutcomeHole,
  type BattleHole,
  type BattleState,
  type BattleTargetChoiceHole,
} from "../battle-state-execution.ts";
import {
  ATTACK_TARGET_HOLE_ID,
  ATTACK_TARGET_HOLE_INSTANCE,
  ESCAPE_GRAPPLE_OUTCOME_HOLE_ID,
  ESCAPE_GRAPPLE_OUTCOME_HOLE_INSTANCE,
  GRAPPLE_OUTCOME_HOLE_ID,
  GRAPPLE_OUTCOME_HOLE_INSTANCE,
  GRAPPLE_TARGET_HOLE_ID,
  GRAPPLE_TARGET_HOLE_INSTANCE,
  HIDE_ABILITY_CHECK_HOLE_ID,
  HIDE_ABILITY_CHECK_HOLE_INSTANCE,
  HIDE_DC,
  SAVE_GATED_AREA_CONTROL_SHAKE_AWAKE_TARGET_HOLE_ID,
  SAVE_GATED_AREA_CONTROL_SHAKE_AWAKE_TARGET_HOLE_INSTANCE,
  SEARCH_ABILITY_CHECK_HOLE_ID,
  SEARCH_ABILITY_CHECK_HOLE_INSTANCE,
  SEARCH_TARGET_HOLE_ID,
  SEARCH_TARGET_HOLE_INSTANCE,
  SHOVE_OUTCOME_HOLE_ID,
  SHOVE_OUTCOME_HOLE_INSTANCE,
  SHOVE_TARGET_HOLE_ID,
  SHOVE_TARGET_HOLE_INSTANCE,
  HIT_POINT_BUDGET_CONDITION_SHAKE_AWAKE_TARGET_HOLE_ID,
  HIT_POINT_BUDGET_CONDITION_SHAKE_AWAKE_TARGET_HOLE_INSTANCE,
} from "./battle-runtime-protocol.ts";
import {
  escapeSpellRestraintAbilityCheckHoleKey,
  stanchWoundAbilityCheckHoleKey,
  studyIllusoryImageAbilityCheckHoleKey,
  studyPhantasmAbilityCheckHoleKey,
} from "./selected-effect-hole-key.ts";
import { spellSaveDcForCaster } from "./spell-save-dc.ts";
import {
  creatureSizeIsLargerThanSelf,
  grappleLinkForTarget,
  representedMovementSpeedKinds,
  shoveForTarget,
} from "./movement-speed.ts";
import { attackTargetConstraint } from "./statblock-attacks.ts";
import {
  attackDamageRidersAllApplyToObjects,
  attackRollMissToHitReplacementHolePayloadForAttacker,
  eligibleAttackDamageDieFloorProcedureRefs,
  ATTACK_ACTION_GRANT,
  eligibleWeaponDamageDiceRollChoiceProcedureRefs,
} from "./statblock-attacks.ts";
import { activeSpellWeaponDamageRiders } from "./damage-helpers.ts";
import { combatantEffectiveSize } from "./druid-wild-shape.ts";
import { abilityCheckD20TestDieMinimumOption } from "./d20-test-die-minimum.ts";
import {
  CLIMBING_ABILITY_CHECK_HOLE_ID,
  CLIMBING_ABILITY_CHECK_HOLE_INSTANCE,
  MINOR_WONDER_BOOMING_VOICE_INFLUENCE_ABILITY_CHECK_HOLE_ID,
  MINOR_WONDER_BOOMING_VOICE_INFLUENCE_ABILITY_CHECK_HOLE_INSTANCE,
  TEMPORARY_ABILITY_CHECK_ROLL_MODE_SKILL,
} from "./domain-constants.ts";
import {
  combatantCanTakeActions,
  isCharacterBattleCreatureState,
} from "./creature-state-execution.ts";
import { conditionShakeTargetChoices } from "./spell-condition-effects-helpers.ts";
import { abilityCheckAbilitySubstitutionsField } from "./ability-check-ability-substitution.ts";
import { strengthOrDexteritySavingThrowChoices } from "./saving-throw-modifier-collector.ts";
import { rolledTurnBehaviorAllowsOnlyOneMeleeAttack } from "./rolled-turn-behavior.ts";
import { combatantIdsReachableBy } from "./enclosing-barrier.ts";

export type BattleHoleFamilyKind = BattleHole["kind"];

export function battleHoleFamilyKind(hole: BattleHole): BattleHoleFamilyKind {
  return hole.kind;
}

/** Whether the hole also takes the answer that its move or attack isn't taken. */
export function battleHoleAcceptsNotTaken(hole: BattleHole): boolean {
  return "acceptsNotTaken" in hole && hole.acceptsNotTaken === true;
}

/**
 * Matches a fill to a Hole's protocol kind. Hole identity and fill value
 * validation remain owned by the procedure that consumes the pair.
 */
export function battleHoleAcceptsFill(
  hole: BattleHole,
  fill: BattleFill,
): boolean {
  const holeKind = battleHoleFamilyKind(hole);
  const fillKind = battleFillKind(fill);
  return (
    holeKind === fillKind ||
    (holeKind === "spellcastingAbilityCheck" && fillKind === "abilityCheck") ||
    (fillKind === "notTaken" && battleHoleAcceptsNotTaken(hole)) ||
    (hole.kind === "targetChoice" && targetQuestionAcceptsFill(hole, fill))
  );
}

/** What answers a creature target question besides a creature. */
function targetQuestionAcceptsFill(
  hole: BattleTargetChoiceHole,
  fill: BattleFill,
): boolean {
  if (fill.kind === "objectTargetChoice")
    return hole.attack?.acceptsObjectTarget === true;
  return (
    hole.acceptsDecline === true &&
    fill.kind === "unitFeatureDecision" &&
    fill.value === "decline"
  );
}

export function bonusActionDashSubjectForSpeedKind(
  actorId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
  speedKind: BattleMovementSpeedKind,
): Extract<BattleSubject, { readonly tag: "bonusActionStandardAction" }> {
  return {
    tag: "bonusActionStandardAction",
    actorId,
    procedureRef,
    action: "dash",
    speedKind,
  };
}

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

export function skillCheck(
  state: BattleState,
  actorId: CombatantId,
  check: SkillAbilityCheckContext,
  hole: {
    readonly holeInstanceKey: HoleInstanceKey;
    readonly holeId: BattleHoleId;
    readonly label: string;
    readonly dc: DifficultyClass;
    readonly helperReachRequest?: BattleAbilityCheckSpatialFact;
  },
): BattleSkillCheck {
  const rolled = { ...check, frightenedRollHoleId: hole.holeId };
  const { rollMode, stateAfterCheck } = abilityCheckRoll(
    state,
    actorId,
    rolled,
  );
  return {
    hole: {
      holeInstanceKey: hole.holeInstanceKey,
      holeId: hole.holeId,
      kind: "abilityCheck",
      label: hole.label,
      ability: check.ability,
      skill: check.skill,
      dc: hole.dc,
      ...optionalProperty("rollMode", rollMode),
      ...abilityCheckAbilitySubstitutionsField(state, actorId, rolled),
      ...abilityCheckD20RollModifierHoleField(
        state,
        state.combatants.get(actorId),
        check.skill,
      ),
      ...optionalProperty("helperReachRequest", hole.helperReachRequest),
      ...optionalProperty(
        "d20TestDieMinimum",
        abilityCheckD20TestDieMinimumOption(
          state,
          state.combatants.get(actorId),
          check.skill,
        ),
      ),
    },
    stateAfterCheck,
  };
}

/** The table's fact that a check needs when it helps another creature. */
function helperReachRequest(
  kind: BattleAbilityCheckSpatialFact["kind"],
  {
    actorId,
    targetId,
  }: { readonly actorId: CombatantId; readonly targetId: CombatantId },
): Pick<BattleAbilityCheckHole, "helperReachRequest"> {
  return actorId === targetId
    ? {}
    : { helperReachRequest: { kind, actorId, targetId } };
}

export function hideSkillCheck(
  state: BattleState,
  actorId: CombatantId,
): BattleSkillCheck {
  return skillCheck(
    state,
    actorId,
    { ability: "dex", skill: "stealth" },
    {
      holeInstanceKey: HIDE_ABILITY_CHECK_HOLE_INSTANCE,
      holeId: HIDE_ABILITY_CHECK_HOLE_ID,
      label: `Hide Dexterity (Stealth) check (DC ${HIDE_DC})`,
      dc: HIDE_DC,
    },
  );
}

/** Search's Wisdom (Perception) check, looking for the target if it has one. */
export function searchAbilityCheck(
  targetId?: CombatantId,
): SkillAbilityCheckContext {
  return {
    ability: "wis",
    skill: "perception",
    ...optionalProperty("targetId", targetId),
  };
}

export function searchSkillCheck(
  dc: DifficultyClass,
  state: BattleState,
  actorId: CombatantId,
  targetId?: CombatantId,
): BattleSkillCheck {
  return skillCheck(state, actorId, searchAbilityCheck(targetId), {
    holeInstanceKey: SEARCH_ABILITY_CHECK_HOLE_INSTANCE,
    holeId: SEARCH_ABILITY_CHECK_HOLE_ID,
    label: `Search Wisdom (Perception) check (DC ${dc})`,
    dc,
  });
}

export function escapeSpellRestraintSkillCheck(
  state: BattleState,
  effect: EscapableConditionEffect,
  input: { readonly actorId: CombatantId; readonly targetId: CombatantId },
): BattleSkillCheck {
  const dc = spellSaveDcForCaster(
    state,
    effect.sourceCombatantId,
    effect.sourceProcedureRef,
  );
  const key = escapeSpellRestraintAbilityCheckHoleKey(
    spellActiveEffectExecutionRef(effect),
  );
  return skillCheck(
    state,
    input.actorId,
    { ability: "str", skill: "athletics" },
    {
      holeInstanceKey: holeInstanceKey(key),
      holeId: holeId(key),
      label: `Escape spell restraint Strength (Athletics) check (DC ${dc ?? 1})`,
      dc: dc ?? difficultyClass(1),
      ...helperReachRequest(
        "spellRestraintEscapeActorWithinTargetReach",
        input,
      ),
    },
  );
}

export function stanchWoundSkillCheck(
  state: BattleState,
  wound: WoundActiveEffect,
  input: { readonly actorId: CombatantId; readonly targetId: CombatantId },
): BattleSkillCheck {
  const { ability, skill, dc } = wound.stanchCheck;
  const key = stanchWoundAbilityCheckHoleKey(wound.effectRef);
  return skillCheck(
    state,
    input.actorId,
    { ability, skill },
    {
      holeInstanceKey: holeInstanceKey(key),
      holeId: holeId(key),
      label: `Stanch wound Wisdom (Medicine) check (DC ${dc})`,
      dc,
      ...helperReachRequest("woundStancherWithin5Feet", input),
    },
  );
}

/** The check that a creature's Study action makes to see through a phantasm. */
export function studyPhantasmSkillCheck(
  state: BattleState,
  actorId: CombatantId,
  phantasm: PhantasmActiveEffect,
): BattleSkillCheck {
  return studyIllusionSkillCheck(state, actorId, phantasm, {
    studied: "phantasm",
    key: studyPhantasmAbilityCheckHoleKey(phantasm.effectRef),
  });
}

/** The check that a creature's Study action makes to see through an image. */
export function studyIllusoryImageSkillCheck(
  state: BattleState,
  actorId: CombatantId,
  image: IllusoryImageActiveEffect,
): BattleSkillCheck {
  return studyIllusionSkillCheck(state, actorId, image, {
    studied: "image",
    key: studyIllusoryImageAbilityCheckHoleKey(image.effectRef),
  });
}

function studyIllusionSkillCheck(
  state: BattleState,
  actorId: CombatantId,
  illusion: PhantasmActiveEffect | IllusoryImageActiveEffect,
  hole: { readonly studied: "phantasm" | "image"; readonly key: string },
): BattleSkillCheck {
  const { sourceCombatantId, sourceProcedureRef, disbeliefCheck } = illusion;
  // Admission requires the caster's spell save DC, and the caster is still in
  // the battle: a phantasm lasts with its Concentration, and an image is its
  // own effect.
  const dc =
    spellSaveDcForCaster(state, sourceCombatantId, sourceProcedureRef) ??
    difficultyClass(1);
  return skillCheck(state, actorId, disbeliefCheck, {
    holeInstanceKey: holeInstanceKey(hole.key),
    holeId: holeId(hole.key),
    label: `Study ${hole.studied} check (DC ${dc})`,
    dc,
  });
}

/**
 * The Influence Charisma (Intimidation) check that a temporary ability-check
 * roll mode (Booming Voice) applies to. The host resolves it, then continues
 * from `stateAfterCheck`.
 */
export function temporaryAbilityCheckRollModeInfluenceSkillCheck(
  state: BattleState,
  actorId: CombatantId,
  dc: DifficultyClass,
): BattleSkillCheck {
  return skillCheck(
    state,
    actorId,
    { ability: "cha", skill: TEMPORARY_ABILITY_CHECK_ROLL_MODE_SKILL },
    {
      holeInstanceKey:
        MINOR_WONDER_BOOMING_VOICE_INFLUENCE_ABILITY_CHECK_HOLE_INSTANCE,
      holeId: MINOR_WONDER_BOOMING_VOICE_INFLUENCE_ABILITY_CHECK_HOLE_ID,
      label: `Influence Charisma (Intimidation) check (DC ${dc})`,
      dc,
    },
  );
}

/**
 * A Strength (Athletics) check to climb, when the table asks for one: SRD
 * 5.2.1 playing-the-game.md, "Climbing". A Potion of Climbing gives this check
 * Advantage and no other Athletics check. The host resolves it, then continues
 * from `stateAfterCheck`.
 */
export function climbingSkillCheck(
  state: BattleState,
  actorId: CombatantId,
  dc: DifficultyClass,
): BattleSkillCheck {
  return skillCheck(
    state,
    actorId,
    { ability: "str", skill: "athletics", purpose: "climb" },
    {
      holeInstanceKey: CLIMBING_ABILITY_CHECK_HOLE_INSTANCE,
      holeId: CLIMBING_ABILITY_CHECK_HOLE_ID,
      label: `Climbing Strength (Athletics) check (DC ${dc})`,
      dc,
    },
  );
}

export function passivePerceptionModifierDelta(
  state: BattleState,
  actorId: CombatantId,
): number {
  return activeFixedAbilityCheckModifierDelta(state, actorId, {
    skill: "perception",
  });
}

// Passive Perception counts only the fixed numbers of effects and worn items:
// there is no roll to add a die to, and Exhaustion reduces the roll, not the
// score (ASSUMPTIONS A80).
function activeFixedAbilityCheckModifierDelta(
  state: BattleState,
  actorId: CombatantId,
  context: {
    readonly skill: Skill;
  },
): number {
  const actor = state.combatants.get(actorId);
  return actor === undefined
    ? 0
    : [
        ...d20RollModifierEffectTerms(actor, {
          kind: "ability_check",
          skill: context.skill,
        }),
        ...wornItemAbilityCheckTerms(state, actor),
      ].reduce(
        (total, term) => total + (d20RollModifierTermFixedNumber(term) ?? 0),
        0,
      );
}

export function deduplicateBattleHolesById<Hole extends BattleHole>(
  holes: ReadonlyNonEmptyArray<Hole>,
): ReadonlyNonEmptyArray<Hole>;
export function deduplicateBattleHolesById<Hole extends BattleHole>(
  holes: readonly Hole[],
): readonly Hole[];
export function deduplicateBattleHolesById<Hole extends BattleHole>(
  holes: readonly Hole[],
): readonly Hole[] {
  return [...new Map(holes.map((hole) => [hole.holeId, hole])).values()];
}

export function attackTargetHole(
  state: BattleState,
  actorId: CombatantId,
  attack: BoundSupportedAttackActionOption,
): BattleTargetChoiceHole & {
  readonly attack: NonNullable<BattleTargetChoiceHole["attack"]>;
} {
  const choices = attackTargetChoices(state, actorId, attack);
  return {
    kind: "targetChoice",
    holeId: ATTACK_TARGET_HOLE_ID,
    holeInstanceKey: ATTACK_TARGET_HOLE_INSTANCE,
    label: "Attack target",
    requiresTableSpatialFact: true,
    ...(ongoingFeatureEnemyRelationshipDecisionRequired(
      state,
      actorId,
      "attackRollAgainstEnemy",
    )
      ? {
          relationshipFactRequest: {
            kind: "attackRollTargetIsEnemy" as const,
            attackerId: actorId,
          },
        }
      : {}),
    attack: {
      actorId,
      selection: attackExecutionSelectionForOption(attack),
      targetConstraint: attackTargetConstraint(attack),
      ...(weaponAttackIsThrown(attack)
        ? { requiresThrownWeaponLanding: true as const }
        : {}),
      ...optionalProperty(
        "straightMovementRiderMinimumFeet",
        attack.kind === "statBlockAttack"
          ? statBlockAttackStraightMovementMinimumFeet(attack)
          : undefined,
      ),
      ...optionalProperty(
        "forcedMovementRider",
        attack.kind === "statBlockAttack"
          ? attack.attack.onHit.forcedMovementRider
          : undefined,
      ),
      ...projectileDeflectionRequest(state, attack),
      ...attackTargetFactRequests(state, actorId, attack, choices),
    },
    choices,
    ...attackDamageTakenReactionRequestsField(state, {
      attackerId: actorId,
      targetIds: choices,
      isMelee: attackTargetConstraint(attack).kind === "meleeReach",
    }),
  };
}

/** How far a straight move must go to change what the attack's hit does. */
function statBlockAttackStraightMovementMinimumFeet({
  attack,
}: StatBlockAttackActionOption): MovementFeet | undefined {
  const { straightMovementRider, damage } = attack.onHit;
  return damage.alternative?.when.kind === "sourceMovedStraightTowardTarget"
    ? damage.alternative.when.minimumMovementFeet
    : straightMovementRider?.minimumMovementFeet;
}

export function ordinaryAttackTargetHole(
  state: BattleState,
  actorId: CombatantId,
  attack: BoundSupportedAttackActionOption,
): BattleTargetChoiceHole {
  const hole = attackTargetHole(state, actorId, attack);
  const targetLimit = hitGrantedAttackTargetLimit(state, actorId, attack);
  if (targetLimit !== undefined) {
    return {
      ...hole,
      choices: hole.choices.filter((id) => targetLimit.includes(id)),
    };
  }
  return ordinaryObjectAttackOptionIsSupported(state, actorId, attack)
    ? {
        ...hole,
        attack: {
          ...hole.attack,
          acceptsObjectTarget: true,
          ...(attackRequiresObjectFlammability(attack)
            ? { requiresObjectFlammability: true as const }
            : {}),
        },
      }
    : hole;
}

// A thrown attack's landing is a creature-target fact; object targets take
// only their own object fact. Weapon Mastery riders aren't object outcomes.
function weaponAttackHasOrdinaryObjectAttackShape(
  attack: BoundCharacterWeaponAttackActionOption,
): boolean {
  return !weaponAttackIsThrown(attack) && !("masteryProperty" in attack.weapon);
}

export function ordinaryObjectAttackOptionIsSupported(
  state: BattleState,
  actorId: CombatantId,
  attack: BoundSupportedAttackActionOption,
): boolean {
  if (rolledTurnBehaviorAllowsOnlyOneMeleeAttack(state, actorId)) return false;
  return Match.value(attack).pipe(
    Match.when({ kind: "weapon" }, (option) => {
      const actor = state.combatants.get(actorId);
      return (
        actor?.origin.kind === "character" &&
        weaponAttackHasOrdinaryObjectAttackShape(option) &&
        activeSpellWeaponDamageRiders(
          state,
          actorId,
          option,
          "object",
          ATTACK_ACTION_GRANT,
        ).length === 0 &&
        eligibleWeaponDamageDiceRollChoiceProcedureRefs(
          state,
          actorId,
          option,
          "object",
          ATTACK_ACTION_GRANT,
        ).length === 0 &&
        eligibleAttackDamageDieFloorProcedureRefs(
          state,
          actorId,
          option,
          option.procedureRef,
        ).length === 0 &&
        attackDamageRidersAllApplyToObjects(actor.origin) &&
        attackRollMissToHitReplacementHolePayloadForAttacker(actor)
          .missToHitReplacements === undefined
      );
    }),
    Match.when({ kind: "unarmedStrike" }, () => false),
    Match.when(
      { kind: "statBlockAttack" },
      statBlockAttackSupportsOrdinaryObjectTarget,
    ),
    Match.exhaustive,
  );
}

function statBlockAttackSupportsOrdinaryObjectTarget(
  attack: Extract<
    BoundSupportedAttackActionOption,
    { readonly kind: "statBlockAttack" }
  >,
): boolean {
  const { onHit } = attack.attack;
  const { alternative } = onHit.damage;
  return (
    attack.traitAttackRollModes === undefined &&
    // An object's fact states the Hit Points it has left, not all it had.
    attack.attack.advantageWhen !== "target_is_missing_hit_points" &&
    (alternative === undefined ||
      alternative.when.kind === "sourceIsBloodied") &&
    [
      onHit.conditionRider,
      onHit.straightMovementRider,
      onHit.grappleRider,
      onHit.attachRider,
      onHit.forcedMovementRider,
    ].every((rider) => rider === undefined)
  );
}

export function searchTargetHole(
  state: BattleState,
  actorId: CombatantId,
): BattleTargetChoiceHole {
  return {
    kind: "targetChoice",
    holeId: SEARCH_TARGET_HOLE_ID,
    holeInstanceKey: SEARCH_TARGET_HOLE_INSTANCE,
    label: "Hidden creature to Search for",
    choices: hiddenSearchTargetChoices(state, actorId),
  };
}

/** The target contract shared by Attack and readied Unarmed Strike options. */
export function unarmedStrikeOptionTargetHole(
  state: BattleState,
  actorId: CombatantId,
  action: Extract<
    BattleSubject,
    { readonly tag: "action"; readonly action: "grapple" | "shove" }
  >["action"],
): BattleTargetChoiceHole {
  return Match.value(action).pipe(
    Match.when("grapple", () => grappleTargetHole(state, actorId)),
    Match.when("shove", () => shoveTargetHole(state, actorId)),
    Match.exhaustive,
  );
}

export function grappleTargetHole(
  state: BattleState,
  actorId: CombatantId,
): BattleTargetChoiceHole {
  return {
    kind: "targetChoice",
    holeId: GRAPPLE_TARGET_HOLE_ID,
    holeInstanceKey: GRAPPLE_TARGET_HOLE_INSTANCE,
    label: "Grapple target",
    requiresTableSpatialFact: true,
    targetSpatialFactRequest: {
      kind: "grappleTargetWithinReach",
      grapplerId: actorId,
    },
    choices: grappleTargetChoices(state, actorId),
  };
}

export function shoveTargetHole(
  state: BattleState,
  actorId: CombatantId,
): BattleTargetChoiceHole {
  return {
    kind: "targetChoice",
    holeId: SHOVE_TARGET_HOLE_ID,
    holeInstanceKey: SHOVE_TARGET_HOLE_INSTANCE,
    label: "Shove target",
    requiresTableSpatialFact: true,
    targetSpatialFactRequest: {
      kind: "shoveTargetWithinReach",
      shoverId: actorId,
    },
    choices: shoveTargetChoices(state, actorId),
  };
}

export function hitPointBudgetConditionShakeAwakeTargetHole(
  state: BattleState,
  actorId: CombatantId,
): BattleTargetChoiceHole {
  return {
    kind: "targetChoice",
    holeId: HIT_POINT_BUDGET_CONDITION_SHAKE_AWAKE_TARGET_HOLE_ID,
    holeInstanceKey:
      HIT_POINT_BUDGET_CONDITION_SHAKE_AWAKE_TARGET_HOLE_INSTANCE,
    label: "Hit-point-budget condition target to shake awake",
    requiresTableSpatialFact: true,
    targetSpatialFactRequest: {
      kind: "stagedConditionShakeAwakeActorWithin5Feet",
      actorId,
    },
    choices: conditionShakeTargetChoices(state, actorId, "within5Feet"),
  };
}

export function saveGatedAreaControlShakeAwakeTargetHole(
  state: BattleState,
  actorId: CombatantId,
): BattleTargetChoiceHole {
  return {
    kind: "targetChoice",
    holeId: SAVE_GATED_AREA_CONTROL_SHAKE_AWAKE_TARGET_HOLE_ID,
    holeInstanceKey: SAVE_GATED_AREA_CONTROL_SHAKE_AWAKE_TARGET_HOLE_INSTANCE,
    label: "Area-control condition target to shake awake",
    requiresTableSpatialFact: true,
    targetSpatialFactRequest: {
      kind: "areaControlShakeAwakePhysicalReachability",
      actorId,
    },
    choices: conditionShakeTargetChoices(state, actorId, "physicalReach"),
  };
}

/**
 * The hole for a grapple's saving throw: the Grapple option's own, or a
 * hole a use that grapples asks for (Punch and Grab's).
 */
export function grappleOutcomeHole(
  state: BattleState,
  link: BattleGrappleLink,
  keys: Pick<BattleGrappleOutcomeHole, "holeId" | "holeInstanceKey"> = {
    holeId: GRAPPLE_OUTCOME_HOLE_ID,
    holeInstanceKey: GRAPPLE_OUTCOME_HOLE_INSTANCE,
  },
): Extract<BattleGrappleOutcomeHole, { readonly mode: "grappleSave" }> {
  return {
    kind: "grappleOutcome",
    holeId: keys.holeId,
    holeInstanceKey: keys.holeInstanceKey,
    label: "Grapple saving throw",
    actorId: link.grapplerId,
    targetId: link.targetId,
    dc: link.escapeDc,
    mode: "grappleSave",
    targetSavingThrowChoices: strengthOrDexteritySavingThrowChoices(
      state,
      link.targetId,
      ["grappled"],
    ),
    ...(ongoingFeatureEnemyRelationshipDecisionRequired(
      state,
      link.grapplerId,
      "enemySavingThrow",
    )
      ? {
          relationshipFactRequest: {
            kind: "savingThrowTargetIsEnemy" as const,
            actorId: link.grapplerId,
          },
        }
      : {}),
  };
}

export function shoveOutcomeHole(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly targetId: CombatantId;
  readonly dc: DifficultyClass;
}): BattleShoveOutcomeHole {
  return {
    kind: "shoveOutcome",
    holeId: SHOVE_OUTCOME_HOLE_ID,
    holeInstanceKey: SHOVE_OUTCOME_HOLE_INSTANCE,
    label: "Shove saving throw",
    actorId: input.actorId,
    targetId: input.targetId,
    dc: input.dc,
    targetSavingThrowChoices: strengthOrDexteritySavingThrowChoices(
      input.state,
      input.targetId,
    ),
    ...(ongoingFeatureEnemyRelationshipDecisionRequired(
      input.state,
      input.actorId,
      "enemySavingThrow",
    )
      ? {
          relationshipFactRequest: {
            kind: "savingThrowTargetIsEnemy" as const,
            actorId: input.actorId,
          },
        }
      : {}),
  };
}

/**
 * The check a Grappled creature makes to escape with the skill it chose: a
 * Strength (Athletics) or Dexterity (Acrobatics) check against the grapple's
 * escape DC that ends the Grappled condition on a success (SRD 5.2.1
 * Grappling, "Ending a Grapple"). Whoever resolves it continues from
 * `stateAfterCheck`.
 */
export function escapeGrappleCheck(
  state: BattleState,
  link: BattleGrappleLink,
  actorId: CombatantId,
  skill: EscapeGrappleSkill,
): {
  readonly hole: BattleGrappleOutcomeHole;
  readonly stateAfterCheck: BattleState;
} {
  const ability = SKILL_ABILITIES[skill];
  const check: SkillAbilityCheckContext = {
    ability,
    skill,
    endingCondition: "grappled",
    ...("attackProcedureRef" in link
      ? optionalProperty("grappleRollMode", link.escapeCheckRollMode)
      : {}),
    frightenedRollHoleId: ESCAPE_GRAPPLE_OUTCOME_HOLE_ID,
  };
  const { rollMode, stateAfterCheck } = abilityCheckRoll(state, actorId, check);
  return {
    hole: {
      kind: "grappleOutcome",
      holeId: ESCAPE_GRAPPLE_OUTCOME_HOLE_ID,
      holeInstanceKey: ESCAPE_GRAPPLE_OUTCOME_HOLE_INSTANCE,
      label: `Escape Grapple ${abilityPresentationName(ability)} (${ESCAPE_GRAPPLE_SKILL_NAMES[skill]}) check (DC ${link.escapeDc})`,
      actorId,
      targetId: link.grapplerId,
      dc: link.escapeDc,
      mode: "escapeCheck",
      ...optionalProperty("rollMode", rollMode),
      ...abilityCheckAbilitySubstitutionsField(state, actorId, check),
      ...abilityCheckD20RollModifierHoleField(
        state,
        state.combatants.get(actorId),
        skill,
      ),
    },
    stateAfterCheck,
  };
}

export function attackTargetChoices(
  state: BattleState,
  actorId: CombatantId,
  attack: SupportedAttackActionOption,
): readonly CombatantId[] {
  return combatantIdsReachableBy(state, actorId).filter(
    (id) =>
      id !== actorId &&
      attackerHoldsLetAttackTarget({
        state,
        attackerId: actorId,
        targetId: id,
        attack,
      }),
  );
}

export function hiddenSearchTargetChoices(
  state: BattleState,
  actorId: CombatantId,
): readonly CombatantId[] {
  return combatantsOnBattlefield(state)
    .filter(
      (combatant) =>
        combatant.combatantId !== actorId && combatant.hidden !== null,
    )
    .map((combatant) => combatant.combatantId);
}

export function revealHidden(
  state: BattleState,
  combatantId: CombatantId,
): BattleState {
  const combatant = state.combatants.get(combatantId);
  if (combatant === undefined || combatant.hidden === null) {
    return state;
  }
  return {
    ...state,
    combatants: new Map(state.combatants).set(combatantId, {
      ...combatant,
      hidden: null,
    }),
  };
}

export function bonusActionStandardActionActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  const actor = state.combatants.get(actorId);
  if (
    !combatantCanTakeActions(state, actor) ||
    !canSpendBonusAction(state.currentTurnResources)
  ) {
    return [];
  }

  const alternateCostActs = alternateActionCostProfilesForActor(actor).flatMap(
    (entry) =>
      entry.profile.from.actions.flatMap((action) => {
        if (!alternateActionCostActionAvailable(state, actorId, action)) {
          return [];
        }
        const speedKinds =
          action === "dash"
            ? representedMovementSpeedKinds(state, actor)
            : ["walk" as const];
        return speedKinds.map((speedKind): BattleActDiscoveryCandidate => {
          const execution = {
            initialHoles:
              action === "hide" ? [hideSkillCheck(state, actorId).hole] : [],
          };
          if (entry.source.kind === "spellEffect") {
            return {
              ...execution,
              subject: spellEffectBonusActionStandardActionSubject(
                actorId,
                entry.source,
                speedKind,
              ),
            };
          }
          if (action === "dash") {
            return {
              ...execution,
              subject: {
                tag: "bonusActionStandardAction",
                actorId,
                procedureRef: entry.source.procedureRef,
                action,
                speedKind,
              },
            };
          }
          return {
            ...execution,
            subject: {
              tag: "bonusActionStandardAction",
              actorId,
              procedureRef: entry.source.procedureRef,
              action,
            },
          };
        });
      }),
  );
  const dashTemporaryHitPointActs =
    bonusActionDashTemporaryHitPointsProfilesForActor(actor).flatMap((entry) =>
      representedMovementSpeedKinds(state, actor).map((speedKind) => ({
        subject: bonusActionDashSubjectForSpeedKind(
          actorId,
          entry.procedureRef,
          speedKind,
        ),
        initialHoles: [],
      })),
    );
  return [...alternateCostActs, ...dashTemporaryHitPointActs];
}

/** A spell effect that lets its caster take one standard action as a Bonus Action. */
type SpellEffectBonusActionStandardActionSource = {
  readonly kind: "spellEffect";
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly effectRef: BattleEffectExecutionRef;
  readonly action: SpellBonusActionStandardAction;
};

// The Bonus Action subject for the standard action a spell effect grants: Dash
// names the Speed it adds movement for.
function spellEffectBonusActionStandardActionSubject(
  actorId: CombatantId,
  source: SpellEffectBonusActionStandardActionSource,
  speedKind: BattleMovementSpeedKind,
): BattleActDiscoveryCandidate["subject"] {
  const fields = {
    tag: "bonusActionStandardAction" as const,
    actorId,
    procedureRef: source.procedureRef,
    sourceEffectRef: source.effectRef,
  };
  return Match.value(source.action).pipe(
    Match.when("dash", (action) => ({ ...fields, action, speedKind })),
    Match.when("disengage", (action) => ({ ...fields, action })),
    Match.exhaustive,
  );
}

export function alternateActionCostProfilesForActor(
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
    { readonly kind: "alternateActionCost" }
  >;
}[] {
  if (!isCharacterBattleCreatureState(combatant)) {
    return [];
  }
  const characterProfiles =
    combatant.origin.execution.procedureBindings.flatMap((binding) => {
      const procedure = binding.procedure;
      return procedure.kind === "unitSupportProfile" &&
        typeof procedure.execution === "object" &&
        procedure.execution.kind === "alternateActionCost"
        ? [
            {
              source: {
                kind: "procedure" as const,
                procedureRef: binding.procedureRef,
              },
              profile: procedure.execution,
            },
          ]
        : [];
    });
  const spellEffectProfiles = combatant.activeEffects.flatMap((effect) =>
    effect.kind === "spellBonusActionStandardAction"
      ? [
          {
            source: {
              kind: "spellEffect" as const,
              procedureRef: effect.sourceProcedureRef,
              effectRef: effect.effectRef,
              action: effect.action,
            },
            profile: {
              kind: "alternateActionCost" as const,
              from: {
                kind: "standardAction" as const,
                actions: [effect.action] as const,
              },
              to: { kind: "bonusAction" as const },
            },
          },
        ]
      : [],
  );
  return [...characterProfiles, ...spellEffectProfiles];
}

export function bonusActionDashTemporaryHitPointsProfilesForActor(
  combatant: BattleCreatureState | undefined,
): readonly {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly profile: Extract<
    UnitFeatureProcedureExecution | UnitSupportProcedureExecution,
    { readonly kind: "bonusActionDashTemporaryHitPoints" }
  >;
  readonly resource: CharacterBattleUseCountResourceState;
}[] {
  if (combatant?.origin.kind !== "character") {
    return [];
  }
  const origin = combatant.origin;
  return origin.execution.procedureBindings.flatMap((binding) => {
    const procedure = binding.procedure;
    if (
      (procedure.kind !== "unitFeature" &&
        procedure.kind !== "unitSupportProfile") ||
      typeof procedure.execution !== "object" ||
      procedure.execution.kind !==
        BONUS_ACTION_DASH_TEMPORARY_HIT_POINTS_SUPPORT_PROFILE ||
      procedure.source.kind !== "resourcePool"
    ) {
      return [];
    }
    const resourcePoolRef = procedure.source.resourcePoolRef;
    const resource = origin.resources.find(
      (candidate) => candidate.resourcePoolRef === resourcePoolRef,
    );
    return resource !== undefined && resourceHasUsesRemaining(resource)
      ? [
          {
            procedureRef: binding.procedureRef,
            profile: procedure.execution,
            resource,
          },
        ]
      : [];
  });
}

export function alternateActionCostActionAvailable(
  state: BattleState,
  actorId: CombatantId,
  action: AlternateActionCostAction,
): boolean {
  return Match.value(action).pipe(
    Match.when("dash", () => true),
    Match.when("disengage", () => true),
    Match.when("hide", () => canHideInCurrentCircumstances(state, actorId)),
    Match.exhaustive,
  );
}

export function canHideInCurrentCircumstances(
  state: BattleState,
  combatantId: CombatantId,
): boolean {
  const prerequisite = state.hidePrerequisites.get(combatantId);
  if (prerequisite === undefined) return false;
  return Match.value(prerequisite).pipe(
    Match.when({ kind: "heavilyObscuredOutOfEnemyLineOfSight" }, () => true),
    Match.when({ kind: "coverOutOfEnemyLineOfSight" }, () => true),
    Match.when(
      { kind: "obscuredOnlyByCreatureOutOfEnemyLineOfSight" },
      (creatureObscurement) =>
        canHideWhenObscuredOnlyByCreature(
          state,
          combatantId,
          creatureObscurement.obscuringCreatureId,
        ),
    ),
    Match.exhaustive,
  );
}

function canHideWhenObscuredOnlyByCreature(
  state: BattleState,
  combatantId: CombatantId,
  obscuringCreatureId: CombatantId,
): boolean {
  const combatant = state.combatants.get(combatantId);
  const obscuringCreature = state.combatants.get(obscuringCreatureId);
  return (
    combatant !== undefined &&
    obscuringCreature !== undefined &&
    obscuredOnlyByLargerCreatureHidePermissionForCombatant(combatant) !==
      null &&
    creatureSizeIsLargerThanSelf(
      combatantEffectiveSize(state, combatant),
      combatantEffectiveSize(state, obscuringCreature),
    )
  );
}

function obscuredOnlyByLargerCreatureHidePermissionForCombatant(
  combatant: BattleCreatureState,
): Extract<
  UnitFeatureProcedureExecution | UnitSupportProcedureExecution,
  { readonly kind: "hideActionObscurementPermission" }
> | null {
  if (combatant.origin.kind !== "character") {
    return null;
  }
  for (const binding of combatant.origin.execution.procedureBindings) {
    const procedure = binding.procedure;
    if (
      (procedure.kind === "unitFeature" ||
        procedure.kind === "unitSupportProfile") &&
      typeof procedure.execution === "object" &&
      procedure.execution.kind ===
        HIDE_ACTION_OBSCUREMENT_PERMISSION_SUPPORT_PROFILE &&
      hideActionObscurementPermissionAllowsLargerCreatureObscurement(
        procedure.execution.permission,
      )
    ) {
      return procedure.execution;
    }
  }
  return null;
}

function hideActionObscurementPermissionAllowsLargerCreatureObscurement(
  permission: HideActionObscurementPermissionProfile,
): boolean {
  return Match.value(permission.allowedObscurement).pipe(
    Match.when(
      {
        kind: "obscuredOnlyByCreature",
        creatureSizeRelationToSelf: "atLeastOneSizeLarger",
      },
      () => true,
    ),
    Match.exhaustive,
  );
}

export function grappleTargetChoices(
  state: BattleState,
  actorId: CombatantId,
): readonly CombatantId[] {
  const actor = state.combatants.get(actorId);
  if (
    actor === undefined ||
    isPresentSpawnedCompanionCombatant(state, actorId)
  ) {
    return [];
  }
  return combatantIdsReachableBy(state, actorId).filter((targetId) => {
    const link = grappleLinkForTarget(state, actorId, targetId, [
      {
        kind: "grappleTargetWithinReach",
        grapplerId: actorId,
        targetId,
      },
    ]);
    return link.tag === "ok";
  });
}

export function shoveTargetChoices(
  state: BattleState,
  actorId: CombatantId,
): readonly CombatantId[] {
  const actor = state.combatants.get(actorId);
  if (
    actor === undefined ||
    isPresentSpawnedCompanionCombatant(state, actorId)
  ) {
    return [];
  }
  return combatantIdsReachableBy(state, actorId).filter((targetId) => {
    const shove = shoveForTarget(state, actorId, targetId, [
      {
        kind: "shoveTargetWithinReach",
        shoverId: actorId,
        targetId,
      },
    ]);
    return shove.tag === "ok";
  });
}
