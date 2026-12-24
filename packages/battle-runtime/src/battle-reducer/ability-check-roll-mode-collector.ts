import { frightenedRollHasDisadvantage } from "./frightened-source-sight.ts";
// KERNEL-COVERAGE: runtime-owner BATTLE.ABILITY_CHECK.ROLL_MODE_COLLECTOR
// KERNEL-COVERAGE: runtime-owner BATTLE.HELP.ABILITY_CHECK_ASSIST
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.RAY_OF_ENFEEBLEMENT_D20_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CREATURE_SIZE_CHANGE_LIFECYCLE
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-object-contact-damage
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-ray-of-enfeeblement-d20-lifecycle
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-creature-size-change
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.passive-ability-check-roll-mode
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.remarkable-athlete
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.ongoing-feature-size-change unit-feature.bonus-action-ongoing-rage
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.passive-initiative-roll-mode
// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.ARMOR_MAGIC_TEMPLATE
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.armor-burden-relief-template
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.initiative-perception-advantage-template
// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.OWNED_CONSUMABLE_EFFECTS
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.owned-consumable-effects
//
// The ability checks a battle asks for, and Initiative, ask this collector
// which Advantage and Disadvantage reach them. Each source is written once
// here. Dispel Magic's spellcasting ability check doesn't ask it yet: its
// hole carries the caster's modifier but not which ability that is. The
// character SDK's pre-battle Initiative query reads the build alone, before
// any condition applies, so it doesn't either.
// RAW: .references/srd-5.2.1/rules-glossary.md, "Poisoned" ("You have
// Disadvantage on attack rolls and ability checks"), "Advantage" and
// "Disadvantage" (one of each cancels, however many there are), and "Help
// [Action]" (the ally "has Advantage on the next ability check they make with
// the chosen skill or tool"); .references/srd-5.2.1/playing-the-game.md,
// "Initiative" ("they make a Dexterity check"); .references/srd-5.2.1/
// monsters-A-Z.md, "Kobold Warrior", Sunlight Sensitivity ("While in sunlight,
// the kobold has Disadvantage on ability checks and attack rolls").
import { combatantConditions } from "./combatant-conditions.ts";
import { Match } from "effect";
import {
  armorBurdensApply,
  givesInitiativeAndPerceptionAdvantage,
} from "@dnd/shared-algebras/armor-magic-algebra";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import type { AttackRollMode } from "@dnd/shared-algebras/runtime-hole-algebra";
import type { Condition } from "@dnd/shared/types";
import type { Ability, Skill } from "@dnd/surface/surface/types";
import type { CombatantId } from "../identity.ts";
import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import { mechanicalD20TestRollMode } from "../d20-test-circumstance.ts";
import {
  characterUnitProcedureBindings,
  characterUnitProcedureExecutionsOfKind,
} from "../character-execution-queries.ts";
import { optionalProperty } from "../optional-property.ts";
import {
  consumeHelpAbilityChecks,
  helpAbilityCheckGrantsAdvantage,
} from "./help-ability-check.ts";
import {
  combatantArmorMagicInEffect,
  combatantHeldArmorMagicInEffect,
  combatantWearingArmor,
} from "./creature-state-leaves.ts";
import { ongoingSpellEffectSuppressedByMagicSuppressionEmanation } from "./magic-suppression-ongoing-effect.ts";
import {
  activeCreatureSizeChangeEffect,
  creatureSizeChangeStrengthRollMode,
} from "./creature-size-change-effects.ts";
import { abilityIsCursed } from "./spell-curse.ts";
import { combatantStatBlockAbilityCheckRollModes } from "./druid-wild-shape.ts";
import { combatantIsInLight } from "./light-exposure.ts";
import { TEMPORARY_ABILITY_CHECK_ROLL_MODE_SKILL } from "./domain-constants.ts";
import { activeOngoingFeatureAbilityCheckRollModes } from "./creature-state-queries.ts";

