// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.prepared-spell-rest-replacement
// KERNEL-COVERAGE: runtime-owner SHEET.SPELL_ACCESS.SHORT_REST_PREPARED_REPLACEMENT SHEET.SPELL_ACCESS.LONG_REST_PREPARED_REPLACEMENT
import {
  longRestPreparationSource,
  replaceCharacterBuildPreparedSpell,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import type { UnitId } from "@dnd/shared/game-facts";
import { Array, Result } from "effect";
import {
  druidCircleLandPreparedSpellAccessForBuild,
  isDruidCircleLandChoice,
} from "./druid-features-core.ts";

import { isSpellcastingBuild } from "./character-build-shape.ts";
import { isCharacterSheetWithSpellSlots } from "./spell-slots.ts";
import {
  characterSheetIssue,
  type CharacterSheet,
  type SheetBuildHistory,
  type CharacterSheetIssue,
  type CharacterSheetLongRestInput,
  type CharacterSheetLongRestPreparationSourceChoice,
  type CharacterSheetPreparedSpellRestReplacement,
} from "./sheet-types.ts";

export function characterSheetWithPreparedSpellRestReplacement<
  History extends SheetBuildHistory,
>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly replacement: CharacterSheetPreparedSpellRestReplacement | undefined;
}): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  const { sheet, replacement, unitLibrary } = input;
  if (replacement === undefined) return Result.succeed(sheet);
  if (!isCharacterSheetWithSpellSlots(sheet)) {
    return characterSheetIssue(
      "Prepared Spell replacement requires class Spellcasting.",
    );
  }
  const updated = replaceCharacterBuildPreparedSpell({
    build: sheet.build,
    unitLibrary,
    sourceUnitId: replacement.spellcastingSourceUnitId,
    removedSpellUnitId: replacement.removedSpellUnitId,
    addedSpellUnitId: replacement.addedSpellUnitId,
  });
  if (Result.isFailure(updated))
    return characterSheetIssue(updated.failure.message);
  if (!isSpellcastingBuild(updated.success)) {
    return characterSheetIssue(
      "Prepared Spell replacement requires class Spellcasting.",
    );
  }
  return Result.succeed({ ...sheet, build: updated.success });
}

export function characterSheetWithLongRestPreparedSpells<
  History extends SheetBuildHistory,
>(
  input: CharacterSheetLongRestInput<History>,
): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  const sheet = input.completion.startedRest.sheet;
  const groups = input.preparedSpellReplacements;
  if (groups === undefined) return Result.succeed(sheet);
  if (groups.length === 0 || !isCharacterSheetWithSpellSlots(sheet))
    return characterSheetIssue(
      "Long Rest prepared spell replacement requires a choice on an owned Spellcasting source.",
    );

  const circleLandAccess = longRestCircleLandSpellAccess(input, sheet);
  if (Result.isFailure(circleLandAccess))
    return Result.fail(circleLandAccess.failure);
  const prepared = longRestPreparationBySource(
    groups,
    sheet.build,
    input.unitLibrary,
    circleLandAccess.success,
  );
  if (Result.isFailure(prepared)) return Result.fail(prepared.failure);
  const preparedBySource = prepared.success;
  return Result.succeed({
    ...sheet,
    build: {
      ...sheet.build,
      spellcasting: {
        ...sheet.build.spellcasting,
        sources: Array.map(sheet.build.spellcasting.sources, (source) => {
          const preparedSpells = preparedBySource.get(source.sourceUnitId);
          return preparedSpells === undefined
            ? source
            : { ...source, preparedSpells };
        }),
      },
    },
  });
}

