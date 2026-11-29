// KERNEL-COVERAGE: runtime-owner BATTLE.ABILITY_CHECK.CHOICE_AND_SEARCH_HOLES
// KERNEL-COVERAGE: runtime-owner BATTLE.HELP.ABILITY_CHECK_ASSIST
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.RAY_OF_ENFEEBLEMENT_D20_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CREATURE_SIZE_CHANGE_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.PROTOCOL.HOLE_FAMILY_VOCABULARY
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.ORDINARY_OBJECT_PROCEDURE BATTLE.DAMAGE.OBJECT_DAMAGE_TRANSITION
// KERNEL-COVERAGE: runtime-owner BATTLE.D20_TEST.DIE_MINIMUM
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-object-contact-damage
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-ray-of-enfeeblement-d20-lifecycle
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-creature-size-change
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.passive-ability-check-roll-mode
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.remarkable-athlete
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.hide-action-obscurement-permission
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.d20-test-die-minimum
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.ongoing-feature-size-change
import { weaponAttackIsThrown } from "./thrown-weapon-attack.ts";
import {
  consumeHelpAbilityChecks,
  helpAbilityCheckGrantsAdvantage,
} from "./help-ability-check.ts";
import { optionalProperty } from "../optional-property.ts";
import { Match } from "effect";
import { canSpendBonusAction } from "@dnd/shared-algebras/action-economy-algebra";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  holeId,
  holeInstanceKey,
  type AttackRollMode,
  type HoleInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { battleFillKind } from "../battle-protocol-kinds.ts";
