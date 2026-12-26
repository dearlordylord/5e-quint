// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.restoration-death-spell-session
import type { UnitCatalog } from "@dnd/character-creation-runtime";
import { Hp, spellSlotLevel, type SpellSlotLevel } from "@dnd/shared/types";
import type { ActivationPhase, UnitRecord } from "@dnd/surface/surface/types";
import { Result, Option } from "effect";

import {
  projectCharacterSheetSpellSource,
  type CharacterSheetSpellSource,
} from "./character-spell-projection.ts";

import {
  characterSheetCurrentHp,
  characterSheetHitPointMaximum,
  characterSheetHitPoints,
} from "./hit-points.ts";
import {
  characterSheetIssue,
  getRequiredUnit,
  type CharacterSheet,
  type SheetBuildHistory,
  type CharacterSheetCondition,
  type CharacterSheetSpellSlotSource,
  type CharacterSheetIssue,
} from "./sheet-types.ts";
import { spendCharacterSheetSpellSlot } from "./spell-slots.ts";

export const CHARACTER_SHEET_RESTORATION_DEATH_SPELL_SESSION_PROFILE_ID =
  "character-sheet.restoration-death-spell-session" as const;

const GREATER_RESTORATION_CONDITIONS = [
  "charmed",
  "petrified",
] as const satisfies ReadonlyArray<CharacterSheetCondition>;
const REINCARNATE_DEFERRED_MECHANICS = [
  "reincarnate_species_replacement_owner",
  "reincarnate_current_hit_points_owner",
  "dead_glossary_exhaustion_return_cleanup",
] as const;

export type CharacterSheetRestorationDeathMaterialComponentSpend = {
  readonly tag: "consumedMaterialComponent";
  readonly costGp: number;
  readonly consumed: true;
};

export type CharacterSheetCompletedTouchSpellCasting = {
  readonly tag: "completedTouchSpellCasting";
  readonly targetWithinTouch: true;
  readonly materialComponent: CharacterSheetRestorationDeathMaterialComponentSpend;
};

export type CharacterSheetGreaterRestorationCondition =
  (typeof GREATER_RESTORATION_CONDITIONS)[number];

export type CharacterSheetGreaterRestorationEffect = {
  readonly tag: "condition";
  readonly condition: CharacterSheetGreaterRestorationCondition;
};

export type CharacterSheetGreaterRestorationInput<
  History extends SheetBuildHistory = CharacterSheet["build"]["development"],
> = {
  readonly caster: CharacterSheet<History>;
  readonly target: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly spellId: UnitRecord["id"];
  readonly castLevel: SpellSlotLevel | undefined;
  readonly spellSlotSource?: CharacterSheetSpellSlotSource;
  readonly casting: CharacterSheetCompletedTouchSpellCasting;
  readonly effect: CharacterSheetGreaterRestorationEffect;
};

export type CharacterSheetRaiseDeadEligibility = {
  readonly deadForDays: number;
  readonly wasUndeadWhenDied: boolean;
  readonly hasIntegralBodyParts: boolean;
  readonly spiritConsent: "accepted" | "refused";
};

export type CharacterSheetReincarnateTargetRemains =
  | "deadHumanoid"
  | "pieceOfDeadHumanoid";

export type CharacterSheetReincarnateEligibility = {
  readonly deadForDays: number;
  readonly targetRemains: CharacterSheetReincarnateTargetRemains;
  readonly soulConsent: "accepted" | "refused";
};

export type CharacterSheetRaiseDeadInput<
  History extends SheetBuildHistory = CharacterSheet["build"]["development"],
> = {
  readonly caster: CharacterSheet<History>;
  readonly target: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly spellId: UnitRecord["id"];
  readonly castLevel: SpellSlotLevel | undefined;
  readonly spellSlotSource?: CharacterSheetSpellSlotSource;
  readonly casting: CharacterSheetCompletedTouchSpellCasting;
  readonly eligibility: CharacterSheetRaiseDeadEligibility;
};

export type CharacterSheetReincarnateInput<
  History extends SheetBuildHistory = CharacterSheet["build"]["development"],
> = {
  readonly caster: CharacterSheet<History>;
  readonly target: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly spellId: UnitRecord["id"];
  readonly castLevel?: SpellSlotLevel;
  readonly spellSlotSource?: CharacterSheetSpellSlotSource;
  readonly casting: CharacterSheetCompletedTouchSpellCasting;
  readonly eligibility: CharacterSheetReincarnateEligibility;
};

