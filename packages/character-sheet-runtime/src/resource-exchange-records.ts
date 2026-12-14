import {
  characterBuildFeatureUnitIds,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import type { ResourceExchange, UnitRecord } from "@dnd/surface/surface/types";
import { Option } from "effect";
import { projectCharacterSheetClassFeature } from "./character-feature-projection.ts";
import type { CharacterSheet, SheetBuildHistory } from "./sheet-types.ts";

/** The resource exchanges a class feature's record names, if any. */
export function featureResourceExchanges(
  unit: UnitRecord,
): readonly ResourceExchange[] {
  const projection = projectCharacterSheetClassFeature(unit);
  if (Option.isNone(projection)) return [];
  const mechanics = projection.value.mechanics;
  return mechanics.family === "use_count_resource_recovery" ||
    mechanics.family === "resource_exchanges"
    ? mechanics.exchanges
    : [];
}

/** Spell Slot levels the build's earned exchanges can create. */
export function exchangeCreatedSpellSlotLevels(
  build: CharacterSheet<SheetBuildHistory>["build"],
  unitLibrary: UnitCatalog,
): ReadonlySet<number> {
  const levels = new Set<number>();
  for (const featureUnitId of characterBuildFeatureUnitIds(
    build,
    unitLibrary,
  )) {
    const unit = unitLibrary.getUnit(featureUnitId);
    if (Option.isNone(unit)) continue;
    for (const exchange of featureResourceExchanges(unit.value)) {
      if (exchange.gain.kind === "created_spell_slot") {
        levels.add(exchange.gain.spellLevel);
      }
    }
  }
  return levels;
}
