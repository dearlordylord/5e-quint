import { Option } from "effect";
import type { UnitRecord } from "@dnd/surface/surface/types";
import {
  classSpellListForClassName,
  type ClassSpellListName,
} from "@dnd/surface/surface/unit-catalog-core";

import { projectCharacterCreationFeature } from "./character-feature-projection.ts";
import {
  availableSpellSlotLevels,
  classSpellcastingCreationAtLevel,
  isListPreparedSpellcastingCreation,
  listPreparedSpellOptionsAvailableToSpellcasting,
  type ListPreparedReadableSpellcasting,
  type ReadableClassSpellcasting,
} from "./class-spellcasting.ts";
import type { CreationUnitCatalog } from "./types.ts";

export type PreparedSpellListExpansion = {
  readonly acquiredAtLevel: number;
  readonly additionalSpellLists: readonly ClassSpellListName[];
};

export function preparedSpellListExpansions(input: {
  readonly featureUnitIds: readonly UnitRecord["id"][];
  readonly className: string;
  readonly classLevel: number;
  readonly unitLibrary: CreationUnitCatalog;
}): readonly PreparedSpellListExpansion[] {
  return input.featureUnitIds.flatMap((featureUnitId) => {
    const unit = input.unitLibrary.getUnit(featureUnitId);
    if (Option.isNone(unit)) return [];
    const projection = projectCharacterCreationFeature(unit.value);
    if (
      projection.tag !== "readable" ||
      projection.value.kind !== "class_feature"
    )
      return [];
    const facts = projection.value.facts;
    return facts.className === input.className &&
      facts.acquiredAtLevel <= input.classLevel &&
      facts.mechanics.family === "prepared_spell_list_expansion" &&
      facts.mechanics.baseSpellList === input.className
      ? [
          {
            acquiredAtLevel: facts.acquiredAtLevel,
            additionalSpellLists: facts.mechanics.additionalEligibleSpellLists,
          },
        ]
      : [];
  });
}

type ClassPreparedSpellFacts = {
  readonly className: string;
  readonly featureGrants: readonly {
    readonly level: number;
    readonly unitId: UnitRecord["id"];
  }[];
  readonly spellcasting?: ReadableClassSpellcasting | undefined;
};

function classExpansions(
  facts: ClassPreparedSpellFacts,
  classLevel: number,
  unitLibrary: CreationUnitCatalog,
): readonly PreparedSpellListExpansion[] {
  return preparedSpellListExpansions({
    featureUnitIds: facts.featureGrants
      .filter((grant) => grant.level <= classLevel)
      .map((grant) => grant.unitId),
    className: facts.className,
    classLevel,
    unitLibrary,
  });
}

export function listPreparedSpellOptionsAtClassLevel(input: {
  readonly facts: ClassPreparedSpellFacts;
  readonly spellcasting: ListPreparedReadableSpellcasting;
  readonly classLevel: number;
  readonly unitLibrary: CreationUnitCatalog;
}): readonly { readonly spellId: string; readonly spellLevel: number }[] {
  const own = listPreparedSpellOptionsAvailableToSpellcasting(
    input.spellcasting,
  );
  const slotLevels = availableSpellSlotLevels(
    input.spellcasting.spellSlotProjection.slots,
  );
  const options = new Map<
    string,
    { readonly spellId: string; readonly spellLevel: number }
  >(own.map((spell) => [spell.spellId, spell]));
  const addedListSpells = classExpansions(
    input.facts,
    input.classLevel,
    input.unitLibrary,
  )
    .flatMap((expansion) => expansion.additionalSpellLists)
    .flatMap(
      (className) =>
        classSpellListForClassName({
          unitLibrary: input.unitLibrary,
          className,
        })?.leveled ?? [],
    );
  for (const spell of addedListSpells) {
    if (slotLevels.has(spell.spellLevel) && !options.has(spell.spellId))
      options.set(spell.spellId, spell);
  }
  return [...options.values()];
}

/**
 * How many of a directly created class's prepared spells may come from the added
 * lists: what level advancement could have taken from them. Each level from the
 * feature's own may add its newly prepared spells and replace one prepared spell
 * from them. Undefined when no feature adds a list.
 *
 * SRD 5.2 gives a class at most one such feature (Bard Magical Secrets). With
 * several, their level windows overlap, so budgets are not summed: the latest
 * feature's smaller window holds the whole added-list count.
 */
export function addedListPreparedSpellMaximum(input: {
  readonly facts: ClassPreparedSpellFacts;
  readonly classLevel: number;
  readonly unitLibrary: CreationUnitCatalog;
}): number | undefined {
  const { facts, classLevel, unitLibrary } = input;
  const current = listPreparedAt(facts, classLevel);
  if (current === undefined) return undefined;
  const maximums = classExpansions(facts, classLevel, unitLibrary).map(
    ({ acquiredAtLevel }) => {
      const before = listPreparedAt(facts, acquiredAtLevel - 1)?.choose ?? 0;
      const replacements = classLevel - acquiredAtLevel + 1;
      return current.choose - before + replacements;
    },
  );
  return maximums.length === 0 ? undefined : Math.min(...maximums);
}

/** The prepared spells that the class's own list doesn't hold. */
export function spellsOutsideOwnList<Id extends string>(input: {
  readonly facts: ClassPreparedSpellFacts;
  readonly classLevel: number;
  readonly spellIds: readonly Id[];
}): readonly Id[] {
  const ownSpellIds = new Set<string>(
    listPreparedAt(input.facts, input.classLevel)?.spells.map(
      (spell) => spell.spellId,
    ),
  );
  return input.spellIds.filter((spellId) => !ownSpellIds.has(spellId));
}

/** Whether directly created prepared spells keep to {@link addedListPreparedSpellMaximum}. */
export function preparedSpellsFitListExpansions(input: {
  readonly facts: ClassPreparedSpellFacts;
  readonly classLevel: number;
  readonly preparedSpellIds: readonly UnitRecord["id"][];
  readonly unitLibrary: CreationUnitCatalog;
}): boolean {
  const maximum = addedListPreparedSpellMaximum(input);
  return (
    maximum === undefined ||
    spellsOutsideOwnList({ ...input, spellIds: input.preparedSpellIds })
      .length <= maximum
  );
}

function listPreparedAt(facts: ClassPreparedSpellFacts, classLevel: number) {
  const row = classSpellcastingCreationAtLevel(facts.spellcasting, classLevel);
  return row !== undefined && isListPreparedSpellcastingCreation(row)
    ? row.preparedAccess
    : undefined;
}