export type CharacterSheetRestorationDeathSpellResult<
  History extends SheetBuildHistory = CharacterSheet["build"]["development"],
> = {
  readonly caster: CharacterSheet<History>;
  readonly target: CharacterSheet<History>;
  readonly spellId: UnitRecord["id"];
  readonly castLevel: SpellSlotLevel;
  readonly deferredMechanics: readonly string[];
};

export type CharacterSheetReincarnateSpeciesReplacementContract = {
  readonly tag: "tableSessionSpeciesReplacement";
  readonly previousSpeciesUnitId: UnitRecord["id"];
  readonly speciesDetermination: "roll1d10OrGmPlayableSpeciesChoice";
  readonly speciesChoicesOwner: "table-session";
  readonly characterBuildSpeciesReplacementOwner: "deferred-character-creation-runtime";
  readonly previousSpeciesTraits: "lost";
  readonly newSpeciesTraits: "gained";
};

export type CharacterSheetReincarnateHitPointContract = {
  readonly tag: "tableSessionRevivalHitPoints";
  readonly currentHitPointOwner: "table-session";
  readonly characterSheetHitPointMutation: "deferred";
  readonly reason: "srdReincarnateDoesNotStateCurrentHitPoints";
};

export type CharacterSheetReincarnateResult<
  History extends SheetBuildHistory = CharacterSheet["build"]["development"],
> = {
  readonly caster: CharacterSheet<History>;
  readonly target: CharacterSheet<History>;
  readonly spellId: UnitRecord["id"];
  readonly castLevel: SpellSlotLevel;
  readonly targetRemains: CharacterSheetReincarnateTargetRemains;
  readonly speciesReplacement: CharacterSheetReincarnateSpeciesReplacementContract;
  readonly hitPoints: CharacterSheetReincarnateHitPointContract;
  readonly deferredMechanics: typeof REINCARNATE_DEFERRED_MECHANICS;
};

type DirectActivationPhase = Extract<
  ActivationPhase,
  { readonly kind: "direct" }
>;
type RemoveConditionEffect = {
  readonly kind: "remove_condition";
  readonly condition: unknown;
};
type RaiseDeadRevivalEffect = {
  readonly kind: "revive_dead_creature";
  readonly deathWindow: {
    readonly unit: "minute" | "day";
    readonly amount: number;
  };
  readonly hitPoints: number;
  readonly spiritConsent: "can_refuse";
  readonly excludedCreatureTypes: readonly ["undead"];
  readonly missingBodyParts: "not_restored";
  readonly returningOngoingEffects: {
    readonly conditions: "preserve_if_duration_ongoing";
    readonly magicalContagions: "preserve_if_duration_ongoing";
    readonly curses: "preserve_if_duration_ongoing";
    readonly exhaustion: {
      readonly kind: "reduce_by";
      readonly amount: number;
    };
    readonly attunement: "ends";
  };
};
type GreaterRestorationProfile = {
  readonly spell: CharacterSheetSpellSource;
  readonly minimumCastLevel: SpellSlotLevel;
  readonly materialCostGp: number;
  readonly conditions: readonly CharacterSheetGreaterRestorationCondition[];
};
type RaiseDeadProfile = {
  readonly spell: CharacterSheetSpellSource;
  readonly minimumCastLevel: SpellSlotLevel;
  readonly materialCostGp: number;
  readonly revive: RaiseDeadRevivalEffect;
};
type ReincarnateProfile = {
  readonly spell: CharacterSheetSpellSource;
  readonly minimumCastLevel: SpellSlotLevel;
  readonly materialCostGp: number;
  readonly deathWindowDays: number;
};

const REINCARNATE_DEATH_WINDOW_DAYS = 10;

export function castGreaterRestorationOnSheet<
  History extends SheetBuildHistory,
>(
  input: CharacterSheetGreaterRestorationInput<History>,
): Result.Result<
  CharacterSheetRestorationDeathSpellResult<History>,
  CharacterSheetIssue
