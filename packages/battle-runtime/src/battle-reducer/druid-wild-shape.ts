// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.druid-wild-shape-known-form
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-creature-size-change
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.ongoing-feature-size-change
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.WILD_SHAPE_FORM_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CREATURE_SIZE_CHANGE_LIFECYCLE
import type { CombatantConditionsBattle } from "./combatant-conditions.ts";
import {
  abilityModifier,
  armorClass,
  statBlockArmorClassState,
  type ArmorClassBonusSource,
  type ArmorClassBaseSource,
  type ArmorClassState,
} from "@dnd/shared-algebras/armor-class-algebra";
import { abilityScoreToMod } from "@dnd/shared-algebras/ability-score-algebra";
import { elapsedTimeTicksFromHours } from "@dnd/shared-algebras/elapsed-time-algebra";
import { druidWildShapeDurationHoursForClassLevel } from "@dnd/shared/wild-shape";
import {
  Hp,
  SIZES,
  proficiencyBonusForCharacterLevel,
  type D6RollResult,
} from "@dnd/shared/types";
import {
  SKILLS,
  type Ability,
  type Size,
  type Skill,
} from "@dnd/surface/surface/types";
import * as Result from "effect/Result";
import { characterBattleLevel } from "../character-class-level.ts";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";

import {
  activeEffectsWithShapeShiftOwnerReplaced,
  activeEffectsWithoutShapeShiftOwner,
} from "../active-effect/lifecycle.ts";
import {
  applyStatBlockRechargeRolls,
  refreshStatBlockStartTurnExecution,
  type StatBlockExecutionState,
  type StatBlockExecutionAdmission,
} from "../stat-block-execution-state.ts";
import type { BattleStatBlockCombatantMechanics } from "../stat-block-combatant-execution-state.ts";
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
  CombatantId,
} from "../identity.ts";
import {
  combatantActiveDruidWildShape,
  combatantHasUnendedDruidWildShapeEffect,
} from "./creature-state-leaves.ts";
import {
  activeCreatureSizeChangeEffect,
  type SpellCreatureSizeChangeEffect,
} from "./creature-size-change-effects.ts";
import type {
  ActiveWildShapeEquipmentDisposition,
  WildShapeFormLimbObjectHandlingWitness,
} from "./wild-shape-equipment.ts";
import { wildShapeEquipmentDispositionWearsKind } from "./wild-shape-equipment.ts";
import { abilityScoreWithActiveFloors } from "./active-ability-score-floor.ts";
import {
  abilityScoreWithWornItemsInEffect,
  wornItemArmorClassBonusesInEffect,
} from "./worn-items.ts";
import type { ActiveDruidWildShape } from "./druid-wild-shape-types.ts";
import { SKILL_ABILITIES } from "../skill-abilities.ts";
import { activeOngoingFeatureSizeSetting } from "./creature-state-queries.ts";
import type { OngoingFeatureSizeSetting } from "../unit-feature-execution-constants.ts";
export type { ActiveDruidWildShape } from "./druid-wild-shape-types.ts";

const WILD_SHAPE_BEAST_ABILITY_SCORE_ABILITIES = [
  "str",
  "dex",
  "con",
] as const satisfies ReadonlyArray<Ability>;

export function druidWildShapeAvailableFormsIssueForProfile(
  forms: readonly BattleDruidWildShapeKnownFormRuntime[] | undefined,
  profile: BattleDruidWildShapeKnownFormSupportProfile,
): string | null;
export function druidWildShapeAvailableFormsIssueForProfile(
  forms: readonly BattleDruidWildShapeKnownFormRuntime[] | undefined,
): string | null {
  if (forms === undefined) {
    return "Druid Wild Shape battle initialization requires an available known-form subset.";
  }
  return null;
}

export function activeDruidWildShapeEffect(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState | undefined,
): Extract<BattleActiveEffect, { readonly kind: "druidWildShapeForm" }> | null {
  return activeDruidWildShape(state, combatant)?.effect ?? null;
}

export function combatantHasActiveDruidWildShape(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState | undefined,
): boolean {
  return activeDruidWildShapeEffect(state, combatant) !== null;
}

export function activeDruidWildShapeForm(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState | undefined,
): BattleDruidWildShapeKnownFormRuntime | null {
  return activeDruidWildShape(state, combatant)?.admission.statBlock ?? null;
}

export function activeDruidWildShape(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState | undefined,
): ActiveDruidWildShape | null {
  return combatantActiveDruidWildShape(state, combatant);
}

