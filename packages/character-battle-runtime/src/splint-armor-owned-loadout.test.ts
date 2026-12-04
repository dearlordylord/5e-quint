import { combatantId, snapshotBattle } from "@dnd/battle-runtime";
import {
  characterEquipmentItemId,
  characterEquipmentItemUnitId,
} from "@dnd/character-creation-runtime";
import { setCharacterSheetEquipmentLoadout } from "@dnd/character-sheet-runtime";
import { unitId } from "@dnd/shared/game-facts";
import { PositiveInteger } from "@dnd/shared/types";
import { currentCreatureArmorClass } from "@dnd/shared-algebras/armor-class-algebra";
import { expect, test } from "vitest";
import {
  battleSessionFromSheets,
  characterSheet,
  levelFiveMartialBuild,
  requireCombatant,
  requireSuccess,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

test.each([
  { str: 14, speedFeet: 20 },
  { str: 15, speedFeet: 30 },
])(
  "owned Splint Armor keeps AC 17 and gives $speedFeet feet of speed at Strength $str",
  ({ str, speedFeet }) => {
    const armorUnitId = unitId("armor_splint_armor");
    expect(unitLibrary.requireUnit(armorUnitId)).toMatchObject({
      kind: "armor",
      category: "heavy",
      acFormula: { kind: "heavy_fixed", ac: 17 },
      strengthRequirement: 15,
      stealthDisadvantage: true,
    });
    const fighter = levelFiveMartialBuild({
      classUnitId: unitId("class_fighter"),
      weaponUnitId: unitId("weapon_longsword"),
      abilityScores: { str, dex: 16, con: 14, int: 10, wis: 10, cha: 10 },
    });
    const armorItemId = characterEquipmentItemId({
      slot: "armor",
      unitId: requireSuccess(characterEquipmentItemUnitId(armorUnitId)),
    });
    const build = {
      ...fighter,
      equipment: {
        ...fighter.equipment,
        owned: [
          ...fighter.equipment.owned,
          {
            kind: "catalogItem" as const,
            itemId: armorItemId,
            quantity: PositiveInteger(1),
          },
        ],
      },
    };
    const loadout = requireSuccess(
      setCharacterSheetEquipmentLoadout({
        build,
        patch: { armor: armorItemId },
        unitLibrary,
      }),
    );
    expect(loadout.armor).toBe(armorItemId);

    const fighterId = combatantId("splint-armor-fighter");
    const session = battleSessionFromSheets({
      battleIdText: "battle:owned-splint-armor",
      characters: [
        characterSheet({
          characterIdText: "character:splint-armor-fighter",
          combatantId: fighterId,
          build: { ...build, equipment: { ...build.equipment, loadout } },
          initiative: 10,
        }),
      ],
      monsters: [],
    });

    expect(
      currentCreatureArmorClass(requireCombatant(session.state, fighterId)),
    ).toBe(17);
    expect(
      snapshotBattle(session.state).combatants[0]?.movement.speedFeet,
    ).toBe(speedFeet);
  },
);
