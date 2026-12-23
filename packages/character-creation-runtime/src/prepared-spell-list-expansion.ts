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
  readonly spellcasting?: ReadableClassSpellcasting | null | undefined;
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

/** Level 1+ spells a character created directly at `classLevel` may prepare. */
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
  const listed = new Set<string>(own.map((spell) => spell.spellId));
  const added = classExpansions(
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
    )
    .filter((spell) => {
      if (!slotLevels.has(spell.spellLevel) || listed.has(spell.spellId))
        return false;
      listed.add(spell.spellId);
      return true;
    });
  return [...own, ...added];
}

/**
 * Whether directly created prepared spells stay within what level advancement
 * could have taken from the added lists: each level from the feature's own may
 * add its newly prepared spells and replace one prepared spell from them.
 */
export function preparedSpellsFitListExpansions(input: {
  readonly facts: ClassPreparedSpellFacts;
  readonly classLevel: number;
  readonly preparedSpellIds: readonly UnitRecord["id"][];
  readonly unitLibrary: UnitCatalog;
}): boolean {
  const { facts, classLevel } = input;
  const preparedCountAt = (level: number): number | undefined => {
    const row = classSpellcastingCreationAtLevel(
      facts.spellcasting ?? undefined,
      level,
    );
    return row !== undefined && isListPreparedSpellcastingCreation(row)
      ? row.preparedAccess.choose
      : undefined;
  };
  const current = preparedCountAt(classLevel);
  const own = classSpellcastingCreationAtLevel(
    facts.spellcasting ?? undefined,
    classLevel,
  );
  if (
    current === undefined ||
    own === undefined ||
    !isListPreparedSpellcastingCreation(own)
  )
    return true;
  const ownSpellIds = new Set<string>(
    own.preparedAccess.spells.map((spell) => spell.spellId),
  );
  const fromAddedLists = input.preparedSpellIds.filter(
    (spellId) => !ownSpellIds.has(spellId),
  ).length;
  return classExpansions(facts, classLevel, input.unitLibrary).every(
    ({ acquiredAtLevel }) => {
      const before = preparedCountAt(acquiredAtLevel - 1) ?? 0;
      const replacements = classLevel - acquiredAtLevel + 1;
      return fromAddedLists <= current - before + replacements;
    },
  );
}
