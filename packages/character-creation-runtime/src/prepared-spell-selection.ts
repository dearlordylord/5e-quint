import { Array, Option, Result } from "effect";
import { readClassCreationFacts } from "@dnd/surface/surface/character-creation-readers";
import type {
  ClassSpellcastingCreation,
  UnitRecord,
} from "@dnd/surface/surface/types";
import { classFeaturePreparedSpellAccessesWithSpellcastingSource } from "./class-feature-prepared-spells.ts";
import { classLevelForUnit } from "./character-progression-types.ts";
import { characterBuildFeatureUnitIds } from "./finalization.ts";
import {
  availableSpellSlotLevels,
  classSpellcastingCreationAtLevel,
  isListPreparedSpellcastingCreation,
  listPreparedSpellOptionsAvailableToSpellcasting,
  type ListPreparedReadableSpellcasting,
} from "./class-spellcasting.ts";
import type {
  CharacterPreparationIssue,
  CharacterPreparedSpellSelection,
} from "./character-development-types.ts";
import type {
  CharacterBuild,
  CharacterBuildProjection,
  CharacterBuildSpellcasting,
  CharacterBuildSpellcastingSource,
  UnitCatalog,
} from "./types.ts";

type PreparationSourceInput = {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly sourceUnitId: UnitRecord["id"];
};

type PreparationReplacementSource = {
  readonly spellcasting: CharacterBuildSpellcasting;
  readonly source: CharacterBuildSpellcastingSource;
  readonly eligible: ReadonlySet<UnitRecord["id"]>;
} & (
  | { readonly kind: "shortRest" }
  | {
      readonly kind: "longRest";
      readonly replacementCount: Extract<
        ListPreparedReadableSpellcasting["preparedAccess"]["changeOn"],
        { readonly kind: "long_rest" }
      >["replacementCount"];
      readonly preparedCount: number;
      readonly alwaysPrepared: ReadonlySet<UnitRecord["id"]>;
    }
);

export function samePreparedSpellOrder(
  left: readonly UnitRecord["id"][],
  right: readonly UnitRecord["id"][],
): boolean {
  return (
    left.length === right.length &&
    left.every((spellId, index) => spellId === right[index])
  );
}

export function longRestPreparationSource(
  input: PreparationSourceInput,
): Result.Result<
  Extract<PreparationReplacementSource, { readonly kind: "longRest" }>,
  CharacterPreparationIssue
> {
  return Result.flatMap(preparationReplacementSource(input), (source) =>
    source.kind === "longRest"
      ? Result.succeed(source)
      : preparationIssue(
          input.sourceUnitId,
          "Prepared Spell replacement requires a Long Rest Spellcasting source.",
        ),
  );
}

export function preparationReplacementSource(
  input: PreparationSourceInput,
): Result.Result<PreparationReplacementSource, CharacterPreparationIssue> {
  const { build, sourceUnitId } = input;
  const spellcasting = build.spellcasting;
  const source = spellcasting?.sources.find(
    (source) => source.sourceUnitId === sourceUnitId,
  );
  if (spellcasting === undefined || source === undefined)
    return preparationIssue(
      sourceUnitId,
      "Prepared Spell replacement requires an owned Spellcasting source.",
    );
  const classUnit = Option.getOrUndefined(
    input.unitLibrary.getUnit(sourceUnitId),
  );
  if (classUnit === undefined)
    return preparationIssue(
      sourceUnitId,
      "Prepared Spell replacement requires an owned Spellcasting source.",
    );

  const facts = readClassCreationFacts(classUnit);
  if (facts.tag !== "readable")
    return preparationIssue(
      sourceUnitId,
      "Prepared Spell replacement requires Spellbook Spellcasting.",
    );
  return preparationReplacementForClassFacts(
    input,
    spellcasting,
    source,
    facts.value,
  );
}