/** The combatant's size, with any size its active ongoing feature sets. */
export function combatantEffectiveSize(
  state: BattleState,
  combatant: BattleCreatureState,
): Size {
  return combatantSizeWithSizeSetting(
    state,
    combatant,
    activeOngoingFeatureSizeSetting(state, combatant),
  );
}

/**
 * The combatant's size with a given set size (ASSUMPTIONS.md A76): the set
 * size replaces the creature's own size, or its Wild Shape form's, and an
 * active spell's one-step size change then applies. A Wild Shape form ends a
 * species trait's ongoing feature (A77), so no species trait sets the size of
 * a creature in a form.
 */
export function combatantSizeWithSizeSetting(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
  sizeSetting: OngoingFeatureSizeSetting | null,
): Size {
  const form = activeDruidWildShapeForm(state, combatant);
  const baseSize =
    sizeSetting?.size ??
    (form === null ? combatant.size : literalStatBlockSize(form));
  const sizeChange = activeCreatureSizeChangeEffect(combatant);
  return sizeChange === null
    ? baseSize
    : shiftedCreatureSize(baseSize, sizeChange.direction);
}

function shiftedCreatureSize(
  baseSize: Size,
  direction: SpellCreatureSizeChangeEffect["direction"],
): Size {
  const index = SIZES.indexOf(baseSize);
  const nextIndex = direction === "increase" ? index + 1 : index - 1;
  return SIZES[Math.max(0, Math.min(SIZES.length - 1, nextIndex))] as Size;
}

export function combatantDruidWildShapeArmorClassState(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
): ArmorClassState | null {
  const active = activeDruidWildShape(state, combatant);
  if (active === null) return null;
  const formArmorClassState = {
    ...statBlockArmorClassState(
      literalStatBlockArmorClass(active.admission.statBlock),
    ),
    abilityModifiers: statBlockAbilityModifiers(active.admission.statBlock),
  };
  if (combatant.origin.kind !== "character") return formArmorClassState;
  const armorWorn = wildShapeEquipmentDispositionWearsKind(
    active.effect.equipmentDisposition,
    "armor",
  );
  const shieldWorn = wildShapeEquipmentDispositionWearsKind(
    active.effect.equipmentDisposition,
    "shield",
  );
  return {
    ...formArmorClassState,
    base: wildShapeEffectiveArmorClassBase({
      characterArmorClass: combatant.armorClass,
      formArmorClass: formArmorClassState,
      armorWorn,
    }),
    bonuses: [
      ...wildShapeEffectiveArmorClassBonuses({
        characterArmorClass: combatant.armorClass,
        armorWorn,
        shieldWorn,
      }),
      ...wornItemArmorClassBonusesInEffect(state, combatant),
    ],
    armorTraining: combatant.armorClass.armorTraining,
    leftHandUse: shieldWorn ? combatant.armorClass.leftHandUse : "free",
    rightHandUse: shieldWorn ? combatant.armorClass.rightHandUse : "free",
  };
}

function wildShapeEffectiveArmorClassBase(input: {
  readonly characterArmorClass: ArmorClassState;
  readonly formArmorClass: ArmorClassState;
  readonly armorWorn: boolean;
}): ArmorClassBaseSource {
  return input.armorWorn && input.characterArmorClass.base.kind === "armor"
    ? input.characterArmorClass.base
    : input.formArmorClass.base;
}

function wildShapeEffectiveArmorClassBonuses(input: {
  readonly characterArmorClass: ArmorClassState;
  readonly armorWorn: boolean;
  readonly shieldWorn: boolean;
}): readonly ArmorClassBonusSource[] {
  return input.characterArmorClass.bonuses.filter((bonus) => {
    if (bonus.kind === "shield") return input.shieldWorn;
    if (bonus.kind === "wearing_armor") return input.armorWorn;
    return false;
  });
}

export function combatantD20ProficiencyBonus(
  combatant: BattleCreatureState,
): number {
  if (combatant.origin.kind === "statBlock") return 2;
  return Number(
    proficiencyBonusForCharacterLevel(
      characterBattleLevel(combatant.origin.classLevels),
    ),
  );
}

/**
 * The combatant's score in one ability: its Wild Shape form's Strength,
 * Dexterity or Constitution, or its own, with the magic items it wears and the
 * effects on it. SRD 5.2.1 classes.md "Wild Shape": "Worn equipment functions
 * as normal".
 */