> {
  const profile = greaterRestorationProfileForSpell(input);
  /* v8 ignore next -- @preserve -- A rejected profile is unsupported authored Greater Restoration data. */
  if (Result.isFailure(profile)) return Result.fail(profile.failure);
  const prepared = preparedRestorationDeathCasting(input, profile.success);
  /* v8 ignore next -- @preserve -- A rejected prepared cast is malformed Greater Restoration casting input. */
  if (Result.isFailure(prepared)) return Result.fail(prepared.failure);

  /* v8 ignore start -- @preserve -- Malformed Greater Restoration input: the requested condition is unsupported by the spell profile or absent from the target. */
  if (!profile.success.conditions.includes(input.effect.condition)) {
    return characterSheetIssue(
      "Greater Restoration condition removal requires a condition supported by the Spell Definition.",
    );
  }
  const sourceIsTarget = input.caster.characterId === input.target.characterId;
  const targetBase = sourceIsTarget ? prepared.success.caster : input.target;
  if (
    !targetBase.conditions.some(
      (condition) => condition === input.effect.condition,
    )
  ) {
    return characterSheetIssue(
      "Greater Restoration condition removal requires the selected condition on the target.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const restored = {
    ...targetBase,
    conditions: targetBase.conditions.filter(
      (condition) => condition !== input.effect.condition,
    ),
  };
  return Result.succeed({
    caster: sourceIsTarget ? restored : prepared.success.caster,
    target: restored,
    spellId: profile.success.spell.unitId,
    castLevel: prepared.success.castLevel,
    deferredMechanics: [],
  });
}

export function castRaiseDeadOnSheet<History extends SheetBuildHistory>(
  input: CharacterSheetRaiseDeadInput<History>,
): Result.Result<
  CharacterSheetRestorationDeathSpellResult<History>,
  CharacterSheetIssue
> {
  const profile = raiseDeadProfileForSpell(input);
  /* v8 ignore next -- @preserve -- A rejected profile is unsupported authored Raise Dead data. */
  if (Result.isFailure(profile)) return Result.fail(profile.failure);
  const prepared = preparedRestorationDeathCasting(input, profile.success);
  /* v8 ignore next -- @preserve -- A rejected prepared cast is malformed Raise Dead casting input. */
  if (Result.isFailure(prepared)) return Result.fail(prepared.failure);

  const eligibilityIssue = raiseDeadEligibilityIssue({
    eligibility: input.eligibility,
    revive: profile.success.revive,
  });
  /* v8 ignore next -- @preserve -- A non-null eligibility issue is malformed Raise Dead target evidence. */
  if (eligibilityIssue !== null) return characterSheetIssue(eligibilityIssue);
  /* v8 ignore start -- @preserve -- Malformed Raise Dead input: the narrowed target contract requires a dead zero-HP lifecycle. */
  if (
    input.target.hitPoints.tag !== "zero" ||
    input.target.hitPoints.lifecycle.tag !== "dead"
  ) {
    return characterSheetIssue("Raise Dead requires a dead target.");
  }
  /* v8 ignore stop -- @preserve */
  const hitPoints = revivedHitPoints(
    input,
    Hp(profile.success.revive.hitPoints),
  );
  if (Result.isFailure(hitPoints)) return Result.fail(hitPoints.failure);
  return Result.succeed({
    caster: prepared.success.caster,
    target: {
      ...input.target,
      hitPoints: hitPoints.success,
      conditions: input.target.conditions.filter(
        (condition) => condition !== "poisoned",
      ),
    },
    spellId: profile.success.spell.unitId,
    castLevel: prepared.success.castLevel,
    deferredMechanics: [
      "raise_dead_d20_test_penalty",
      "dead_glossary_exhaustion_return_cleanup",
    ],
  });
}

// "The creature returns to life with 1 Hit Point", which its Hit Point
// maximum must hold: a drain that took the maximum to 0 killed the creature,
// and its maximum stays 0 until something restores it.
function revivedHitPoints<History extends SheetBuildHistory>(
  input: CharacterSheetRaiseDeadInput<History>,
  currentHp: Hp,
): Result.Result<CharacterSheet["hitPoints"], CharacterSheetIssue> {
  const maximum = characterSheetHitPointMaximum({
    sheet: input.target,
    unitLibrary: input.unitLibrary,
  });
  /* v8 ignore next -- @preserve -- Malformed sheet/catalog correlation: the dead target's build must still yield its maximum. */
  if (Result.isFailure(maximum)) return Result.fail(maximum.failure);
  if (currentHp > maximum.success) {
    return characterSheetIssue(
      "Raise Dead can't revive a creature whose Hit Point maximum is below the Hit Points it returns with.",
    );
  }
  return characterSheetHitPoints({
    currentHp,
    tempHp: input.target.hitPoints.tempHp,
  });
}

export function castReincarnateOnSheet<History extends SheetBuildHistory>(
  input: CharacterSheetReincarnateInput<History>,
): Result.Result<
  CharacterSheetReincarnateResult<History>,
  CharacterSheetIssue
> {
  const profile = reincarnateProfileForSpell(input);
  /* v8 ignore next -- @preserve -- A rejected profile is unsupported authored Reincarnate data. */
  if (Result.isFailure(profile)) return Result.fail(profile.failure);
  if (!hasPreparedSpellAccess(input.caster, profile.success.spell.unitId)) {
    return characterSheetIssue(
      "Reincarnate requires prepared class Spell Access.",
    );
  }
  const prepared = preparedRestorationDeathCasting(input, profile.success);
  /* v8 ignore next -- @preserve -- A rejected prepared cast is malformed Reincarnate casting input. */
  if (Result.isFailure(prepared)) return Result.fail(prepared.failure);

  const eligibilityIssue = reincarnateEligibilityIssue({
    eligibility: input.eligibility,
    deathWindowDays: profile.success.deathWindowDays,
  });
  /* v8 ignore next -- @preserve -- A non-null eligibility issue is malformed Reincarnate target evidence. */
  if (eligibilityIssue !== null) return characterSheetIssue(eligibilityIssue);
  /* v8 ignore start -- @preserve -- Malformed Reincarnate input: the narrowed target contract requires a dead zero-HP lifecycle. */
  if (
    input.target.hitPoints.tag !== "zero" ||
    input.target.hitPoints.lifecycle.tag !== "dead"
  ) {
    return characterSheetIssue("Reincarnate requires a dead target.");
  }
  /* v8 ignore stop -- @preserve */

  return Result.succeed({
    caster: prepared.success.caster,
    // The new body starts with its normal Hit Point maximum: a drain on the
    // old body doesn't follow the soul (owner ruling, ASSUMPTIONS.md A104).
    target: { ...input.target, hitPointMaximumReduction: Hp(0) },
    spellId: profile.success.spell.unitId,
    castLevel: prepared.success.castLevel,
    targetRemains: input.eligibility.targetRemains,
    speciesReplacement: {
      tag: "tableSessionSpeciesReplacement",
      previousSpeciesUnitId: input.target.build.species,
      speciesDetermination: "roll1d10OrGmPlayableSpeciesChoice",
      speciesChoicesOwner: "table-session",
      characterBuildSpeciesReplacementOwner:
        "deferred-character-creation-runtime",
      previousSpeciesTraits: "lost",
      newSpeciesTraits: "gained",
    },
    hitPoints: {
      tag: "tableSessionRevivalHitPoints",
      currentHitPointOwner: "table-session",
      characterSheetHitPointMutation: "deferred",
      reason: "srdReincarnateDoesNotStateCurrentHitPoints",
    },
    deferredMechanics: REINCARNATE_DEFERRED_MECHANICS,
  });
}

function preparedRestorationDeathCasting<History extends SheetBuildHistory>(
  input:
    | CharacterSheetGreaterRestorationInput<History>
    | CharacterSheetRaiseDeadInput<History>
    | CharacterSheetReincarnateInput<History>,
  profile: {
    readonly minimumCastLevel: SpellSlotLevel;
    readonly materialCostGp: number;
  },
): Result.Result<
  {
    readonly caster: CharacterSheet<History>;
    readonly castLevel: SpellSlotLevel;
  },
  CharacterSheetIssue
> {
  const castLevel = input.castLevel ?? profile.minimumCastLevel;
  const caster = prepareRestorationDeathCasting({
    caster: input.caster,
    castLevel,
    minimumCastLevel: profile.minimumCastLevel,
    spellSlotSource: input.spellSlotSource,
    casting: input.casting,
    materialCostGp: profile.materialCostGp,
  });
  /* v8 ignore start -- @preserve -- Malformed restoration/death cast input: the caster prerequisites or selected Spell Slot failed. */
  if (Result.isFailure(caster)) return Result.fail(caster.failure);
  /* v8 ignore stop -- @preserve */
  return Result.succeed({ caster: caster.success, castLevel });
}

function prepareRestorationDeathCasting<
  History extends SheetBuildHistory,
>(input: {
  readonly caster: CharacterSheet<History>;
  readonly castLevel: SpellSlotLevel;
  readonly minimumCastLevel: SpellSlotLevel;
  readonly spellSlotSource: CharacterSheetSpellSlotSource | undefined;
  readonly casting: CharacterSheetCompletedTouchSpellCasting;
  readonly materialCostGp: number;
}): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  /* v8 ignore start -- @preserve -- Malformed restoration/death cast input: the caster is not living or the selected slot is below the spell's base level. */
  if (characterSheetCurrentHp(input.caster) < Hp(1)) {
    return characterSheetIssue(
      "Restoration/death spell casting requires a living caster.",
    );
  }
  if (input.castLevel < input.minimumCastLevel) {
    return characterSheetIssue(
      "Restoration/death spell casting requires a spell slot at the spell's level or higher.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const materialIssue = materialComponentIssue({
    component: input.casting.materialComponent,
    requiredCostGp: input.materialCostGp,
  });
  /* v8 ignore next -- @preserve -- A non-null material issue is malformed restoration/death component evidence. */
  if (materialIssue !== null) return characterSheetIssue(materialIssue);
  return spendCharacterSheetSpellSlot({
    sheet: input.caster,
    spellLevel: input.castLevel,
    spellSlotSource: input.spellSlotSource,
  });
}

