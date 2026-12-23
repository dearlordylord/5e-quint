import { unitId } from "@dnd/shared/game-facts";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog";
import { classLevelForUnit } from "./character-progression-types.ts";
import {
  classSpellcastingCreationAtLevel,
  isListPreparedSpellcastingCreation,
} from "./class-spellcasting.ts";
import type {
  CharacterBuild,
  CharacterBuildListPreparedSpellcastingLevelGain,
} from "./index.ts";

const SORCERER_CLASS_UNIT_ID = unitId("class_sorcerer");

function sorcererPreparedAccessAtLevel(
  unitLibrary: UnitCatalog,
  sorcererLevel: number,
) {
  const sorcerer = unitLibrary.requireUnit(SORCERER_CLASS_UNIT_ID);
  const spellcasting =
    sorcerer.kind === "class" && "spellcasting" in sorcerer
      ? sorcerer.spellcasting
      : undefined;
  const row =
    spellcasting === undefined
      ? undefined
      : classSpellcastingCreationAtLevel(spellcasting, sorcererLevel);
  if (row === undefined || !isListPreparedSpellcastingCreation(row))
    throw new Error(`Sorcerer ${sorcererLevel} needs a list-prepared row.`);
  const slotLevels = new Set(
    row.spellSlotProjection.slots.map(({ spellLevel }) => spellLevel),
  );
  return {
    count: row.preparedAccess.choose,
    spellIds: row.preparedAccess.spells
      .filter(({ spellLevel }) => slotLevels.has(spellLevel))
      .map(({ spellId }) => unitId(spellId)),
  };
}

function sorcererSource(build: CharacterBuild) {
  const source = build.spellcasting?.sources.find(
    ({ sourceUnitId }) => sourceUnitId === SORCERER_CLASS_UNIT_ID,
  );
  if (build.spellcasting === undefined || source === undefined)
    throw new Error("The Sorcerer fixture needs a Spellcasting source.");
  return { spellcasting: build.spellcasting, source };
}

/** Prepared spells the build's Sorcerer source does not hold yet, eligible at its next level. */
export function unpreparedSorcererSpells(input: {
  readonly build: CharacterBuild;
  readonly unitLibrary: UnitCatalog;
  readonly count: number;
}) {
  const { source } = sorcererSource(input.build);
  const nextLevel =
    classLevelForUnit(input.build.progression, SORCERER_CLASS_UNIT_ID) + 1;
  return sorcererPreparedAccessAtLevel(input.unitLibrary, nextLevel)
    .spellIds.filter((spellId) => !source.preparedSpells.includes(spellId))
    .slice(0, input.count);
}

/** The prepared-spell gain the authored table requires for the build's next Sorcerer level. */
export function sorcererPreparedSpellGain(input: {
  readonly build: CharacterBuild;
  readonly unitLibrary: UnitCatalog;
}): CharacterBuildListPreparedSpellcastingLevelGain {
  const level = classLevelForUnit(
    input.build.progression,
    SORCERER_CLASS_UNIT_ID,
  );
  const count =
    sorcererPreparedAccessAtLevel(input.unitLibrary, level + 1).count -
    sorcererPreparedAccessAtLevel(input.unitLibrary, level).count;
  return {
    gainedPreparedSpells: unpreparedSorcererSpells({ ...input, count }),
  };
}

/** Tops up a progression-only Sorcerer fixture to the prepared-spell count of its current level. */
export function withSorcererPreparedSpellsAtCurrentLevel(input: {
  readonly build: CharacterBuild;
  readonly unitLibrary: UnitCatalog;
}): CharacterBuild {
  const { spellcasting, source } = sorcererSource(input.build);
  const access = sorcererPreparedAccessAtLevel(
    input.unitLibrary,
    classLevelForUnit(input.build.progression, SORCERER_CLASS_UNIT_ID),
  );
  const preparedSpells = [
    ...source.preparedSpells,
    ...access.spellIds.filter(
      (spellId) => !source.preparedSpells.includes(spellId),
    ),
  ].slice(0, access.count);
  const withTopUp = (
    candidate: (typeof spellcasting.sources)[number],
  ): (typeof spellcasting.sources)[number] =>
    candidate === source ? { ...candidate, preparedSpells } : candidate;
  const [firstSource, ...otherSources] = spellcasting.sources;
  return {
    ...input.build,
    spellcasting: {
      ...spellcasting,
      sources: [withTopUp(firstSource), ...otherSources.map(withTopUp)],
    },
  };
}
