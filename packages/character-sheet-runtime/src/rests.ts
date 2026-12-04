import {
  applyAttackRollDefenseSelection,
  applyWeaponMasterySelection,
} from "@dnd/character-creation-runtime";
import {
  characterSheetWithLongRestPreparedSpells,
  characterSheetWithPreparedSpellRestReplacement,
} from "./prepared-spell-rest-replacement.ts";
// KERNEL-COVERAGE: runtime-owner SHEET.HP_REST_HIT_DICE.TRANSITIONS
// KERNEL-COVERAGE: runtime-owner SHEET.SPELL_ACCESS.FREE_CAST_LIFECYCLE SHEET.SPELL_ACCESS.LONG_REST_PREPARED_REPLACEMENT
// KERNEL-COVERAGE: runtime-owner SHEET.SPELL_SLOTS_PACT_SLOTS.TRANSITIONS
// KERNEL-COVERAGE: runtime-owner SHEET.WEAPON_MASTERY.RESELECTION SHEET.WEAPON_MASTERY.CLASS_LEVEL_RESELECTION
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.weapon-mastery-reselection character-sheet.weapon-mastery-class-level-reselection
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.pact-slot-recovery
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.short-rest-spell-slot-recovery
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.class-feature-long-rest-use-state
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.rest-triggered-heroic-inspiration
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.sorcerous-restoration-sorcery-point-recovery
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.passive-defense-projection
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.ranger-tireless
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import {
  characterBuildFeatureUnitIds,
  classLevelForUnit,
  progressionClassUnitIds,
  type CharacterBuildProjection,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import {
  Hp,
  resourceCount,
  type ReadonlyNonEmptyArray,
  type ResourceCount,
} from "@dnd/shared/types";
import {
  ELAPSED_TIME_TICKS_PER_HOUR,
  elapsedTimeTicks,
  type ElapsedTimeTicks,
} from "@dnd/shared/elapsed-time";
import type {
  RestTriggeredHeroicInspirationMechanics,
  SleeplessTranceMechanics,
  UnitRecord,
} from "@dnd/surface/surface/types";
import {
  readClassCreationFacts,
  readSpeciesCreationFacts,
} from "@dnd/surface/surface/character-creation-readers";
import { Result, Option } from "effect";

import {
  projectCharacterSheetClassFeature,
  projectCharacterSheetSpeciesTrait,
  type CharacterSheetClassFeatureFacts,
  type CharacterSheetSpeciesTraitFacts,
} from "./character-feature-projection.ts";
import { companionAfterLongRest } from "./companions.ts";
import {
  druidCircleLandAfterLongRest,
  druidWildShapeKnownFormsAfterLongRest,
} from "./druid-features.ts";
import {
  fiendishResilienceAfterLongRest,
  fiendishResilienceAfterShortRest,
} from "./passive-defenses.ts";
import {
  completeShortRestSpellSlotRecoveryBenefitsWithOwner,
  completeShortRestBenefits,
} from "./healing-rest-benefit.ts";
import {
  characterSheetCurrentHp,
  characterSheetHitPointMaximum,
  characterSheetHitPoints,
} from "./hit-points.ts";
import {
  CHARACTER_SHEET_LONG_REST_BASE_TICKS,
  CHARACTER_SHEET_LONG_REST_WAIT_TICKS,
  CHARACTER_SHEET_SHORT_REST_TICKS,
  SPELL_SLOT_RECOVERY_REST_FEATURE_TAG,
  CHARACTER_SHEET_HEROIC_INSPIRATION_AVAILABLE,
  MAGICAL_CUNNING_REST_FEATURE_TAG,
  characterSheetIssue,
  decreaseExhaustionLevel,
  characterSheetLongRestCompletionBrand,
  characterSheetLongRestStartBrand,
  characterSheetShortRestCompletionBrand,
  characterSheetShortRestStartBrand,
  getRequiredUnit,
  type CharacterSheet,
  type SheetBuildHistory,
  type CharacterSheetHeroicInspiration,
  type CharacterSheetIssue,
  type CharacterSheetSpellSlotRecoveryRestRouteResult,
  type CharacterSheetLongRestCalendarGate,
  type CharacterSheetLongRestCompletion,
  type CharacterSheetLongRestCompletionInput,
  type CharacterSheetLongRestInput,
  type CharacterSheetLongRestInterruption,
  type CharacterSheetLongRestInterruptionInput,
  type CharacterSheetLongRestInterruptionOutcome,
  type CharacterSheetLongRestStart,
  type CharacterSheetLongRestStartInput,
  type CharacterSheetLongRestStartTiming,
  type CharacterSheetMagicalCunningInput,
  type CharacterSheetPactSlotState,
  type CharacterSheetRouteEvent,
  type CharacterSheetShortRestCompletion,
  type CharacterSheetShortRestCompletionInput,
  type CharacterSheetShortRestInput,
  type CharacterSheetAttackRollDefenseReplacement,
  type CharacterSheetShortRestInterruptionInput,
  type CharacterSheetShortRestInterruptionOutcome,
  type CharacterSheetShortRestStart,
  type CharacterSheetShortRestStartInput,
  type CharacterSheetWeaponMasteryReselection,
  type CharacterSheetWeaponMasteryReselectionAcceptedRoute,
  type CharacterSheetWeaponMasteryReselectionRejectedRoute,
  type CharacterSheetWeaponMasteryReselectionRouteResult,
} from "./sheet-types.ts";
import {
  characterSheetPactSlots,
  isCharacterSheetWithSpellSlots,
} from "./spell-slots.ts";

type PactSlotRecoveryMechanics = Extract<
  CharacterSheetClassFeatureFacts["mechanics"],
  { readonly family: "pact_slot_recovery" }
>;
type CharacterSheetPactSlotRecoveryFeature = CharacterSheetClassFeatureFacts & {
  readonly mechanics: PactSlotRecoveryMechanics;
};
type CharacterSheetPactSlotRecoveryProfile = {
  readonly feature: CharacterSheetPactSlotRecoveryFeature;
  readonly classUnitId: UnitRecord["id"];
  readonly classLevel: ReturnType<typeof classLevelForUnit>;
};
type CharacterSheetRestTriggeredHeroicInspirationFeature =
  CharacterSheetSpeciesTraitFacts & {
    readonly mechanics: RestTriggeredHeroicInspirationMechanics;
  };

export function startShortRest<History extends SheetBuildHistory>(
  input: CharacterSheetShortRestStartInput<History>,
): Result.Result<CharacterSheetShortRestStart<History>, CharacterSheetIssue> {
  if (characterSheetCurrentHp(input.sheet) < Hp(1)) {
    return characterSheetIssue(
      "Short Rest requires the Character Sheet to have at least 1 HP.",
    );
  }
  return Result.succeed({
    tag: "shortRestStarted",
    sheet: input.sheet,
    requiredRestTicks: CHARACTER_SHEET_SHORT_REST_TICKS,
    [characterSheetShortRestStartBrand]: true,
  });
}

export function finishShortRest<History extends SheetBuildHistory>(
  input: CharacterSheetShortRestCompletionInput<History>,
): Result.Result<
  CharacterSheetShortRestCompletion<History>,
  CharacterSheetIssue
> {
  if (Number(input.restedTicks) < Number(input.rest.requiredRestTicks)) {
    return characterSheetIssue(
      "Short Rest requires 1 hour before benefits can be received.",
    );
  }
  return Result.succeed({
    tag: "shortRestCompleted",
    startedRest: input.rest,
    restedTicks: input.restedTicks,
    [characterSheetShortRestCompletionBrand]: true,
  });
}

export function interruptShortRest<History extends SheetBuildHistory>(
  input: CharacterSheetShortRestInterruptionInput<History>,
): CharacterSheetShortRestInterruptionOutcome<History> {
  return {
    tag: "shortRestInterruptedNoBenefit",
    sheet: input.rest.sheet,
    interruption: input.interruption,
  };
}

export function completeShortRest<History extends SheetBuildHistory>(
  input: CharacterSheetShortRestInput<History>,
): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  const sheet = completeShortRestBenefits({
    sheet: input.completion.startedRest.sheet,
    unitLibrary: input.unitLibrary,
    hpGate: "requiresShortRestStartHp",
    spendHitDice: input.spendHitDice,
    spellSlotRecoveries: input.spellSlotRecoveries,
    sorcerousRestoration: input.sorcerousRestoration,
  });
  if (Result.isFailure(sheet)) return Result.fail(sheet.failure);
  return completeShortRestSelectionBenefits(sheet.success, input);
}