/** Where an ability check's Advantage or Disadvantage comes from. */
export const ABILITY_CHECK_ROLL_MODE_SOURCES = [
  "rollerCondition",
  "frightenedSource",
  "wornArmor",
  "heldShield",
  "sizeChangeEffect",
  "ongoingFeature",
  "activeEffect",
  "spellCurse",
  "markingCreatureRider",
  "markedTargetFinding",
  "temporaryRollModeEffect",
  "skillFeature",
  "conditionEndFeature",
  "escapedGrapple",
  "initiativeFeature",
  "statBlockTrait",
  "help",
] as const;
export type AbilityCheckRollModeSource =
  (typeof ABILITY_CHECK_ROLL_MODE_SOURCES)[number];

export type AbilityCheckRollModeContribution = {
  readonly source: AbilityCheckRollModeSource;
  readonly mode: Exclude<AttackRollMode, "normal">;
};

type AbilityCheckContextBase = {
  readonly frightenedRollHoleId?: import("../battle-state-execution.ts").BattleFrightenedSourceSightWitness["rollHoleId"];
  readonly ability: Ability;
  /** The condition the check is made to end, when it is made to end one. */
  readonly endingCondition?: Condition;
  /** The roll mode the grapple itself gives a check to escape it (Mimic). */
  readonly grappleRollMode?: "disadvantage";
};

/** A check of an ability alone, with no skill and nothing it looks for. */
export type AbilityOnlyCheckContext = AbilityCheckContextBase & {
  readonly skill?: never;
  readonly targetId?: never;
  readonly purpose?: never;
};

/** A check with a skill, which a Help benefit for that skill can reach. */
export type SkillAbilityCheckContext = AbilityCheckContextBase & {
  readonly skill: Skill;
  /** The creature the check looks for, when a source names one. */
  readonly targetId?: CombatantId;
  /** What the check is made to do, when a source names that. */
  readonly purpose?: "climb";
};

/** What the check is: its ability, and what it names beyond that. */
export type AbilityCheckContext =
  | AbilityOnlyCheckContext
  | SkillAbilityCheckContext;

// A source whose roll mode is "normal" gives neither Advantage nor
// Disadvantage.
function contributionsWhen(
  applies: boolean,
  source: AbilityCheckRollModeSource,
  mode: AttackRollMode,
): readonly AbilityCheckRollModeContribution[] {
  if (!applies) return [];
  return Match.value(mode).pipe(
    Match.when("normal", () => []),
    Match.when("advantage", () => [{ source, mode: "advantage" as const }]),
    Match.when("disadvantage", () => [
      { source, mode: "disadvantage" as const },
    ]),
    Match.exhaustive,
  );
}

// Poisoned: "You have Disadvantage on attack rolls and ability checks."
function rollerConditionContributions(
  state: BattleState,
  roller: BattleCreatureState,
): readonly AbilityCheckRollModeContribution[] {
  return contributionsWhen(
    hasCondition(combatantConditions(state, roller), "poisoned"),
    "rollerCondition",
    "disadvantage",
  );
}

function sizeChangeContributions(
  roller: BattleCreatureState,
  ability: Ability,
): readonly AbilityCheckRollModeContribution[] {
  const sizeChange = activeCreatureSizeChangeEffect(roller);
  return ability === "str" && sizeChange !== null
    ? contributionsWhen(
        true,
        "sizeChangeEffect",
        creatureSizeChangeStrengthRollMode(sizeChange),
      )
    : [];
}

// An active ongoing feature's roll mode on the roller's checks of the ability
// (Large Form and Rage: "Advantage on Strength checks").
function ongoingFeatureContributions(
  state: BattleState,
  roller: BattleCreatureState,
  ability: Ability,
): readonly AbilityCheckRollModeContribution[] {
  return activeOngoingFeatureAbilityCheckRollModes(state, roller).flatMap(
    (rollMode) =>
      contributionsWhen(
        rollMode.ability === ability,
        "ongoingFeature",
        rollMode.mode,
      ),
  );
}