function preparationReplacementForClassFacts(
  input: PreparationSourceInput,
  spellcasting: CharacterBuildSpellcasting,
  source: CharacterBuildSpellcastingSource,
  facts: Extract<
    ReturnType<typeof readClassCreationFacts>,
    { readonly tag: "readable" }
  >["value"],
): Result.Result<PreparationReplacementSource, CharacterPreparationIssue> {
  const { build, sourceUnitId } = input;
  const classLevel = classLevelForUnit(build.progression, sourceUnitId);
  const row = classSpellcastingCreationAtLevel(facts.spellcasting, classLevel);
  if (
    row !== undefined &&
    isListPreparedSpellcastingCreation(row) &&
    row.preparedAccess.changeOn.kind === "long_rest"
  ) {
    return Result.succeed({
      kind: "longRest",
      spellcasting,
      source,
      replacementCount: row.preparedAccess.changeOn.replacementCount,
      preparedCount: row.preparedAccess.choose,
      alwaysPrepared: new Set(
        classFeaturePreparedSpellAccessesWithSpellcastingSource(input).flatMap(
          (grant) =>
            grant.spellcastingSource === source ? grant.access.spellIds : [],
        ),
      ),
      eligible: new Set(
        listPreparedSpellOptionsAvailableToSpellcasting(row).map(
          (spell) => spell.spellId,
        ),
      ),
    });
  }

  if (facts.spellcasting?.kind !== "wizard_spellcasting_creation")
    return preparationIssue(
      sourceUnitId,
      "Prepared Spell replacement requires Spellbook Spellcasting.",
    );
  return Result.map(
    eligibleShortRestSpells(input, facts.className, classLevel, row),
    (eligible) => ({ kind: "shortRest", spellcasting, source, eligible }),
  );
}

function eligibleShortRestSpells(
  input: PreparationSourceInput,
  className: string,
  classLevel: number,
  row: ClassSpellcastingCreation | undefined,
): Result.Result<ReadonlySet<UnitRecord["id"]>, CharacterPreparationIssue> {
  const { build, unitLibrary, sourceUnitId } = input;
  const rules = characterBuildFeatureUnitIds(build, unitLibrary).flatMap(
    (featureId) => {
      const feature = Option.getOrUndefined(unitLibrary.getUnit(featureId));
      return feature?.kind === "class_feature" &&
        feature.mechanics.family === "prepared_spell_rest_replacement" &&
        feature.className === className &&
        classLevel >= feature.acquiredAtLevel
        ? [feature.mechanics]
        : [];
    },
  );
  const [rule, ...additionalRules] = rules;
  if (rule === undefined || additionalRules.length > 0)
    return preparationIssue(
      sourceUnitId,
      "Prepared Spell replacement requires one owned Short Rest replacement feature.",
    );
  if (row?.kind !== "wizard_spellcasting_creation")
    return preparationIssue(
      sourceUnitId,
      "Prepared Spell replacement requires an admitted Spellcasting table row.",
    );

  const availableLevels = availableSpellSlotLevels(
    row.spellSlotProjection.slots,
  );
  const eligible = new Set(
    row.spellbookAccess.spells
      .filter(
        (spell) =>
          spell.spellLevel >= rule.minimumSpellLevel &&
          availableLevels.has(spell.spellLevel),
      )
      .map((spell) => spell.spellId),
  );
  return Result.succeed(eligible);
}

export function replaceCharacterBuildPreparedSpell<
  History extends CharacterBuild["development"] | undefined,
>(
  input: PreparationSourceInput & {
    readonly build: CharacterBuildProjection & {
      readonly development: History;
    };
    readonly removedSpellUnitId: UnitRecord["id"];
    readonly addedSpellUnitId: UnitRecord["id"];
  },
): Result.Result<
  CharacterBuildProjection & { readonly development: History },
  CharacterPreparationIssue
> {
  const replacement = preparationReplacementSource(input);
  if (Result.isFailure(replacement)) return Result.fail(replacement.failure);
  const { source, eligible } = replacement.success;
  const { sourceUnitId, removedSpellUnitId, addedSpellUnitId } = input;
  if (replacement.success.kind !== "shortRest")
    return preparationIssue(
      sourceUnitId,
      "Prepared Spell replacement requires Spellbook Spellcasting.",
    );
  if (
    !source.preparedSpells.includes(removedSpellUnitId) ||
    !eligible.has(removedSpellUnitId)
  )
    return preparationIssue(
      sourceUnitId,
      "Prepared Spell replacement must remove one prepared level 1+ class spell.",
    );
  if (
    !source.spellbook.includes(addedSpellUnitId) ||
    !eligible.has(addedSpellUnitId) ||
    source.preparedSpells.includes(addedSpellUnitId)
  )
    return preparationIssue(
      sourceUnitId,
      "Prepared Spell replacement must add another eligible level 1+ spell from the owned Spellbook.",
    );
  return Result.succeed({
    ...withPreparedSpells(
      input.build,
      replacement.success,
      source.preparedSpells.map((spellId) =>
        spellId === removedSpellUnitId ? addedSpellUnitId : spellId,
      ),
    ),
    development: input.build.development,
  });
}