function completeShortRestSelectionBenefits<History extends SheetBuildHistory>(
  sheet: CharacterSheet<History>,
  input: CharacterSheetShortRestInput<History>,
): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  const fiendishResilience = fiendishResilienceAfterShortRest({ input });
  if (Result.isFailure(fiendishResilience)) {
    return Result.fail(fiendishResilience.failure);
  }
  const reselectedSheet = characterSheetWithAttackRollDefenseReplacement({
    sheet: sheet,
    unitLibrary: input.unitLibrary,
    replacement: input.attackRollDefenseReplacement,
  });
  if (Result.isFailure(reselectedSheet))
    return Result.fail(reselectedSheet.failure);
  const preparedSheet = characterSheetWithPreparedSpellRestReplacement({
    sheet: reselectedSheet.success,
    unitLibrary: input.unitLibrary,
    replacement: input.preparedSpellReplacement,
  });
  if (Result.isFailure(preparedSheet))
    return Result.fail(preparedSheet.failure);
  return Result.succeed({
    ...preparedSheet.success,
    ...(fiendishResilience.success === undefined
      ? {}
      : { fiendishResilience: fiendishResilience.success }),
  });
}

export function completeShortRestSpellSlotRecoveryWithRoute<
  History extends SheetBuildHistory,
>(
  input: CharacterSheetShortRestInput<History> & {
    readonly spellSlotRecoveries: NonNullable<
      CharacterSheetShortRestInput<History>["spellSlotRecoveries"]
    >;
  },
): CharacterSheetSpellSlotRecoveryRestRouteResult<History> {
  const result = completeShortRestSpellSlotRecoveryBenefitsWithOwner({
    sheet: input.completion.startedRest.sheet,
    unitLibrary: input.unitLibrary,
    hpGate: "requiresShortRestStartHp",
    spendHitDice: input.spendHitDice,
    spellSlotRecoveries: input.spellSlotRecoveries,
    sorcerousRestoration: input.sorcerousRestoration,
  });
  if (result.tag === "accepted") {
    const completed = completeShortRestSelectionBenefits(result.sheet, input);
    if (Result.isFailure(completed))
      return {
        tag: "rejected",
        route: "none",
        issue: completed.failure,
        qRoute: [],
      };
    return {
      tag: "accepted",
      route: "spellSlotRecovery",
      sheet: completed.success,
      qRoute: [completeSpellSlotRecoveryRestRouteEvent()],
    };
  }
  /* v8 ignore start -- @preserve -- Malformed Short Rest route input failed before a Spell Slot recovery route owner could be established. */
  if (result.owner === undefined) {
    return {
      tag: "rejected",
      route: "none",
      issue: result.issue,
      qRoute: [],
    };
  }
  /* v8 ignore stop -- @preserve */
  return {
    tag: "rejected",
    route: "spellSlotRecovery",
    issue: result.issue,
    qRoute: [rejectSpellSlotRecoveryRouteEvent(result.owner)],
  };
}

