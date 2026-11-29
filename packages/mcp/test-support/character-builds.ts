import {
  creationChoiceOptionId,
  finalizeCharacterDraft,
  type CharacterBuild,
} from "@dnd/character-creation-runtime";
import { unitId } from "@dnd/shared/game-facts";
import {
  buildFor,
  unitLibrary,
} from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "../../character-creation-runtime/src/supported-progression-fill.test-support.ts";

export { buildFor };

export function equippedFighterBuild(): CharacterBuild {
  return finalizedFixtureBuild("fighter", 1, {
    fixtureOptionIds: ({ unitId: source, choiceKey }) => {
      if (source !== "class_fighter") return undefined;
      if (choiceKey === "class_equipment_choice")
        return [creationChoiceOptionId("option_c")];
      if (choiceKey === "equipment_purchase")
        return ["armor_chain_mail", "equipment_shield", "weapon_longsword"].map(
          creationChoiceOptionId,
        );
      return undefined;
    },
  });
}

export function finalizedFixtureBuild(
  characterClass: string,
  level: number,
  options: Omit<
    Parameters<typeof completeSupportedProgressionDraft>[0],
    "unitLibrary" | "progression" | "draftId"
  >,
): CharacterBuild {
  const draft = completeSupportedProgressionDraft({
    ...options,
    unitLibrary,
    progression: testProgression(
      unitLibrary,
      unitId(`class_${characterClass}`),
      level,
    ),
    draftId: `mcp-fixture-${characterClass}-${level}`,
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready")
    throw new Error(`MCP fixture did not finalize: ${JSON.stringify(result)}`);
  return result.build;
}