import {
  difficultyClass,
  type Condition,
  type DifficultyClass,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type { Ability, Skill } from "@dnd/surface/surface/types";
import { isPresentSpawnedCompanionCombatant } from "../spawned-companion-state.ts";
import {
  D20TestRollModeSourcesMonoid,
  mechanicalD20TestRollMode,
  type D20TestRollModeSources,
} from "../d20-test-circumstance.ts";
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
  characterUnitProcedureBindings,
  characterUnitProcedureExecutionsOfKind,
  type UnitFeatureProcedureExecution,
  type UnitSupportProcedureExecution,
} from "../character-execution-queries.ts";
import {
  attackExecutionSelectionForOption,
  type BoundCharacterWeaponAttackActionOption,
  type BoundSupportedAttackActionOption,
  type SupportedAttackActionOption,
} from "../battle-action-options.ts";
import {
  resourceHasUsesRemaining,
  type CharacterBattleUseCountResourceState,
} from "../character-battle-resource-execution.ts";
import { ongoingSpellEffectSuppressedByMagicSuppressionEmanation } from "./magic-suppression-ongoing-effect.ts";
import { ongoingFeatureEnemyRelationshipDecisionRequired } from "./attack-roll.ts";
import {
  activeCreatureSizeChangeEffect,
  creatureSizeChangeStrengthRollMode,
} from "./creature-size-change-effects.ts";
import {
  BONUS_ACTION_DASH_TEMPORARY_HIT_POINTS_SUPPORT_PROFILE,
  HIDE_ACTION_OBSCUREMENT_PERMISSION_SUPPORT_PROFILE,
  type AlternateActionCostAction,
  type HideActionObscurementPermissionProfile,
} from "../unit-feature-execution-constants.ts";
import {
  type BattleActDiscoveryCandidate,
  type BattleAbilityCheckHole,
  type BattleActiveEffect,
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
import { escapeSpellRestraintAbilityCheckHoleKey } from "./selected-effect-hole-key.ts";
import { spellSaveDcForCaster } from "./spell-save-dc.ts";
import {
  creatureSizeIsLargerThanSelf,
  grappleLinkForTarget,
  representedMovementSpeedKinds,
  shoveForTarget,
} from "./movement-speed.ts";
import { attackTargetConstraint } from "./statblock-attacks.ts";
import {
  attackRollMissToHitReplacementHolePayloadForAttacker,
  eligibleAttackDamageDieFloorProcedureRefs,
  eligibleWeaponDamageDiceRollChoiceProcedureRefs,
} from "./statblock-attacks.ts";
import { activeSpellWeaponDamageRiders } from "./damage-helpers.ts";
import { combatantEffectiveSize } from "./druid-wild-shape.ts";
import { abilityCheckD20TestDieMinimumOption } from "./d20-test-die-minimum.ts";
import {
  MINOR_WONDER_BOOMING_VOICE_INFLUENCE_ABILITY_CHECK_HOLE_ID,
  MINOR_WONDER_BOOMING_VOICE_INFLUENCE_ABILITY_CHECK_HOLE_INSTANCE,
  TEMPORARY_ABILITY_CHECK_ROLL_MODE_SKILL,
} from "./domain-constants.ts";
import {
  combatantCanTakeActions,
  isCharacterBattleCreatureState,
} from "./creature-state-execution.ts";
import { activeOngoingFeatureAbilityCheckRollModes } from "./creature-state-queries.ts";
import {
  saveGatedAreaControlShakeAwakeTargetChoices,
  hitPointBudgetConditionShakeAwakeTargetChoices,
} from "./spell-condition-effects-helpers.ts";
import { strengthOrDexteritySavingThrowChoices } from "./saving-throw-modifier-collector.ts";

export type BattleHoleFamilyKind = BattleHole["kind"];

export function battleHoleFamilyKind(hole: BattleHole): BattleHoleFamilyKind {
  return hole.kind;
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
    (holeKind === "spellcastingAbilityCheck" && fillKind === "abilityCheck")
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

/**
 * The roll mode of an ability check with a skill, and the state once it is
 * made: the one operation every check with a skill goes through, so a Help
 * benefit for the skill gives the check Advantage and is used up by it. A
 * check made to end a condition also counts the roll mode sources for ending
 * that condition.
 */
interface SkillCheckRoll {
  readonly rollMode: AttackRollMode | undefined;
  readonly stateAfterCheck: BattleState;
}

function skillCheckRoll(
  state: BattleState,
  actorId: CombatantId,
  check: {
    readonly ability: Ability;
    readonly skill: Skill;
    readonly targetId?: CombatantId;
    readonly endingCondition?: Condition;
  },
): SkillCheckRoll {
  return {
    rollMode: mechanicalD20TestRollMode(
      D20TestRollModeSourcesMonoid.combineAll([
        abilityCheckRollModeSources(state, actorId, check.ability, check),
        check.endingCondition === undefined
          ? { advantage: false, disadvantage: false }
          : conditionEndAbilityCheckRollModeSources(
              state,
              actorId,
              check.endingCondition,
            ),
        {
          advantage: helpAbilityCheckGrantsAdvantage(
            state,
            actorId,
            check.skill,
          ),
          disadvantage: false,
        },
      ]),
    ),
    stateAfterCheck: consumeHelpAbilityChecks(state, actorId, check.skill),
  };
}

function skillCheck(
  state: BattleState,
  actorId: CombatantId,
  check: {
    readonly ability: Ability;
    readonly skill: Skill;
    readonly targetId?: CombatantId;
  },
  hole: {
    readonly holeInstanceKey: HoleInstanceKey;
    readonly holeId: BattleHoleId;
    readonly label: string;
    readonly dc: DifficultyClass;
    readonly requiresTableSpatialFact?: true;
  },
): BattleSkillCheck {
  const { rollMode, stateAfterCheck } = skillCheckRoll(state, actorId, check);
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
      ...optionalProperty(
        "requiresTableSpatialFact",
        hole.requiresTableSpatialFact,
      ),
      ...optionalProperty(
        "d20TestDieMinimum",
        abilityCheckD20TestDieMinimumOption(
          state.combatants.get(actorId),
          check.skill,
        ),
      ),
    },
    stateAfterCheck,
  };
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

export function searchSkillCheck(
  dc: DifficultyClass,
  state: BattleState,
  actorId: CombatantId,
  targetId?: CombatantId,
): BattleSkillCheck {
  return skillCheck(
    state,
    actorId,
    {
      ability: "wis",
      skill: "perception",
      ...optionalProperty("targetId", targetId),
    },
    {
      holeInstanceKey: SEARCH_ABILITY_CHECK_HOLE_INSTANCE,
      holeId: SEARCH_ABILITY_CHECK_HOLE_ID,
      label: `Search Wisdom (Perception) check (DC ${dc})`,
      dc,
    },
  );
}

export function escapeSpellRestraintSkillCheck(
  state: BattleState,
  effect: Extract<BattleActiveEffect, { readonly kind: "spellCondition" }>,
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
      ...(input.actorId === input.targetId
        ? {}
        : { requiresTableSpatialFact: true }),
    },
  );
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

export function requiredAbilityCheckRollMode(
  state: BattleState,
  actorId: CombatantId,
  ability: Ability,
  context?: {
    readonly skill?: Skill;
    readonly targetId?: CombatantId;
  },
): AttackRollMode | undefined {
  return mechanicalD20TestRollMode(
    abilityCheckRollModeSources(state, actorId, ability, context),
  );
}