export function characterSheetLongRestCalendarGate(
  timing: CharacterSheetLongRestStartTiming,
): CharacterSheetLongRestCalendarGate {
  if (timing.tag === "noPriorLongRest") {
    return {
      tag: "canStart",
      requiredWaitTicks: CHARACTER_SHEET_LONG_REST_WAIT_TICKS,
    };
  }
  const remainingTicks =
    Number(CHARACTER_SHEET_LONG_REST_WAIT_TICKS) - Number(timing.elapsedTicks);
  if (remainingTicks <= 0) {
    return {
      tag: "canStart",
      requiredWaitTicks: CHARACTER_SHEET_LONG_REST_WAIT_TICKS,
    };
  }
  return {
    tag: "mustWait",
    requiredWaitTicks: CHARACTER_SHEET_LONG_REST_WAIT_TICKS,
    remainingTicks: elapsedTimeTicks(remainingTicks),
  };
}

export function startLongRest<History extends SheetBuildHistory>(
  input: CharacterSheetLongRestStartInput<History>,
): Result.Result<CharacterSheetLongRestStart<History>, CharacterSheetIssue> {
  if (characterSheetCurrentHp(input.sheet) < Hp(1)) {
    return characterSheetIssue(
      "Long Rest requires the Character Sheet to have at least 1 HP.",
    );
  }
  const calendarGate = characterSheetLongRestCalendarGate(input.timing);
  if (calendarGate.tag === "mustWait") {
    return characterSheetIssue(
      "Long Rest requires waiting 16 hours after finishing the previous Long Rest.",
    );
  }
  const duration = requiredLongRestDuration(input);
  if (Result.isFailure(duration)) return Result.fail(duration.failure);
  return Result.succeed({
    tag: "longRestStarted",
    sheet: input.sheet,
    requiredRestTicks: duration.success,
    nextLongRestStartWaitTicks: CHARACTER_SHEET_LONG_REST_WAIT_TICKS,
    [characterSheetLongRestStartBrand]: true,
  });
}

function requiredLongRestDuration(
  input: CharacterSheetLongRestStartInput<SheetBuildHistory>,
): Result.Result<ElapsedTimeTicks, CharacterSheetIssue> {
  if (input.method === undefined) {
    return Result.succeed(CHARACTER_SHEET_LONG_REST_BASE_TICKS);
  }
  const trance = findCharacterSheetRestSpeciesTrait({
    sheet: input.sheet,
    unitLibrary: input.method.unitLibrary,
    matches: isSleeplessTranceFeature,
  });
  if (Result.isFailure(trance)) return Result.fail(trance.failure);
  if (Option.isNone(trance.success)) {
    return characterSheetIssue(
      "Trancelike meditation requires an earned species trait for that Long Rest method.",
    );
  }
  return Result.succeed(
    elapsedTimeTicks(
      trance.success.value.mechanics.longRest.minimumHours *
        ELAPSED_TIME_TICKS_PER_HOUR,
    ),
  );
}

function isSleeplessTranceFeature(
  facts: CharacterSheetSpeciesTraitFacts,
): facts is CharacterSheetSpeciesTraitFacts & {
  readonly mechanics: SleeplessTranceMechanics;
} {
  return facts.mechanics.family === "sleepless_trance";
}

export function finishLongRest<History extends SheetBuildHistory>(
  input: CharacterSheetLongRestCompletionInput<History>,
): Result.Result<
  CharacterSheetLongRestCompletion<History>,
  CharacterSheetIssue
> {
  if (Number(input.restedTicks) < Number(input.rest.requiredRestTicks)) {
    return characterSheetIssue(
      "Long Rest requires the full required duration before benefits can be received.",
    );
  }
  return Result.succeed({
    tag: "longRestCompleted",
    startedRest: input.rest,
    restedTicks: input.restedTicks,
    [characterSheetLongRestCompletionBrand]: true,
  });
}