function materialComponentIssue(input: {
  readonly component: CharacterSheetRestorationDeathMaterialComponentSpend;
  readonly requiredCostGp: number;
}): string | null {
  /* v8 ignore start -- @preserve -- Malformed restoration/death cast input: the material component is not consumed or is below the authored gold-piece minimum. */
  if (input.component.tag !== "consumedMaterialComponent") {
    return "Restoration/death spell casting requires a consumed material component.";
  }
  if (
    !Number.isInteger(input.component.costGp) ||
    input.component.costGp < input.requiredCostGp
  ) {
    return "Restoration/death spell casting requires the minimum consumed material component value.";
  }
  /* v8 ignore stop -- @preserve */
  return null;
}

function greaterRestorationProfileForSpell(input: {
  readonly unitLibrary: UnitCatalog;
  readonly spellId: UnitRecord["id"];
}): Result.Result<GreaterRestorationProfile, CharacterSheetIssue> {
  const spell = spellSource(input.unitLibrary, input.spellId);
  /* v8 ignore next -- @preserve -- Spell lookup failure is unsupported authored Greater Restoration catalog data. */
  if (Result.isFailure(spell)) return Result.fail(spell.failure);
  const shell = activationTouchMaterialShell(spell.success);
  /* v8 ignore next -- @preserve -- Shell rejection is unsupported authored Greater Restoration data. */
  if (Result.isFailure(shell)) return Result.fail(shell.failure);
  const phase = singleDirectCreaturePhase(spell.success);
  /* v8 ignore next -- @preserve -- Phase rejection is unsupported authored Greater Restoration data. */
  if (Result.isFailure(phase)) return Result.fail(phase.failure);
  /* v8 ignore next -- @preserve -- Unsupported authored Greater Restoration data: the admitted direct phase requires an explicit effect list. */
  const effects: readonly unknown[] = phase.success.effects ?? [];
  const conditionEffect = effects.find(isRemoveConditionEffect);
  /* v8 ignore start -- @preserve -- Unsupported authored spell shape: Greater Restoration lacks a supported direct remove-condition effect. */
  const conditions =
    conditionEffect === undefined
      ? []
      : supportedGreaterRestorationConditions(conditionEffect);
  if (conditions.length === 0) {
    return characterSheetIssue(
      "Greater Restoration requires a direct remove-condition Spell Definition profile.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return Result.succeed({
    spell: spell.success,
    minimumCastLevel: spellSlotLevel(spell.success.mechanics.level),
    materialCostGp: shell.success.materialCostGp,
    conditions,
  });
}

