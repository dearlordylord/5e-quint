// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPECIES-GOLIATH-GIANT-ANCESTRY species_goliath_giant_ancestry
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-creation.species-ancestry-benefit-choice
import { combatantId, discoverBattleActs } from "@dnd/battle-runtime";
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
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";

import { settleCharacterSheetFromBattle } from "./index.ts";
import { requireResultSuccess } from "./result.test-support.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  monsterBattleInput,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const goliathId = combatantId("combatant:goliath");
const opponentId = combatantId("opponent");
const GIANT_ANCESTRY = unitId("species_goliath_giant_ancestry");

/** A real-catalog Goliath Fighter of `level` with Stone's Endurance. */
function goliath(level: number) {
  const fighter = classUnitId(unitId("class_fighter"));
  const result = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: `draft:goliath-giant-ancestry-${level}`,
      unitLibrary,
      speciesUnitId: unitId("species_goliath"),
      preferredOptionIdsBySource: {
        [testUnitChoiceSourceKey(GIANT_ANCESTRY, GIANT_ANCESTRY_CHOICE_KEY)]: [
          creationChoiceOptionId("stones_endurance"),
        ],
      },
      progression: {
        startingClass: fighter,
        advancements: Array.from({ length: level - 1 }, () => ({
          classUnitId: fighter,
          hitPointRule: { tag: "fixedHigherLevelGain" as const },
        })),
      },
    }),
    unitLibrary,
  });
  if (result.tag !== "ready")
    throw new Error(`Goliath creation: ${result.tag}`);
  return characterSheet({
    characterIdText: `character:goliath-giant-ancestry-${level}`,
    combatantId: goliathId,
    build: result.build,
    initiative: 20,
  });
}

function giantAncestryUses(sheet: ReturnType<typeof goliath>["sheet"]) {
  return requireResultSuccess(characterSheetResources(sheet, unitLibrary)).find(
    (resource) =>
      resource.tag === "useCountResource" && resource.unitId === GIANT_ANCESTRY,
  );
}

describe("Giant Ancestry (SRD 5.2.1 character-origins.md:261)", () => {
  test("the build keeps the chosen benefit", () => {
    expect(goliath(1).sheet.build.speciesChoiceFacts).toEqual({
      giantAncestry: { kind: "giantAncestry", benefitId: "stones_endurance" },
    });
  });

  test.each([
    { level: 1, count: 2 },
    { level: 5, count: 3 },
  ])(
    "the level $level sheet lists $count uses, one per Proficiency Bonus",
    ({ level, count }) => {
      expect(giantAncestryUses(goliath(level).sheet)).toMatchObject({
        count,
        expended: 0,
        resetCadence: { kind: "long_rest" },
      });
    },
  );

  // The six benefits have no battle mechanics yet, so a battle offers no act
  // that spends a use and leaves the sheet's uses as they were.
  test("a battle offers no Giant Ancestry act and spends no use", () => {
    const hero = goliath(5);
    const session = battleSessionFromSheets({
      battleIdText: "battle:goliath-giant-ancestry",
      characters: [hero],
      monsters: [
        monsterBattleInput(
          opponentId,
          10,
          srdStatBlock(statBlockId("stat_block_skeleton")),
        ),
      ],
    });
    const ownership = session.context.characters.get(goliathId);
    expect(
      ownership?.unitProcedureOwnership.some(
        (entry) => entry.unitId === GIANT_ANCESTRY,
      ),
    ).toBe(false);
    expect(discoverBattleActs(session).length).toBeGreaterThan(0);

    const settled = requireResultSuccess(
      settleCharacterSheetFromBattle({
        sheet: hero.sheet,
        battleSession: session,
        combatantId: goliathId,
        unitLibrary,
      }),
    );
    expect(giantAncestryUses(settled)).toMatchObject({ count: 3, expended: 0 });
  });
});