/**
 * Whether an ability check has a source of Advantage and of Disadvantage,
 * leaving out a Help benefit: a check uses that benefit up, so only
 * `skillCheckRoll`, which also returns the state after the check, counts it.
 */
function abilityCheckRollModeSources(
  state: BattleState,
  actorId: CombatantId,
  ability: Ability,
  context?: {
    readonly skill?: Skill;
    readonly targetId?: CombatantId;
  },
): D20TestRollModeSources {
  const hasDisadvantage =
    activeAbilityCheckRollModeEffectMatches(
      state,
      actorId,
      ability,
      "disadvantage",
    ) ||
    [...state.combatants.values()].some((combatant) =>
      combatant.activeEffects.some(
        (effect) =>
          effect.kind === "spellMarkedDamageRider" &&
          effect.targetCombatantId === actorId &&
          effect.abilityCheckBehavior.kind === "abilityDisadvantage" &&
          effect.abilityCheckBehavior.ability === ability,
      ),
    );
  const hasAdvantage =
    activeAbilityCheckRollModeEffectMatches(
      state,
      actorId,
      ability,
      "advantage",
    ) ||
    (context?.skill !== undefined &&
      skillAbilityCheckAdvantageMatches(state, actorId, ability, {
        skill: context.skill,
        ...optionalProperty("targetId", context.targetId),
      }));
  return { advantage: hasAdvantage, disadvantage: hasDisadvantage };
}

/** Advantage sources that apply only to an ability check with a named skill. */
function skillAbilityCheckAdvantageMatches(
  state: BattleState,
  actorId: CombatantId,
  ability: Ability,
  context: { readonly skill: Skill; readonly targetId?: CombatantId },
): boolean {
  return (
    activeTemporaryAbilityCheckRollModeAdvantageMatches(
      state,
      actorId,
      ability,
      context.skill,
    ) ||
    (context.targetId !== undefined &&
      activeMarkedDamageRiderFindingAdvantageMatches(
        state,
        actorId,
        ability,
        context.skill,
        context.targetId,
      )) ||
    activeRemarkableAthleteAbilityCheckAdvantageMatches(
      state,
      actorId,
      ability,
      context.skill,
    )
  );
}

/**
 * Roll mode sources of a check made to end `condition` beyond those of its
 * ability and skill: a feature's Advantage on checks to end that condition,
 * and Poisoned's Disadvantage. Poisoned gives Disadvantage on every ability
 * check, but `abilityCheckRollModeSources` doesn't count it yet, so for now
 * only checks to end a condition do.
 */
function conditionEndAbilityCheckRollModeSources(
  state: BattleState,
  actorId: CombatantId,
  condition: Condition,
): D20TestRollModeSources {
  return {
    advantage: passiveConditionEndAbilityCheckRollModeMatches(
      state,
      actorId,
      condition,
      "advantage",
    ),
    disadvantage: poisonedAbilityCheckDisadvantageMatches(state, actorId),
  };
}

export function passivePerceptionModifierDelta(
  state: BattleState,
  actorId: CombatantId,
): number {
  return activeFixedAbilityCheckModifierDelta(state, actorId, {
    skill: "perception",
  });
}

function activeFixedAbilityCheckModifierDelta(
  state: BattleState,
  actorId: CombatantId,
  context: {
    readonly skill: Skill;
  },
): number {
  const actor = state.combatants.get(actorId);
  return (
    actor?.activeEffects.reduce((total, effect) => {
      const skillMatches =
        effect.kind === "d20RollModifier"
          ? Match.value(effect.skillFilter).pipe(
              Match.when({ kind: "none" }, () => true),
              Match.when(
                { kind: "fixed" },
                ({ skill }) => skill === context.skill,
              ),
              Match.when({ kind: "choice" }, () => false),
              Match.exhaustive,
            )
          : false;
      if (
        effect.kind !== "d20RollModifier" ||
        !effect.on.includes("ability_check") ||
        !skillMatches
      ) {
        return total;
      }
      const magnitude =
        "amount" in effect.delta
          ? effect.delta.amount
          : effect.delta.dieSize === 1
            ? effect.delta.dice
            : 0;
      return total + (effect.delta.sign === "-" ? -magnitude : magnitude);
    }, 0) ?? 0
  );
}