function raiseDeadProfileForSpell(input: {
  readonly unitLibrary: UnitCatalog;
  readonly spellId: UnitRecord["id"];
}): Result.Result<RaiseDeadProfile, CharacterSheetIssue> {
  const spell = spellSource(input.unitLibrary, input.spellId);
  /* v8 ignore next -- @preserve -- Spell lookup failure is unsupported authored Raise Dead catalog data. */
  if (Result.isFailure(spell)) return Result.fail(spell.failure);
  const shell = activationTouchMaterialShell(spell.success);
  /* v8 ignore next -- @preserve -- Shell rejection is unsupported authored Raise Dead data. */
  if (Result.isFailure(shell)) return Result.fail(shell.failure);
  const phase = singleDirectDeadCreaturePhase(spell.success);
  /* v8 ignore next -- @preserve -- Phase rejection is unsupported authored Raise Dead data. */
  if (Result.isFailure(phase)) return Result.fail(phase.failure);
  /* v8 ignore next -- @preserve -- Unsupported authored Raise Dead data: the admitted direct phase requires an explicit effect list. */
  const effects: readonly unknown[] = phase.success.effects ?? [];
  const revive = effects.find(isRaiseDeadRevivalEffect);
  /* v8 ignore start -- @preserve -- Unsupported authored spell shape: Raise Dead lacks its admitted direct revival effect. */
  if (
    revive === undefined ||
    revive.deathWindow.unit !== "day" ||
    revive.hitPoints !== 1 ||
    revive.spiritConsent !== "can_refuse" ||
    revive.missingBodyParts !== "not_restored"
  ) {
    return characterSheetIssue(
      "Raise Dead requires a direct dead-creature revival Spell Definition profile.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return Result.succeed({
    spell: spell.success,
    minimumCastLevel: spellSlotLevel(spell.success.mechanics.level),
    materialCostGp: shell.success.materialCostGp,
    revive,
  });
}

