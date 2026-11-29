import { Array, Option, Result } from "effect";
import { readClassCreationFacts } from "@dnd/surface/surface/character-creation-readers";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { classLevelForUnit } from "./character-progression-types.ts";
import { characterBuildFeatureUnitIds } from "./finalization.ts";
import {
  availableSpellSlotLevels,
  classSpellcastingCreationAtLevel,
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
};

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
  return Result.map(
    eligiblePreparationReplacementSpells(input),
    (eligible) => ({ spellcasting, source, eligible }),
  );
}

function eligiblePreparationReplacementSpells(
  input: PreparationSourceInput,
): Result.Result<ReadonlySet<UnitRecord["id"]>, CharacterPreparationIssue> {
  const { build, unitLibrary, sourceUnitId } = input;
  const classUnit = Option.getOrUndefined(unitLibrary.getUnit(sourceUnitId));
  if (classUnit === undefined)
    return preparationIssue(
      sourceUnitId,
      "Prepared Spell replacement requires an owned Spellcasting source.",
    );
  const facts = readSpellbookClassFacts(classUnit);
  if (facts === undefined)
    return preparationIssue(
      sourceUnitId,
      "Prepared Spell replacement requires Spellbook Spellcasting.",
    );

  const classLevel = classLevelForUnit(build.progression, sourceUnitId);
  const rules = characterBuildFeatureUnitIds(build, unitLibrary).flatMap(
    (featureId) => {
      const feature = Option.getOrUndefined(unitLibrary.getUnit(featureId));
      return feature?.kind === "class_feature" &&
        feature.mechanics.family === "prepared_spell_rest_replacement" &&
        feature.className === facts.className &&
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
  const owningSpellcasting = classSpellcastingCreationAtLevel(
    facts.spellcasting,
    classLevel,
  );
  if (owningSpellcasting?.kind !== "wizard_spellcasting_creation")
    return preparationIssue(
      sourceUnitId,
      "Prepared Spell replacement requires an admitted Spellcasting table row.",
    );

  const availableLevels = availableSpellSlotLevels(
    owningSpellcasting.spellSlotProjection.slots,
  );
  const eligible = new Set(
    owningSpellcasting.spellbookAccess.spells
      .filter(
        (spell) =>
          spell.spellLevel >= rule.minimumSpellLevel &&
          availableLevels.has(spell.spellLevel),
      )
      .map((spell) => spell.spellId),
  );
  return Result.succeed(eligible);
}

function readSpellbookClassFacts(unit: UnitRecord) {
  const facts = readClassCreationFacts(unit);
  if (facts.tag !== "readable") return undefined;
  const { className, spellcasting } = facts.value;
  return spellcasting?.kind === "wizard_spellcasting_creation"
    ? { className, spellcasting }
    : undefined;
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
  if (preparedSpellIds.length !== source.preparedSpells.length)
    return preparationIssue(
      sourceUnitId,
      "Retained preparation must preserve the source's earned number of prepared spells.",
    );
  if (new Set(preparedSpellIds).size !== preparedSpellIds.length)
    return preparationIssue(
      sourceUnitId,
      "Retained preparation must contain distinct spells.",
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
