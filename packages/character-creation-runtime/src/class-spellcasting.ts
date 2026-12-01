// KERNEL-COVERAGE: runtime-owner CREATION.SPELL_ACCESS.PACT_MAGIC_PROGRESSION
// KERNEL-COVERAGE: runtime-owner SHEET.SPELL_SLOTS.TABLE_DERIVATION
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import type { ClassCreationFacts } from "@dnd/surface/surface/character-creation-readers";
import { Option } from "effect";
import type { UnitCatalog } from "./types.ts";
import type {
  ClassLevelPreparedSpellAccessGrant,
  PassiveMechanics,
  UnitRecord,
  ClassSpellcastingCreation,
  ListPreparedSpellcastingProgressionCreation,
  PactMagicSpellcastingCreation,
  WizardSpellcastingCreation,
} from "@dnd/surface/surface/types";

export type ReadableClassSpellcasting = ClassSpellcastingCreation;

export type ListPreparedReadableSpellcasting = Extract<
  ReadableClassSpellcasting,
  {
    readonly kind:
      | "list_prepared_spellcasting_creation"
      | "list_prepared_spellcasting_progression_creation";
  }
>;

export function availableSpellSlotLevels(
  slots: readonly { readonly count: number; readonly spellLevel: number }[],
): ReadonlySet<number> {
  return new Set(
    slots.filter((slot) => slot.count > 0).map((slot) => slot.spellLevel),
  );
}

export function spellsAlwaysPreparedFromFirstClassLevel(
  facts: Pick<ClassCreationFacts, "featureGrants" | "className">,
  unitLibrary: UnitCatalog,
): ReadonlySet<UnitRecord["id"]> {
  const spells = facts.featureGrants.flatMap(({ level, unitId }) => {
    if (level !== 1) return [];
    const feature = Option.getOrUndefined(unitLibrary.getUnit(unitId));
    if (
      feature?.kind !== "class_feature" ||
      feature.className !== facts.className ||
      feature.mechanics.family !== "passive"
    )
      return [];
    return feature.mechanics.grants.flatMap((grant) =>
      preparedSpellIdsForClassFeatureGrant(grant, level),
    );
  });
  return new Set(spells);
}

export function listPreparedSpellOptionsAvailableToSpellcasting(
  spellcasting: ListPreparedReadableSpellcasting,
) {
  const slotLevels = availableSpellSlotLevels(
    spellcasting.spellSlotProjection.slots,
  );
  return spellcasting.preparedAccess.spells.filter((spell) =>
    slotLevels.has(spell.spellLevel),
  );
}

export function classSpellcastingCreationAtLevel(
  spellcasting: ReadableClassSpellcasting | undefined,
  classLevel: number,
): ReadableClassSpellcasting | undefined {
  if (spellcasting == null || spellcasting.featureLevel > classLevel) {
    return undefined;
  }
  if (isWizardSpellcastingCreation(spellcasting)) {
    return wizardSpellcastingCreationAtLevel(spellcasting, classLevel);
  }
  if (isProgressionListPreparedSpellcastingCreation(spellcasting)) {
    return listPreparedSpellcastingCreationAtLevel(spellcasting, classLevel);
  }
  if (isPactMagicSpellcastingCreation(spellcasting)) {
    return pactMagicSpellcastingCreationAtLevel(spellcasting, classLevel);
  }

  return spellcasting;
}

export function isListPreparedSpellcastingCreation(
  spellcasting: ReadableClassSpellcasting,
): spellcasting is ListPreparedReadableSpellcasting {
  return (
    spellcasting.kind === "list_prepared_spellcasting_creation" ||
    spellcasting.kind === "list_prepared_spellcasting_progression_creation"
  );
}

export function isPactMagicSpellcastingCreation(
  spellcasting: ReadableClassSpellcasting,
): spellcasting is Extract<
  ClassSpellcastingCreation,
  { readonly kind: "pact_magic_spellcasting_creation" }
> {
  return spellcasting.kind === "pact_magic_spellcasting_creation";
}

export function isWizardSpellcastingCreation(
  spellcasting: ReadableClassSpellcasting,
): spellcasting is WizardSpellcastingCreation {
  return spellcasting.kind === "wizard_spellcasting_creation";
}