function activeAbilityCheckRollModeEffectMatches(
  state: BattleState,
  actorId: CombatantId,
  ability: Ability,
  mode: AttackRollMode,
): boolean {
  const actor = state.combatants.get(actorId);
  const sizeChange = activeCreatureSizeChangeEffect(actor);
  return (
    (ability === "str" &&
      sizeChange !== null &&
      creatureSizeChangeStrengthRollMode(sizeChange) === mode) ||
    ongoingFeatureAbilityCheckRollModeMatches(state, actor, ability, mode) ||
    (actor?.activeEffects.some(
      (effect) =>
        ((effect.kind === "abilityCheckRollMode" &&
          effect.ability === ability) ||
          (effect.kind === "abilityD20TestRollModeEndTurnSave" &&
            effect.ability === ability) ||
          (effect.kind === "selfAttackRollAndAbilityCheckRollMode" &&
            !ongoingSpellEffectSuppressedByMagicSuppressionEmanation(state, {
              kind: "spellActiveEffect",
              activeEffectKind: "spellObjectContactDamage",
              effectRef: effect.sourceEffectRef,
            }))) &&
        effect.mode === mode,
    ) ??
      false)
  );
}

// An active ongoing feature's roll mode on the actor's checks of the ability
// (Large Form: "Advantage on Strength checks").
function ongoingFeatureAbilityCheckRollModeMatches(
  state: BattleState,
  actor: BattleCreatureState | undefined,
  ability: Ability,
  mode: AttackRollMode,
): boolean {
  return (
    actor !== undefined &&
    activeOngoingFeatureAbilityCheckRollModes(state, actor).some(
      (rollMode) => rollMode.ability === ability && rollMode.mode === mode,
    )
  );
}

function poisonedAbilityCheckDisadvantageMatches(
  state: BattleState,
  actorId: CombatantId,
): boolean {
  const actor = state.combatants.get(actorId);
  return actor === undefined
    ? false
    : hasCondition(actor.conditions, "poisoned");
}

function passiveConditionEndAbilityCheckRollModeMatches(
  state: BattleState,
  actorId: CombatantId,
  condition: Condition,
  mode: AttackRollMode,
): boolean {
  const actor = state.combatants.get(actorId);
  if (actor?.origin.kind !== "character") {
    return false;
  }
  return characterUnitProcedureExecutionsOfKind(
    actor.origin.execution,
    "passiveAbilityCheckRollMode",
  ).some(
    ({ abilityCheck }) =>
      abilityCheck.mode === mode &&
      abilityCheck.scope.kind === "endingCondition" &&
      abilityCheck.scope.condition === condition,
  );
}

function activeTemporaryAbilityCheckRollModeAdvantageMatches(
  state: BattleState,
  actorId: CombatantId,
  ability: Ability,
  skill: Skill,
): boolean {
  const actor = state.combatants.get(actorId);
  return (
    ability === "cha" &&
    skill === TEMPORARY_ABILITY_CHECK_ROLL_MODE_SKILL &&
    (actor?.activeEffects.some(
      (effect) =>
        effect.kind === "temporaryAbilityCheckRollMode" &&
        effect.sourceCombatantId === actorId,
    ) ??
      false)
  );
}

function activeMarkedDamageRiderFindingAdvantageMatches(
  state: BattleState,
  actorId: CombatantId,
  ability: Ability,
  skill: Skill,
  targetId: CombatantId,
): boolean {
  const actor = state.combatants.get(actorId);
  return (
    actor?.activeEffects.some(
      (effect) =>
        effect.kind === "spellMarkedDamageRider" &&
        effect.sourceCombatantId === actorId &&
        effect.targetCombatantId === targetId &&
        effect.abilityCheckBehavior.kind === "findingAdvantage" &&
        effect.abilityCheckBehavior.ability === ability &&
        effect.abilityCheckBehavior.skills.some(
          (candidate) => candidate === skill,
        ),
    ) ?? false
  );
}

function activeRemarkableAthleteAbilityCheckAdvantageMatches(
  state: BattleState,
  actorId: CombatantId,
  ability: Ability,
  skill: Skill,
): boolean {
  const actor = state.combatants.get(actorId);
  if (actor?.origin.kind !== "character") {
    return false;
  }
  return characterUnitProcedureBindings(actor.origin.execution).some(
    ({ procedure }) =>
      procedure.kind === "unitFeature" &&
      procedure.execution.kind === "remarkableAthlete" &&
      procedure.execution.remarkableAthlete.abilityCheck.kind ===
        "rollAdvantage" &&
      procedure.execution.remarkableAthlete.abilityCheck.ability === ability &&
      procedure.execution.remarkableAthlete.abilityCheck.skill === skill,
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
    },
    choices: attackTargetChoices(state, actorId, attack),
  };
}

