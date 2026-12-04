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

test("owned Padded Armor adds full Dexterity to Armor Class", () => {
  const fighter = levelFiveMartialBuild({
    classUnitId: unitId("class_fighter"),
    weaponUnitId: unitId("weapon_longsword"),
    abilityScores: { str: 14, dex: 16, con: 14, int: 10, wis: 10, cha: 10 },
  });
  const paddedArmorUnitId = unitId("armor_padded_armor");
  expect(unitLibrary.requireUnit(paddedArmorUnitId)).toMatchObject({
    kind: "armor",
    category: "light",
    acFormula: { kind: "light_dex", base: 11 },
    costGp: 5,
    donDoff: { donMinutes: 1, doffMinutes: 1 },
    weightPounds: 8,
    stealthDisadvantage: true,
  });
  const paddedArmorItemId = characterEquipmentItemId({
    slot: "armor",
    unitId: requireSuccess(characterEquipmentItemUnitId(paddedArmorUnitId)),
  });
  const build = {
    ...fighter,
    equipment: {
      ...fighter.equipment,
      owned: [
        ...fighter.equipment.owned,
        {
          kind: "catalogItem" as const,
          itemId: paddedArmorItemId,
          quantity: PositiveInteger(1),
        },
      ],
    },
  };
  const loadout = requireSuccess(
    setCharacterSheetEquipmentLoadout({
      build,
      patch: { armor: paddedArmorItemId },
      unitLibrary,
    }),
  );
  expect(loadout.armor).toBe(paddedArmorItemId);

  const fighterId = combatantId("padded-armor-fighter");
  const goblinId = combatantId("padded-armor-goblin");
  const session = battleSessionFromSheets({
    battleIdText: "battle:owned-padded-armor",
    characters: [
      characterSheet({
        characterIdText: "character:padded-armor-fighter",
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
  expect(currentCreatureArmorClass(defender)).toBe(14);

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
      fills: [target, attackRollFill(roll, { naturalD20: 9, total: 13 })],
    }),
  );
  expect(requireCombatant(miss.state, fighterId).hp).toBe(defender.hp);
  requireHole(
    resolveBattleSubject({
      state,
      subject,
      fills: [target, attackRollFill(roll, { naturalD20: 10, total: 14 })],
    }),
    "rolledDice",
  );
});