export function combatantD20AbilityScore(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
  ability: Ability,
): number {
  return abilityScoreWithActiveFloors(
    combatant,
    ability,
    abilityScoreWithWornItemsInEffect(
      state,
      combatant,
      ability,
      currentFormAbilityScore(state, combatant, ability),
    ),
  );
}

/** The score of the combatant's form alone, with no item or effect on it. */
function currentFormAbilityScore(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
  ability: Ability,
): number {
  const activeForm = activeDruidWildShapeForm(state, combatant);
  return activeForm !== null && isWildShapeBeastAbilityScoreAbility(ability)
    ? activeForm.statBlock.abilityScores[ability]
    : trueFormD20AbilityScore(combatant, ability);
}

/**
 * What an item or effect that sets an ability score adds to a modifier printed
 * in a Stat Block, which was worked out from the score printed there.
 */
function printedModifierIncrease(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
  ability: Ability,
): number {
  return (
    combatantD20AbilityModifier(state, combatant, ability) -
    abilityScoreModifier(currentFormAbilityScore(state, combatant, ability))
  );
}

export function combatantD20AbilityModifier(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
  ability: Ability,
): number {
  return abilityScoreModifier(
    combatantD20AbilityScore(state, combatant, ability),
  );
}

export function combatantAbilityCheckModifier(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
  input: { readonly ability: Ability; readonly skill?: Skill },
): number {
  const ownModifier =
    combatantD20AbilityModifier(state, combatant, input.ability) +
    characterSkillProficiencyBonus(combatant, input.skill);
  const activeForm = activeDruidWildShapeForm(state, combatant);
  const beastSkillModifier =
    input.skill === undefined || activeForm === null
      ? undefined
      : statBlockSkillModifier(activeForm, input.skill);
  const printedModifier =
    combatant.origin.kind === "statBlock" && input.skill !== undefined
      ? combatant.origin.mechanics.skillModifiers.find(
          (modifier) => modifier.skill === input.skill,
        )?.modifier
      : undefined;
  return modifierWithPrintedModifiers(
    ownModifier,
    { beast: beastSkillModifier, statBlock: printedModifier },
    printedModifierIncrease(state, combatant, input.ability),
  );
}

export function combatantSkillModifier(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
  skill: Skill,
): number {
  return combatantAbilityCheckModifier(state, combatant, {
    ability: SKILL_ABILITIES[skill],
    skill,
  });
}

/**
 * The skills a combatant is proficient in, in canonical skill order. A
 * character's own proficiencies join an active Wild Shape form's ("you also
 * retain your skill and saving throw proficiencies ... in addition to gaining
 * the proficiencies of the creature"); a Stat Block's Skills entry "specifies
 * a monster's skill proficiencies".
 */
export function combatantSkillProficiencies(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
): readonly Skill[] {
  const activeForm = activeDruidWildShapeForm(state, combatant);
  const statBlockSkillModifiers =
    combatant.origin.kind === "statBlock"
      ? combatant.origin.mechanics.skillModifiers
      : (activeForm?.statBlock.skillModifiers ?? []);
  const characterSkills =
    combatant.origin.kind === "character"
      ? combatant.origin.d20Statistics.skillProficiencies
      : [];
  return SKILLS.filter(
    (skill) =>
      characterSkills.includes(skill) ||
      statBlockSkillModifiers.some((modifier) => modifier.skill === skill),
  );
}

export function combatantSavingThrowModifier(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
  ability: Ability,
): number {
  const ownModifier =
    combatantD20AbilityModifier(state, combatant, ability) +
    characterSavingThrowProficiencyBonus(combatant, ability);
  const activeForm = activeDruidWildShapeForm(state, combatant);
  const beastSavingThrowModifier =
    activeForm === null
      ? undefined
      : statBlockSavingThrowModifier(activeForm, ability);
  const printedModifier =
    combatant.origin.kind === "statBlock"
      ? combatant.origin.mechanics.savingThrowModifiers.find(
          (modifier) => modifier.ability === ability,
        )?.modifier
      : undefined;
  return modifierWithPrintedModifiers(
    ownModifier,
    { beast: beastSavingThrowModifier, statBlock: printedModifier },
    printedModifierIncrease(state, combatant, ability),
  );
}

// A Wild Shape form's printed modifier counts when it is higher than the
// character's own ("use the creature's modifier if it is higher"); a Stat
// Block's own printed modifier always counts.
function modifierWithPrintedModifiers(
  ownModifier: number,
  printed: {
    readonly beast: number | undefined;
    readonly statBlock: number | undefined;
  },
  increase: number,
): number {
  if (printed.beast !== undefined)
    return Math.max(ownModifier, printed.beast + increase);
  return printed.statBlock === undefined
    ? ownModifier
    : printed.statBlock + increase;
}

