// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.ammunition-bonus-template
import { combatantId, resolveBattleSubject } from "@dnd/battle-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { resourceCount } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import type { CharacterBattleAmmunitionStockInput } from "./battle-creature-init.ts";
import {
  attackSubject,
  attackTargetFill,
  battleSessionFromSheets,
  characterSheet,
  equipmentItemIdForTest,
  levelFiveMartialBuild,
  monsterBattleInput,
  requireCombatant,
  requireHole,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const archerId = combatantId("plus-one-archer");
const goblinId = combatantId("plus-one-target");
const longbow = equipmentItemIdForTest("main", "weapon_longbow");

function archerSession(
  ammunitionStocks: readonly CharacterBattleAmmunitionStockInput[],
) {
  const build = levelFiveMartialBuild({
    classUnitId: unitId("class_fighter"),
    weaponUnitId: unitId("weapon_longbow"),
    abilityScores: { str: 10, dex: 16, con: 14, int: 10, wis: 12, cha: 10 },
  });
  return battleSessionFromSheets({
    battleIdText: "battle:plus-one-arrows",
    characters: [
      characterSheet({
        characterIdText: "character:plus-one-archer",
        combatantId: archerId,
        build: {
          ...build,
          equipment: {
            ...build.equipment,
            loadout: { weapon: { itemId: longbow, grip: "two_handed" } },
          },
        },
        initiative: 20,
      }),
    ],
    monsters: [
      monsterBattleInput(
        goblinId,
        10,
        srdStatBlock(statBlockId("stat_block_goblin_warrior")),
      ),
    ],
    ammunitionStocksByCombatant: new Map([[archerId, ammunitionStocks]]),
  });
}

describe("carried Ammunition, +1 from the published catalog", () => {
  test("adds 1 to the attack roll of the shot that fires it", () => {
    expect(
      unitLibrary.requireUnit("magic_item_ammunition_1_2_or_3"),
    ).toMatchObject({ kind: "weapon_template" });
    const session = archerSession([
      { ammunition: "arrow", remaining: resourceCount(20) },
      {
        ammunition: "arrow",
        remaining: resourceCount(3),
        magicVariantId: "magic_item_ammunition_plus_1",
      },
    ]);
    expect(requireCombatant(session.state, archerId).ammunitionStocks).toEqual([
      { ammunition: "arrow", remaining: 20 },
      {
        ammunition: "arrow",
        remaining: 3,
        magic: {
          kind: "bonusTemplate",
          templateUnitId: "magic_item_ammunition_1_2_or_3",
          variantId: "magic_item_ammunition_plus_1",
          bonus: 1,
        },
      },
    ]);
    const attackBonusOf = (attackName: string) => {
      const subject = attackSubject(session, archerId, attackName);
      const target = attackTargetFill(
        requireHole(
          resolveBattleSubject({ state: session.state, subject, fills: [] }),
          "targetChoice",
        ),
        archerId,
        goblinId,
        attackName,
        [
          {
            kind: "rangedAttackEnemyProximity",
            attackerId: archerId,
            procedureRef: subject.procedureRef,
            enemies: [],
          },
        ],
      );
      return Number(
        requireHole(
          resolveBattleSubject({
            state: session.state,
            subject,
            fills: [target],
          }),
          "attackRoll",
        ).attackBonus,
      );
    };
    // Dexterity +3 and Proficiency Bonus +3, then the arrow's +1.
    expect(attackBonusOf("Longbow")).toBe(6);
    expect(attackBonusOf("Longbow (+1 arrow)")).toBe(7);
  });

  test("refuses a variant that isn't ammunition's, or that no template defines", () => {
    const startWith = (magicVariantId: string) => () =>
      archerSession([
        { ammunition: "arrow", remaining: resourceCount(3), magicVariantId },
      ]);
    expect(startWith("magic_item_weapon_plus_1")).toThrow(
      "Magic variant magic_item_weapon_plus_1 of magic_item_weapon_1_2_or_3 doesn't apply to ammunition.",
    );
    expect(startWith("magic_item_ammunition_plus_9")).toThrow(
      "Magic variant magic_item_ammunition_plus_9 on ammunition names no single magic template in the Unit catalog.",
    );
  });
});
