import {
  spellBattleSupport,
  type SpellBattleSupport,
} from "@dnd/battle-runtime/consumer-protocol";
import type { CharacterBuildProjection } from "@dnd/character-creation-runtime/consumer-protocol";
import {
  druidCircleLandPreparedSpellAccessForBuild,
  type CharacterSheetDruidCircleLand,
} from "@dnd/character-sheet-runtime/battle-init-protocol";
import type { UnitRecord } from "@dnd/surface/surface/types";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog-core";
import { Option, Result } from "effect";
import { battleFeaturePreparedSpellAccesses } from "./battle-feature-prepared-spell-accesses.ts";

export type CharacterBuildClassSpellBattleSupport = {
  readonly spellId: UnitRecord["id"];
  readonly admission:
    | SpellBattleSupport
    | { readonly tag: "spellRecordUnavailable" };
};

/**
 * Chosen class spells, always-prepared spells and the Circle Spells of the
 * sheet's land. A rejected chosen spell blocks Battle entry; a rejected spell
 * that is only always prepared is left out of Battle, so it is left out here
 * too. Battle takes every Circle Spell, so a rejected one stays listed. Battle
 * doesn't offer a spell that only a choice of the feature prepares (Bard
 * "Magical Discoveries").
 */
export function characterBuildClassSpellBattleSupport(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly druidCircleLand?: CharacterSheetDruidCircleLand | undefined;
}): readonly CharacterBuildClassSpellBattleSupport[] {
  const chosen = new Set(
    input.build.spellcasting?.sources.flatMap((source) => [
      ...source.cantrips,
      ...source.preparedSpells,
    ]) ?? [],
  );
  const alwaysPrepared = battleFeaturePreparedSpellAccesses(input).flatMap(
    ({ spellIds }) => spellIds,
  );
  const circleSpells = circleSpellIds(input);
  const listedWhenRejected = new Set([...chosen, ...circleSpells]);
  const read = new Set([...chosen, ...alwaysPrepared, ...circleSpells]);
  const chosenByFeature = input.build.features.flatMap((feature) =>
    feature.kind === "selectedPreparedSpellAccess" ? feature.spellIds : [],
  );
  return [
    ...[...read].flatMap((spellId) => {
      const admission = classSpellAdmission(input.unitLibrary, spellId);
      return admission.tag === "rejected" && !listedWhenRejected.has(spellId)
        ? []
        : [{ spellId, admission }];
    }),
    ...chosenByFeature
      .filter((spellId) => !read.has(spellId))
      .map((spellId) => ({ spellId, admission: NOT_OFFERED_IN_BATTLE })),
  ];
}

function circleSpellIds(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly druidCircleLand?: CharacterSheetDruidCircleLand | undefined;
}): readonly UnitRecord["id"][] {
  if (input.druidCircleLand === undefined) return [];
  const access = druidCircleLandPreparedSpellAccessForBuild({
    build: input.build,
    unitLibrary: input.unitLibrary,
    circleLand: input.druidCircleLand,
  });
  /* v8 ignore next -- @preserve -- The sheet's land was admitted against its Circle Spells grant when the sheet was built. */
  if (Result.isFailure(access) || access.success === undefined) return [];
  return access.success.spellIds;
}

const NOT_OFFERED_IN_BATTLE = {
  tag: "notBattleOwned",
  reason: { kind: "noMatchingBattleProcedure" },
} as const;

function classSpellAdmission(
  unitLibrary: UnitCatalog,
  spellId: UnitRecord["id"],
): CharacterBuildClassSpellBattleSupport["admission"] {
  const record = unitLibrary.getUnit(spellId);
  return Option.isSome(record) && record.value.kind === "spell"
    ? spellBattleSupport(record.value.mechanics)
    : { tag: "spellRecordUnavailable" };
}
