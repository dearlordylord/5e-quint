import { characterFeatureDamageResistances } from "@dnd/character-battle-runtime";
import { characterSheetPassiveDefenseProjection } from "@dnd/character-sheet-runtime";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog";
import { Result } from "effect";

import type { CharacterSessionSheetProjection } from "./character-tool-output.ts";
import type { AvailableCharacterSession } from "./session-store.ts";

/**
 * What the character always resists or is immune to: by its species and
 * features, as a battle applies them, and by the magic items it wears or
 * holds.
 */
export function characterPassiveDefenses(
  sheet: AvailableCharacterSession,
  unitLibrary: UnitCatalog,
): Result.Result<
  CharacterSessionSheetProjection["passiveDefenses"],
  { readonly message: string }
> {
  return Result.flatMap(
    characterFeatureDamageResistances({ ...sheet, unitLibrary }),
    (featureResistances) =>
      Result.map(
        characterSheetPassiveDefenseProjection({ sheet, unitLibrary }),
        ({ damageResistances, damageImmunities, conditionImmunities }) => ({
          damageResistances: [
            ...new Set([...featureResistances, ...damageResistances]),
          ],
          damageImmunities,
          conditionImmunities,
        }),
      ),
  );
}