function activeEffectContributions(
  state: BattleState,
  roller: BattleCreatureState,
  ability: Ability,
): readonly AbilityCheckRollModeContribution[] {
  return roller.activeEffects.flatMap(
    (effect): readonly AbilityCheckRollModeContribution[] => {
      if (
        effect.kind === "abilityCheckRollMode" ||
        effect.kind === "abilityD20TestRollModeEndTurnSave"
      ) {
        return contributionsWhen(
          effect.ability === ability,
          "activeEffect",
          effect.mode,
        );
      }
      if (effect.kind === "attackAndAbilityCheckRollModeEndTurnSave") {
        return contributionsWhen(true, "activeEffect", effect.mode);
      }
      return effect.kind === "selfAttackRollAndAbilityCheckRollMode"
        ? contributionsWhen(
            !ongoingSpellEffectSuppressedByMagicSuppressionEmanation(state, {
              kind: "spellActiveEffect",
              activeEffectKind: "spellObjectContactDamage",
              effectRef: effect.sourceEffectRef,
            }),
            "activeEffect",
            effect.mode,
          )
        : [];
    },
  );
}

// A creature that marked the roller with a rider giving Disadvantage on
// checks of the ability (Hex).
function markingCreatureRiderContributions(
  state: BattleState,
  rollerId: CombatantId,
  ability: Ability,
): readonly AbilityCheckRollModeContribution[] {
  return contributionsWhen(
    [...state.combatants.values()].some((combatant) =>
      combatant.activeEffects.some(
        (effect) =>
          effect.kind === "spellMarkedDamageRider" &&
          effect.targetCombatantId === rollerId &&
          effect.abilityCheckBehavior.kind === "abilityDisadvantage" &&
          effect.abilityCheckBehavior.ability === ability,
      ),
    ),
    "markingCreatureRider",
    "disadvantage",
  );
}

// The roller's own mark on the creature the check looks for (Hunter's Mark:
// Advantage on Wisdom (Perception or Survival) checks to find it).
function markedTargetFindingContributions(
  roller: BattleCreatureState,
  rollerId: CombatantId,
  check: SkillAbilityCheckContext,
): readonly AbilityCheckRollModeContribution[] {
  const targetId = check.targetId;
  return contributionsWhen(
    targetId !== undefined &&
      roller.activeEffects.some(
        (effect) =>
          effect.kind === "spellMarkedDamageRider" &&
          effect.sourceCombatantId === rollerId &&
          effect.targetCombatantId === targetId &&
          effect.abilityCheckBehavior.kind === "findingAdvantage" &&
          effect.abilityCheckBehavior.ability === check.ability &&
          effect.abilityCheckBehavior.skills.some(
            (skill) => skill === check.skill,
          ),
      ),
    "markedTargetFinding",
    "advantage",
  );
}

function temporaryRollModeContributions(
  roller: BattleCreatureState,
  rollerId: CombatantId,
  check: SkillAbilityCheckContext,
): readonly AbilityCheckRollModeContribution[] {
  return contributionsWhen(
    check.ability === "cha" &&
      check.skill === TEMPORARY_ABILITY_CHECK_ROLL_MODE_SKILL &&
      roller.activeEffects.some(
        (effect) =>
          effect.kind === "temporaryAbilityCheckRollMode" &&
          effect.sourceCombatantId === rollerId,
      ),
    "temporaryRollModeEffect",
    "advantage",
  );
}

// Advantage on Strength (Athletics) checks made to climb (Potion of Climbing).
function climbingContributions(
  roller: BattleCreatureState,
  check: SkillAbilityCheckContext,
): readonly AbilityCheckRollModeContribution[] {
  return contributionsWhen(
    check.purpose === "climb" &&
      check.ability === "str" &&
      check.skill === "athletics" &&
      roller.activeEffects.some(
        ({ kind }) => kind === "climbingCheckAdvantage",
      ),
    "activeEffect",
    "advantage",
  );
}

// A feature's Advantage on checks with one skill (Remarkable Athlete).
function skillFeatureContributions(
  roller: BattleCreatureState,
  check: SkillAbilityCheckContext,
): readonly AbilityCheckRollModeContribution[] {
  if (roller.origin.kind !== "character") return [];
  return contributionsWhen(
    characterUnitProcedureBindings(roller.origin.execution).some(
      ({ procedure }) =>
        procedure.kind === "unitFeature" &&
        procedure.execution.kind === "remarkableAthlete" &&
        procedure.execution.remarkableAthlete.abilityCheck.kind ===
          "rollAdvantage" &&
        procedure.execution.remarkableAthlete.abilityCheck.ability ===
          check.ability &&
        procedure.execution.remarkableAthlete.abilityCheck.skill ===
          check.skill,
    ),
    "skillFeature",
    "advantage",
  );
}

