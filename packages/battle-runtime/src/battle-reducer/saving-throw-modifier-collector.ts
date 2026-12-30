// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-holy-aura-emanation-aura
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.EMANATION_AURA_MEMBER_GRANTS
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.EMANATION_AURA_ROLL_ADVANTAGE BATTLE.STAT_BLOCK.AUTOMATIC_MAGIC_DEFENSE
// KERNEL-COVERAGE: runtime-owner BATTLE.SAVING_THROW.MODIFIER_COLLECTOR BATTLE.FEATURE.EMANATION_AURA_SAVING_THROW_BONUS
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.passive-saving-throw-roll-mode unit-feature.emanation-aura unit-feature.bonus-action-ongoing-rage
//
// Every saving throw route asks this collector which Advantage, Disadvantage
// and bonuses reach each target. Each source is written once here.
// RAW: .references/srd-5.2.1/rules-glossary.md, "Dodge" ("you make Dexterity
// saving throws with Advantage"), "Restrained" ("You have Disadvantage on
// Dexterity saving throws"), "Advantage" and "Disadvantage" (one of each
// cancels, however many there are), and "Paralyzed", "Petrified", "Stunned"
// and "Unconscious" ("You automatically fail Strength and Dexterity saving
// throws"). monsters-A-Z.md, "Magic Resistance" ("Advantage on saving throws
// against spells and other magical effects"), "Greater Magic Resistance" ("The
// rakshasa automatically succeeds on saving throws against spells and other
// magical effects") and "Bloodied Frenzy" ("While Bloodied, the berserker has
// Advantage on attack rolls and saving throws"). classes.md, "Rage" ("You have
// Advantage on Strength checks and Strength saving throws").
import { combatantConditions } from "./combatant-conditions.ts";
import { incapacitatedOrDead } from "../zero-hp-lifecycle.ts";
import { Match } from "effect";
import {
  hasCondition,
  type StrengthAndDexteritySaveFailingCondition,
  strengthAndDexteritySaveFailingConditions,
} from "@dnd/shared-algebras/conditions-algebra";
import type { Condition, ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { CreatureType } from "@dnd/shared/game-facts";
import type { Ability } from "@dnd/surface/surface/types";
import type { CombatantId } from "../identity.ts";
import type {
  BattleActiveEffect,
  BattleCreatureState,
  BattleExecutableSpellInvocation,
  BattleSavingThrowAutomaticFailureProjection,
  BattleSavingThrowBonusProjection,
  BattleSavingThrowRollModeProjection,
  BattleSpellTargetListRelationshipFact,
  BattleState,
  BattleStrengthOrDexteritySavingThrowChoices,
  SpellSavingThrowRollModeRule,
} from "../battle-state-execution.ts";
import type { RuntimeSpellProcedureExecution } from "../character-execution.ts";
import { nonEmptyArrayProperty } from "../optional-property.ts";
import { passiveSavingThrowRollModeDisposition } from "../unit-feature-execution-constants.ts";
import { characterUnitProcedureExecutionsOfKind } from "../character-execution-queries.ts";
import { activeOngoingFeatureSavingThrowRollModes } from "./creature-state-queries.ts";
import { hasDodgeBenefit } from "./dodge-benefit.ts";
import {
  activeCreatureSizeChangeEffect,
  creatureSizeChangeStrengthRollMode,
} from "./creature-size-change-effects.ts";
import { linkedDefenseResistanceDamageShareSavingThrowFlatBonusProjectionsForTarget } from "./linked-defense-damage-share.ts";
import { boundSaveGatedTurnConstraintBundleEffect } from "./spell-modifier-binding.ts";
import { abilityIsCursed } from "./spell-curse.ts";
import { spellTargetHasNonSpatialPrerequisites } from "./spell-target-prerequisites.ts";
import { spellTargetIsHostileToCaster } from "./roll-trigger-relationship-facts.ts";
import { battleCreatureType } from "./domain-helpers.ts";
import { uniqueSavingThrowRollModeProjections } from "./saving-throw-roll-mode-projections.ts";
import { mechanicalD20TestRollMode } from "../d20-test-circumstance.ts";
import { combatantIsBloodied } from "./hit-point-maximum.ts";
import { d20RollModifierTerms } from "./d20-roll-modifier-terms.ts";
import { emanationAuraSavingThrowTerms } from "./emanation-aura.ts";
import {
  emanationAuraGrantsD20RollAdvantage,
  emanationAuraGrantsSavingThrowAdvantage,
} from "./emanation-aura-membership.ts";
import { wornItemSavingThrowTerms } from "./worn-items.ts";
import type { AttackRollMode } from "@dnd/shared-algebras/runtime-hole-algebra";
import type { BattleActiveEffectSource } from "../active-effect/source.ts";
import { creatureRetainedSpellProcedureExecution } from "../creature-spell-procedure.ts";
import { combatantStatBlockSavingThrowRollModes } from "./druid-wild-shape.ts";
import { combatantIsInLight } from "./light-exposure.ts";
import type { BattleMagicalEffectSource } from "./magic-suppression-magical-effect-interdiction.ts";

/** Where a saving throw's Advantage or Disadvantage comes from. */
export const SAVING_THROW_ROLL_MODE_SOURCES = [
  "dodgingTarget",
  "targetCondition",
  "passiveFeature",
  "ongoingFeature",
  "statBlockTrait",
  "activeEffect",
  "abilityD20TestEffect",
  "countedConditionEffect",
  "sizeChangeEffect",
  "spellCurse",
  "conditionAvoidanceEffect",
  "spellSaveRule",
  "procedureRule",
  "emanationAura",
] as const;
export type SavingThrowRollModeSource =
  (typeof SAVING_THROW_ROLL_MODE_SOURCES)[number];

/** Where a saving throw's bonus or penalty comes from. */
export const SAVING_THROW_BONUS_SOURCES = [
  "rollModifierEffect",
  "exhaustion",
  "linkedDefense",
  "turnConstraint",
  "cover",
  "emanationAura",
  "wornItem",
] as const;
export type SavingThrowBonusSource =
  (typeof SAVING_THROW_BONUS_SOURCES)[number];

export type SavingThrowContribution =
  | {
      readonly role: "rollMode";
      readonly source: SavingThrowRollModeSource;
      readonly mode: "advantage" | "disadvantage";
    }
  | {
      readonly role: "bonus";
      readonly source: SavingThrowBonusSource;
      readonly bonus: BattleSavingThrowBonusProjection;
    }
  | {
      readonly role: "automaticFailure";
      readonly source: "targetCondition";
      readonly condition: StrengthAndDexteritySaveFailingCondition;
    }
  | {
      readonly role: "automaticFailure";
      readonly source: "spellSaveRule";
      readonly creatureType: CreatureType;
    }
  | {
      readonly role: "automaticSuccess";
      readonly source: "procedureRule" | "statBlockTrait";
    };

/** A spell whose own text gives some targets Advantage or Disadvantage. */
export type SpellSaveRollModeRuleContext = {
  readonly actorId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedureExecution,
      { readonly procedure: "saveGatedCondition" | "saveGatedDamage" }
    >
  >;
  readonly relationshipFacts: readonly BattleSpellTargetListRelationshipFact[];
};

/**
 * Sources that only the save's own procedure knows: Heightened Spell's
 * Disadvantage, a size or damage trigger's Advantage, the cover the table
 * ruled for a target, and the targets Careful Spell or a caster feature such as
 * Sculpt Spells protects, which automatically succeed.
 */
export type SavingThrowProcedureSources = {
  readonly rollModes: readonly BattleSavingThrowRollModeProjection[];
  readonly automaticSuccessTargetIds: readonly CombatantId[];
  readonly bonuses: readonly Extract<
    BattleSavingThrowBonusProjection,
    { readonly kind: "cover" }
  >[];
};

/**
 * What a saving throw is made against, for the rules that name it. An active
 * effect several kinds of procedure can leave is as magical as the procedure
 * that left it, which the collector looks up.
 */
export type SavingThrowAgainst =
  | BattleMagicalEffectSource
  | { readonly kind: "nonmagicalEffect" }
  | {
      readonly kind: "activeEffect";
      readonly effect: Pick<
        BattleActiveEffectSource,
        "sourceCombatantId" | "sourceProcedureRef"
      > & { readonly magical?: true };
    };

/** A saving throw no rule labels magical: a weapon, a trait, damage taken. */
export const AGAINST_NONMAGICAL_EFFECT = {
  kind: "nonmagicalEffect",
} as const satisfies SavingThrowAgainst;

export type SavingThrowContext = {
  readonly ability: Ability;
  readonly against: SavingThrowAgainst;
  /** The conditions this save avoids or ends, when it names any. */
  readonly avoidsConditions?: ReadonlyNonEmptyArray<Condition>;
  readonly spellSaveRollModeRule?: SpellSaveRollModeRuleContext;
  readonly procedureSources?: SavingThrowProcedureSources;
};

export type SavingThrowTargetModifiers = {
  readonly targetRollModes: readonly BattleSavingThrowRollModeProjection[];
  readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
  readonly targetAutomaticFailures: readonly BattleSavingThrowAutomaticFailureProjection[];
  /** The targets that succeed without rolling, where nothing else counts. */
  readonly targetAutomaticSuccesses?: ReadonlyNonEmptyArray<CombatantId>;
};

type RollModeContribution = Extract<
  SavingThrowContribution,
  { readonly role: "rollMode" }
>;

// A "normal" source counts as both an Advantage and a Disadvantage, so it
// cancels any other source of either.
function rollModeContributions(
  source: SavingThrowRollModeSource,
  mode: BattleSavingThrowRollModeProjection["rollMode"],
): readonly RollModeContribution[] {
  return Match.value(mode).pipe(
    Match.when("advantage", () => [
      { role: "rollMode" as const, source, mode: "advantage" as const },
    ]),
    Match.when("disadvantage", () => [
      { role: "rollMode" as const, source, mode: "disadvantage" as const },
    ]),
    Match.when("normal", () => [
      { role: "rollMode" as const, source, mode: "advantage" as const },
      { role: "rollMode" as const, source, mode: "disadvantage" as const },
    ]),
    Match.exhaustive,
  );
}

function dodgeContributions(
  state: BattleState,
  target: BattleCreatureState,
  ability: Ability,
): readonly RollModeContribution[] {
  return ability === "dex" && hasDodgeBenefit(state, target)
    ? rollModeContributions("dodgingTarget", "advantage")
    : [];
}

function targetConditionContributions(
  state: BattleState,
  target: BattleCreatureState,
  ability: Ability,
): readonly RollModeContribution[] {
  return ability === "dex" &&
    hasCondition(combatantConditions(state, target), "restrained")
    ? rollModeContributions("targetCondition", "disadvantage")
    : [];
}

function automaticFailureContributions(
  state: BattleState,
  target: BattleCreatureState,
  ability: Ability,
): readonly SavingThrowContribution[] {
  return ability === "str" || ability === "dex"
    ? strengthAndDexteritySaveFailingConditions(
        combatantConditions(state, target),
      ).map((condition) => ({
        role: "automaticFailure" as const,
        source: "targetCondition" as const,
        condition,
      }))
    : [];
}

function passiveFeatureContributions(
  state: BattleState,
  target: BattleCreatureState,
  ability: Ability,
  avoidsConditions: readonly Condition[],
): readonly RollModeContribution[] {
  if (target.origin.kind !== "character") return [];
  const targetIncapacitated = incapacitatedOrDead(
    target,
    combatantConditions(state, target),
  );
  const execution = characterUnitProcedureExecutionsOfKind(
    target.origin.execution,
    "passiveSavingThrowRollMode",
  ).find(
    ({ savingThrow }) =>
      passiveSavingThrowRollModeDisposition(
        savingThrow,
        ability,
        avoidsConditions,
        targetIncapacitated,
      ) === "projected",
  );
  return execution === undefined
    ? []
    : rollModeContributions("passiveFeature", execution.savingThrow.mode);
}

// An active ongoing feature's roll mode on the target's saves with the ability
// (Rage: "Advantage on ... Strength saving throws").
function ongoingFeatureContributions(
  state: BattleState,
  target: BattleCreatureState,
  ability: Ability,
): readonly RollModeContribution[] {
  return activeOngoingFeatureSavingThrowRollModes(state, target).flatMap(
    (rollMode) =>
      rollMode.ability === ability
        ? rollModeContributions("ongoingFeature", rollMode.mode)
        : [],
  );
}

function savingThrowIsAgainstMagicalEffect(
  state: BattleState,
  against: SavingThrowAgainst,
): boolean {
  return Match.value(against).pipe(
    Match.discriminatorsExhaustive("kind")({
      spell: () => true,
      magicItem: () => true,
      otherMagicalEffect: () => true,
      nonmagicalEffect: () => false,
      activeEffect: ({ effect }) => {
        if (effect.magical === true) return true;
        const source = state.combatants.get(effect.sourceCombatantId);
        return (
          source !== undefined &&
          creatureRetainedSpellProcedureExecution(
            source,
            effect.sourceProcedureRef,
          ) !== undefined
        );
      },
    }),
  );
}

// Magic Resistance, Bloodied Frenzy or Sunlight Weakness, on the creature's own
// Stat Block or its Wild Shape form's.
function statBlockTraitContributions(
  state: BattleState,
  target: BattleCreatureState,
  against: SavingThrowAgainst,
): readonly RollModeContribution[] {
  return combatantStatBlockSavingThrowRollModes(state, target).flatMap(
    (rollMode) =>
      Match.value(rollMode).pipe(
        Match.when({ predicate: "againstSpellOrOtherMagicalEffect" }, () =>
          savingThrowIsAgainstMagicalEffect(state, against),
        ),
        Match.when({ predicate: "whileBloodied" }, () =>
          combatantIsBloodied(target),
        ),
        Match.when({ predicate: "whileInLight" }, ({ light }) =>
          combatantIsInLight(target, light),
        ),
        Match.exhaustive,
      )
        ? rollModeContributions("statBlockTrait", rollMode.mode)
        : [],
  );
}

type EffectRollModeSource = (
  effect: BattleActiveEffect,
  ability: Ability,
  avoidsConditions: readonly Condition[],
) => readonly RollModeContribution[];

const savingThrowRollModeEffect: EffectRollModeSource = (effect, ability) =>
  effect.kind === "savingThrowRollMode" && effect.ability === ability
    ? rollModeContributions("activeEffect", effect.mode)
    : [];

const abilityD20TestRollModeEffect: EffectRollModeSource = (effect, ability) =>
  effect.kind === "abilityD20TestRollModeEndTurnSave" &&
  effect.ability === ability
    ? rollModeContributions("abilityD20TestEffect", effect.mode)
    : [];

const countedConditionEffect: EffectRollModeSource = (effect, ability) =>
  effect.kind === "condition" &&
  effect.end.kind === "countedEndTurnSave" &&
  effect.end.savingThrowDisadvantageAbility === ability
    ? rollModeContributions("countedConditionEffect", "disadvantage")
    : [];

const conditionAvoidanceEffect: EffectRollModeSource = (
  effect,
  _ability,
  avoidsConditions,
) =>
  effect.kind === "conditionSavingThrowRollMode" &&
  avoidsConditions.includes(effect.condition)
    ? rollModeContributions("conditionAvoidanceEffect", effect.mode)
    : [];

// Each effect kind that can change a saving throw's roll mode, and the saves
// it reaches.
const EFFECT_ROLL_MODE_SOURCES: readonly EffectRollModeSource[] = [
  savingThrowRollModeEffect,
  abilityD20TestRollModeEffect,
  countedConditionEffect,
  conditionAvoidanceEffect,
];

function activeEffectRollModeContributions(
  effect: BattleActiveEffect,
  ability: Ability,
  avoidsConditions: readonly Condition[],
): readonly RollModeContribution[] {
  return EFFECT_ROLL_MODE_SOURCES.flatMap((source) =>
    source(effect, ability, avoidsConditions),
  );
}

function sizeChangeContributions(
  target: BattleCreatureState,
  ability: Ability,
): readonly RollModeContribution[] {
  if (ability !== "str") return [];
  const effect = activeCreatureSizeChangeEffect(target);
  return effect === null
    ? []
    : rollModeContributions(
        "sizeChangeEffect",
        creatureSizeChangeStrengthRollMode(effect),
      );
}

// A curse on the ability gives Disadvantage on its saves (Bestow Curse).
function spellCurseContributions(
  target: BattleCreatureState,
  ability: Ability,
): readonly RollModeContribution[] {
  return abilityIsCursed(target, ability)
    ? rollModeContributions("spellCurse", "disadvantage")
    : [];
}

function spellSaveRuleContributions(
  state: BattleState,
  target: BattleCreatureState,
  rule: SpellSaveRollModeRuleContext | undefined,
): readonly SavingThrowContribution[] {
  const saveRollModeRule = rule?.invocation.saveRollModeRule;
  if (
    rule === undefined ||
    saveRollModeRule === undefined ||
    saveRollModeRule === null
  ) {
    return [];
  }
  const { actorId, invocation, relationshipFacts } = rule;
  const applies = Match.value(saveRollModeRule).pipe(
    Match.when({ kind: "hostileTarget" }, () =>
      spellTargetIsHostileToCaster(
        relationshipFacts,
        actorId,
        target.combatantId,
        invocation,
      ),
    ),
    Match.when(
      { kind: "creatureType" },
      ({ creatureType }) => battleCreatureType(target) === creatureType,
    ),
    Match.exhaustive,
  );
  return applies &&
    spellTargetHasNonSpatialPrerequisites(
      state,
      actorId,
      target.combatantId,
      invocation,
    )
    ? spellSaveRuleModeContributions(saveRollModeRule)
    : [];
}

function spellSaveRuleModeContributions(
  saveRollModeRule: SpellSavingThrowRollModeRule,
): readonly SavingThrowContribution[] {
  return saveRollModeRule.mode === "automaticFailure"
    ? [
        {
          role: "automaticFailure",
          source: "spellSaveRule",
          creatureType: saveRollModeRule.creatureType,
        },
      ]
    : rollModeContributions("spellSaveRule", saveRollModeRule.mode);
}

function procedureRollModeContributions(
  target: BattleCreatureState,
  procedureSources: SavingThrowProcedureSources | undefined,
): readonly RollModeContribution[] {
  return (procedureSources?.rollModes ?? [])
    .filter((projection) => projection.targetId === target.combatantId)
    .flatMap((projection) =>
      rollModeContributions("procedureRule", projection.rollMode),
    );
}

function turnConstraintBonusContributions(
  state: BattleState,
  target: BattleCreatureState,
  ability: Ability,
): readonly SavingThrowContribution[] {
  if (ability !== "dex") return [];
  const effect = target.activeEffects.flatMap((candidate) => {
    if (candidate.kind !== "saveGatedTurnConstraintBundle") return [];
    const boundEffect = boundSaveGatedTurnConstraintBundleEffect(
      state,
      candidate,
    );
    return boundEffect === undefined ? [] : [boundEffect];
  })[0];
  return effect === undefined
    ? []
    : [
        {
          role: "bonus",
          source: "turnConstraint",
          bonus: {
            kind: "effect",
            targetId: target.combatantId,
            sourceCombatantId: effect.sourceCombatantId,
            sourceProcedureRef: effect.sourceProcedureRef,
            bonus: effect.constraints.dexteritySavingThrowDelta,
          },
        },
      ];
}

function targetBonusContributions(
  target: BattleCreatureState,
  context: SavingThrowContext,
): readonly SavingThrowContribution[] {
  return [
    // Bless's d4, Bane's d4 and the like, which the table rolls, and the
    // target's Exhaustion.
    ...d20RollModifierTerms(target, { kind: "saving_throw" }).map(
      (term): SavingThrowContribution => ({
        role: "bonus",
        source: term.source,
        bonus: { kind: "rollModifier", targetId: target.combatantId, ...term },
      }),
    ),
    ...linkedDefenseResistanceDamageShareSavingThrowFlatBonusProjectionsForTarget(
      target,
    ).map(
      (bonus): SavingThrowContribution => ({
        role: "bonus",
        source: "linkedDefense",
        bonus,
      }),
    ),
    ...(context.procedureSources?.bonuses ?? [])
      .filter((bonus) => bonus.targetId === target.combatantId)
      .map(
        (bonus): SavingThrowContribution => ({
          role: "bonus",
          source: "cover",
          bonus,
        }),
      ),
  ];
}

// The sources the target and the save's own procedure carry. The target's
// conditions read the battle, for the auras that make it immune to some.
function targetCarriedContributions(
  state: BattleState,
  target: BattleCreatureState,
  context: SavingThrowContext,
): readonly SavingThrowContribution[] {
  const { ability, avoidsConditions = [] } = context;
  return [
    ...targetConditionContributions(state, target, ability),
    ...automaticFailureContributions(state, target, ability),
    ...passiveFeatureContributions(state, target, ability, avoidsConditions),
    ...ongoingFeatureContributions(state, target, ability),
    ...statBlockTraitContributions(state, target, context.against),
    ...target.activeEffects.flatMap((effect) =>
      activeEffectRollModeContributions(effect, ability, avoidsConditions),
    ),
    ...sizeChangeContributions(target, ability),
    ...spellCurseContributions(target, ability),
    ...procedureRollModeContributions(target, context.procedureSources),
    ...targetBonusContributions(target, context),
  ];
}

// The bonus of an active Emanation aura the target is in (Aura of
// Protection), which reaches every saving throw.
function emanationAuraContributions(
  state: BattleState,
  target: BattleCreatureState,
): readonly SavingThrowContribution[] {
  return emanationAuraSavingThrowTerms(state, target).map((term) => ({
    role: "bonus",
    source: "emanationAura",
    bonus: { kind: "rollModifier", targetId: target.combatantId, ...term },
  }));
}

// The bonus of a magic item the target wears (Ring of Protection), which
// reaches every saving throw.
function wornItemContributions(
  state: BattleState,
  target: BattleCreatureState,
): readonly SavingThrowContribution[] {
  return wornItemSavingThrowTerms(state, target).map((term) => ({
    role: "bonus",
    source: "wornItem",
    bonus: { kind: "rollModifier", targetId: target.combatantId, ...term },
  }));
}

// The Advantage an active aura the target benefits from gives this saving
// throw: every one it makes (Holy Aura, Aura of Authority), or those with one
// ability (Conjure Animals).
function emanationAuraRollModeContributions(
  state: BattleState,
  target: BattleCreatureState,
  ability: Ability,
): readonly RollModeContribution[] {
  return emanationAuraGrantsSavingThrowAdvantage(
    state,
    target.combatantId,
    ability,
  ) ||
    emanationAuraGrantsD20RollAdvantage(
      state,
      target.combatantId,
      "savingThrow",
    )
    ? rollModeContributions("emanationAura", "advantage")
    : [];
}

// What makes the target succeed on this save without rolling: the save's own
// procedure (Careful Spell, Sculpt Spells), or a trait of its Stat Block
// (Greater Magic Resistance).
function automaticSuccessContributions(
  state: BattleState,
  { combatantId, origin }: BattleCreatureState,
  { against, procedureSources }: SavingThrowContext,
): readonly SavingThrowContribution[] {
  if (procedureSources?.automaticSuccessTargetIds.includes(combatantId)) {
    return [{ role: "automaticSuccess", source: "procedureRule" }];
  }
  return origin.kind === "statBlock" &&
    origin.mechanics.automaticMagicDefense &&
    savingThrowIsAgainstMagicalEffect(state, against)
    ? [{ role: "automaticSuccess", source: "statBlockTrait" }]
    : [];
}

/**
 * Every source that reaches this target's saving throw, each named. An
 * automatic success stands alone: it leaves nothing to roll, and it holds even
 * where a condition would fail the save (ASSUMPTIONS.md A153).
 */
export function savingThrowContributions(
  state: BattleState,
  target: BattleCreatureState,
  context: SavingThrowContext,
): readonly SavingThrowContribution[] {
  const automaticSuccess = automaticSuccessContributions(
    state,
    target,
    context,
  );
  if (automaticSuccess.length > 0) return automaticSuccess;
  return [
    ...dodgeContributions(state, target, context.ability),
    ...targetCarriedContributions(state, target, context),
    ...spellSaveRuleContributions(state, target, context.spellSaveRollModeRule),
    ...turnConstraintBonusContributions(state, target, context.ability),
    ...emanationAuraContributions(state, target),
    ...wornItemContributions(state, target),
    ...emanationAuraRollModeContributions(state, target, context.ability),
  ];
}

/** The roll mode one target's contributions combine to, if any reaches it. */
export function savingThrowRollModeFromContributions(
  contributions: readonly SavingThrowContribution[],
): AttackRollMode | undefined {
  return mechanicalD20TestRollMode({
    advantage: contributions.some(
      (entry) => entry.role === "rollMode" && entry.mode === "advantage",
    ),
    disadvantage: contributions.some(
      (entry) => entry.role === "rollMode" && entry.mode === "disadvantage",
    ),
  });
}

/** The bonuses and penalties among one target's contributions. */
export function savingThrowBonusesFromContributions(
  contributions: readonly SavingThrowContribution[],
): readonly BattleSavingThrowBonusProjection[] {
  return contributions.flatMap((entry) =>
    entry.role === "bonus" ? [entry.bonus] : [],
  );
}

function targetsFor(
  state: BattleState,
  targetIds: "everyCombatant" | readonly CombatantId[],
): readonly BattleCreatureState[] {
  return targetIds === "everyCombatant"
    ? [...state.combatants.values()]
    : targetIds.flatMap((targetId) => {
        const target = state.combatants.get(targetId);
        return target === undefined ? [] : [target];
      });
}

/**
 * The roll mode, bonuses and automatic failure or success a saving throw hole
 * carries for each target, from the collector's contributions.
 */
export function savingThrowTargetModifiers(
  state: BattleState,
  context: SavingThrowContext,
  targetIds: "everyCombatant" | readonly CombatantId[],
): SavingThrowTargetModifiers {
  const contributions = targetsFor(state, targetIds).map((target) => ({
    targetId: target.combatantId,
    contributions: savingThrowContributions(state, target, context),
  }));
  return {
    targetRollModes: uniqueSavingThrowRollModeProjections(
      contributions.flatMap(({ targetId, contributions: entries }) =>
        entries.flatMap((entry) =>
          entry.role === "rollMode" ? [{ targetId, rollMode: entry.mode }] : [],
        ),
      ),
    ),
    targetBonuses: contributions.flatMap(({ contributions: entries }) =>
      savingThrowBonusesFromContributions(entries),
    ),
    targetAutomaticFailures: contributions.flatMap(
      ({ targetId, contributions: entries }) =>
        automaticFailureProjections(targetId, entries),
    ),
    ...nonEmptyArrayProperty(
      "targetAutomaticSuccesses",
      contributions.flatMap(({ targetId, contributions: entries }) =>
        entries.some(({ role }) => role === "automaticSuccess")
          ? [targetId]
          : [],
      ),
    ),
  };
}

// One entry per target that fails without rolling: its failing conditions,
// or else the creature type the spell's own rule names.
function automaticFailureProjections(
  targetId: CombatantId,
  entries: readonly SavingThrowContribution[],
): readonly BattleSavingThrowAutomaticFailureProjection[] {
  const failures = entries.flatMap((entry) =>
    entry.role === "automaticFailure" ? [entry] : [],
  );
  const [first, ...rest] = failures.flatMap((entry) =>
    entry.source === "targetCondition" ? [entry.condition] : [],
  );
  if (first !== undefined) {
    return [{ targetId, conditions: [first, ...rest] }];
  }
  return failures.flatMap((entry) =>
    entry.source === "spellSaveRule"
      ? [{ targetId, creatureType: entry.creatureType }]
      : [],
  );
}

/**
 * A turn-boundary save hole is also rebuilt without the battle state, only to
 * find the fill that stands for it. Then only the save's own procedure
 * sources are known, and its roll modes, bonuses and automatic failures
 * are not read.
 */
export function savingThrowTargetModifiersWhenStateKnown(
  state: BattleState | undefined,
  context: SavingThrowContext,
  targetIds: readonly CombatantId[],
): SavingThrowTargetModifiers {
  if (state !== undefined) {
    return savingThrowTargetModifiers(state, context, targetIds);
  }
  return {
    targetRollModes: uniqueSavingThrowRollModeProjections(
      (context.procedureSources?.rollModes ?? []).filter((projection) =>
        targetIds.includes(projection.targetId),
      ),
    ),
    targetBonuses: [],
    targetAutomaticFailures: [],
  };
}

/**
 * The Strength and Dexterity saving throws a Grapple or Shove target chooses
 * between, each with what reaches it.
 */
export function strengthOrDexteritySavingThrowChoices(
  state: BattleState,
  targetId: CombatantId,
  avoidsConditions?: ReadonlyNonEmptyArray<Condition>,
): BattleStrengthOrDexteritySavingThrowChoices {
  const context = {
    against: AGAINST_NONMAGICAL_EFFECT,
    ...(avoidsConditions === undefined ? {} : { avoidsConditions }),
  };
  return [
    {
      ability: "str",
      ...savingThrowTargetModifiers(state, { ability: "str", ...context }, [
        targetId,
      ]),
    },
    {
      ability: "dex",
      ...savingThrowTargetModifiers(state, { ability: "dex", ...context }, [
        targetId,
      ]),
    },
  ];
}
