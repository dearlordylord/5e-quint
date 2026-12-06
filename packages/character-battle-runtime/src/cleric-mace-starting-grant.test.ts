import assert from "node:assert/strict";
import {
  combatantId,
  discoverBattleActs,
  resolveBattleSubject,
  type BattleFill,
} from "@dnd/battle-runtime";
import {
  characterEquipmentItemId,
  characterEquipmentItemUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  testProgression,
  testUnitChoiceSourceKey,
} from "@dnd/character-creation-runtime/test-support";
import { setCharacterSheetEquipmentLoadout } from "@dnd/character-sheet-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { Result } from "effect";
import { expect, test } from "vitest";
import {
  attackDamageUsesDecided,
  attackRollFill,
  attackTargetFill,
  battleSessionFromSheets,
  characterSheet,
  monsterBattleInput,
  ordinaryAttackDamageFills,
  requireCombatant,
  requireHole,
  requireResolved,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const clericId = combatantId("cleric");
const goblinId = combatantId("goblin");
const clericUnitId = unitId("class_cleric");
const maceUnitId = unitId("weapon_mace");
const maceItemId = characterEquipmentItemId({
  slot: "main",
  unitId: Result.getOrThrow(characterEquipmentItemUnitId(maceUnitId)),
});
const maceLoadout = {
  weapon: { itemId: maceItemId, grip: "one_handed" },
} as const;

function clericBuild(option: "option_a" | "option_b") {
  const draft = completeSupportedProgressionDraft({
    draftId: `draft:cleric-mace-${option}`,
    unitLibrary,
    progression: testProgression(unitLibrary, clericUnitId, 1),
    preferredOptionIdsBySource: {
      [testUnitChoiceSourceKey(clericUnitId, "class_equipment_choice")]: [
        creationChoiceOptionId(option),
      ],
    },
    fixtureOptionIds: manifestFixtureOptionIds,
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  assert(result.tag === "ready", JSON.stringify(result));
  return result.build;
}

test("the Cleric's starting Mace can be equipped on the Sheet and used in Battle", () => {
  const build = clericBuild("option_a");
  expect(build.equipment.owned).toContainEqual({
    kind: "catalogItem",
    itemId: maceItemId,
    quantity: 1,
  });
  expect(build.equipment.owned).not.toContainEqual(
    expect.objectContaining({ kind: "authoredStartingItem", itemName: "Mace" }),
  );
  const loadout = Result.getOrThrow(
    setCharacterSheetEquipmentLoadout({
      build,
      patch: maceLoadout,
      unitLibrary,
    }),
  );
  const session = battleSessionFromSheets({
    battleIdText: "battle:cleric-starter-mace",
    characters: [
      characterSheet({
        characterIdText: "character:cleric",
        combatantId: clericId,
        build: { ...build, equipment: { ...build.equipment, loadout } },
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
  });
  const attack = discoverBattleActs(session).find(
    ({ subject, presentation }) =>
      subject.actorId === clericId &&
      subject.tag === "action" &&
      subject.action === "attack" &&
      subject.attackDamageType === "bludgeoning" &&
      subject.weaponChange === undefined &&
      presentation.kind === "attack" &&
      presentation.name === "Mace",
  );
  assert(attack, "Expected the equipped Mace attack.");
  const { state } = session;
  const { subject } = attack;
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state, subject, fills });
  const targetHole = requireHole(resolve([]), "targetChoice");
  const target = attackTargetFill(targetHole, clericId, goblinId, "Mace");
  const roll = requireHole(resolve([target]), "attackRoll");
  assert(
    "attack" in roll && roll.attack.kind === "weapon",
    "Expected a weapon roll.",
  );
  expect(roll.attack.weapon.weaponUnitId).toBe(maceUnitId);
  const hit = { naturalD20: 16, total: 16 + roll.attackBonus };
  const { fills: prefixFills, damage } = attackDamageUsesDecided({
    state,
    subject,
    prefixFills: [target, attackRollFill(roll, hit)],
  });
  expect(damage).toMatchObject({
    damageDice: { kind: "fixed", groups: [{ dice: 1, dieSize: 6 }] },
  });
  const damageRoll = 3;
  const resolved = requireResolved(
    resolve(
      ordinaryAttackDamageFills({
        state,
        subject,
        prefixFills,
        damage,
        damageDice: [[damageRoll]],
      }),
    ),
  );
  expect(
    Number(requireCombatant(state, goblinId).hp) -
      Number(requireCombatant(resolved.state, goblinId).hp),
  ).toBe(damageRoll + roll.attack.abilityModifier);
});

test("a Cleric choosing starting coins cannot equip an unowned Mace", () => {
  const build = clericBuild("option_b");
  const equip = setCharacterSheetEquipmentLoadout({
    build,
    patch: maceLoadout,
    unitLibrary,
  });
  assert(Result.isFailure(equip), "Expected the unowned Mace to be rejected.");
  expect(equip.failure).not.toHaveLength(0);
  expect(
    equip.failure.every(
      (issue) =>
        issue.tag === "equipmentItemNotOwned" && issue.itemId === maceItemId,
    ),
  ).toBe(true);
});
