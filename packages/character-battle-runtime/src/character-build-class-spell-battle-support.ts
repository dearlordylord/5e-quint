import {
  spellBattleSupport,
  type SpellBattleSupport,
} from "@dnd/battle-runtime/consumer-protocol";
import type { CharacterBuildProjection } from "@dnd/character-creation-runtime/consumer-protocol";
import type { UnitRecord } from "@dnd/surface/surface/types";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog-core";
import { Option } from "effect";
import { battleFeaturePreparedSpellAccesses } from "./battle-feature-prepared-spell-accesses.ts";

export type CharacterBuildClassSpellBattleSupport = {
  readonly spellId: UnitRecord["id"];
  readonly admission:
    | SpellBattleSupport
    | { readonly tag: "spellRecordUnavailable" };
};

/**
 * Chosen class spells and always-prepared spells. A rejected chosen spell blocks
 * Battle entry; a rejected spell that is only always prepared is left out of
 * Battle, so it is left out here too.
 */
export function characterBuildClassSpellBattleSupport(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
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
  return [...new Set([...chosen, ...alwaysPrepared])].flatMap((spellId) => {
    const admission = classSpellAdmission(input.unitLibrary, spellId);
    return admission.tag === "rejected" && !chosen.has(spellId)
      ? []
      : [{ spellId, admission }];
  });
}

function classSpellAdmission(
  unitLibrary: UnitCatalog,
  spellId: UnitRecord["id"],
): CharacterBuildClassSpellBattleSupport["admission"] {
  const record = unitLibrary.getUnit(spellId);
  return Option.isSome(record) && record.value.kind === "spell"
    ? spellBattleSupport(record.value.mechanics)
    : { tag: "spellRecordUnavailable" };
}
