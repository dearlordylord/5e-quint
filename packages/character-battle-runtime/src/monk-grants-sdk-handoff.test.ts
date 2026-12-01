import { combatantId } from "@dnd/battle-runtime";
import {
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  testProgression,
  testUnitChoiceSourceKey,
} from "@dnd/character-creation-runtime/test-support";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { expect, test } from "vitest";
import {
  battleSessionFromSheets,
  characterSheet,
  monsterBattleInput,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

test.each([
  { level: 2, deflectAttacks: false, evasion: false },
  { level: 3, deflectAttacks: true, evasion: false },
  { level: 6, deflectAttacks: true, evasion: false },
  { level: 7, deflectAttacks: true, evasion: true },
])(
  "hands off earned Monk features at level $level",
  ({ level, deflectAttacks, evasion }) => {
    const draft = completeSupportedProgressionDraft({
      draftId: `draft:monk-${level}`,
      unitLibrary,
      progression: testProgression(unitLibrary, unitId("class_monk"), level),
      fixtureOptionIds: manifestFixtureOptionIds,
      preferredOptionIdsBySource: {
        [testUnitChoiceSourceKey(
          unitId("class_monk"),
          "class_skill_proficiency_choice",
        )]: ["acrobatics", "insight"].map(creationChoiceOptionId),
        [testUnitChoiceSourceKey(
          unitId("monk_ability_score_improvement_l4"),
          "class_feature_feat_choice",
        )]: [creationChoiceOptionId("feat_ability_score_improvement")],
        [testUnitChoiceSourceKey(
          unitId("monk_ability_score_improvement_l4"),
          "class_feature_ability_score_increase_choice",
        )]: [creationChoiceOptionId("ability_score:dex:+2:max20")],
      },
      standardArrayAssignment: {
        str: 8,
        dex: 15,
        con: 13,
        int: 12,
        wis: 14,
        cha: 10,
      },
    });
    const result = finalizeCharacterDraft({ draft, unitLibrary });
    expect(result).toHaveProperty("tag", "ready");
    if (result.tag !== "ready") return;

    const monkId = combatantId("monk");
    const session = battleSessionFromSheets({
      battleIdText: `battle:monk-${level}`,
      characters: [
        characterSheet({
          characterIdText: `character:monk-${level}`,
          combatantId: monkId,
          build: result.build,
          initiative: 20,
        }),
      ],
      monsters: [
        monsterBattleInput(
          combatantId("opponent"),
          10,
          srdStatBlock(statBlockId("stat_block_skeleton")),
        ),
      ],
    });
    const ownership =
      session.context.characters.get(monkId)?.unitProcedureOwnership;
    expect(
      ownership?.some((entry) => entry.unitId === "monk_deflect_attacks"),
    ).toBe(deflectAttacks);
    expect(ownership?.some((entry) => entry.unitId === "monk_evasion")).toBe(
      evasion,
    );
  },
);