/** The saving throw Advantage the traits of its own or its form's Stat Block give. */
export function combatantStatBlockSavingThrowRollModes(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
): BattleStatBlockCombatantMechanics["savingThrowRollModes"] {
  return combatant.origin.kind === "statBlock"
    ? combatant.origin.mechanics.savingThrowRollModes
    : (activeDruidWildShapeForm(state, combatant)?.statBlock
        .savingThrowRollModes ?? []);
}

/** The attack roll modes the traits of its own or its form's Stat Block give. */
export function combatantStatBlockStateAttackRollModes(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
): BattleStatBlockCombatantMechanics["stateAttackRollModes"] {
  return combatant.origin.kind === "statBlock"
    ? combatant.origin.mechanics.stateAttackRollModes
    : (activeDruidWildShapeForm(state, combatant)?.statBlock
        .stateAttackRollModes ?? []);
}

/** The ability check roll modes its own or its form's Stat Block gives. */
export function combatantStatBlockAbilityCheckRollModes(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
): BattleStatBlockCombatantMechanics["abilityCheckRollModes"] {
  return combatant.origin.kind === "statBlock"
    ? combatant.origin.mechanics.abilityCheckRollModes
    : (activeDruidWildShapeForm(state, combatant)?.statBlock
        .abilityCheckRollModes ?? []);
}

/** The movement its own or its form's traits keep from provoking Opportunity Attacks. */
export function combatantStatBlockUnprovokingMovements(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
): BattleStatBlockCombatantMechanics["unprovokingMovements"] {
  return combatant.origin.kind === "statBlock"
    ? combatant.origin.mechanics.unprovokingMovements
    : (activeDruidWildShapeForm(state, combatant)?.statBlock
        .unprovokingMovements ?? []);
}

export function removeEndedDruidWildShapeEffects(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
): BattleCreatureState["activeEffects"] {
  if (combatantHasUnendedDruidWildShapeEffect(state, combatant)) {
    return combatant.activeEffects;
  }
  return combatant.activeEffects.filter(
    (effect) => effect.kind !== "druidWildShapeForm",
  );
}

export function assumeDruidWildShapeForm(input: {
  readonly state: BattleState;
  readonly actor: CharacterBattleCreatureState;
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly formAdmission: StatBlockExecutionAdmission<BattleDruidWildShapeKnownFormRuntime>;
  readonly formLimbs: WildShapeFormLimbObjectHandlingWitness;
  readonly equipmentDisposition: readonly ActiveWildShapeEquipmentDisposition[];
  readonly profile: BattleDruidWildShapeKnownFormSupportProfile;
}): BattleState {
  const durationTicks = elapsedTimeTicksFromHours(
    druidWildShapeDurationHoursForClassLevel(Number(input.profile.classLevel)),
  );
  if (Result.isFailure(durationTicks)) {
    throw new Error("Druid Wild Shape duration must use whole-hour ticks.");
  }
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: input.actor,
    effect: {
      kind: "druidWildShapeForm",
      sourceProcedureRef: input.procedureRef,
      sourceCombatantId: input.actor.combatantId,
      formScopeRef: input.formAdmission.execution.scopeRef,
      formLimbs: input.formLimbs,
      equipmentDisposition: input.equipmentDisposition,
      expiresAt: { kind: "duration", durationTicks: durationTicks.success },
    },
  });
  // A light reported for an earlier form says nothing about this one: the
  // table can't correct it while no trait names that light.
  const { inLights: _earlierFormLights, ...owner } = allocation.owner;
  const nextActor: CharacterBattleCreatureState = {
    ...owner,
    tempHp: Hp(
      Math.max(Number(input.actor.tempHp), Number(input.profile.classLevel)),
    ),
    activeEffects: activeEffectsWithShapeShiftOwnerReplaced(
      owner.activeEffects,
      allocation.effect,
    ),
  };
  return {
    ...input.state,
    combatants: new Map(input.state.combatants).set(
      input.actor.combatantId,
      nextActor,
    ),
  };
}

