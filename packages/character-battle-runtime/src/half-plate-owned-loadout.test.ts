import { expect, test } from "vitest";
import { combatantId, resolveBattleSubject } from "@dnd/battle-runtime";
import {
  characterEquipmentItemId,
  characterEquipmentItemUnitId,
} from "@dnd/character-creation-runtime";
import { setCharacterSheetEquipmentLoadout } from "@dnd/character-sheet-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { PositiveInteger } from "@dnd/shared/types";
import { currentCreatureArmorClass } from "@dnd/shared-algebras/armor-class-algebra";
import {
  attackRollFill,
  attackSubject,
  attackTargetFill,
  battleSessionFromSheets,
  characterSheet,
  levelFiveMartialBuild,
  monsterBattleInput,
  requireCombatant,
  requireHole,
  requireResolved,
  requireSuccess,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

test("owned Half Plate Armor caps the Dexterity bonus to Armor Class", () => {
  const fighter = levelFiveMartialBuild({
    classUnitId: unitId("class_fighter"),
    weaponUnitId: unitId("weapon_longsword"),
    abilityScores: { str: 14, dex: 16, con: 14, int: 10, wis: 10, cha: 10 },
  });
  const halfPlateUnitId = unitId("armor_half_plate_armor");
  expect(unitLibrary.requireUnit(halfPlateUnitId)).toMatchObject({
    kind: "armor",
    category: "medium",
    acFormula: { kind: "medium_dex_max_2", base: 15 },
    costGp: 750,
    donDoff: { donMinutes: 5, doffMinutes: 1 },
    weightPounds: 40,
    stealthDisadvantage: true,
  });
  const halfPlateItemId = characterEquipmentItemId({
    slot: "armor",
    unitId: requireSuccess(characterEquipmentItemUnitId(halfPlateUnitId)),
  });
  const build = {
    ...fighter,
    equipment: {
      ...fighter.equipment,
      owned: [
        ...fighter.equipment.owned,
        {
          kind: "catalogItem" as const,
          itemId: halfPlateItemId,
          quantity: PositiveInteger(1),
        },
      ],
    },
  };
  const loadout = requireSuccess(
    setCharacterSheetEquipmentLoadout({
      build,
      patch: { armor: halfPlateItemId },
      unitLibrary,
    }),
  );
  expect(loadout.armor).toBe(halfPlateItemId);

  const fighterId = combatantId("half-plate-fighter");
  const goblinId = combatantId("half-plate-goblin");
  const session = battleSessionFromSheets({
    battleIdText: "battle:owned-half-plate",
    characters: [
      characterSheet({
        characterIdText: "character:half-plate-fighter",
        combatantId: fighterId,
        build: { ...build, equipment: { ...build.equipment, loadout } },
        initiative: 10,
      }),
    ],
    monsters: [
      monsterBattleInput(
        goblinId,
        20,
        srdStatBlock(statBlockId("stat_block_goblin_warrior")),
      ),
    ],
  });
  const { state } = session;
  const defender = requireCombatant(state, fighterId);
  expect(Number(defender.armorClass.abilityModifiers.dex)).toBe(3);
  expect(currentCreatureArmorClass(defender)).toBe(17);

  const subject = attackSubject(session, goblinId, "Scimitar");
  const targetHole = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "targetChoice",
  );
  const target = attackTargetFill(targetHole, goblinId, fighterId, "Scimitar");
  const roll = requireHole(
    resolveBattleSubject({ state, subject, fills: [target] }),
    "attackRoll",
  );
  const miss = requireResolved(
    resolveBattleSubject({
      state,
      subject,
      fills: [target, attackRollFill(roll, { naturalD20: 12, total: 16 })],
    }),
  );
  expect(requireCombatant(miss.state, fighterId).hp).toBe(defender.hp);
  requireHole(
    resolveBattleSubject({
      state,
      subject,
      fills: [target, attackRollFill(roll, { naturalD20: 13, total: 17 })],
    }),
    "rolledDice",
  );
});