export function restoreCharacterPreparedSpellSelection(
  input: PreparationSourceInput &
    Pick<CharacterPreparedSpellSelection, "preparedSpellIds">,
): Result.Result<CharacterBuildProjection, CharacterPreparationIssue> {
  const replacement = preparationReplacementSource(input);
  if (Result.isFailure(replacement)) return Result.fail(replacement.failure);
  const { source, eligible } = replacement.success;
  const { preparedSpellIds, sourceUnitId } = input;
  const preparedCount =
    replacement.success.kind === "longRest"
      ? replacement.success.preparedCount
      : source.preparedSpells.length;
  if (preparedSpellIds.length !== preparedCount)
    return preparationIssue(
      sourceUnitId,
      "Retained preparation must preserve the source's earned number of prepared spells.",
    );
  if (new Set(preparedSpellIds).size !== preparedSpellIds.length)
    return preparationIssue(
      sourceUnitId,
      "Retained preparation must contain distinct spells.",
    );
  if (replacement.success.kind === "longRest")
    return restoreLongRestPreparation(
      input.build,
      replacement.success,
      preparedSpellIds,
    );

  const invalidSpell = preparedSpellIds.find((spellId, index) => {
    const previousSpell = source.preparedSpells[index];
    return (
      spellId !== previousSpell &&
      (previousSpell === undefined ||
        !eligible.has(previousSpell) ||
        !eligible.has(spellId) ||
        !source.spellbook.includes(spellId))
    );
  });
  if (invalidSpell !== undefined)
    return preparationIssue(
      sourceUnitId,
      `Retained prep change to ${invalidSpell} must use an eligible spell from the earned Spellbook and a replaceable slot.`,
    );

  return Result.succeed(
    withPreparedSpells(input.build, replacement.success, preparedSpellIds),
  );
}

function restoreLongRestPreparation(
  build: CharacterBuildProjection,
  replacement: Extract<
    PreparationReplacementSource,
    { readonly kind: "longRest" }
  >,
  preparedSpellIds: readonly UnitRecord["id"][],
): Result.Result<CharacterBuildProjection, CharacterPreparationIssue> {
  const { source, eligible, alwaysPrepared } = replacement;
  const { sourceUnitId } = source;
  if (samePreparedSpellOrder(source.preparedSpells, preparedSpellIds))
    return preparationIssue(
      sourceUnitId,
      "Retained Long Rest preparation must differ from the derived preparation.",
    );
  const ineligible = preparedSpellIds.find((spellId) => !eligible.has(spellId));
  if (ineligible !== undefined)
    return preparationIssue(
      sourceUnitId,
      `Retained preparation spell ${ineligible} must be eligible at the owning class level.`,
    );

  const newlySelectedGrant = preparedSpellIds.find(
    (spellId) =>
      alwaysPrepared.has(spellId) && !source.preparedSpells.includes(spellId),
  );
  if (newlySelectedGrant !== undefined)
    return preparationIssue(
      sourceUnitId,
      `Retained preparation cannot newly select ${newlySelectedGrant}, which is already prepared by the owning class.`,
    );
  return Result.succeed(
    withPreparedSpells(build, replacement, preparedSpellIds),
  );
}

function withPreparedSpells(
  build: CharacterBuildProjection,
  replacement: PreparationReplacementSource,
  preparedSpells: readonly UnitRecord["id"][],
): CharacterBuildProjection {
  const { spellcasting, source } = replacement;
  return {
    ...build,
    spellcasting: {
      ...spellcasting,
      sources: Array.map(spellcasting.sources, (ownedSource) =>
        ownedSource === source
          ? { ...ownedSource, preparedSpells }
          : ownedSource,
      ),
    },
  };
}

function preparationIssue(
  sourceUnitId: UnitRecord["id"],
  message: string,
): Result.Result<never, CharacterPreparationIssue> {
  return Result.fail({ sourceUnitId, message });
}