export function mapActiveDruidWildShapeExecution(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
  update: (execution: StatBlockExecutionState) => StatBlockExecutionState,
): BattleCreatureState {
  const active = activeDruidWildShape(state, combatant);
  if (active === null) return combatant;
  if (combatant.origin.kind !== "character") return combatant;
  const admissions = combatant.origin.druidWildShapeAvailableForms;
  if (admissions === undefined) return combatant;
  return {
    ...combatant,
    origin: {
      ...combatant.origin,
      druidWildShapeAvailableForms: admissions.map((admission) =>
        admission === active.admission
          ? { ...admission, execution: update(admission.execution) }
          : admission,
      ),
    },
  };
}

export function applyActiveDruidWildShapeRechargeRolls(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
  rolls: readonly {
    readonly target: BattleResourcePoolExecutionRef;
    readonly roll: D6RollResult;
  }[],
): BattleCreatureState {
  return mapActiveDruidWildShapeExecution(state, combatant, (execution) =>
    applyStatBlockRechargeRolls(execution, rolls),
  );
}

export function refreshActiveDruidWildShapeStartTurnExecution(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
): BattleCreatureState {
  return mapActiveDruidWildShapeExecution(
    state,
    combatant,
    refreshStatBlockStartTurnExecution,
  );
}

export function dismissDruidWildShapeForm(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
}): BattleState {
  return revertDruidWildShapeForm(input);
}

export function revertDruidWildShapeForm(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
}): BattleState {
  const actor = input.state.combatants.get(input.actorId);
  if (actor === undefined) return input.state;
  return {
    ...input.state,
    combatants: new Map(input.state.combatants).set(input.actorId, {
      ...actor,
      activeEffects: activeEffectsWithoutShapeShiftOwner(actor.activeEffects),
    }),
  };
}

function literalStatBlockArmorClass(
  form: BattleDruidWildShapeKnownFormRuntime,
): number {
  return Number(armorClass(form.statBlock.ac.value));
}

function literalStatBlockSize(
  form: BattleDruidWildShapeKnownFormRuntime,
): Size {
  return form.statBlock.size;
}

function statBlockAbilityModifiers(
  form: BattleDruidWildShapeKnownFormRuntime,
): ArmorClassState["abilityModifiers"] {
  const scores = form.statBlock.abilityScores;
  return {
    str: abilityModifier(abilityScoreToMod(scores.str)),
    dex: abilityModifier(abilityScoreToMod(scores.dex)),
    con: abilityModifier(abilityScoreToMod(scores.con)),
    int: abilityModifier(abilityScoreToMod(scores.int)),
    wis: abilityModifier(abilityScoreToMod(scores.wis)),
    cha: abilityModifier(abilityScoreToMod(scores.cha)),
  };
}

function trueFormD20AbilityScore(
  combatant: BattleCreatureState,
  ability: Ability,
): number {
  return combatant.origin.kind === "statBlock"
    ? combatant.origin.mechanics.abilityScores[ability]
    : combatant.origin.d20Statistics.abilityScores[ability];
}

function isWildShapeBeastAbilityScoreAbility(ability: Ability): boolean {
  return WILD_SHAPE_BEAST_ABILITY_SCORE_ABILITIES.some(
    (candidate) => candidate === ability,
  );
}

function abilityScoreModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

function characterSavingThrowProficiencyBonus(
  combatant: BattleCreatureState,
  ability: Ability,
): number {
  return combatant.origin.kind === "character" &&
    combatant.origin.d20Statistics.savingThrowProficiencies.includes(ability)
    ? combatantD20ProficiencyBonus(combatant)
    : 0;
}

function characterSkillProficiencyBonus(
  combatant: BattleCreatureState,
  skill: Skill | undefined,
): number {
  if (combatant.origin.kind !== "character" || skill === undefined) return 0;
  const proficiency = combatantD20ProficiencyBonus(combatant);
  const proficiencies = combatant.origin.d20Statistics;
  const trained = proficiencies.skillProficiencies.includes(skill)
    ? proficiency
    : 0;
  const expertise = proficiencies.skillExpertise.includes(skill)
    ? proficiency
    : 0;
  return trained + expertise;
}

function statBlockSavingThrowModifier(
  form: BattleDruidWildShapeKnownFormRuntime,
  ability: Ability,
): number | undefined {
  return form.statBlock.savingThrowModifiers?.find(
    (modifier) => modifier.ability === ability,
  )?.modifier;
}

function statBlockSkillModifier(
  form: BattleDruidWildShapeKnownFormRuntime,
  skill: Skill,
): number | undefined {
  return form.statBlock.skillModifiers?.find(
    (modifier) => modifier.skill === skill,
  )?.modifier;
}