function reincarnateProfileForSpell(input: {
  readonly unitLibrary: UnitCatalog;
  readonly spellId: UnitRecord["id"];
}): Result.Result<ReincarnateProfile, CharacterSheetIssue> {
  const spell = spellSource(input.unitLibrary, input.spellId);
  /* v8 ignore next -- @preserve -- Spell lookup failure is unsupported authored Reincarnate catalog data. */
  if (Result.isFailure(spell)) return Result.fail(spell.failure);
  const shell = activationTouchMaterialShell(spell.success);
  /* v8 ignore next -- @preserve -- Shell rejection is unsupported authored Reincarnate data. */
  if (Result.isFailure(shell)) return Result.fail(shell.failure);
  const phase = singleDirectDeadHumanoidPhase(spell.success);
  /* v8 ignore next -- @preserve -- Phase rejection is unsupported authored Reincarnate data. */
  if (Result.isFailure(phase)) return Result.fail(phase.failure);
  /* v8 ignore next -- @preserve -- Unsupported authored Reincarnate data: the admitted direct phase requires an explicit effect list. */
  const effects: readonly unknown[] = phase.success.effects ?? [];
  /* v8 ignore start -- @preserve -- Unsupported authored spell shape: Reincarnate lacks its admitted deferred species-replacement effect. */
  if (
    effects.length !== 1 ||
    !isRecord(effects[0]) ||
    effects[0]["kind"] !== "none"
  ) {
    return characterSheetIssue(
      "Reincarnate requires a direct dead-Humanoid target profile with deferred species replacement.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return Result.succeed({
    spell: spell.success,
    minimumCastLevel: spellSlotLevel(spell.success.mechanics.level),
    materialCostGp: shell.success.materialCostGp,
    deathWindowDays: REINCARNATE_DEATH_WINDOW_DAYS,
  });
}

function spellSource(
  unitLibrary: UnitCatalog,
  spellId: UnitRecord["id"],
): Result.Result<CharacterSheetSpellSource, CharacterSheetIssue> {
  const unit = getRequiredUnit(unitLibrary, spellId);
  /* v8 ignore next -- @preserve -- A missing selected spell Unit is unsupported authored catalog input. */
  if (Result.isFailure(unit)) return Result.fail(unit.failure);
  /* v8 ignore start -- @preserve -- Unsupported authored reference: the selected restoration/death spell id resolves to a non-spell Unit. */
  const spell = projectCharacterSheetSpellSource(unit.success);
  if (Option.isNone(spell))
    return characterSheetIssue(
      "Restoration/death spell casting requires a Spell record.",
    );
  /* v8 ignore stop -- @preserve */
  return Result.succeed(spell.value);
}