// SRD equipment.md, "Stealth": worn armor whose table entry says so gives "the
// wearer ... Disadvantage on Dexterity (Stealth) checks." Mithral Armor
// doesn't.
function wornArmorContributions(
  state: BattleState,
  roller: BattleCreatureState,
  check: SkillAbilityCheckContext,
): readonly AbilityCheckRollModeContribution[] {
  return contributionsWhen(
    check.ability === "dex" &&
      check.skill === "stealth" &&
      roller.origin.kind === "character" &&
      roller.origin.selectedLoadout.armor?.stealthDisadvantage === true &&
      combatantWearingArmor(state, roller) &&
      armorBurdensApply(combatantArmorMagicInEffect(state, roller)),
    "wornArmor",
    "disadvantage",
  );
}

// A magic Shield's Advantage on Initiative and Wisdom (Perception) checks
// (Sentinel Shield).
function heldArmorContributions(
  state: BattleState,
  roller: BattleCreatureState,
): readonly AbilityCheckRollModeContribution[] {
  return contributionsWhen(
    givesInitiativeAndPerceptionAdvantage(
      combatantHeldArmorMagicInEffect(state, roller),
    ),
    "heldShield",
    "advantage",
  );
}

function skillContributions(
  state: BattleState,
  roller: BattleCreatureState,
  rollerId: CombatantId,
  context: AbilityCheckContext,
): readonly AbilityCheckRollModeContribution[] {
  if (context.skill === undefined) return [];
  const check: SkillAbilityCheckContext = context;
  return [
    ...wornArmorContributions(state, roller, check),
    ...(check.ability === "wis" && check.skill === "perception"
      ? heldArmorContributions(state, roller)
      : []),
    ...markedTargetFindingContributions(roller, rollerId, check),
    ...temporaryRollModeContributions(roller, rollerId, check),
    ...climbingContributions(roller, check),
    ...skillFeatureContributions(roller, check),
  ];
}

// A feature's roll mode on checks made to end a condition.
function conditionEndFeatureContributions(
  roller: BattleCreatureState,
  condition: Condition | undefined,
): readonly AbilityCheckRollModeContribution[] {
  if (condition === undefined || roller.origin.kind !== "character") return [];
  return characterUnitProcedureExecutionsOfKind(
    roller.origin.execution,
    "passiveAbilityCheckRollMode",
  ).flatMap(({ abilityCheck }) =>
    contributionsWhen(
      abilityCheck.scope.kind === "endingCondition" &&
        abilityCheck.scope.condition === condition,
      "conditionEndFeature",
      abilityCheck.mode,
    ),
  );
}

// Sunlight Sensitivity, on the roller's own Stat Block or its form's.
function statBlockTraitContributions(
  state: BattleState,
  roller: BattleCreatureState,
): readonly AbilityCheckRollModeContribution[] {
  return combatantStatBlockAbilityCheckRollModes(state, roller).flatMap(
    ({ light, mode }) =>
      contributionsWhen(
        combatantIsInLight(roller, light),
        "statBlockTrait",
        mode,
      ),
  );
}

/**
 * Every source that reaches the roller's check, leaving out a Help benefit:
 * a check uses that benefit up, so only `abilityCheckRoll`, which also gives
 * the state after the check, counts it. An absent roller has none.
 */