export function completeLongRest<History extends SheetBuildHistory>(
  input: CharacterSheetLongRestInput<History>,
): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  const preparation = characterSheetWithLongRestPreparedSpells(input);
  if (Result.isFailure(preparation)) return Result.fail(preparation.failure);
  const sheet = preparation.success;
  /* v8 ignore start -- @preserve -- Malformed Long Rest input: a rest cannot complete while the character has zero HP. */
  if (characterSheetCurrentHp(sheet) < Hp(1)) {
    return characterSheetIssue(
      "Long Rest requires the Character Sheet to have at least 1 HP.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const companion = companionAfterLongRest(sheet.companion);
  const heroicInspiration = heroicInspirationAfterLongRest({
    sheet,
    unitLibrary: input.unitLibrary,
  });
  /* v8 ignore start -- @preserve -- Malformed sheet/catalog correlation: Long Rest reprojects Heroic Inspiration only from class units admitted when the build was created. */
  if (Result.isFailure(heroicInspiration)) {
    return Result.fail(heroicInspiration.failure);
  }
  /* v8 ignore stop -- @preserve */
  const features = characterSheetLongRestFeatures(input, sheet.build);
  if (Result.isFailure(features)) return Result.fail(features.failure);
  if (isCharacterSheetWithSpellSlots(sheet)) {
    const build = { ...sheet.build, features: features.success };
    const hitPoints = characterSheetLongRestHitPoints({
      build,
      unitLibrary: input.unitLibrary,
    });
    /* v8 ignore next -- @preserve -- Malformed sheet/catalog correlation: an admitted build and its unit catalog must still yield a hit-point maximum. */
    if (Result.isFailure(hitPoints)) return Result.fail(hitPoints.failure);
    const druidWildShapeKnownForms = druidWildShapeKnownFormsAfterLongRest({
      input,
      build,
    });
    /* v8 ignore start -- @preserve -- Malformed sheet/catalog correlation: retained Druid state cannot be reprojected from its admitted spellcasting build. */
    if (Result.isFailure(druidWildShapeKnownForms)) {
      return Result.fail(druidWildShapeKnownForms.failure);
    }
    /* v8 ignore stop -- @preserve */
    const druidCircleLand = druidCircleLandAfterLongRest({
      input,
      build,
    });
    /* v8 ignore start -- @preserve -- Malformed sheet/catalog correlation: retained Circle of the Land state cannot be reprojected from its admitted spellcasting build. */
    if (Result.isFailure(druidCircleLand)) {
      return Result.fail(druidCircleLand.failure);
    }
    /* v8 ignore stop -- @preserve */
    const fiendishResilience = fiendishResilienceAfterLongRest({ input });
    /* v8 ignore start -- @preserve -- Malformed sheet/catalog correlation: retained Fiendish Resilience cannot be reprojected from its admitted build. */
    if (Result.isFailure(fiendishResilience)) {
      return Result.fail(fiendishResilience.failure);
    }
    /* v8 ignore stop -- @preserve */
    return Result.succeed({
      ...sheet,
      build,
      hitPointMaximumReduction: Hp(0),
      exhaustionLevel: decreaseExhaustionLevel(sheet.exhaustionLevel),
      hitPoints: hitPoints.success,
      spentHitDice: [],
      restFeatureUses: [],
      resourceExpenditures: [],
      heroicInspiration: heroicInspiration.success,
      companion,
      ...(druidWildShapeKnownForms.success === undefined
        ? {}
        : { druidWildShapeKnownForms: druidWildShapeKnownForms.success }),
      ...(druidCircleLand.success === undefined
        ? {}
        : { druidCircleLand: druidCircleLand.success }),
      ...longRestFiendishResilienceIfPresent(fiendishResilience.success),
      spellSlotExpenditures: [],
      createdSpellSlots: [],
      pactSlotExpenditure: undefined,
    });
  }
  const build = { ...sheet.build, features: features.success };
  const hitPoints = characterSheetLongRestHitPoints({
    build,
    unitLibrary: input.unitLibrary,
  });
  /* v8 ignore next -- @preserve -- Malformed sheet/catalog correlation: an admitted build and its unit catalog must still yield a hit-point maximum. */
  if (Result.isFailure(hitPoints)) return Result.fail(hitPoints.failure);
  const druidWildShapeKnownForms = druidWildShapeKnownFormsAfterLongRest({
    input,
    build,
  });
  /* v8 ignore start -- @preserve -- Malformed sheet/catalog correlation: retained Druid state cannot be reprojected from its admitted non-spellcasting build. */
  if (Result.isFailure(druidWildShapeKnownForms)) {
    return Result.fail(druidWildShapeKnownForms.failure);
  }
  /* v8 ignore stop -- @preserve */
  const druidCircleLand = druidCircleLandAfterLongRest({
    input,
    build,
  });
  /* v8 ignore start -- @preserve -- Malformed sheet/catalog correlation: retained Circle of the Land state cannot be reprojected from its admitted non-spellcasting build. */
  if (Result.isFailure(druidCircleLand)) {
    return Result.fail(druidCircleLand.failure);
  }
  /* v8 ignore stop -- @preserve */
  const fiendishResilience = fiendishResilienceAfterLongRest({ input });
  /* v8 ignore start -- @preserve -- Malformed sheet/catalog correlation: retained Fiendish Resilience cannot be reprojected from its admitted non-spellcasting build. */
  if (Result.isFailure(fiendishResilience)) {
    return Result.fail(fiendishResilience.failure);
  }
  /* v8 ignore stop -- @preserve */
  return Result.succeed({
    ...sheet,
    build,
    hitPointMaximumReduction: Hp(0),
    exhaustionLevel: decreaseExhaustionLevel(sheet.exhaustionLevel),
    hitPoints: hitPoints.success,
    spentHitDice: [],
    restFeatureUses: [],
    resourceExpenditures: [],
    heroicInspiration: heroicInspiration.success,
    companion,
    ...(druidWildShapeKnownForms.success === undefined
      ? {}
      : { druidWildShapeKnownForms: druidWildShapeKnownForms.success }),
    ...(druidCircleLand.success === undefined
      ? {}
      : { druidCircleLand: druidCircleLand.success }),
    ...(fiendishResilience.success === undefined
      ? {}
      : { fiendishResilience: fiendishResilience.success }),
  });
}

function longRestFiendishResilienceIfPresent(
  fiendishResilience: Result.Result.Success<
    ReturnType<typeof fiendishResilienceAfterLongRest>
  >,
) {
  return fiendishResilience === undefined ? {} : { fiendishResilience };
}

export function completeLongRestSpellSlotRecoveryResetWithRoute<
  History extends SheetBuildHistory,
>(
  input: CharacterSheetLongRestInput<History>,
): CharacterSheetSpellSlotRecoveryRestRouteResult<History> {
  const sheet = input.completion.startedRest.sheet;
  const resetsSpellSlotRecovery =
    isCharacterSheetWithSpellSlots(sheet) &&
    sheet.restFeatureUses.some(
      (use) => use.tag === SPELL_SLOT_RECOVERY_REST_FEATURE_TAG,
    );
  const result = completeLongRest(input);
  if (Result.isSuccess(result)) {
    if (!resetsSpellSlotRecovery) {
      return {
        tag: "accepted",
        route: "none",
        sheet: result.success,
        qRoute: [],
      };
    }
    return {
      tag: "accepted",
      route: "spellSlotRecovery",
      sheet: result.success,
      qRoute: [completeSpellSlotRecoveryRestRouteEvent()],
    };
  }
  return {
    tag: "rejected",
    route: "none",
    issue: result.failure,
    qRoute: [],
  };
}

export function completeLongRestWeaponMasteryReselectionWithRoute<
  History extends SheetBuildHistory,
>(
  input: CharacterSheetLongRestInput<History> & {
    readonly weaponMasteryReselections: NonNullable<
      CharacterSheetLongRestInput<History>["weaponMasteryReselections"]
    >;
  },
): CharacterSheetWeaponMasteryReselectionRouteResult<History> {
  const sheet = input.completion.startedRest.sheet;
  const reselectionBuild = characterSheetLongRestFeatures(input, sheet.build);
  if (Result.isFailure(reselectionBuild)) {
    return {
      tag: "rejected",
      route: "weaponMastery",
      issue: reselectionBuild.failure,
      qRoute: rejectedWeaponMasteryReselectionRoute(),
    };
  }
  const result = completeLongRest(input);
  if (Result.isSuccess(result)) {
    return {
      tag: "accepted",
      route: "weaponMastery",
      sheet: result.success,
      qRoute: acceptedWeaponMasteryReselectionRoute(),
    };
  }
  return {
    tag: "rejected",
    route: "none",
    issue: result.failure,
    qRoute: [],
  };
}

function characterSheetLongRestHitPoints(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<CharacterSheet["hitPoints"], CharacterSheetIssue> {
  const hitPointMaximum = characterSheetHitPointMaximum({
    sheet: {
      build: input.build,
      hitPointMaximumReduction: Hp(0),
    },
    unitLibrary: input.unitLibrary,
  });
  /* v8 ignore next -- @preserve -- Malformed sheet/catalog correlation: an admitted build and its unit catalog must still yield a hit-point maximum. */
  if (Result.isFailure(hitPointMaximum))
    return Result.fail(hitPointMaximum.failure);
  return characterSheetHitPoints({
    currentHp: hitPointMaximum.success,
    tempHp: Hp(0),
  });
}

function heroicInspirationAfterLongRest(input: {
  readonly sheet: CharacterSheet<SheetBuildHistory>;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<CharacterSheetHeroicInspiration, CharacterSheetIssue> {
  const grantsHeroicInspiration =
    characterSheetHasLongRestHeroicInspirationGrant(input);
  if (Result.isFailure(grantsHeroicInspiration)) {
    return Result.fail(grantsHeroicInspiration.failure);
  }
  return Result.succeed(
    grantsHeroicInspiration.success
      ? CHARACTER_SHEET_HEROIC_INSPIRATION_AVAILABLE
      : input.sheet.heroicInspiration,
  );
}

function characterSheetHasLongRestHeroicInspirationGrant(input: {
  readonly sheet: CharacterSheet<SheetBuildHistory>;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<boolean, CharacterSheetIssue> {
  return Result.map(
    findCharacterSheetRestSpeciesTrait({
      ...input,
      matches: isLongRestHeroicInspirationFeature,
    }),
    Option.isSome,
  );
}

function findCharacterSheetRestSpeciesTrait<
  Facts extends CharacterSheetSpeciesTraitFacts,
>(input: {
  readonly sheet: CharacterSheet<SheetBuildHistory>;
  readonly unitLibrary: UnitCatalog;
  readonly matches: (facts: CharacterSheetSpeciesTraitFacts) => facts is Facts;
}): Result.Result<Option.Option<Facts>, CharacterSheetIssue> {
  const species = getRequiredUnit(input.unitLibrary, input.sheet.build.species);
  /* v8 ignore start -- @preserve -- Malformed build/catalog correlation: the retained species is missing or has unreadable creation facts. */
  if (Result.isFailure(species)) {
    return Result.fail(species.failure);
  }
  const speciesFacts = readSpeciesCreationFacts(species.success);
  if (speciesFacts.tag !== "readable") {
    return Result.succeed(Option.none());
  }
  /* v8 ignore stop -- @preserve */
  for (const traitUnitId of Object.values(speciesFacts.value.traits)) {
    const trait = getRequiredUnit(
      input.unitLibrary,
      authoredUnitId(traitUnitId),
    );
    if (Result.isFailure(trait)) {
      return Result.fail(trait.failure);
    }
    const projection = projectCharacterSheetSpeciesTrait(trait.success);
    if (Option.isSome(projection) && input.matches(projection.value)) {
      return Result.succeed(Option.some(projection.value));
    }
  }
  return Result.succeed(Option.none());
}

function isLongRestHeroicInspirationFeature(
  facts: CharacterSheetSpeciesTraitFacts,
): facts is CharacterSheetRestTriggeredHeroicInspirationFeature {
  return (
    facts.mechanics.family === "rest_triggered_heroic_inspiration" &&
    facts.mechanics.trigger.kind === "finish_rest" &&
    facts.mechanics.trigger.rest === "long" &&
    facts.mechanics.grant.kind === "heroic_inspiration"
  );
}

function completeSpellSlotRecoveryRestRouteEvent(): CharacterSheetRouteEvent {
  return {
    kind: "completeCharacterSheetRest",
    subject: "spellResource",
    fill: "recoverySelection",
    holes: [],
    owner: "spellSlot",
  };
}

function acceptedWeaponMasteryReselectionRoute(): CharacterSheetWeaponMasteryReselectionAcceptedRoute {
  return [
    {
      kind: "retainCharacterSheetSelectedReferences",
      subject: "selectedReferenceProjection",
      owner: "selectedReference",
    },
    {
      kind: "completeCharacterSheetRest",
      subject: "selectedReferenceProjection",
      fill: "projectionSelection",
      holes: [],
      owner: "selectedReference",
    },
  ];
}

function rejectedWeaponMasteryReselectionRoute(): CharacterSheetWeaponMasteryReselectionRejectedRoute {
  return [
    {
      kind: "resolveCharacterSheetSubject",
      subject: "selectedReferenceProjection",
      fill: "projectionSelection",
      holes: ["projectionChoice"],
      owner: "selectedReference",
    },
  ];
}

function rejectSpellSlotRecoveryRouteEvent(
  owner: "featureResource" | "pactSlot" | "spellSlot",
): CharacterSheetRouteEvent {
  return {
    kind: "resolveCharacterSheetSubject",
    subject: owner === "featureResource" ? "featureResource" : "spellResource",
    fill: "recoverySelection",
    holes: ["recoveryChoice"],
    owner,
  };
}

export function interruptLongRest<History extends SheetBuildHistory>(
  input: CharacterSheetLongRestInterruptionInput<History>,
): Result.Result<
  CharacterSheetLongRestInterruptionOutcome<History>,
  CharacterSheetIssue
> {
  const physicalExertionIssue = longRestPhysicalExertionInterruptionIssue(
    input.interruption,
  );
  if (physicalExertionIssue !== null) {
    return characterSheetIssue(physicalExertionIssue);
  }
  if (
    Number(input.timing.cumulativeRestedTicks) >=
    Number(input.rest.requiredRestTicks)
  ) {
    return characterSheetIssue(
      "Long Rest interruption requires rested time before the required Long Rest duration.",
    );
  }
  const requiredLongRestTicks = elapsedTimeTicks(
    Number(input.rest.requiredRestTicks) + ELAPSED_TIME_TICKS_PER_HOUR,
  );
  const resumedRest = characterSheetLongRestAfterInterruption({
    rest: input.rest,
    sheet: input.rest.sheet,
    requiredRestTicks: requiredLongRestTicks,
  });
  if (
    Number(input.timing.elapsedSincePreviousInterruptionTicks) <
    Number(CHARACTER_SHEET_SHORT_REST_TICKS)
  ) {
    if (
      input.spendHitDice !== undefined ||
      input.spellSlotRecoveries !== undefined ||
      input.sorcerousRestoration !== undefined
    ) {
      return characterSheetIssue(
        "Interrupted Long Rest before 1 hour cannot receive Short Rest benefit inputs.",
      );
    }
    return Result.succeed({
      tag: "longRestInterruptedNoBenefit",
      rest: resumedRest,
      interruption: input.interruption,
      requiredLongRestTicks,
    });
  }
  const shortRest = completeShortRestBenefits({
    sheet: input.rest.sheet,
    unitLibrary: input.unitLibrary,
    hpGate: "requiresShortRestStartHp",
    spendHitDice: input.spendHitDice,
    spellSlotRecoveries: input.spellSlotRecoveries,
    sorcerousRestoration: input.sorcerousRestoration,
  });
  /* v8 ignore next -- @preserve -- Malformed interruption benefit input: Short Rest options are parsed against the retained sheet before the interrupted Long Rest resumes. */
  if (Result.isFailure(shortRest)) return Result.fail(shortRest.failure);
  const resumedRestWithBenefits = characterSheetLongRestAfterInterruption({
    rest: input.rest,
    sheet: shortRest.success,
    requiredRestTicks: requiredLongRestTicks,
  });
  return Result.succeed({
    tag: "longRestInterruptedWithShortRestBenefits",
    rest: resumedRestWithBenefits,
    interruption: input.interruption,
    requiredLongRestTicks,
  });
}

function longRestPhysicalExertionInterruptionIssue(
  interruption: CharacterSheetLongRestInterruption,
): string | null {
  if (typeof interruption === "string") return null;
  return Number(interruption.durationTicks) <
    Number(CHARACTER_SHEET_SHORT_REST_TICKS)
    ? "Long Rest physical exertion interruption requires at least 1 hour."
    : null;
}

function characterSheetLongRestAfterInterruption<
  History extends SheetBuildHistory,
>(input: {
  readonly rest: CharacterSheetLongRestStart<History>;
  readonly sheet: CharacterSheet<History>;
  readonly requiredRestTicks: ElapsedTimeTicks;
}): CharacterSheetLongRestStart<History> {
  return {
    tag: "longRestStarted",
    sheet: input.sheet,
    requiredRestTicks: input.requiredRestTicks,
    nextLongRestStartWaitTicks: input.rest.nextLongRestStartWaitTicks,
    [characterSheetLongRestStartBrand]: true,
  };
}

export function completeMagicalCunningRite<History extends SheetBuildHistory>(
  input: CharacterSheetMagicalCunningInput<History>,
): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  const pactSlots = characterSheetPactSlots(input.sheet);
  /* v8 ignore start -- @preserve -- Malformed Magical Cunning input: the sheet lacks Pact Slot state. */
  if (pactSlots === undefined) {
    return characterSheetIssue("Magical Cunning requires Pact Slot state.");
  }
  if (!isCharacterSheetWithSpellSlots(input.sheet)) {
    return characterSheetIssue("Magical Cunning requires Pact Slot state.");
  }
  /* v8 ignore stop -- @preserve */
  const profile = pactSlotRecoveryProfileForBuild(
    input.sheet.build,
    input.unitLibrary,
  );
  if (Result.isFailure(profile)) return Result.fail(profile.failure);
  if (
    input.sheet.restFeatureUses.some(
      (use) => use.tag === MAGICAL_CUNNING_REST_FEATURE_TAG,
    )
  ) {
    return characterSheetIssue(
      "Magical Cunning cannot be used again until a Long Rest.",
    );
  }
  /* v8 ignore start -- @preserve -- Malformed Magical Cunning input: no Pact Slot is expended. */
  if (pactSlots.expended < resourceCount(1)) {
    return characterSheetIssue(
      "Magical Cunning must recover expended Pact Slots.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const recovered = magicalCunningRecoveredPactSlots({
    pactSlots,
    profile: profile.success,
  });
  const expendedAfterRecovery = resourceCount(pactSlots.expended - recovered);
  return Result.succeed({
    ...input.sheet,
    pactSlotExpenditure:
      expendedAfterRecovery === resourceCount(0)
        ? undefined
        : { expended: expendedAfterRecovery },
    restFeatureUses: [
      ...input.sheet.restFeatureUses,
      {
        tag: MAGICAL_CUNNING_REST_FEATURE_TAG,
        usedSinceLongRest: true,
      },
    ],
  });
}

export function magicalCunningRecoveredPactSlots(input: {
  readonly pactSlots: CharacterSheetPactSlotState;
  readonly profile: CharacterSheetPactSlotRecoveryProfile;
}): ResourceCount {
  const { recoverAllAtClassLevel } =
    input.profile.feature.mechanics.recoveryCap;
  const cap =
    recoverAllAtClassLevel !== undefined &&
    input.profile.classLevel >= recoverAllAtClassLevel
      ? input.pactSlots.count
      : Math.ceil(input.pactSlots.count / 2);
  return resourceCount(Math.min(input.pactSlots.expended, cap));
}

export function pactSlotRecoveryProfileForBuild(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
): Result.Result<CharacterSheetPactSlotRecoveryProfile, CharacterSheetIssue> {
  const profiles: CharacterSheetPactSlotRecoveryProfile[] = [];
  for (const classUnitId of progressionClassUnitIds(build.progression)) {
    const unit = getRequiredUnit(unitLibrary, classUnitId);
    /* v8 ignore next -- @preserve -- Malformed build/catalog correlation: every class id in an admitted progression must resolve in its retained unit catalog. */
    if (Result.isFailure(unit)) return Result.fail(unit.failure);
    const facts = readClassCreationFacts(unit.success);
    /* v8 ignore start -- @preserve -- Malformed build/catalog correlation: every Unit admitted as a progression class must expose readable class-creation facts. */
    if (facts.tag !== "readable") continue;
    /* v8 ignore stop -- @preserve */
    const classLevel = classLevelForUnit(build.progression, classUnitId);
    for (const grant of facts.value.featureGrants) {
      if (grant.level > classLevel) continue;
      const feature = unitLibrary.getUnit(grant.unitId);
      const projection = Option.isSome(feature)
        ? projectCharacterSheetClassFeature(feature.value)
        : Option.none();
      if (
        isPactSlotRecoveryFeatureOption(projection) &&
        unit.success.kind === "class" &&
        unit.success.className === projection.value.className
      ) {
        profiles.push({ feature: projection.value, classUnitId, classLevel });
      }
    }
  }
  if (profiles.length === 0) {
    return characterSheetIssue(
      "Magical Cunning requires the Warlock Magical Cunning feature.",
    );
  }
  /* v8 ignore start -- @preserve -- Malformed admitted build: multiple Pact Slot recovery profiles survived support admission. */
  if (profiles.length > 1) {
    return characterSheetIssue(
      "Character Sheet supports only one Pact Slot recovery feature.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const profile = profiles[0];
  /* v8 ignore start -- @preserve -- The nonempty profile check above makes an absent first Pact Slot recovery profile impossible. */
  if (profile === undefined) {
    return characterSheetIssue(
      "Magical Cunning requires the Warlock Magical Cunning feature.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return Result.succeed(profile);
}

function isPactSlotRecoveryFeature(
  facts: CharacterSheetClassFeatureFacts,
): facts is CharacterSheetPactSlotRecoveryFeature {
  return (
    facts.mechanics.family === "pact_slot_recovery" &&
    facts.mechanics.activationCost.kind === "one_minute_rite" &&
    facts.mechanics.resource.kind === "pact_slots" &&
    facts.mechanics.resource.source === "class_record_pact_magic" &&
    facts.mechanics.requiresExpendedSlots === true &&
    facts.mechanics.recoveryCap.kind === "half_maximum_rounded_up" &&
    facts.mechanics.resetCadence.kind === "long_rest"
  );
}

function isPactSlotRecoveryFeatureOption(
  feature: Option.Option<CharacterSheetClassFeatureFacts>,
): feature is Option.Some<CharacterSheetPactSlotRecoveryFeature> {
  return Option.isSome(feature) && isPactSlotRecoveryFeature(feature.value);
}

function characterSheetLongRestFeatures(
  input: Pick<
    CharacterSheetLongRestInput<SheetBuildHistory>,
    "unitLibrary" | "weaponMasteryReselections" | "attackRollDefenseReplacement"
  >,
  build: CharacterBuildProjection,
): Result.Result<CharacterBuildProjection["features"], CharacterSheetIssue> {
  const masteredFeatures =
    input.weaponMasteryReselections === undefined
      ? Result.succeed(build.features)
      : weaponMasteryReselectedFeatures({
          build,
          unitLibrary: input.unitLibrary,
          reselections: input.weaponMasteryReselections,
        });
  return Result.flatMap(masteredFeatures, (features) =>
    attackRollDefenseReselectedFeatures({
      features,
      unitLibrary: input.unitLibrary,
      replacement: input.attackRollDefenseReplacement,
    }),
  );
}

function weaponMasteryReselectedFeatures(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly reselections: ReadonlyNonEmptyArray<CharacterSheetWeaponMasteryReselection>;
}): Result.Result<CharacterBuildProjection["features"], CharacterSheetIssue> {
  /* v8 ignore start -- @preserve -- The ReadonlyNonEmptyArray reselection type makes an empty batch an internal malformed-call invariant. */
  if (input.reselections.length === 0) {
    return characterSheetIssue(
      "Weapon Mastery Long Rest reselection input must be nonempty.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const ownedFeatureUnitIds = new Set(
    characterBuildFeatureUnitIds(input.build, input.unitLibrary),
  );
  const seen = new Set<UnitRecord["id"]>();
  let features = input.build.features;
  for (const reselection of input.reselections) {
    /* v8 ignore start -- @preserve -- Malformed Weapon Mastery reselection: the batch duplicates a feature source or names an unowned feature. */
    if (seen.has(reselection.featureUnitId)) {
      return characterSheetIssue(
        "Weapon Mastery Long Rest reselection must not duplicate feature sources.",
      );
    }
    if (!ownedFeatureUnitIds.has(reselection.featureUnitId)) {
      return characterSheetIssue(
        "Weapon Mastery Long Rest reselection requires the Character Build to own the feature.",
      );
    }
    /* v8 ignore stop -- @preserve */
    seen.add(reselection.featureUnitId);
    const reselected = applyWeaponMasterySelection({
      build: { progression: input.build.progression, features },
      unitLibrary: input.unitLibrary,
      ...reselection,
      timing: "longRest",
    });
    if (Result.isFailure(reselected))
      return characterSheetIssue(reselected.failure.message);
    features = reselected.success;
  }
  return Result.succeed(features);
}

function attackRollDefenseReselectedFeatures(input: {
  readonly features: CharacterBuildProjection["features"];
  readonly unitLibrary: UnitCatalog;
  readonly replacement: CharacterSheetAttackRollDefenseReplacement | undefined;
}): Result.Result<CharacterBuildProjection["features"], CharacterSheetIssue> {
  if (input.replacement === undefined) return Result.succeed(input.features);
  return Result.mapError(
    applyAttackRollDefenseSelection({
      features: input.features,
      unitLibrary: input.unitLibrary,
      ...input.replacement,
    }),
    ({ message }) => ({ tag: "characterSheetIssue", message }),
  );
}

function characterSheetWithAttackRollDefenseReplacement<
  History extends SheetBuildHistory,
>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly replacement: CharacterSheetAttackRollDefenseReplacement | undefined;
}): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  const sheet = input.sheet;
  const features = attackRollDefenseReselectedFeatures({
    ...input,
    features: sheet.build.features,
  });
  if (Result.isFailure(features)) return Result.fail(features.failure);
  if (isCharacterSheetWithSpellSlots(sheet))
    return Result.succeed({
      ...sheet,
      build: { ...sheet.build, features: features.success },
    });
  return Result.succeed({
    ...sheet,
    build: { ...sheet.build, features: features.success },
  });
}