function longRestCircleLandSpellAccess(
  input: Pick<
    CharacterSheetLongRestInput<SheetBuildHistory>,
    "unitLibrary" | "druidCircleLandChoice"
  >,
  sheet: Pick<CharacterSheet<SheetBuildHistory>, "build" | "druidCircleLand">,
) {
  if (
    input.druidCircleLandChoice !== undefined &&
    !isDruidCircleLandChoice(input.druidCircleLandChoice)
  )
    return characterSheetIssue(
      "Circle of the Land Long Rest land choice is invalid.",
    );
  return druidCircleLandPreparedSpellAccessForBuild({
    build: sheet.build,
    unitLibrary: input.unitLibrary,
    circleLand:
      input.druidCircleLandChoice === undefined
        ? sheet.druidCircleLand
        : { land: input.druidCircleLandChoice },
  });
}

function longRestPreparationBySource(
  groups: readonly CharacterSheetLongRestPreparationSourceChoice[],
  build: CharacterSheet<SheetBuildHistory>["build"],
  unitLibrary: UnitCatalog,
  circleLandAccess: Result.Result.Success<
    ReturnType<typeof longRestCircleLandSpellAccess>
  >,
): Result.Result<ReadonlyMap<UnitId, readonly UnitId[]>, CharacterSheetIssue> {
  const preparedBySource = new Map<UnitId, readonly UnitId[]>();
  for (const { spellcastingSourceUnitId, replacements } of groups) {
    if (preparedBySource.has(spellcastingSourceUnitId))
      return characterSheetIssue(
        "A Long Rest can specify each preparation source only once.",
      );
    const preparation = longRestPreparationSource({
      build,
      unitLibrary,
      sourceUnitId: spellcastingSourceUnitId,
    });
    if (Result.isFailure(preparation))
      return characterSheetIssue(preparation.failure.message);
    const changed = replaceLongRestPreparedSpells(
      preparation.success,
      replacements,
      circleLandAccess?.spellcastingSourceUnitId === spellcastingSourceUnitId
        ? circleLandAccess.spellIds
        : [],
    );
    if (Result.isFailure(changed)) return Result.fail(changed.failure);
    preparedBySource.set(spellcastingSourceUnitId, changed.success);
  }
  return Result.succeed(preparedBySource);
}

type LongRestPreparationSource = Result.Result.Success<
  ReturnType<typeof longRestPreparationSource>
>;

function longRestAdditionAllowed(
  spellId: UnitId,
  preparation: LongRestPreparationSource,
  additions: ReadonlySet<UnitId>,
  circleSpells: readonly UnitId[],
): boolean {
  return (
    !additions.has(spellId) &&
    preparation.eligible.has(spellId) &&
    !preparation.source.preparedSpells.includes(spellId) &&
    !preparation.alwaysPrepared.has(spellId) &&
    !circleSpells.includes(spellId)
  );
}

function replaceLongRestPreparedSpells(
  preparation: LongRestPreparationSource,
  replacements: CharacterSheetLongRestPreparationSourceChoice["replacements"],
  circleSpells: readonly UnitId[],
): Result.Result<readonly UnitId[], CharacterSheetIssue> {
  const { source, replacementCount } = preparation;
  if (
    replacements.length === 0 ||
    (replacementCount !== "any" && replacements.length > replacementCount)
  )
    return characterSheetIssue(
      "The Long Rest replacement count is outside the chosen source's allowance.",
    );
  const changes = new Map<UnitId, UnitId>();
  const additions = new Set<UnitId>();
  for (const { removedSpellUnitId, addedSpellUnitId } of replacements) {
    if (
      changes.has(removedSpellUnitId) ||
      !source.preparedSpells.includes(removedSpellUnitId)
    )
      return characterSheetIssue(
        "Each removed spell must occupy a distinct selected position in the chosen source.",
      );
    if (
      !longRestAdditionAllowed(
        addedSpellUnitId,
        preparation,
        additions,
        circleSpells,
      )
    )
      return characterSheetIssue(
        "Each added spell must be a distinct eligible spell not already prepared by the chosen class.",
      );
    changes.set(removedSpellUnitId, addedSpellUnitId);
    additions.add(addedSpellUnitId);
  }
  return Result.succeed(
    source.preparedSpells.map((spellId) => changes.get(spellId) ?? spellId),
  );
}