function activationTouchMaterialShell(
  spell: CharacterSheetSpellSource,
): Result.Result<{ readonly materialCostGp: number }, CharacterSheetIssue> {
  const components = spell.mechanics.components;
  /* v8 ignore start -- @preserve -- Unsupported authored spell shape: restoration/death spells require the admitted leveled instantaneous touch shell and consumed material component. */
  if (
    spell.mechanics.family !== "activation" ||
    spell.mechanics.level < 1 ||
    spell.mechanics.range.kind !== "touch" ||
    spell.mechanics.duration.kind !== "instantaneous" ||
    components.material.kind !== "present" ||
    components.material.consumed !== true ||
    Option.isNone(components.material.costGp)
  ) {
    return characterSheetIssue(
      "Restoration/death spell casting requires a leveled instantaneous touch Spell Definition with a consumed material component.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return Result.succeed({
    materialCostGp: components.material.costGp.value,
  });
}

function singleDirectCreaturePhase(
  spell: CharacterSheetSpellSource,
): Result.Result<DirectActivationPhase, CharacterSheetIssue> {
  /* v8 ignore start -- @preserve -- Unsupported authored restoration data: admission requires activation mechanics with exactly one phase. */
  const phase =
    spell.mechanics.family === "activation" &&
    spell.mechanics.phases.length === 1
      ? spell.mechanics.phases[0]
      : undefined;
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Unsupported authored spell shape: restoration/death spells require one direct single-creature phase. */
  if (phase === undefined || phase.kind !== "direct") {
    return characterSheetIssue(
      "Restoration/death spell casting requires one direct phase.",
    );
  }
  const selection = directTargetSelection(phase);
  const targetKinds = arrayProperty(selection, "targetKinds");
  if (
    !isRecord(selection) ||
    selection["mode"] !== "one" ||
    targetKinds?.length !== 1 ||
    targetKinds[0] !== "creature"
  ) {
    return characterSheetIssue(
      "Restoration/death spell casting requires one creature target.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return Result.succeed(phase);
}

function singleDirectDeadCreaturePhase(
  spell: CharacterSheetSpellSource,
): Result.Result<DirectActivationPhase, CharacterSheetIssue> {
  const phase = singleDirectCreaturePhase(spell);
  /* v8 ignore next -- @preserve -- Base phase rejection is unsupported authored Raise Dead data. */
  if (Result.isFailure(phase)) return Result.fail(phase.failure);
  const stateFilter = arrayProperty(
    directTargetSelection(phase.success),
    "stateFilter",
  );
  /* v8 ignore start -- @preserve -- Unsupported authored Raise Dead shape: the direct target filter is not exactly dead creatures. */
  return stateFilter?.length === 1 && stateFilter[0] === "dead"
    ? Result.succeed(phase.success)
    : characterSheetIssue(
        "Raise Dead requires a direct dead-creature target profile.",
      );
  /* v8 ignore stop -- @preserve */
}

function singleDirectDeadHumanoidPhase(
  spell: CharacterSheetSpellSource,
): Result.Result<DirectActivationPhase, CharacterSheetIssue> {
  const phase = singleDirectCreaturePhase(spell);
  /* v8 ignore next -- @preserve -- Base phase rejection is unsupported authored Reincarnate data. */
  if (Result.isFailure(phase)) return Result.fail(phase.failure);
  const selection = directTargetSelection(phase.success);
  const stateFilter = arrayProperty(selection, "stateFilter");
  const typeFilter = arrayProperty(selection, "typeFilter");
  /* v8 ignore start -- @preserve -- Unsupported authored Reincarnate shape: the direct target filters are not exactly dead Humanoids. */
  return stateFilter?.length === 1 &&
    stateFilter[0] === "dead" &&
    typeFilter?.length === 1 &&
    typeFilter[0] === "humanoid"
    ? Result.succeed(phase.success)
    : characterSheetIssue(
        "Reincarnate requires a direct dead-Humanoid target profile.",
      );
  /* v8 ignore stop -- @preserve */
}

function directTargetSelection(phase: DirectActivationPhase): unknown {
  /* v8 ignore start -- @preserve -- Unsupported authored phase shape: a direct restoration/death phase must attach a target-selection hole. */
  return phase.attachment.kind === "hole" &&
    phase.attachment.value.kind === "target"
    ? phase.attachment.value.selection
    : undefined;
  /* v8 ignore stop -- @preserve */
}

function arrayProperty(
  value: unknown,
  property: string,
): readonly unknown[] | undefined {
  /* v8 ignore start -- @preserve -- Unsupported authored profile shape: an expected selection filter property is absent or not an array. */
  return isRecord(value) && Array.isArray(value[property])
    ? value[property]
    : undefined;
  /* v8 ignore stop -- @preserve */
}

function isRemoveConditionEffect(
  effect: unknown,
): effect is RemoveConditionEffect {
  return (
    isRecord(effect) &&
    effect["kind"] === "remove_condition" &&
    "condition" in effect
  );
}

function isRaiseDeadRevivalEffect(
  effect: unknown,
): effect is RaiseDeadRevivalEffect {
  return (
    isRecord(effect) &&
    effect["kind"] === "revive_dead_creature" &&
    isRecord(effect["deathWindow"]) &&
    typeof effect["hitPoints"] === "number" &&
    effect["spiritConsent"] === "can_refuse" &&
    effect["missingBodyParts"] === "not_restored" &&
    isUndeadExclusion(effect["excludedCreatureTypes"]) &&
    isRecord(effect["returningOngoingEffects"])
  );
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null;
}

function isUndeadExclusion(value: unknown): value is readonly ["undead"] {
  return Array.isArray(value) && value.length === 1 && value[0] === "undead";
}

function supportedGreaterRestorationConditions(
  effect: RemoveConditionEffect,
): readonly CharacterSheetGreaterRestorationCondition[] {
  const condition = effect.condition;
  /* v8 ignore start -- @preserve -- Unsupported authored remove-condition shape: the condition source is neither the admitted `from` list nor a condition list/value. */
  const choices =
    isRecord(condition) &&
    condition["kind"] === "choose" &&
    Array.isArray(condition["from"])
      ? condition["from"]
      : Array.isArray(condition)
        ? condition
        : [condition];
  /* v8 ignore stop -- @preserve */
  return GREATER_RESTORATION_CONDITIONS.filter((supported) =>
    choices.some((choice: unknown) => choice === supported),
  );
}

function raiseDeadEligibilityIssue(input: {
  readonly eligibility: CharacterSheetRaiseDeadEligibility;
  readonly revive: RaiseDeadRevivalEffect;
}): string | null {
  /* v8 ignore start -- @preserve -- Malformed Raise Dead input: the death window, creature history, body, or spirit consent fails the admitted eligibility facts. */
  if (
    !Number.isInteger(input.eligibility.deadForDays) ||
    input.eligibility.deadForDays < 0 ||
    input.eligibility.deadForDays > input.revive.deathWindow.amount
  ) {
    return "Raise Dead requires a target dead no longer than the Spell Definition allows.";
  }
  if (input.eligibility.wasUndeadWhenDied) {
    return "Raise Dead cannot revive a creature that was Undead when it died.";
  }
  if (!input.eligibility.hasIntegralBodyParts) {
    return "Raise Dead fails when the target lacks body parts integral for survival.";
  }
  if (input.eligibility.spiritConsent !== "accepted") {
    return "Raise Dead requires the spirit to accept revival.";
  }
  /* v8 ignore stop -- @preserve */
  return null;
}

function reincarnateEligibilityIssue(input: {
  readonly eligibility: CharacterSheetReincarnateEligibility;
  readonly deathWindowDays: number;
}): string | null {
  /* v8 ignore start -- @preserve -- Malformed Reincarnate input: the death window, remains/type, or soul consent fails the admitted eligibility facts. */
  if (
    !Number.isInteger(input.eligibility.deadForDays) ||
    input.eligibility.deadForDays < 0 ||
    input.eligibility.deadForDays > input.deathWindowDays
  ) {
    return "Reincarnate requires a target dead no longer than the supported death window.";
  }
  if (
    input.eligibility.targetRemains !== "deadHumanoid" &&
    input.eligibility.targetRemains !== "pieceOfDeadHumanoid"
  ) {
    return "Reincarnate requires a dead Humanoid or a piece of one.";
  }
  if (input.eligibility.soulConsent !== "accepted") {
    return "Reincarnate requires the soul to accept revival.";
  }
  /* v8 ignore stop -- @preserve */
  return null;
}

function hasPreparedSpellAccess(
  sheet: CharacterSheet<SheetBuildHistory>,
  spellId: UnitRecord["id"],
): boolean {
  return (
    sheet.build.spellcasting?.sources.some((source) =>
      source.preparedSpells.some(
        (preparedSpellId) => preparedSpellId === spellId,
      ),
    ) ?? false
  );
}
