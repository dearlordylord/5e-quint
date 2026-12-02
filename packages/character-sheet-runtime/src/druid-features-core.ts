// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.druid-circle-land-spell-access
import {
  characterBuildDruidWildShapeFacts,
  characterBuildFeatureUnitIds,
  classLevelForUnit,
  messageForDruidWildShapeKnownFormIssue,
  replaceDruidWildShapeKnownForm,
  validateDruidWildShapeKnownFormIssues,
  type DruidWildShapeKnownFormIssue,
  type CharacterBuildProjection,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { StatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog-contract";
import {
  DRUID_CIRCLE_LAND_CHOICES,
  type DruidCircleLandChoice,
  type LandChoicePreparedSpellAccessGrant,
  type UnitRecord,
} from "@dnd/surface/surface/types";
import { Result, Match, Option } from "effect";

import { featurePreparedSpellIdsForBuild } from "./class-feature-spells.ts";
import { projectCharacterSheetClassFeature } from "./character-feature-projection.ts";
import {
  characterSheetIssue,
  type CharacterSheet,
  type CharacterSheetDruidCircleLand,
  type CharacterSheetDruidCircleLandPreparedSpellAccess,
  type CharacterSheetDruidWildShapeKnownForms,
  type CharacterSheetInput,
  type SheetBuildHistory,
  type CharacterSheetIssue,
  type CharacterSheetLongRestInput,
} from "./sheet-types.ts";

type DruidWildShapeKnownFormsConstructionIssue =
  | {
      readonly code:
        | "wildShapeKnownFormsUnexpected"
        | "wildShapeKnownFormsRequired"
        | "wildShapeKnownFormsInvalid";
    }
  | DruidWildShapeKnownFormIssue;

export function characterSheetDruidWildShapeKnownForms(
  sheet: CharacterSheet<SheetBuildHistory>,
): CharacterSheetDruidWildShapeKnownForms | undefined {
  return sheet.druidWildShapeKnownForms;
}

export function characterSheetDruidCircleLandPreparedSpellAccess(input: {
  readonly sheet: CharacterSheet<SheetBuildHistory>;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  CharacterSheetDruidCircleLandPreparedSpellAccess | undefined,
  CharacterSheetIssue
> {
  return druidCircleLandPreparedSpellAccessForBuild({
    build: input.sheet.build,
    unitLibrary: input.unitLibrary,
    circleLand: input.sheet.druidCircleLand,
  });
}

export function druidWildShapeKnownFormsFromInputWithStatBlockCatalog(
  input: Pick<
    CharacterSheetInput<SheetBuildHistory>,
    "build" | "unitLibrary" | "druidWildShapeKnownFormStatBlockIds"
  > & { readonly statBlockCatalog: StatBlockCatalog },
): Result.Result<
  CharacterSheetDruidWildShapeKnownForms | undefined,
  CharacterSheetIssue
> {
  const result =
    druidWildShapeKnownFormsConstructionWithStatBlockCatalog(input);
  if (Result.isSuccess(result)) return Result.succeed(result.success);
  const issue = result.failure[0];
  /* v8 ignore start -- @preserve -- These translations describe malformed or unsupported stored known-form inputs rejected during construction. */
  if ("statBlockId" in issue) {
    return characterSheetIssue(messageForDruidWildShapeKnownFormIssue(issue));
  }
  return Match.value(issue.code).pipe(
    Match.when("wildShapeKnownFormsUnexpected", () =>
      characterSheetIssue(
        "Wild Shape known forms require the Druid Wild Shape feature.",
      ),
    ),
    Match.when("wildShapeKnownFormsRequired", () =>
      characterSheetIssue(
        "Wild Shape known forms require selected Beast Stat Block identities.",
      ),
    ),
    Match.when("wildShapeKnownFormsInvalid", () =>
      characterSheetIssue("Wild Shape known form state is invalid."),
    ),
    Match.when("wildShapeKnownFormCountMismatch", () =>
      characterSheetIssue(
        messageForDruidWildShapeKnownFormIssue({
          code: "wildShapeKnownFormCountMismatch",
        }),
      ),
    ),
    Match.exhaustive,
  );
  /* v8 ignore stop -- @preserve */
}

export function druidWildShapeKnownFormsConstructionWithStatBlockCatalog(
  input: Pick<
    CharacterSheetInput<SheetBuildHistory>,
    "build" | "unitLibrary" | "druidWildShapeKnownFormStatBlockIds"
  > & { readonly statBlockCatalog: StatBlockCatalog },
): Result.Result<
  CharacterSheetDruidWildShapeKnownForms | undefined,
  ReadonlyNonEmptyArray<DruidWildShapeKnownFormsConstructionIssue>
> {
  const facts = characterBuildDruidWildShapeFacts({
    build: input.build,
    unitLibrary: input.unitLibrary,
  });
  /* v8 ignore start -- @preserve -- Build-owned Wild Shape feature ids and their Unit facts are correlated by Character Build parsing. */
  if (Result.isFailure(facts)) {
    return Result.fail([{ code: "wildShapeKnownFormsInvalid" }]);
  }
  /* v8 ignore stop -- @preserve */
  if (facts.success === undefined) {
    return input.druidWildShapeKnownFormStatBlockIds === undefined
      ? Result.succeed(undefined)
      : Result.fail([{ code: "wildShapeKnownFormsUnexpected" }]);
  }
  if (input.druidWildShapeKnownFormStatBlockIds === undefined) {
    return Result.fail([{ code: "wildShapeKnownFormsRequired" }]);
  }
  const knownFormIssues = validateDruidWildShapeKnownFormIssues({
    facts: facts.success,
    knownFormStatBlockIds: input.druidWildShapeKnownFormStatBlockIds,
    statBlockCatalog: input.statBlockCatalog,
  });
  if (knownFormIssues !== undefined) return Result.fail(knownFormIssues);
  return Result.succeed({
    statBlockIds: input.druidWildShapeKnownFormStatBlockIds,
  });
}

export function druidCircleLandFromInput(
  input: Pick<
    CharacterSheetInput<SheetBuildHistory>,
    "build" | "unitLibrary" | "druidCircleLand"
  >,
): Result.Result<
  CharacterSheetDruidCircleLand | undefined,
  CharacterSheetIssue
> {
  const choices = druidCircleLandChoicesForBuild({
    build: input.build,
    unitLibrary: input.unitLibrary,
  });
  /* v8 ignore next -- @preserve -- Malformed build/catalog correlation: Circle of the Land grants are projected only from feature ids admitted into this build. */
  if (Result.isFailure(choices)) return Result.fail(choices.failure);
  if (choices.success === undefined) {
    /* v8 ignore start -- @preserve -- Malformed sheet input: V8 maps retained Circle of the Land state without its owning Circle Spells feature to this conditional. */
    if (input.druidCircleLand === undefined) return Result.succeed(undefined);
    return characterSheetIssue(
      "Circle of the Land selected land requires the Circle Spells feature.",
    );
    /* v8 ignore stop -- @preserve */
  }
  /* v8 ignore start -- @preserve -- Malformed sheet input: an admitted Circle Spells feature requires its retained land selection. */
  if (input.druidCircleLand === undefined) {
    return characterSheetIssue(
      "Circle of the Land requires selected land state.",
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- The stored land field has already been parsed into the canonical Circle of the Land choice vocabulary. */
  if (!isDruidCircleLandChoice(input.druidCircleLand.land)) {
    return characterSheetIssue("Circle of the Land selected land is invalid.");
  }
  /* v8 ignore stop -- @preserve */
  const druidSourceUnitId = druidCircleLandSpellcastingSourceUnitId({
    build: input.build,
    unitLibrary: input.unitLibrary,
  });
  if (Result.isFailure(druidSourceUnitId))
    return Result.fail(druidSourceUnitId.failure);
  return Result.succeed(input.druidCircleLand);
}

export function druidCircleLandChoicesForBuild(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  typeof DRUID_CIRCLE_LAND_CHOICES | undefined,
  CharacterSheetIssue
> {
  return Result.map(
    druidCircleLandPreparedSpellAccessGrantsForBuild(input),
    (grants) => (grants.length === 0 ? undefined : DRUID_CIRCLE_LAND_CHOICES),
  );
}

export function isDruidCircleLandChoice(
  value: unknown,
): value is DruidCircleLandChoice {
  return (
    typeof value === "string" &&
    DRUID_CIRCLE_LAND_CHOICES.some((land) => land === value)
  );
}

export function druidWildShapeKnownFormsAfterLongRestWithStatBlockCatalog(input: {
  readonly input: CharacterSheetLongRestInput<SheetBuildHistory> & {
    readonly statBlockCatalog: StatBlockCatalog;
  };
  readonly build: CharacterBuildProjection;
}): Result.Result<
  CharacterSheetDruidWildShapeKnownForms | undefined,
  CharacterSheetIssue
> {
  const sheet = input.input.completion.startedRest.sheet;
  if (input.input.druidWildShapeKnownFormReplacement === undefined) {
    return Result.succeed(sheet.druidWildShapeKnownForms);
  }
  /* v8 ignore start -- @preserve -- A Long Rest replacement is admitted only from a sheet retaining current Wild Shape known forms. */
  if (sheet.druidWildShapeKnownForms === undefined) {
    return characterSheetIssue(
      "Wild Shape known-form replacement requires current known forms.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const facts = characterBuildDruidWildShapeFacts({
    build: input.build,
    unitLibrary: input.input.unitLibrary,
  });
  /* v8 ignore next -- @preserve -- Malformed build/catalog correlation: retained Wild Shape state is projected only from its admitted Druid feature Units. */
  if (Result.isFailure(facts))
    return characterSheetIssue(facts.failure.message);
  /* v8 ignore start -- @preserve -- Retained known forms and the owning Wild Shape feature are correlated by sheet construction. */
  if (facts.success === undefined) {
    return characterSheetIssue(
      "Wild Shape known-form replacement requires the Druid Wild Shape feature.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const replaced = replaceDruidWildShapeKnownForm({
    facts: facts.success,
    currentKnownFormStatBlockIds: sheet.druidWildShapeKnownForms.statBlockIds,
    replacement: input.input.druidWildShapeKnownFormReplacement,
    statBlockCatalog: input.input.statBlockCatalog,
  });
  /* v8 ignore start -- @preserve -- Malformed Long Rest input: replacement forms must satisfy the retained Wild Shape profile and known-form roster. */
  if (Result.isFailure(replaced))
    return characterSheetIssue(replaced.failure.message);
  /* v8 ignore stop -- @preserve */
  return Result.succeed({
    statBlockIds: replaced.success,
  });
}

export function druidCircleLandAfterLongRest(input: {
  readonly input: CharacterSheetLongRestInput<SheetBuildHistory>;
  readonly build: CharacterBuildProjection;
}): Result.Result<
  CharacterSheetDruidCircleLand | undefined,
  CharacterSheetIssue
> {
  const grants = druidCircleLandPreparedSpellAccessGrantsForBuild({
    build: input.build,
    unitLibrary: input.input.unitLibrary,
  });
  /* v8 ignore next -- @preserve -- Malformed build/catalog correlation: Circle of the Land grants are projected only from feature ids admitted into this build. */
  if (Result.isFailure(grants)) return Result.fail(grants.failure);
  if (grants.success.length === 0) {
    if (input.input.druidCircleLandChoice === undefined) {
      return Result.succeed(undefined);
    }
    /* v8 ignore start -- @preserve -- A Long Rest land reselection without the owning Circle Spells feature is a malformed rest request. */
    return characterSheetIssue(
      "Circle of the Land land choice requires the Circle Spells feature.",
    );
    /* v8 ignore stop -- @preserve */
  }
  const druidSourceUnitId = druidCircleLandSpellcastingSourceUnitId({
    build: input.build,
    unitLibrary: input.input.unitLibrary,
  });
  /* v8 ignore start -- @preserve -- Malformed admitted build: Circle Spells ownership requires its correlated Druid spellcasting source. */
  if (Result.isFailure(druidSourceUnitId))
    return Result.fail(druidSourceUnitId.failure);
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed Long Rest input: an admitted Circle Spells feature requires a land selection for the completed rest. */
  if (input.input.druidCircleLandChoice === undefined) {
    return characterSheetIssue(
      "Circle of the Land requires a Long Rest land choice.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const selectedLand = input.input.druidCircleLandChoice;
  /* v8 ignore start -- @preserve -- The Long Rest land choice has already been parsed into the canonical Circle of the Land vocabulary. */
  if (!isDruidCircleLandChoice(selectedLand)) {
    return characterSheetIssue(
      "Circle of the Land Long Rest land choice is invalid.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const circleLand: CharacterSheetDruidCircleLand = { land: selectedLand };
  const duplicateBookOfShadowsIssue = bookOfShadowsPreparedSpellSelectionIssue({
    build: input.build,
    unitLibrary: input.input.unitLibrary,
    circleLand,
  });
  if (Result.isFailure(duplicateBookOfShadowsIssue)) {
    return Result.fail(duplicateBookOfShadowsIssue.failure);
  }
  return Result.succeed(circleLand);
}

export function druidCircleLandPreparedSpellAccessForBuild(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly circleLand: CharacterSheetDruidCircleLand | undefined;
}): Result.Result<
  CharacterSheetDruidCircleLandPreparedSpellAccess | undefined,
  CharacterSheetIssue
> {
  const grants = druidCircleLandPreparedSpellAccessGrantsForBuild(input);
  /* v8 ignore next -- @preserve -- Malformed build/catalog correlation: Circle of the Land grants are projected only from feature ids admitted into this build. */
  if (Result.isFailure(grants)) return Result.fail(grants.failure);
  if (grants.success.length === 0) {
    /* v8 ignore start -- @preserve -- Malformed sheet state: V8 maps retained land state without the owning Circle Spells grant to this conditional. */
    if (input.circleLand === undefined) return Result.succeed(undefined);
    return characterSheetIssue(
      "Circle of the Land selected land requires the Circle Spells feature.",
    );
    /* v8 ignore stop -- @preserve */
  }
  /* v8 ignore start -- @preserve -- Malformed sheet input: an admitted Circle Spells grant requires its retained land selection. */
  if (input.circleLand === undefined) {
    return characterSheetIssue(
      "Circle of the Land requires selected land state.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const druidSourceUnitId = druidCircleLandSpellcastingSourceUnitId({
    build: input.build,
    unitLibrary: input.unitLibrary,
  });
  /* v8 ignore start -- @preserve -- Malformed admitted build: Circle Spells ownership requires its correlated Druid spellcasting source. */
  if (Result.isFailure(druidSourceUnitId))
    return Result.fail(druidSourceUnitId.failure);
  /* v8 ignore stop -- @preserve */
  const druidLevel = classLevelForUnit(
    input.build.progression,
    druidSourceUnitId.success,
  );
  const grant = grants.success[0];
  /* v8 ignore start -- @preserve -- A nonempty, uniqueness-checked grant collection always has a first prepared-spell grant. */
  if (grant === undefined) {
    return characterSheetIssue(
      "Circle of the Land Spell Access requires a prepared spell grant.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const spellIds = grant.grant.spellsByLand[input.circleLand.land]
    .filter((tier) => tier.minimumClassLevel <= druidLevel)
    .flatMap((tier) => tier.spellIds.map(authoredUnitId));
  return Result.succeed({
    sourceUnitId: grant.sourceUnitId,
    spellcastingSourceUnitId: druidSourceUnitId.success,
    land: input.circleLand.land,
    druidLevel,
    spellIds,
  });
}

function druidCircleLandPreparedSpellAccessGrantsForBuild(input: {
  readonly build: Pick<CharacterBuildProjection, "progression" | "features">;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  readonly {
    readonly sourceUnitId: UnitRecord["id"];
    readonly grant: LandChoicePreparedSpellAccessGrant;
  }[],
  CharacterSheetIssue
> {
  const grants: {
    sourceUnitId: UnitRecord["id"];
    grant: LandChoicePreparedSpellAccessGrant;
  }[] = [];
  for (const unitId of characterBuildFeatureUnitIds(
    input.build,
    input.unitLibrary,
  )) {
    const unit = input.unitLibrary.getUnit(unitId);
    const feature = Option.isSome(unit)
      ? projectCharacterSheetClassFeature(unit.value)
      : Option.none();
    if (
      Option.isNone(feature) ||
      feature.value.mechanics.family !== "passive"
    ) {
      continue;
    }
    for (const grant of feature.value.mechanics.grants) {
      if (grant.kind === "grant_land_choice_prepared_spell_access") {
        grants.push({ sourceUnitId: unitId, grant });
      }
    }
  }
  /* v8 ignore start -- @preserve -- More than one Circle Spells grant is an unsupported duplicate authored support profile. */
  if (grants.length > 1) {
    return characterSheetIssue(
      "Character Sheet supports one Circle of the Land Spell Access source.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return Result.succeed(grants);
}

function druidCircleLandSpellcastingSourceUnitId(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<UnitRecord["id"], CharacterSheetIssue> {
  const druidSourceUnitId = spellcastingSourceUnitIdForClassName({
    build: input.build,
    unitLibrary: input.unitLibrary,
    className: "druid",
  });
  /* v8 ignore start -- @preserve -- Malformed build/catalog correlation: a retained Druid spellcasting source id must resolve in the same Unit catalog. */
  if (Result.isFailure(druidSourceUnitId))
    return Result.fail(druidSourceUnitId.failure);
  /* v8 ignore stop -- @preserve */
  if (druidSourceUnitId.success !== undefined) {
    return Result.succeed(druidSourceUnitId.success);
  }
  /* v8 ignore start -- @preserve -- A retained Circle Spells grant without its Druid spellcasting source is malformed build state. */
  return characterSheetIssue(
    "Circle of the Land selected land requires Druid spellcasting source.",
  );
  /* v8 ignore stop -- @preserve */
}

function spellcastingSourceUnitIdForClassName(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly className: "druid";
}): Result.Result<UnitRecord["id"] | undefined, CharacterSheetIssue> {
  const sourceUnitIds = input.build.spellcasting?.sources.flatMap((source) => {
    const unit = input.unitLibrary.getUnit(source.sourceUnitId);
    if (
      Option.isNone(unit) ||
      unit.value.kind !== "class" ||
      unit.value.className !== input.className
    ) {
      return [];
    }
    return [source.sourceUnitId];
  });
  if (sourceUnitIds === undefined || sourceUnitIds.length === 0) {
    return Result.succeed(undefined);
  }
  /* v8 ignore start -- @preserve -- Unsupported duplicate build correlation: V8 maps the multiple-Druid-source edge to this final conditional, but the runtime admits one spellcasting source per class. */
  if (sourceUnitIds.length === 1) return Result.succeed(sourceUnitIds[0]);
  return characterSheetIssue(
    "Character Sheet supports one spellcasting source for a class.",
  );
  /* v8 ignore stop -- @preserve */
}

export function bookOfShadowsPreparedSpellSelectionIssue(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly circleLand: CharacterSheetDruidCircleLand | undefined;
}): Result.Result<void, CharacterSheetIssue> {
  const projectedAccess = druidCircleLandPreparedSpellAccessForBuild(input);
  /* v8 ignore next -- @preserve -- Malformed retained Druid state: Circle of the Land access must reproject from its admitted build and catalog. */
  if (Result.isFailure(projectedAccess))
    return Result.fail(projectedAccess.failure);
  const duplicate = input.build.spellcasting?.sources.some((source) => {
    const bookOfShadows = source.bookOfShadows;
    if (bookOfShadows === undefined) return false;
    const preparedOrKnown = new Set([
      ...featurePreparedSpellIdsForBuild(input.build, input.unitLibrary),
      ...(projectedAccess.success?.spellIds ?? []),
      ...source.cantrips,
      ...source.preparedSpells,
    ]);
    return [...bookOfShadows.cantrips, ...bookOfShadows.ritualSpells].some(
      (spellId) => preparedOrKnown.has(spellId),
    );
  });
  return duplicate
    ? characterSheetIssue(
        "Character Build Book of Shadows Spell Access cannot select spells the character already has prepared or known.",
      )
    : Result.succeed(undefined);
}
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