export function ordinaryAttackTargetHole(
  state: BattleState,
  actorId: CombatantId,
  attack: BoundSupportedAttackActionOption,
): BattleTargetChoiceHole {
  const hole = attackTargetHole(state, actorId, attack);
  return ordinaryObjectAttackOptionIsSupported(state, actorId, attack)
    ? {
        ...hole,
        attack: { ...hole.attack, acceptsObjectTarget: true },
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
  return Match.value(attack).pipe(
    Match.when({ kind: "weapon" }, (option) => {
      const actor = state.combatants.get(actorId);
      return (
        actor?.origin.kind === "character" &&
        weaponAttackHasOrdinaryObjectAttackShape(option) &&
        activeSpellWeaponDamageRiders(actor, option).length === 0 &&
        eligibleWeaponDamageDiceRollChoiceProcedureRefs(state, actorId, option)
          .length === 0 &&
        eligibleAttackDamageDieFloorProcedureRefs(
          state,
          actorId,
          option,
          option.procedureRef,
        ).length === 0 &&
        actor.origin.execution.procedureBindings.every(
          (binding) =>
            binding.procedure.kind !== "unitFeature" ||
            binding.procedure.execution.kind !== "attackDamageRider",
        ) &&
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
  return (
    attack.traitAttackRollModes === undefined &&
    attack.attack.onHit.conditionRider === undefined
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
    choices: hitPointBudgetConditionShakeAwakeTargetChoices(state, actorId),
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
    choices: saveGatedAreaControlShakeAwakeTargetChoices(state, actorId),
  };
}

export function grappleOutcomeHole(
  state: BattleState,
  link: BattleGrappleLink,
): Extract<BattleGrappleOutcomeHole, { readonly mode: "grappleSave" }> {
  return {
    kind: "grappleOutcome",
    holeId: GRAPPLE_OUTCOME_HOLE_ID,
    holeInstanceKey: GRAPPLE_OUTCOME_HOLE_INSTANCE,
    label: "Grapple saving throw",
    actorId: link.grapplerId,
    targetId: link.targetId,
    dc: link.escapeDc,
    mode: "grappleSave",
    targetSavingThrowChoices: strengthOrDexteritySavingThrowChoices(
      state,
      link.targetId,
      "grappled",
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
  const { rollMode, stateAfterCheck } = skillCheckRoll(state, actorId, {
    ability,
    skill,
    endingCondition: "grappled",
  });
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
    },
    stateAfterCheck,
  };
}

export function attackTargetChoices(
  state: BattleState,
  actorId: CombatantId,
  attack: SupportedAttackActionOption,
): readonly CombatantId[];
export function attackTargetChoices(
  state: BattleState,
  actorId: CombatantId,
): readonly CombatantId[] {
  return [...state.combatants.keys()].filter(
    (id) => id !== actorId && state.combatants.has(id),
  );
}

export function hiddenSearchTargetChoices(
  state: BattleState,
  actorId: CombatantId,
): readonly CombatantId[] {
  return [...state.combatants.values()]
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
    !combatantCanTakeActions(actor) ||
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
        if (entry.source.kind === "spellEffect" && action !== "dash") {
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
              subject: {
                tag: "bonusActionStandardAction",
                actorId,
                procedureRef: entry.source.procedureRef,
                sourceEffectRef: entry.source.effectRef,
                action: "dash",
                speedKind,
              },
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

export function alternateActionCostProfilesForActor(
  combatant: BattleCreatureState | undefined,
): readonly {
  readonly source:
    | {
        readonly kind: "procedure";
        readonly procedureRef: BattleProcedureExecutionRef;
      }
    | {
        readonly kind: "spellEffect";
        readonly procedureRef: BattleProcedureExecutionRef;
        readonly effectRef: BattleEffectExecutionRef;
      };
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
    effect.kind === "spellDashBonusAction"
      ? [
          {
            source: {
              kind: "spellEffect" as const,
              procedureRef: effect.sourceProcedureRef,
              effectRef: effect.effectRef,
            },
            profile: {
              kind: "alternateActionCost" as const,
              from: {
                kind: "standardAction" as const,
                actions: ["dash"] as const,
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
  return [...state.combatants.keys()].filter((targetId) => {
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
  return [...state.combatants.keys()].filter((targetId) => {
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
