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

test("owned Scale Mail caps Dexterity for Battle Armor Class", () => {
  const fighter = levelFiveMartialBuild({
    classUnitId: unitId("class_fighter"),
    weaponUnitId: unitId("weapon_longsword"),
    abilityScores: { str: 14, dex: 16, con: 14, int: 10, wis: 10, cha: 10 },
  });
  const scaleMailUnitId = unitId("armor_scale_mail");
  expect(unitLibrary.requireUnit(scaleMailUnitId)).toMatchObject({
    kind: "armor",
    category: "medium",
    acFormula: { kind: "medium_dex_max_2", base: 14 },
    stealthDisadvantage: true,
  });
  const scaleMailItemId = characterEquipmentItemId({
    slot: "armor",
    unitId: requireSuccess(characterEquipmentItemUnitId(scaleMailUnitId)),
  });
  const build = {
    ...fighter,
    equipment: {
      ...fighter.equipment,
      owned: [
        ...fighter.equipment.owned,
        {
          kind: "catalogItem" as const,
          itemId: scaleMailItemId,
          quantity: PositiveInteger(1),
        },
      ],
    },
  };
  const loadout = requireSuccess(
    setCharacterSheetEquipmentLoadout({
      build,
      patch: { armor: scaleMailItemId },
      unitLibrary,
    }),
  );
  expect(loadout.armor).toBe(scaleMailItemId);

  const fighterId = combatantId("scale-mail-fighter");
  const goblinId = combatantId("scale-mail-goblin");
  const session = battleSessionFromSheets({
    battleIdText: "battle:owned-scale-mail",
    characters: [
      characterSheet({
        characterIdText: "character:scale-mail-fighter",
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
  expect(currentCreatureArmorClass(defender)).toBe(16);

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
      fills: [target, attackRollFill(roll, { naturalD20: 11, total: 15 })],
    }),
  );
  expect(requireCombatant(miss.state, fighterId).hp).toBe(defender.hp);
  requireHole(
    resolveBattleSubject({
      state,
      subject,
      fills: [target, attackRollFill(roll, { naturalD20: 12, total: 16 })],
    }),
    "rolledDice",
  );
});
