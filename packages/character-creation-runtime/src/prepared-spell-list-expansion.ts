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
import type { UnitCatalog } from "./types.ts";

// Features such as Bard Magical Secrets let a class prepare spells from other
// class lists; the chosen spells stay in the owning class's Spellcasting source.

export type PreparedSpellListExpansion = {
  readonly acquiredAtLevel: number;
  readonly additionalSpellLists: readonly ClassSpellListName[];
};

export function preparedSpellListExpansions(input: {
  readonly featureUnitIds: readonly UnitRecord["id"][];
  readonly className: string;
  readonly classLevel: number;
  readonly unitLibrary: UnitCatalog;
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
  unitLibrary: UnitCatalog,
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
  readonly unitLibrary: UnitCatalog;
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
 * Whether directly created prepared spells stay within what level advancement
 * could have taken from the added lists: each level from the feature's own may
 * add its newly prepared spells and replace one prepared spell from them.
 *
 * SRD 5.2 gives a class at most one such feature (Bard Magical Secrets). With
 * several, their level windows overlap, so budgets are not summed: `every`
 * holds the whole added-list count to the latest feature's smaller window.
 */
export function preparedSpellsFitListExpansions(input: {
  readonly facts: ClassPreparedSpellFacts;
  readonly classLevel: number;
  readonly preparedSpellIds: readonly UnitRecord["id"][];
  readonly unitLibrary: UnitCatalog;
}): boolean {
  const { facts, classLevel } = input;
  const listPreparedAt = (level: number) => {
    const row = classSpellcastingCreationAtLevel(facts.spellcasting, level);
    return row !== undefined && isListPreparedSpellcastingCreation(row)
      ? row.preparedAccess
      : undefined;
  };
  const current = listPreparedAt(classLevel);
  if (current === undefined) return true;
  const ownSpellIds = new Set<string>(
    current.spells.map((spell) => spell.spellId),
  );
  const fromAddedLists = input.preparedSpellIds.filter(
    (spellId) => !ownSpellIds.has(spellId),
  ).length;
  return classExpansions(facts, classLevel, input.unitLibrary).every(
    ({ acquiredAtLevel }) => {
      const before = listPreparedAt(acquiredAtLevel - 1)?.choose ?? 0;
      const replacements = classLevel - acquiredAtLevel + 1;
      return fromAddedLists <= current.choose - before + replacements;
    },
  );
}
