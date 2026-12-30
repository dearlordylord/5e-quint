import {
  classUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
  GIANT_ANCESTRY_CHOICE_KEY,
} from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testUnitChoiceSourceKey,
} from "@dnd/character-creation-runtime/test-support";
import { characterSheetResources } from "@dnd/character-sheet-runtime";
import { combatantId } from "@dnd/battle-runtime";
import { unitId } from "@dnd/shared/game-facts";

import { requireResultSuccess } from "./result.test-support.ts";
import {
  characterSheet,
  levelFiveDruidWildShapeKnownFormStatBlockIds,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

export const goliathId = combatantId("combatant:goliath");
export const opponentId = combatantId("opponent");
export const GIANT_ANCESTRY = unitId("species_goliath_giant_ancestry");

/** A real-catalog Goliath of `level` (a Fighter by default) with the benefit, Cloud's Jaunt by default. */
export function goliath(
  level: number,
  benefit = "clouds_jaunt",
  id = goliathId,
  className = "class_fighter",
) {
  const fighter = classUnitId(unitId(className));
  const result = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: `draft:goliath-giant-ancestry-${benefit}-${className}-${level}`,
      unitLibrary,
      speciesUnitId: unitId("species_goliath"),
      preferredOptionIdsBySource: {
        [testUnitChoiceSourceKey(GIANT_ANCESTRY, GIANT_ANCESTRY_CHOICE_KEY)]: [
          creationChoiceOptionId(benefit),
        ],
      },
      progression: {
        startingClass: fighter,
        advancements: Array.from({ length: level - 1 }, () => ({
          classUnitId: fighter,
          hitPointRule: { tag: "fixedHigherLevelGain" as const },
        })),
      },
      // A Fighter's package has its Javelins in hand, not its Flail.
      ...(className === "class_fighter"
        ? {
            loadoutOptionIds: {
              weapon: creationChoiceOptionId("weapon_javelin:one_handed"),
            },
          }
        : {}),
    }),
    unitLibrary,
  });
  if (result.tag !== "ready")
    throw new Error(`Goliath creation: ${result.tag}`);
  return characterSheet({
    characterIdText: `character:goliath-giant-ancestry-${benefit}-${String(id)}`,
    combatantId: id,
    build: result.build,
    initiative: 20,
    ...(className === "class_druid"
      ? {
          druidWildShapeKnownFormStatBlockIds:
            levelFiveDruidWildShapeKnownFormStatBlockIds,
          druidCircleLand: { land: "temperate" as const },
        }
      : {}),
  });
}

export function giantAncestryUses(sheet: ReturnType<typeof goliath>["sheet"]) {
  return requireResultSuccess(characterSheetResources(sheet, unitLibrary)).find(
    (resource) =>
      resource.tag === "useCountResource" && resource.unitId === GIANT_ANCESTRY,
  );
}