function isProgressionListPreparedSpellcastingCreation(
  spellcasting: ReadableClassSpellcasting,
): spellcasting is Extract<
  ReadableClassSpellcasting,
  { readonly kind: "list_prepared_spellcasting_progression_creation" }
> {
  return (
    spellcasting.kind === "list_prepared_spellcasting_progression_creation"
  );
}

export function wizardSpellcastingCreationAtLevel(
  spellcasting: WizardSpellcastingCreation,
  classLevel: number,
): WizardSpellcastingCreation | undefined {
  const progression = spellcastingProgressionAtLevel(
    spellcasting.spellcastingProgression,
    classLevel,
  );
  if (progression === undefined) {
    return undefined;
  }

  return {
    ...spellcasting,
    cantripAccess: {
      ...spellcasting.cantripAccess,
      choose: progression.cantripCount,
    },
    spellbookAccess: {
      ...spellcasting.spellbookAccess,
      choose: progression.spellbookSpellCount,
    },
    preparedAccess: {
      ...spellcasting.preparedAccess,
      choose: progression.preparedSpellCount,
    },
    spellSlotProjection: {
      ...spellcasting.spellSlotProjection,
      slots: progression.spellSlots,
    },
  };
}

function listPreparedSpellcastingCreationAtLevel(
  spellcasting: ListPreparedSpellcastingProgressionCreation,
  classLevel: number,
): ListPreparedSpellcastingProgressionCreation | undefined {
  const progression = spellcastingProgressionAtLevel(
    spellcasting.spellcastingProgression,
    classLevel,
  );
  if (progression === undefined) {
    return undefined;
  }

  const projected = {
    ...spellcasting,
    preparedAccess: {
      ...spellcasting.preparedAccess,
      choose: progression.preparedSpellCount,
    },
    spellSlotProjection: {
      ...spellcasting.spellSlotProjection,
      slots: progression.spellSlots,
    },
  };

  if (spellcasting.cantripAccess === undefined) {
    return projected;
  }

  return {
    ...projected,
    cantripAccess: {
      ...spellcasting.cantripAccess,
      choose: progression.cantripCount,
    },
  };
}

export function pactMagicSpellcastingCreationAtLevel(
  spellcasting: PactMagicSpellcastingCreation,
  classLevel: number,
): PactMagicSpellcastingCreation | undefined {
  const progression = spellcastingProgressionAtLevel(
    spellcasting.pactMagicProgression,
    classLevel,
  );
  if (progression === undefined) {
    return undefined;
  }

  return {
    ...spellcasting,
    cantripAccess: {
      ...spellcasting.cantripAccess,
      choose: progression.cantripTotal,
    },
    preparedAccess: {
      ...spellcasting.preparedAccess,
      choose: progression.preparedSpellTotal,
    },
    pactSlotProjection: {
      ...spellcasting.pactSlotProjection,
      count: progression.pactSlotCount,
      spellLevel: progression.pactSlotLevel,
    },
  };
}

function spellcastingProgressionAtLevel<T extends { readonly atLevel: number }>(
  progression: readonly T[],
  classLevel: number,
): T | undefined {
  return progression.find((row) => row.atLevel === classLevel);
}

export function preparedSpellIdsForClassFeatureGrant(
  grant: PassiveMechanics["grants"][number],
  classLevel: number,
): readonly UnitRecord["id"][] {
  if (grant.kind === "grant_spell_access" && grant.mode === "prepared") {
    return [authoredUnitId(grant.spellId)];
  }
  if (grant.kind === "grant_class_level_prepared_spell_access") {
    return classLevelPreparedSpellAccessSpellIds(grant, classLevel);
  }
  return [];
}

function classLevelPreparedSpellAccessSpellIds(
  grant: ClassLevelPreparedSpellAccessGrant,
  classLevel: number,
): readonly UnitRecord["id"][] {
  return grant.tiers
    .filter((tier) => tier.minimumClassLevel <= classLevel)
    .flatMap((tier) => tier.spellIds.map(authoredUnitId));
}
