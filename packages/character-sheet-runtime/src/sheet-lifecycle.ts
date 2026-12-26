// KERNEL-COVERAGE: runtime-owner CHARACTER.LIFECYCLE.LAYER_PROJECTION
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.resource-exchange
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.sorcerous-restoration-sorcery-point-recovery
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.passive-defense-projection
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.ranger-tireless
import { UnitId } from "@dnd/shared/game-facts";
import { STRICT_OBJECT_PARSE_OPTIONS } from "@dnd/shared/json-schema";
import { canonicalStructuralKey } from "@dnd/shared/structural-value";
import type { CharacterCreationSupportProfile } from "@dnd/character-creation-runtime";
import {
  characterBuildFeatureUnitIds,
  decodeStoredCharacterBuild,
  restoreCharacterBuild,
  restoreCharacterBuildPlayState,
  restoreCharacterDevelopment,
  retainCharacterBuild,
  CharacterPreparedSpellSelectionsSchema,
  RetainedCharacterEquipmentSchema,
  StoredCharacterDevelopmentSchema,
  CharacterMutableFeatureSelectionsSchema,
  type StoredCharacterBuild,
  type CharacterBuild,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import {
  Hp,
  resourceCount,
  type ReadonlyNonEmptyArray,
  type ResourceCount,
} from "@dnd/shared/types";
import type { UnitRecord } from "@dnd/surface/surface/types";
import {
  ResourceExchangeSpendSchema,
  resourceExchangeSpendKey,
} from "@dnd/surface/surface/schema";
import type { StatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog-contract";
import { srdStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import { Match, Option, Result, Schema } from "effect";

import { characterSheetWithoutAttunementsIfDead } from "./attunement.ts";
import {
  characterBuildHasBookOfShadows,
  isNonSpellcastingBuild,
  isSpellcastingBuild,
} from "./character-build-shape.ts";
import {
  characterSheetHitPointCapacity,
  characterSheetHitPoints,
  parseHp,
} from "./hit-points.ts";
import {
  characterBuildHitDice,
  characterSheetSpellRestBenefitProfile,
} from "./healing-rest-benefit.ts";
import { resourceExpendituresFromInput } from "./resources.ts";
import { featureResourceRecovery } from "./resource-recovery-records.ts";
import { characterSheetResourceExchange } from "./resource-exchange.ts";
import {
  pactSlotExpenditureFromInput,
  spellSlotStateFromInput,
  validateSpellSlotSourceState,
} from "./spell-slots.ts";
import {
  druidCircleLandFromInput,
  druidWildShapeKnownFormsFromInput,
  bookOfShadowsPreparedSpellSelectionIssue,
} from "./druid-features.ts";
import {
  fiendishResilienceFromInput,
  parseStoredFiendishResilience,
} from "./passive-defenses.ts";
import {
  companionFromInput,
  parseStoredCharacterSheetCompanion,
} from "./companions.ts";
import {
  RESOURCE_RECOVERY_REST_FEATURE_TAG,
  COMMUNE_CASTING_REST_FEATURE_TAG,
  RESOURCE_EXCHANGE_REST_FEATURE_TAG,
  CHARACTER_SHEET_CONDITIONS,
  SPELL_RECIPIENT_REST_LOCKOUT_TAG,
  CHARACTER_SHEET_HEROIC_INSPIRATION_AVAILABLE,
  CHARACTER_SHEET_KNOCKED_OUT_UNCONSCIOUS,
  CHARACTER_SHEET_NO_HEROIC_INSPIRATION,
  CHARACTER_SHEET_EXHAUSTION_LEVELS,
  CharacterSheetIdSchema,
  characterSheetIssue,
  type CharacterSheet,
  type CharacterSheetBookOfShadowsPresence,
  type CharacterSheetCondition,
  type CharacterSheetConstructionIssue,
  type CharacterSheetExhaustionLevel,
  type CharacterSheetHeroicInspiration,
  type CharacterSheetInput,
  type SheetBuildHistory,
  type CharacterSheetRebuildInput,
  type CharacterSheetIssue,
  type CharacterSheetHitPointsInput,
  type CharacterSheetRestFeatureUse,
  type CharacterSheetSpellSlotSourceState,
  type CharacterSheetSpentHitDiePool,
} from "./sheet-types.ts";
import {
  freshCharacterSheetFromParsedState,
  type FreshCharacterSheet,
} from "./fresh-character-sheet.ts";
import { createFreshCharacterSheetWithStatBlockCatalog } from "./source-free-construction.ts";
import { isRecord, recordHasExactKeys } from "./record-shape.ts";
import {
  parseResourceCount,
  parseStoredBookOfShadowsPresence,
  parseStoredCreatedSpellSlots,
  parseStoredDruidCircleLand,
  parseStoredDruidWildShapeKnownForms,
  parseStoredHitPoints,
  parseStoredPactSlotExpenditure,
  parseStoredResourceExpenditures,
  parseStoredSpellSlotExpenditures,
} from "./stored-sheet-parser.ts";

import {
  CHARACTER_SHEET_SAVE_FORMAT_VERSION,
  characterSheetDevelopmentIssue,
  characterDevelopmentIssueMessage,
  type CharacterSheetRestoreIssue,
  type CharacterSheetSaveIssue,
  type StoredCharacterSheet,
  type StoredCharacterSheetHitPoints,
} from "./stored-character-sheet.ts";

export function createFreshCharacterSheet(
  input: CharacterSheetInput,
): Result.Result<
  FreshCharacterSheet,
  ReadonlyNonEmptyArray<CharacterSheetConstructionIssue>
> {
  return createFreshCharacterSheetWithStatBlockCatalog({
    ...input,
    statBlockCatalog: input.statBlockCatalog ?? srdStatBlockCatalog,
  });
}

export function rebuildCharacterSheet<History extends SheetBuildHistory>(
  input: CharacterSheetRebuildInput<History>,
  storedSpellSlotState?: CharacterSheetSpellSlotSourceState,
): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  const hitPointCapacity = characterSheetHitPointCapacity(input);
  /* v8 ignore start -- @preserve -- Malformed rebuild input: build and retained HP facts must still yield one correlated effective capacity. */
  if (Result.isFailure(hitPointCapacity))
    return Result.fail(hitPointCapacity.failure);
  /* v8 ignore stop -- @preserve */
  const spentHitDice = spentHitDiceFromInput(input);
  /* v8 ignore next -- @preserve -- Rebuild spent-Hit-Dice rejection is malformed retained pool input. */
  if (Result.isFailure(spentHitDice)) return Result.fail(spentHitDice.failure);
  const restFeatureUses = restFeatureUsesFromInput(input);
  /* v8 ignore next -- @preserve -- Rebuild rest-use rejection is malformed retained feature-use input. */
  if (Result.isFailure(restFeatureUses))
    return Result.fail(restFeatureUses.failure);
  const conditions = conditionsFromInput(input.conditions);
  /* v8 ignore next -- @preserve -- Rebuild condition rejection is malformed retained condition input. */
  if (Result.isFailure(conditions)) return Result.fail(conditions.failure);
  const resourceExpenditures = resourceExpendituresFromInput(input);
  /* v8 ignore start -- @preserve -- Malformed rebuild input: retained resource expenditures failed correlation with the admitted build resources. */
  if (Result.isFailure(resourceExpenditures)) {
    return Result.fail(resourceExpenditures.failure);
  }
  /* v8 ignore stop -- @preserve */
  const heroicInspiration = heroicInspirationFromInput(input);
  /* v8 ignore start -- @preserve -- Malformed rebuild input: Heroic Inspiration failed its closed-state parser. */
  if (Result.isFailure(heroicInspiration)) {
    return Result.fail(heroicInspiration.failure);
  }
  /* v8 ignore stop -- @preserve */
  const companion = companionFromInput(input.companion);
  /* v8 ignore start -- @preserve -- Malformed rebuild input: retained companion state failed its closed-state parser. */
  if (Result.isFailure(companion)) {
    return Result.fail(companion.failure);
  }
  /* v8 ignore stop -- @preserve */
  const bookOfShadowsPresence = bookOfShadowsPresenceFromInput(input);
  /* v8 ignore start -- @preserve -- Malformed rebuild input: Book of Shadows presence disagrees with the selected build. */
  if (Result.isFailure(bookOfShadowsPresence)) {
    return Result.fail(bookOfShadowsPresence.failure);
  }
  /* v8 ignore stop -- @preserve */
  const druidWildShapeKnownForms = druidWildShapeKnownFormsFromInput(input);
  /* v8 ignore start -- @preserve -- Malformed rebuild input: retained Wild Shape forms disagree with the admitted Druid build and catalog. */
  if (Result.isFailure(druidWildShapeKnownForms)) {
    return Result.fail(druidWildShapeKnownForms.failure);
  }
  /* v8 ignore stop -- @preserve */
  const druidCircleLand = druidCircleLandFromInput(input);
  /* v8 ignore start -- @preserve -- Malformed rebuild input: retained Circle of the Land state disagrees with the admitted Druid build and catalog. */
  if (Result.isFailure(druidCircleLand)) {
    return Result.fail(druidCircleLand.failure);
  }
  /* v8 ignore stop -- @preserve */
  const druidCircleBookOfShadowsIssue =
    bookOfShadowsPreparedSpellSelectionIssue({
      build: input.build,
      unitLibrary: input.unitLibrary,
      circleLand: druidCircleLand.success,
    });
  /* v8 ignore start -- @preserve -- Malformed rebuild input: retained Book of Shadows and Circle of the Land selections violate their admitted cross-feature constraint. */
  if (Result.isFailure(druidCircleBookOfShadowsIssue)) {
    return Result.fail(druidCircleBookOfShadowsIssue.failure);
  }
  /* v8 ignore stop -- @preserve */
  const fiendishResilience = fiendishResilienceFromInput(input);
  /* v8 ignore start -- @preserve -- Malformed rebuild input: retained Fiendish Resilience state disagrees with the admitted Warlock build and catalog. */
  if (Result.isFailure(fiendishResilience)) {
    return Result.fail(fiendishResilience.failure);
  }
  /* v8 ignore stop -- @preserve */
  const hitPoints = characterSheetHitPoints({
    ...input,
    currentHp: hitPointCapacity.success.currentHp,
  });
  if (Result.isFailure(hitPoints)) return Result.fail(hitPoints.failure);
  const commonState = availableSheetCommonState(input, {
    hitPoints: hitPoints.success,
    conditions: conditions.success,
    spentHitDice: spentHitDice.success,
    restFeatureUses: restFeatureUses.success,
    resourceExpenditures: resourceExpenditures.success,
    heroicInspiration: heroicInspiration.success,
    companion: companion.success,
    druidWildShapeKnownForms: druidWildShapeKnownForms.success,
    druidCircleLand: druidCircleLand.success,
    fiendishResilience: fiendishResilience.success,
  });

  if (isNonSpellcastingBuild(input.build)) {
    /* v8 ignore start -- @preserve -- Malformed rebuild input: a non-spellcasting build cannot carry ordinary or Pact Magic slot state. */
    if (
      input.spellSlotExpenditures !== undefined ||
      storedSpellSlotState !== undefined
    ) {
      return characterSheetIssue(
        "Non-spellcasting Character Sheet cannot carry Spell Slot state.",
      );
    }
    if (input.pactSlots !== undefined) {
      return characterSheetIssue(
        "Non-spellcasting Character Sheet cannot carry Pact Slot state.",
      );
    }
    /* v8 ignore stop -- @preserve */
    return characterSheetWithoutAttunementsIfDead<History>({
      sheet: { ...commonState, build: input.build },
      unitLibrary: input.unitLibrary,
    });
  }

  if (!isSpellcastingBuild(input.build)) {
    /* v8 ignore start -- @preserve -- The parsed CharacterBuild union is exhaustive between spellcasting and non-spellcasting variants. */
    return characterSheetIssue(
      "Character build spellcasting state is inconsistent.",
    );
    /* v8 ignore stop -- @preserve */
  }
  const build = input.build;
  const spellSlotState =
    storedSpellSlotState === undefined
      ? spellSlotStateFromInput({
          build,
          unitLibrary: input.unitLibrary,
          ...(input.spellSlotExpenditures === undefined
            ? {}
            : { spellSlotExpenditures: input.spellSlotExpenditures }),
        })
      : Result.succeed(storedSpellSlotState);
  if (Result.isFailure(spellSlotState)) {
    return Result.fail(spellSlotState.failure);
  }
  const pactSlotExpenditure = pactSlotExpenditureFromInput({
    build,
    ...(input.pactSlots === undefined ? {} : { pactSlots: input.pactSlots }),
  });
  /* v8 ignore start -- @preserve -- Malformed rebuild input: Pact Slot expenditure failed correlation with the parsed build capacity. */
  if (Result.isFailure(pactSlotExpenditure)) {
    return Result.fail(pactSlotExpenditure.failure);
  }
  /* v8 ignore stop -- @preserve */

  return characterSheetWithoutAttunementsIfDead<History>({
    sheet: {
      ...commonState,
      build,
      bookOfShadowsPresence: bookOfShadowsPresence.success,
      spellSlotExpenditures:
        spellSlotState.success.ordinarySpellSlotExpenditures,
      createdSpellSlots: spellSlotState.success.createdSpellSlots,
      pactSlotExpenditure: pactSlotExpenditure.success,
    },
    unitLibrary: input.unitLibrary,
  });
}

type AvailableSheetCommonState = Pick<
  CharacterSheet,
  | "companion"
  | "conditions"
  | "heroicInspiration"
  | "hitPoints"
  | "resourceExpenditures"
  | "restFeatureUses"
  | "spentHitDice"
> & {
  readonly druidCircleLand: CharacterSheet["druidCircleLand"];
  readonly druidWildShapeKnownForms: CharacterSheet["druidWildShapeKnownForms"];
  readonly fiendishResilience: CharacterSheet["fiendishResilience"];
};

function availableSheetCommonState(
  input: CharacterSheetInput<SheetBuildHistory>,
  state: AvailableSheetCommonState,
) {
  return {
    tag: "available" as const,
    characterId: input.characterId,
    hitPointMaximumReduction: input.hitPointMaximumReduction,
    exhaustionLevel: input.exhaustionLevel ?? 0,
    hitPoints: state.hitPoints,
    conditions: state.conditions,
    spentHitDice: state.spentHitDice,
    restFeatureUses: state.restFeatureUses,
    resourceExpenditures: state.resourceExpenditures,
    heroicInspiration: state.heroicInspiration,
    companion: state.companion,
    ...(state.druidWildShapeKnownForms === undefined
      ? {}
      : { druidWildShapeKnownForms: state.druidWildShapeKnownForms }),
    ...(state.druidCircleLand === undefined
      ? {}
      : { druidCircleLand: state.druidCircleLand }),
    ...(state.fiendishResilience === undefined
      ? {}
      : { fiendishResilience: state.fiendishResilience }),
  };
}

function bookOfShadowsPresenceFromInput(
  input: CharacterSheetInput<SheetBuildHistory>,
): Result.Result<
  CharacterSheetBookOfShadowsPresence | undefined,
  CharacterSheetIssue
> {
  if (!characterBuildHasBookOfShadows(input.build)) {
    /* v8 ignore start -- @preserve -- Malformed sheet input: Book of Shadows presence is supplied without the corresponding selected access. */
    return input.bookOfShadowsPresence === undefined
      ? Result.succeed(undefined)
      : characterSheetIssue(
          "Character Sheet Book of Shadows presence requires Book of Shadows selection.",
        );
    /* v8 ignore stop -- @preserve */
  }
  return Result.succeed(input.bookOfShadowsPresence ?? { tag: "onPerson" });
}

function statBlockCatalogState(statBlockCatalog: StatBlockCatalog | undefined) {
  return statBlockCatalog === undefined ? {} : { statBlockCatalog };
}

const STORED_CHARACTER_SHEET_FIELDS = {
  tag: true,
  characterId: true,
  build: true,
  hitPointMaximumReduction: true,
  exhaustionLevel: true,
  hitPoints: true,
  conditions: true,
  spentHitDice: true,
  restFeatureUses: true,
  resourceExpenditures: true,
  heroicInspiration: true,
  companion: true,
  druidWildShapeKnownForms: true,
  druidCircleLand: true,
  fiendishResilience: true,
  bookOfShadowsPresence: true,
  spellSlotExpenditures: true,
  createdSpellSlots: true,
  pactSlotExpenditure: true,
} satisfies Record<keyof StoredCharacterSheet, true>;

export function parseCharacterSheet(
  value: unknown,
  unitLibrary: UnitCatalog,
  statBlockCatalog?: StatBlockCatalog,
  supportProfile?: CharacterCreationSupportProfile,
): Result.Result<CharacterSheet, CharacterSheetSaveIssue> {
  if (!isRecord(value)) {
    return Result.fail({
      tag: "malformedCharacterSheetSave",
      message: "Expected a Character Sheet save.",
    });
  }
  if (value.formatVersion !== CHARACTER_SHEET_SAVE_FORMAT_VERSION) {
    return Result.fail({
      tag: "unsupportedCharacterSheetSaveFormat",
      message:
        value.formatVersion === undefined
          ? "Unversioned Character Sheet saves lack canonical development decisions."
          : `Expected Character Sheet save format version ${CHARACTER_SHEET_SAVE_FORMAT_VERSION}.`,
    });
  }
  if (!recordHasExactKeys(value, ["formatVersion", "sheet"])) {
    return Result.fail({
      tag: "malformedCharacterSheetSave",
      message:
        "Character Sheet save must contain exactly its format version and retained sheet.",
    });
  }
  return Result.flatMap(
    Result.mapError(
      parseStoredCharacterSheetState(value.sheet),
      ({ message }) => ({
        tag: "malformedCharacterSheetSave" as const,
        message,
      }),
    ),
    (retained) =>
      restoreCharacterSheet({
        retained,
        unitLibrary,
        ...statBlockCatalogState(statBlockCatalog),
        ...(supportProfile === undefined ? {} : { supportProfile }),
      }),
  );
}

function parseStoredCharacterSheetState(
  value: unknown,
): Result.Result<StoredCharacterSheet, CharacterSheetIssue> {
  if (!isRecord(value))
    return characterSheetIssue("Expected available Character Sheet.");
  return Result.flatMap(
    Result.mapError(decodeStoredCharacterBuild(value.build), sheetSchemaIssue),
    (build) => parseStoredCharacterSheetPlayState(value, build),
  );
}

function sheetSchemaIssue({
  message,
}: {
  readonly message: string;
}): CharacterSheetIssue {
  return { tag: "characterSheetIssue", message };
}

function parseStoredCharacterSheetPlayState(
  value: Readonly<Record<string, unknown>>,
  build: StoredCharacterBuild,
): Result.Result<StoredCharacterSheet, CharacterSheetIssue> {
  if (value.tag !== "available") {
    return characterSheetIssue("Expected available Character Sheet.");
  }
  if (typeof value.characterId !== "string") {
    return characterSheetIssue("Character Sheet requires character id.");
  }
  const extra = Object.keys(value).find(
    (key) => !Object.hasOwn(STORED_CHARACTER_SHEET_FIELDS, key),
  );
  if (extra !== undefined) {
    return characterSheetIssue(
      `Unexpected stored Character Sheet field: ${extra}.`,
    );
  }
  return Result.gen(function* () {
    const characterId = yield* Result.mapError(
      Schema.decodeUnknownResult(CharacterSheetIdSchema)(value.characterId),
      sheetSchemaIssue,
    );
    const hitPointMaximumReduction = yield* parseHp(
      value.hitPointMaximumReduction,
    );
    const exhaustionLevel = yield* parseStoredExhaustionLevel(
      value.exhaustionLevel,
    );
    const hitPoints = yield* parseStoredHitPoints(value.hitPoints);
    const conditions = yield* parseStoredConditions(value.conditions);
    const spentHitDice = yield* parseStoredSpentHitDice(value.spentHitDice);
    const restFeatureUses = yield* parseStoredRestFeatureUses(
      value.restFeatureUses,
    );
    const resourceExpenditures = yield* parseStoredResourceExpenditures(
      value.resourceExpenditures,
    );
    const heroicInspiration = yield* parseStoredHeroicInspiration(
      value.heroicInspiration,
    );
    const companion = yield* parseStoredCharacterSheetCompanion(
      value.companion,
    );
    const druidWildShapeKnownForms = yield* parseStoredDruidWildShapeKnownForms(
      value.druidWildShapeKnownForms,
    );
    const druidCircleLand = yield* parseStoredDruidCircleLand(
      value.druidCircleLand,
    );
    const fiendishResilience = yield* parseStoredFiendishResilience(
      value.fiendishResilience,
    );
    const common = {
      tag: "available" as const,
      characterId,
      build,
      hitPointMaximumReduction,
      exhaustionLevel,
      hitPoints,
      conditions,
      spentHitDice,
      restFeatureUses,
      resourceExpenditures,
      heroicInspiration,
      companion,
      ...(druidWildShapeKnownForms === undefined
        ? {}
        : { druidWildShapeKnownForms }),
      ...(druidCircleLand === undefined ? {} : { druidCircleLand }),
      ...(fiendishResilience === undefined ? {} : { fiendishResilience }),
    };
    if (
      value.spellSlotExpenditures === undefined &&
      value.createdSpellSlots === undefined &&
      value.pactSlotExpenditure === undefined &&
      value.bookOfShadowsPresence === undefined
    ) {
      return common;
    }
    const spellSlotExpenditures = yield* parseStoredSpellSlotExpenditures(
      value.spellSlotExpenditures,
    );
    const createdSpellSlots = yield* parseStoredCreatedSpellSlots(
      value.createdSpellSlots,
    );
    const pactSlotExpenditure = yield* parseStoredPactSlotExpenditure(
      value.pactSlotExpenditure,
    );
    const bookOfShadowsPresence = yield* parseStoredBookOfShadowsPresence(
      value.bookOfShadowsPresence,
    );
    return {
      ...common,
      spellSlotExpenditures,
      createdSpellSlots,
      pactSlotExpenditure,
      bookOfShadowsPresence,
    };
  });
}

export function restoreCharacterSheet(input: {
  readonly retained: StoredCharacterSheet;
  readonly unitLibrary: UnitCatalog;
  readonly statBlockCatalog?: StatBlockCatalog;
  readonly supportProfile?: CharacterCreationSupportProfile;
}): Result.Result<CharacterSheet, CharacterSheetRestoreIssue> {
  return Result.flatMap(
    Result.mapError(
      restoreCharacterBuild({
        retained: input.retained.build,
        unitLibrary: input.unitLibrary,
        ...(input.supportProfile === undefined
          ? {}
          : { supportProfile: input.supportProfile }),
      }),
      characterSheetDevelopmentIssue,
    ),
    (build) =>
      rebuildRetainedCharacterSheet({ ...input, build, kind: "restore" }),
  );
}

type Keys<T> = T extends unknown ? keyof T : never;

export function retainedPlayState(
  source: CharacterSheet | StoredCharacterSheet,
) {
  return {
    characterId: source.characterId,
    hitPointMaximumReduction: source.hitPointMaximumReduction,
    exhaustionLevel: source.exhaustionLevel,
    hitPoints: source.hitPoints,
    conditions: source.conditions,
    spentHitDice: source.spentHitDice,
    restFeatureUses: source.restFeatureUses,
    resourceExpenditures: source.resourceExpenditures,
    heroicInspiration: source.heroicInspiration,
    companion: source.companion,
    druidWildShapeKnownForms: source.druidWildShapeKnownForms,
    druidCircleLand: source.druidCircleLand,
    fiendishResilience: source.fiendishResilience,
    bookOfShadowsPresence: source.bookOfShadowsPresence,
    spellSlotExpenditures: source.spellSlotExpenditures,
    createdSpellSlots: source.createdSpellSlots,
    pactSlotExpenditure: source.pactSlotExpenditure,
  } satisfies Record<
    Exclude<Keys<CharacterSheet | StoredCharacterSheet>, "tag" | "build">,
    unknown
  >;
}

export type CharacterSheetGainSelections = Pick<
  CharacterSheetRebuildInput,
  | "druidWildShapeKnownFormStatBlockIds"
  | "druidCircleLand"
  | "fiendishResilience"
>;

type RetainedRebuildInput = {
  readonly build: CharacterBuild;
  readonly unitLibrary: UnitCatalog;
  readonly statBlockCatalog?: StatBlockCatalog;
} & (
  | { readonly kind: "restore"; readonly retained: StoredCharacterSheet }
  | {
      readonly kind: "gain";
      readonly retained: CharacterSheet;
      readonly choices: CharacterSheetGainSelections;
    }
);

export function rebuildRetainedCharacterSheet(
  input: RetainedRebuildInput,
): Result.Result<CharacterSheet, CharacterSheetIssue> {
  const { build, unitLibrary, statBlockCatalog } = input;
  const state = retainedPlayState(input.retained);
  const {
    hitPoints,
    spellSlotExpenditures: _spellSlotExpenditures,
    createdSpellSlots: _createdSpellSlots,
    pactSlotExpenditure,
    bookOfShadowsPresence,
    druidWildShapeKnownForms,
    druidCircleLand,
    fiendishResilience,
    ...unchanged
  } = state;
  if (hitPoints.tag === "positive" && hitPoints.currentHp === 0) {
    return characterSheetIssue(
      "Positive-HP Character Sheet requires positive current HP.",
    );
  }
  const book = retainedBookPresence(input, bookOfShadowsPresence);
  if (Result.isFailure(book)) return Result.fail(book.failure);
  const slots = retainedSlotsForRebuild(input, state);
  if (Result.isFailure(slots)) return Result.fail(slots.failure);
  const selections = retainedClassFeatureSelections({
    druidWildShapeKnownForms,
    druidCircleLand,
    fiendishResilience,
  });
  const acquisitions = input.kind === "gain" ? input.choices : {};
  return rebuildCharacterSheet(
    {
      // A carried field the rebuild doesn't take would be lost without an error.
      ...(unchanged satisfies Pick<
        CharacterSheetRebuildInput,
        keyof typeof unchanged
      >),
      build,
      unitLibrary,
      ...hitPointsFromRetainedState(hitPoints),
      ...statBlockCatalogState(statBlockCatalog),
      ...(pactSlotExpenditure === undefined
        ? {}
        : { pactSlots: pactSlotExpenditure }),
      ...(bookOfShadowsPresence === undefined ? {} : { bookOfShadowsPresence }),
      ...selections,
      ...acquisitions,
    },
    slots.success,
  );
}

function retainedBookPresence(
  input: RetainedRebuildInput,
  presence: CharacterSheet["bookOfShadowsPresence"],
): Result.Result<void, CharacterSheetIssue> {
  const gainsBook =
    input.kind === "gain" &&
    !characterBuildHasBookOfShadows(input.retained.build) &&
    characterBuildHasBookOfShadows(input.build);
  return gainsBook ||
    characterBuildHasBookOfShadows(input.build) === (presence !== undefined)
    ? Result.succeed(undefined)
    : characterSheetIssue(
        "Character Sheet Book of Shadows presence must match the selected build.",
      );
}

function retainedSlotsForRebuild(
  input: RetainedRebuildInput,
  state: ReturnType<typeof retainedPlayState>,
): Result.Result<
  CharacterSheetSpellSlotSourceState | undefined,
  CharacterSheetIssue
> {
  const gainsSpellcasting =
    input.kind === "gain" &&
    isNonSpellcastingBuild(input.retained.build) &&
    isSpellcastingBuild(input.build);
  if (!gainsSpellcasting)
    return retainedSpellSlots({
      ...state,
      build: input.build,
      unitLibrary: input.unitLibrary,
    });
  if (
    state.spellSlotExpenditures !== undefined ||
    state.createdSpellSlots !== undefined
  )
    return characterSheetIssue(
      "Non-spellcasting Character Sheet cannot carry Spell Slot state.",
    );
  return retainedSpellSlots({
    build: input.build,
    unitLibrary: input.unitLibrary,
    spellSlotExpenditures: [],
    createdSpellSlots: [],
    restFeatureUses: state.restFeatureUses,
  });
}

function retainedClassFeatureSelections({
  druidWildShapeKnownForms,
  druidCircleLand,
  fiendishResilience,
}: Pick<
  ReturnType<typeof retainedPlayState>,
  "druidWildShapeKnownForms" | "druidCircleLand" | "fiendishResilience"
>): CharacterSheetGainSelections {
  return {
    ...(druidWildShapeKnownForms === undefined
      ? {}
      : {
          druidWildShapeKnownFormStatBlockIds:
            druidWildShapeKnownForms.statBlockIds,
        }),
    ...(druidCircleLand === undefined ? {} : { druidCircleLand }),
    ...(fiendishResilience === undefined ? {} : { fiendishResilience }),
  };
}

function retainedSpellSlots(input: {
  readonly build: CharacterBuild;
  readonly unitLibrary: UnitCatalog;
  readonly spellSlotExpenditures: StoredCharacterSheet["spellSlotExpenditures"];
  readonly createdSpellSlots: StoredCharacterSheet["createdSpellSlots"];
  readonly restFeatureUses: readonly CharacterSheetRestFeatureUse[];
}): Result.Result<
  CharacterSheetSpellSlotSourceState | undefined,
  CharacterSheetIssue
> {
  const { build, unitLibrary, spellSlotExpenditures, createdSpellSlots } =
    input;
  if (!isSpellcastingBuild(build)) {
    return spellSlotExpenditures === undefined &&
      createdSpellSlots === undefined
      ? Result.succeed(undefined)
      : characterSheetIssue(
          "Non-spellcasting Character Sheet cannot carry Spell Slot state.",
        );
  }
  if (spellSlotExpenditures === undefined || createdSpellSlots === undefined) {
    return characterSheetIssue(
      "Spellcasting Character Sheet requires ordinary and created Spell Slot state.",
    );
  }
  return validateSpellSlotSourceState({
    build,
    unitLibrary,
    spellSlotState: {
      ordinarySpellSlotExpenditures: spellSlotExpenditures,
      createdSpellSlots,
    },
    restFeatureUses: input.restFeatureUses,
  });
}

function hitPointsFromRetainedState(
  hitPoints: StoredCharacterSheetHitPoints,
): CharacterSheetHitPointsInput {
  const { tempHp } = hitPoints;
  return Match.value(hitPoints).pipe(
    Match.when({ tag: "positive" }, ({ currentHp }) => ({ currentHp, tempHp })),
    Match.when({ tag: "knockedOut" }, () => ({
      currentHp: Hp(1),
      tempHp,
      positiveHpUnconscious: CHARACTER_SHEET_KNOCKED_OUT_UNCONSCIOUS,
    })),
    Match.when({ tag: "zero" }, ({ lifecycle }) => ({
      currentHp: Hp(0),
      tempHp,
      zeroHpLifecycle: lifecycle,
    })),
    Match.exhaustive,
  );
}

const decodeRuntimeDevelopment = Schema.decodeUnknownResult(
  StoredCharacterDevelopmentSchema,
  STRICT_OBJECT_PARSE_OPTIONS,
);
const decodeRuntimeEquipment = Schema.decodeUnknownResult(
  RetainedCharacterEquipmentSchema,
  STRICT_OBJECT_PARSE_OPTIONS,
);
const decodeRuntimePreparation = Schema.decodeUnknownResult(
  CharacterPreparedSpellSelectionsSchema,
  STRICT_OBJECT_PARSE_OPTIONS,
);

export function parseFreshCharacterSheet(
  value: unknown,
  unitLibrary: UnitCatalog,
  statBlockCatalog?: StatBlockCatalog,
  supportProfile?: CharacterCreationSupportProfile,
): Result.Result<FreshCharacterSheet, CharacterSheetIssue> {
  if (!isRecord(value)) return characterSheetIssue("Expected Character Sheet.");
  if (value.tag !== "available") {
    return characterSheetIssue("Expected available Character Sheet.");
  }
  return Result.gen(function* () {
    const { build, retained } = yield* parseFreshBuildClaims(
      value.build,
      unitLibrary,
      supportProfile,
    );
    const state = yield* parseStoredCharacterSheetPlayState(value, retained);
    const sheet = yield* rebuildRetainedCharacterSheet({
      kind: "restore",
      build,
      retained: state,
      unitLibrary,
      ...statBlockCatalogState(statBlockCatalog),
    });
    return yield* requireFreshCharacterSheet(sheet, unitLibrary);
  });
}

function parseFreshBuildClaims(
  value: unknown,
  unitLibrary: UnitCatalog,
  supportProfile: CharacterCreationSupportProfile | undefined,
): Result.Result<
  { readonly build: CharacterBuild; readonly retained: StoredCharacterBuild },
  CharacterSheetIssue
> {
  if (!isRecord(value) || !isRecord(value.equipment)) {
    return characterSheetIssue(
      "Fresh Character Sheet requires Character Build claims.",
    );
  }
  const { equipment: claims } = value;
  return Result.gen(function* () {
    const development = yield* Result.mapError(
      decodeRuntimeDevelopment(value.development),
      sheetSchemaIssue,
    );
    const earned = yield* Result.mapError(
      restoreCharacterDevelopment({
        development,
        unitLibrary,
        ...(supportProfile === undefined ? {} : { supportProfile }),
      }),
      (cause) =>
        sheetSchemaIssue({ message: characterDevelopmentIssueMessage(cause) }),
    );
    const equipment = yield* Result.mapError(
      decodeRuntimeEquipment({
        owned: claims.owned,
        loadout: claims.loadout,
        ...(claims.attunements === undefined
          ? {}
          : { attunements: claims.attunements }),
      }),
      sheetSchemaIssue,
    );
    const expected = yield* Result.mapError(
      retainCharacterBuild({
        build: earned,
        unitLibrary,
        ...(supportProfile === undefined ? {} : { supportProfile }),
      }),
      (cause) =>
        sheetSchemaIssue({ message: characterDevelopmentIssueMessage(cause) }),
    );
    const mutableFeatureSelections = yield* Result.mapError(
      Schema.decodeUnknownResult(CharacterMutableFeatureSelectionsSchema)(
        claimedMutableFeatureSelections(
          value.features,
          expected.mutableFeatureSelections,
        ),
      ),
      sheetSchemaIssue,
    );
    const preparedSpells = yield* Result.mapError(
      decodeRuntimePreparation(
        claimedMutablePreparation(
          value.spellcasting,
          earned,
          expected.preparedSpells,
        ),
      ),
      sheetSchemaIssue,
    );
    const build = yield* Result.mapError(
      restoreCharacterBuildPlayState({
        build: earned,
        mutableFeatureSelections,
        equipment,
        preparedSpells,
        unitLibrary,
      }),
      (cause) =>
        sheetSchemaIssue({ message: characterDevelopmentIssueMessage(cause) }),
    );
    if (canonicalStructuralKey(build) !== canonicalStructuralKey(value)) {
      return yield* characterSheetIssue(
        "Fresh Character Sheet Build claims must match the reconstructed Build.",
      );
    }
    return {
      build,
      retained: {
        development,
        equipment,
        preparedSpells,
        mutableFeatureSelections,
      },
    };
  });
}

function claimedMutableFeatureSelections(
  value: unknown,
  expected: StoredCharacterBuild["mutableFeatureSelections"],
) {
  const features: readonly unknown[] = Array.isArray(value) ? value : [];
  return expected.map(({ kind, featureUnitId }) => {
    if (kind === "weaponMastery") {
      return {
        kind,
        featureUnitId,
        selectedWeaponUnitIds: features.flatMap((feature) =>
          isRecord(feature) &&
          feature.kind === "selectedClassChoice" &&
          feature.selectedFromUnitId === featureUnitId
            ? [feature.unitId]
            : [],
        ),
      };
    }
    const owned = features.find(
      (feature) =>
        isRecord(feature) &&
        feature.kind === "selectedClassChoice" &&
        feature.unitId === featureUnitId &&
        isRecord(feature.selectedOption) &&
        feature.selectedOption.kind === "attackRollDefense",
    );
    return {
      kind,
      featureUnitId,
      selection:
        isRecord(owned) && isRecord(owned.selectedOption)
          ? owned.selectedOption.selection
          : undefined,
    };
  });
}

function claimedMutablePreparation(
  spellcasting: unknown,
  earned: CharacterBuild,
  expected: StoredCharacterBuild["preparedSpells"],
) {
  const sources: readonly unknown[] =
    isRecord(spellcasting) && Array.isArray(spellcasting.sources)
      ? spellcasting.sources
      : [];
  return (earned.spellcasting?.sources ?? []).flatMap(
    ({ sourceUnitId, preparedSpells }) => {
      const source = sources.find(
        (candidate) =>
          isRecord(candidate) && candidate.sourceUnitId === sourceUnitId,
      );
      const claimed = isRecord(source) ? source.preparedSpells : undefined;
      if (
        !expected.some((row) => row.sourceUnitId === sourceUnitId) &&
        canonicalStructuralKey(claimed) ===
          canonicalStructuralKey(preparedSpells)
      )
        return [];
      return [{ sourceUnitId, preparedSpellIds: claimed }];
    },
  );
}

function requireFreshCharacterSheet(
  sheet: CharacterSheet,
  unitLibrary: UnitCatalog,
): Result.Result<FreshCharacterSheet, CharacterSheetIssue> {
  const maximum = characterSheetHitPointCapacity({
    build: sheet.build,
    unitLibrary,
    currentHp:
      sheet.hitPoints.tag === "positive"
        ? sheet.hitPoints.currentHp
        : sheet.hitPoints.tag === "knockedOut"
          ? Hp(1)
          : Hp(0),
    hitPointMaximumReduction: sheet.hitPointMaximumReduction,
  });
  if (
    Result.isFailure(maximum) ||
    sheet.hitPoints.tag !== "positive" ||
    maximum.success.currentHp !== maximum.success.hitPointMaximum
  ) {
    return characterSheetIssue(
      "Fresh Character Sheet requires full current Hit Points.",
    );
  }
  const fresh = freshCharacterSheetFromParsedState(sheet);
  return Result.isSuccess(fresh)
    ? Result.succeed(fresh.success)
    : characterSheetIssue(fresh.failure);
}

function heroicInspirationFromInput(
  input: Pick<CharacterSheetInput, "heroicInspiration">,
): Result.Result<CharacterSheetHeroicInspiration, CharacterSheetIssue> {
  const state =
    input.heroicInspiration ?? CHARACTER_SHEET_NO_HEROIC_INSPIRATION;
  /* v8 ignore start -- @preserve -- Malformed typed input: Heroic Inspiration carries a tag outside its closed state union. */
  return state.tag === CHARACTER_SHEET_NO_HEROIC_INSPIRATION.tag ||
    state.tag === CHARACTER_SHEET_HEROIC_INSPIRATION_AVAILABLE.tag
    ? Result.succeed(state)
    : characterSheetIssue("Expected Character Sheet Heroic Inspiration state.");
  /* v8 ignore stop -- @preserve */
}

function parseStoredHeroicInspiration(
  value: unknown,
): Result.Result<CharacterSheetHeroicInspiration, CharacterSheetIssue> {
  /* v8 ignore start -- @preserve -- Malformed stored sheet: Heroic Inspiration is absent or not a closed tagged-state record. */
  if (!isRecord(value)) {
    return characterSheetIssue(
      "Character Sheet requires Heroic Inspiration state.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (value.tag === CHARACTER_SHEET_NO_HEROIC_INSPIRATION.tag) {
    return Result.succeed(CHARACTER_SHEET_NO_HEROIC_INSPIRATION);
  }
  if (value.tag === CHARACTER_SHEET_HEROIC_INSPIRATION_AVAILABLE.tag) {
    return Result.succeed(CHARACTER_SHEET_HEROIC_INSPIRATION_AVAILABLE);
  }
  /* v8 ignore start -- @preserve -- Malformed stored sheet: Heroic Inspiration carries a tag outside the closed none/available roster. */
  return characterSheetIssue(
    "Expected Character Sheet Heroic Inspiration state.",
  );
  /* v8 ignore stop -- @preserve */
}

function parseStoredExhaustionLevel(
  value: unknown,
): Result.Result<CharacterSheetExhaustionLevel, CharacterSheetIssue> {
  const exhaustionLevel = CHARACTER_SHEET_EXHAUSTION_LEVELS.find(
    (candidate) => candidate === value,
  );
  if (exhaustionLevel !== undefined) return Result.succeed(exhaustionLevel);
  /* v8 ignore start -- @preserve -- Malformed stored sheet: Exhaustion is not an integer in the closed 0-through-6 range. */
  return characterSheetIssue(
    "Character Sheet Exhaustion level must be an integer from 0 to 6.",
  );
  /* v8 ignore stop -- @preserve */
}

function spentHitDiceFromInput(
  input: Pick<
    CharacterSheetInput<SheetBuildHistory>,
    "build" | "spentHitDice" | "unitLibrary"
  >,
): Result.Result<
  readonly CharacterSheetSpentHitDiePool[],
  CharacterSheetIssue
> {
  const capacity = characterBuildHitDice(input.build, input.unitLibrary);
  /* v8 ignore next -- @preserve -- Malformed build/catalog correlation: admitted class progression must still yield its Hit Die capacities. */
  if (Result.isFailure(capacity)) return Result.fail(capacity.failure);
  const spentHitDice = input.spentHitDice ?? [];
  const spentByClass = new Map<UnitRecord["id"], ResourceCount>();
  for (const spent of spentHitDice) {
    /* v8 ignore start -- @preserve -- Malformed sheet input: spent Hit Dice duplicates a class pool. */
    if (spentByClass.has(spent.classUnitId)) {
      return characterSheetIssue("Spent Hit Dice state must not duplicate.");
    }
    /* v8 ignore stop -- @preserve */
    spentByClass.set(spent.classUnitId, spent.spent);
  }
  const capacityByClass = new Map(
    capacity.success.map((pool) => [pool.classUnitId, pool]),
  );
  const result = [];
  for (const spent of spentHitDice) {
    const pool = capacityByClass.get(spent.classUnitId);
    /* v8 ignore start -- @preserve -- Malformed sheet input: a spent Hit Die pool names no class retained by the build. */
    if (pool === undefined) {
      return characterSheetIssue(
        "Spent Hit Dice state must match build Hit Dice exactly.",
      );
    }
    /* v8 ignore stop -- @preserve */
    /* v8 ignore start -- @preserve -- Malformed sheet input: a spent Hit Die count is nonintegral, negative, or above its build-derived pool. */
    if (
      !Number.isInteger(spent.spent) ||
      spent.spent < 0 ||
      spent.spent > pool.total
    ) {
      return characterSheetIssue(
        "Spent Hit Dice state cannot exceed build Hit Dice.",
      );
    }
    /* v8 ignore stop -- @preserve */
    if (spent.spent > 0) {
      result.push({
        classUnitId: spent.classUnitId,
        spent: resourceCount(spent.spent),
      });
    }
  }
  return Result.succeed(result);
}

function restFeatureUsesFromInput(
  input: Pick<
    CharacterSheetInput<SheetBuildHistory>,
    "build" | "restFeatureUses" | "unitLibrary"
  >,
): Result.Result<readonly CharacterSheetRestFeatureUse[], CharacterSheetIssue> {
  const uses = input.restFeatureUses ?? [];
  const usedFeatureTags = new Set<string>();
  for (const use of uses) {
    /* v8 ignore start -- @preserve -- Malformed sheet input: retained rest-feature use state must explicitly record Long-Rest use. */
    if (use.usedSinceLongRest !== true) {
      return characterSheetIssue("Expected supported rest feature use state.");
    }
    /* v8 ignore stop -- @preserve */
    const useKey = restFeatureUseStateKey(use);
    /* v8 ignore start -- @preserve -- Malformed sheet input: rest-feature use state duplicates the same feature or spell-recipient lockout key. */
    if (usedFeatureTags.has(useKey)) {
      return characterSheetIssue("Rest feature use state must not duplicate.");
    }
    /* v8 ignore stop -- @preserve */
    const featureUseState = restFeatureUseStateMatchesBuild(input, use);
    if (Result.isFailure(featureUseState))
      return Result.fail(featureUseState.failure);
    usedFeatureTags.add(useKey);
  }
  return Result.succeed([...uses]);
}

function restFeatureUseStateKey(use: CharacterSheetRestFeatureUse): string {
  return Match.value(use).pipe(
    Match.when(
      { tag: SPELL_RECIPIENT_REST_LOCKOUT_TAG },
      ({ tag, spellId }) => `${tag}:${spellId}`,
    ),
    Match.when(
      { tag: RESOURCE_RECOVERY_REST_FEATURE_TAG },
      ({ tag, featureUnitId }) => `${tag}:${featureUnitId}`,
    ),
    Match.when(
      { tag: RESOURCE_EXCHANGE_REST_FEATURE_TAG },
      ({ tag, featureUnitId, spend }) =>
        `${tag}:${featureUnitId}:${resourceExchangeSpendKey(spend)}`,
    ),
    Match.when({ tag: COMMUNE_CASTING_REST_FEATURE_TAG }, ({ tag }) => tag),
    Match.exhaustive,
  );
}

function restFeatureUseStateMatchesBuild(
  input: Pick<CharacterSheetInput<SheetBuildHistory>, "build" | "unitLibrary">,
  use: CharacterSheetRestFeatureUse,
): Result.Result<void, CharacterSheetIssue> {
  if (use.tag === SPELL_RECIPIENT_REST_LOCKOUT_TAG) {
    const profile = characterSheetSpellRestBenefitProfile({
      spellId: use.spellId,
      unitLibrary: input.unitLibrary,
    });
    /* v8 ignore start -- @preserve -- Malformed retained rest state: a spell lockout must reference the admitted rest-benefit profile that created it. */
    if (Result.isFailure(profile)) {
      return characterSheetIssue(
        "Spell recipient rest lockout requires an admitted spell rest-benefit profile.",
      );
    }
    /* v8 ignore stop -- @preserve */
    return Result.succeed(undefined);
  }
  if (use.tag === COMMUNE_CASTING_REST_FEATURE_TAG) {
    /* v8 ignore start -- @preserve -- Malformed Commune state: the retained cast count is not a positive integer. */
    if (!Number.isInteger(use.castCount) || use.castCount < 1) {
      return characterSheetIssue(
        "Commune cast count requires a positive integer count.",
      );
    }
    /* v8 ignore stop -- @preserve */
    return Result.succeed(undefined);
  }
  if (use.tag === RESOURCE_RECOVERY_REST_FEATURE_TAG) {
    return resourceRecoveryUseMatchesBuild(input, use.featureUnitId);
  }
  return resourceExchangeUseMatchesBuild(input, use);
}

function resourceRecoveryUseMatchesBuild(
  input: Pick<CharacterSheetInput<SheetBuildHistory>, "build" | "unitLibrary">,
  featureUnitId: UnitRecord["id"],
): Result.Result<void, CharacterSheetIssue> {
  const unit = characterBuildFeatureUnitIds(
    input.build,
    input.unitLibrary,
  ).includes(featureUnitId)
    ? input.unitLibrary.getUnit(featureUnitId)
    : Option.none();
  const recovery = Option.isSome(unit)
    ? featureResourceRecovery(unit.value)
    : undefined;
  return recovery?.limit === undefined
    ? characterSheetIssue(
        "Resource recovery use state requires an earned recovery limited until a Long Rest.",
      )
    : Result.succeed(undefined);
}

function resourceExchangeUseMatchesBuild(
  input: Pick<CharacterSheetInput<SheetBuildHistory>, "build" | "unitLibrary">,
  use: Extract<
    CharacterSheetRestFeatureUse,
    { readonly tag: typeof RESOURCE_EXCHANGE_REST_FEATURE_TAG }
  >,
): Result.Result<void, CharacterSheetIssue> {
  const exchange = characterSheetResourceExchange({
    build: input.build,
    unitLibrary: input.unitLibrary,
    featureUnitId: use.featureUnitId,
    spend: use.spend,
  });
  if (Result.isFailure(exchange)) return Result.fail(exchange.failure);
  return exchange.success.limit?.kind === "once_until_rest_finished"
    ? Result.succeed(undefined)
    : characterSheetIssue(
        "Resource exchange use state requires an exchange limited until a Long Rest.",
      );
}

function conditionsFromInput(
  conditions: readonly CharacterSheetCondition[],
): Result.Result<readonly CharacterSheetCondition[], CharacterSheetIssue> {
  const active = new Set<CharacterSheetCondition>();
  for (const condition of conditions) {
    /* v8 ignore start -- @preserve -- Malformed sheet input: a condition is outside the closed non-Unconscious roster or is duplicated. */
    if (!CHARACTER_SHEET_CONDITIONS.some((allowed) => allowed === condition)) {
      return characterSheetIssue(
        "Character Sheet condition state must contain supported non-Unconscious conditions.",
      );
    }
    if (active.has(condition)) {
      return characterSheetIssue(
        "Character Sheet condition state must not duplicate.",
      );
    }
    /* v8 ignore stop -- @preserve */
    active.add(condition);
  }
  return Result.succeed([...conditions]);
}

function parseStoredSpentHitDice(
  value: unknown,
): Result.Result<
  readonly CharacterSheetSpentHitDiePool[],
  CharacterSheetIssue
> {
  /* v8 ignore start -- @preserve -- Malformed stored sheet: spent Hit Dice state is absent, non-list, or contains an invalid entry/count shape. */
  if (!Array.isArray(value)) {
    return characterSheetIssue(
      "Character Sheet requires spent Hit Dice state.",
    );
  }
  const spentHitDice = [];
  for (const spent of value) {
    if (!isRecord(spent) || typeof spent.classUnitId !== "string") {
      return characterSheetIssue("Expected spent Hit Dice state.");
    }
    if (!recordHasExactKeys(spent, ["classUnitId", "spent"])) {
      return characterSheetIssue(
        "Spent Hit Dice state must contain exactly class Unit id and spent count.",
      );
    }
    const spentCount = parseResourceCount(spent.spent);
    if (Result.isFailure(spentCount)) return Result.fail(spentCount.failure);
    /* v8 ignore stop -- @preserve */
    const classUnitId = Schema.decodeUnknownResult(UnitId)(spent.classUnitId);
    if (Result.isFailure(classUnitId))
      return characterSheetIssue(classUnitId.failure.message);
    spentHitDice.push({
      classUnitId: classUnitId.success,
      spent: spentCount.success,
    });
  }
  return Result.succeed(spentHitDice);
}

function parseStoredConditions(
  value: unknown,
): Result.Result<readonly CharacterSheetCondition[], CharacterSheetIssue> {
  /* v8 ignore start -- @preserve -- Malformed stored sheet: condition state is absent, non-list, or contains a value outside the closed condition roster. */
  if (!Array.isArray(value)) {
    return characterSheetIssue("Character Sheet requires condition state.");
  }
  const conditions: CharacterSheetCondition[] = [];
  for (const condition of value) {
    if (typeof condition !== "string") {
      return characterSheetIssue("Expected Character Sheet condition.");
    }
    const supportedCondition = CHARACTER_SHEET_CONDITIONS.find(
      (allowed) => allowed === condition,
    );
    if (supportedCondition === undefined) {
      return characterSheetIssue(
        "Character Sheet condition state must contain supported non-Unconscious conditions.",
      );
    }
    /* v8 ignore stop -- @preserve */
    conditions.push(supportedCondition);
  }
  return Result.succeed(conditions);
}

type StoredRestFeatureUseParser = (
  use: Readonly<Record<string, unknown>>,
) => Result.Result<CharacterSheetRestFeatureUse, CharacterSheetIssue>;

const STORED_REST_FEATURE_USE_PARSERS: {
  readonly [Tag in CharacterSheetRestFeatureUse["tag"]]: StoredRestFeatureUseParser;
} = {
  [SPELL_RECIPIENT_REST_LOCKOUT_TAG]: parseStoredSpellRecipientRestLockout,
  [RESOURCE_RECOVERY_REST_FEATURE_TAG]: parseStoredResourceRecoveryUse,
  [RESOURCE_EXCHANGE_REST_FEATURE_TAG]: parseStoredResourceExchangeUse,
  [COMMUNE_CASTING_REST_FEATURE_TAG]: parseStoredCommuneCastingUse,
};

function storedRestFeatureUseParser(
  tag: unknown,
): StoredRestFeatureUseParser | undefined {
  return typeof tag === "string" &&
    Object.hasOwn(STORED_REST_FEATURE_USE_PARSERS, tag)
    ? STORED_REST_FEATURE_USE_PARSERS[
        tag as CharacterSheetRestFeatureUse["tag"]
      ]
    : undefined;
}

function parseStoredRestFeatureUses(
  value: unknown,
): Result.Result<readonly CharacterSheetRestFeatureUse[], CharacterSheetIssue> {
  /* v8 ignore start -- @preserve -- Malformed stored sheet: rest-feature use state is not a list of exact supported tagged records. */
  if (!Array.isArray(value)) {
    return characterSheetIssue("Expected Character Sheet rest feature uses.");
  }
  const uses: CharacterSheetRestFeatureUse[] = [];
  for (const use of value) {
    if (!isRecord(use)) {
      return characterSheetIssue("Expected Character Sheet rest feature use.");
    }
    const parser = storedRestFeatureUseParser(use.tag);
    if (parser === undefined || use.usedSinceLongRest !== true) {
      return characterSheetIssue("Expected supported rest feature use state.");
    }
    /* v8 ignore stop -- @preserve */
    const parsed = parser(use);
    if (Result.isFailure(parsed)) return Result.fail(parsed.failure);
    uses.push(parsed.success);
  }
  return Result.succeed(uses);
}

function parseStoredSpellRecipientRestLockout(
  use: Readonly<Record<string, unknown>>,
): Result.Result<
  Extract<
    CharacterSheetRestFeatureUse,
    { readonly tag: typeof SPELL_RECIPIENT_REST_LOCKOUT_TAG }
  >,
  CharacterSheetIssue
> {
  /* v8 ignore start -- @preserve -- Malformed retained spell-recipient lockout does not match the canonical exact record. */
  if (!recordHasExactKeys(use, ["tag", "spellId", "usedSinceLongRest"])) {
    return characterSheetIssue(
      "Spell recipient rest lockout state must contain exactly tag, spell Unit id, and Long Rest use flag.",
    );
  }
  if (typeof use.spellId !== "string") {
    return characterSheetIssue(
      "Spell recipient rest lockout requires a spell Unit id.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const spellId = Schema.decodeUnknownResult(UnitId)(use.spellId);
  if (Result.isFailure(spellId))
    return characterSheetIssue(spellId.failure.message);
  return Result.succeed({
    tag: SPELL_RECIPIENT_REST_LOCKOUT_TAG,
    spellId: spellId.success,
    usedSinceLongRest: true,
  });
}

function parseStoredResourceRecoveryUse(
  use: Readonly<Record<string, unknown>>,
): Result.Result<
  Extract<
    CharacterSheetRestFeatureUse,
    { readonly tag: typeof RESOURCE_RECOVERY_REST_FEATURE_TAG }
  >,
  CharacterSheetIssue
> {
  if (!recordHasExactKeys(use, ["tag", "featureUnitId", "usedSinceLongRest"])) {
    return characterSheetIssue(
      "Resource recovery use must contain exactly tag, feature Unit id, and Long Rest use flag.",
    );
  }
  const featureUnitId = Schema.decodeUnknownResult(UnitId)(use.featureUnitId);
  if (Result.isFailure(featureUnitId))
    return characterSheetIssue(featureUnitId.failure.message);
  return Result.succeed({
    tag: RESOURCE_RECOVERY_REST_FEATURE_TAG,
    featureUnitId: featureUnitId.success,
    usedSinceLongRest: true,
  });
}

function parseStoredResourceExchangeUse(
  use: Readonly<Record<string, unknown>>,
): Result.Result<
  Extract<
    CharacterSheetRestFeatureUse,
    { readonly tag: typeof RESOURCE_EXCHANGE_REST_FEATURE_TAG }
  >,
  CharacterSheetIssue
> {
  if (
    !recordHasExactKeys(use, [
      "tag",
      "featureUnitId",
      "spend",
      "usedSinceLongRest",
    ])
  ) {
    return characterSheetIssue(
      "Resource exchange use must contain exactly tag, feature Unit id, spend, and Long Rest use flag.",
    );
  }
  const featureUnitId = Schema.decodeUnknownResult(UnitId)(use.featureUnitId);
  if (Result.isFailure(featureUnitId))
    return characterSheetIssue(featureUnitId.failure.message);
  const spend = Schema.decodeUnknownResult(ResourceExchangeSpendSchema)(
    use.spend,
    STRICT_OBJECT_PARSE_OPTIONS,
  );
  if (Result.isFailure(spend))
    return characterSheetIssue(spend.failure.message);
  return Result.succeed({
    tag: RESOURCE_EXCHANGE_REST_FEATURE_TAG,
    featureUnitId: featureUnitId.success,
    spend: spend.success,
    usedSinceLongRest: true,
  });
}

function parseStoredCommuneCastingUse(
  use: Readonly<Record<string, unknown>>,
): Result.Result<
  Extract<
    CharacterSheetRestFeatureUse,
    { readonly tag: typeof COMMUNE_CASTING_REST_FEATURE_TAG }
  >,
  CharacterSheetIssue
> {
  /* v8 ignore start -- @preserve -- Malformed stored sheet: Commune use state has extra fields or an invalid cast-count value. */
  if (!recordHasExactKeys(use, ["tag", "usedSinceLongRest", "castCount"])) {
    return characterSheetIssue(
      "Commune casting state must contain exactly tag, Long Rest use flag, and cast count.",
    );
  }
  const castCount = parseResourceCount(use.castCount);
  if (Result.isFailure(castCount)) return Result.fail(castCount.failure);
  /* v8 ignore stop -- @preserve */
  return Result.succeed({
    tag: COMMUNE_CASTING_REST_FEATURE_TAG,
    usedSinceLongRest: true,
    castCount: castCount.success,
  });
}