export function abilityCheckRollModeContributions(
  state: BattleState,
  rollerId: CombatantId,
  context: AbilityCheckContext,
): readonly AbilityCheckRollModeContribution[] {
  const roller = state.combatants.get(rollerId);
  if (roller === undefined) return [];
  return [
    ...rollerConditionContributions(state, roller),
    ...contributionsWhen(
      context.frightenedRollHoleId !== undefined &&
        frightenedRollHasDisadvantage(
          state,
          rollerId,
          context.frightenedRollHoleId,
        ),
      "frightenedSource",
      "disadvantage",
    ),
    ...sizeChangeContributions(roller, context.ability),
    ...ongoingFeatureContributions(state, roller, context.ability),
    ...activeEffectContributions(state, roller, context.ability),
    ...contributionsWhen(
      abilityIsCursed(roller, context.ability),
      "spellCurse",
      "disadvantage",
    ),
    ...markingCreatureRiderContributions(state, rollerId, context.ability),
    ...skillContributions(state, roller, rollerId, context),
    ...conditionEndFeatureContributions(roller, context.endingCondition),
    ...statBlockTraitContributions(state, roller),
    ...contributionsWhen(
      context.grappleRollMode !== undefined,
      "escapedGrapple",
      context.grappleRollMode ?? "normal",
    ),
  ];
}

/** The roll mode the contributions combine to, if any reaches the check. */
export function abilityCheckRollModeFromContributions(
  contributions: readonly AbilityCheckRollModeContribution[],
): AttackRollMode | undefined {
  return mechanicalD20TestRollMode({
    advantage: contributions.some(({ mode }) => mode === "advantage"),
    disadvantage: contributions.some(({ mode }) => mode === "disadvantage"),
  });
}

/** The roll mode of the roller's check, leaving out a Help benefit. */
export function collectedAbilityCheckRollMode(
  state: BattleState,
  rollerId: CombatantId,
  ability: Ability,
  skillCheck?: {
    readonly skill: Skill;
    readonly targetId?: CombatantId;
  },
): AttackRollMode | undefined {
  return abilityCheckRollModeFromContributions(
    abilityCheckRollModeContributions(
      state,
      rollerId,
      skillCheck === undefined
        ? { ability }
        : {
            ability,
            skill: skillCheck.skill,
            ...optionalProperty("targetId", skillCheck.targetId),
          },
    ),
  );
}

/**
 * Every source that reaches a check with a skill, a Help benefit for the
 * skill included. Reading it doesn't use the benefit up: `abilityCheckRoll`
 * does that when the check is made.
 */
export function abilityCheckRollContributions(
  state: BattleState,
  rollerId: CombatantId,
  check: SkillAbilityCheckContext,
): readonly AbilityCheckRollModeContribution[] {
  return [
    ...abilityCheckRollModeContributions(state, rollerId, check),
    ...contributionsWhen(
      helpAbilityCheckGrantsAdvantage(state, rollerId, check.skill),
      "help",
      "advantage",
    ),
  ];
}

// A feature's Advantage on Initiative (Feral Instinct).
function initiativeFeatureContributions(
  combatant: BattleCreatureState,
): readonly AbilityCheckRollModeContribution[] {
  return contributionsWhen(
    combatant.origin.kind === "character" &&
      characterUnitProcedureBindings(combatant.origin.execution).some(
        ({ procedure }) =>
          procedure.kind === "unitSupportProfile" &&
          typeof procedure.execution !== "string" &&
          procedure.execution.kind === "passiveInitiativeRollMode",
      ),
    "initiativeFeature",
    "advantage",
  );
}

/**
 * The roll mode of the combatant's Initiative, a Dexterity check. Surprise,
 * which gives Disadvantage on it, is the host's to set, so it isn't counted.
 */
export function initiativeRollMode(
  state: BattleState,
  combatantId: CombatantId,
): AttackRollMode | undefined {
  const combatant = state.combatants.get(combatantId);
  if (combatant === undefined) return undefined;
  return abilityCheckRollModeFromContributions([
    ...abilityCheckRollModeContributions(state, combatantId, {
      ability: "dex",
    }),
    ...initiativeFeatureContributions(combatant),
    ...heldArmorContributions(state, combatant),
  ]);
}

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

export function abilityCheckRoll(
  state: BattleState,
  rollerId: CombatantId,
  check: SkillAbilityCheckContext,
): AbilityCheckRoll {
  return {
    rollMode: abilityCheckRollModeFromContributions(
      abilityCheckRollContributions(state, rollerId, check),
    ),
    stateAfterCheck: consumeHelpAbilityChecks(state, rollerId, check.skill),
  };
}
