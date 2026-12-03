import assert from "node:assert/strict";
import { expect, test } from "vitest";
import {
  battleObjectId,
  combatantId,
  discoverBattleActs,
  resolveBattleSubject,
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
import { Hp } from "@dnd/shared/types";
import {
  attackRollFill,
  attackTargetFill,
  battleSessionFromSheets,
  characterSheet,
  damageRollFillWithGroups,
  monsterBattleInput,
  requireCharacterCombatant,
  requireCombatant,
  requireHole,
  requireResolved,
  requireSuccess,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

test("Barbarian starting equipment grants four owned Handaxes and a normal attack", () => {
  const classUnitId = unitId("class_barbarian");
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:barbarian-handaxe-grant",
    unitLibrary,
    progression: testProgression(unitLibrary, classUnitId, 1),
    preferredOptionIdsBySource: {
      [testUnitChoiceSourceKey(classUnitId, "class_equipment_choice")]: [
        creationChoiceOptionId("option_a"),
      ],
    },
    fixtureOptionIds: manifestFixtureOptionIds,
  });
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  assert(finalized.tag === "ready", "Expected a finalized starting build.");
  const { build } = finalized;
  const handaxeUnitId = unitId("weapon_handaxe");
  const itemId = characterEquipmentItemId({
    slot: "main",
    unitId: requireSuccess(characterEquipmentItemUnitId(handaxeUnitId)),
  });
  expect(build.equipment.owned).toContainEqual({
    kind: "catalogItem",
    itemId,
    quantity: 4,
  });
  expect(build.equipment.owned).not.toContainEqual(
    expect.objectContaining({
      kind: "authoredStartingItem",
      itemName: "Handaxe",
    }),
  );
  const loadout = requireSuccess(
    setCharacterSheetEquipmentLoadout({
      build,
      patch: { weapon: { itemId, grip: "one_handed" } },
      unitLibrary,
    }),
  );
  const actorId = combatantId("barbarian-handaxe-user");
  const targetId = combatantId("handaxe-grant-goblin");
  const session = battleSessionFromSheets({
    battleIdText: "battle:barbarian-handaxe-grant",
    characters: [
      characterSheet({
        characterIdText: "character:barbarian-handaxe-grant",
        combatantId: actorId,
        build: { ...build, equipment: { ...build.equipment, loadout } },
        initiative: 20,
      }),
    ],
    monsters: [
      monsterBattleInput(
        targetId,
        10,
        srdStatBlock(statBlockId("stat_block_goblin_warrior")),
      ),
    ],
  });
  const { state } = session;
  const actor = requireCharacterCombatant(state, actorId);
  const weapon = actor.origin.attack;
  assert(weapon?.kind === "weapon", "Expected a bound Handaxe weapon attack.");
  expect(weapon.weaponObjectId).toBe(itemId);
  expect(weapon.weapon.damage).toEqual({
    kind: "dice",
    dice: 1,
    dieSize: 6,
    damageType: "slashing",
  });
  const spareHandaxeIds = actor.origin.otherOwnedWeaponAttacks
    .filter(({ weapon }) => weapon.weaponUnitId === handaxeUnitId)
    .map(({ weaponObjectId }) => weaponObjectId);
  expect(spareHandaxeIds).toHaveLength(3);
  expect(new Set(spareHandaxeIds)).toEqual(
    new Set([
      battleObjectId(`${itemId}#2`),
      battleObjectId(`${itemId}#3`),
      battleObjectId(`${itemId}#4`),
    ]),
  );
  const heldAttacks = discoverBattleActs(session).flatMap(
    ({ subject, presentation }) =>
      subject.tag === "action" &&
      subject.action === "attack" &&
      subject.actorId === actorId &&
      subject.procedureRef === weapon.procedureRef &&
      !("weaponChange" in subject) &&
      !("weaponDelivery" in subject) &&
      presentation.kind === "attack" &&
      presentation.name === "Handaxe"
        ? [subject]
        : [],
  );
  assert.equal(heldAttacks.length, 1, "Expected one equipped Handaxe attack.");
  const [subject] = heldAttacks;
  assert(subject !== undefined);
  expect(subject.attackDamageType).toBe("slashing");
  const target = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "targetChoice",
  );
  const selection = attackTargetFill(target, actorId, targetId, "Handaxe");
  const roll = requireHole(
    resolveBattleSubject({ state, subject, fills: [selection] }),
    "attackRoll",
  );
  const attack = attackRollFill(roll, { total: 18, naturalD20: 15 });
  const pending = resolveBattleSubject({
    state,
    subject,
    fills: [selection, attack],
  });
  const damage = requireHole(pending, "rolledDice");
  assert(pending.tag === "needsHoles");
  const resolved = requireResolved(
    resolveBattleSubject({
      state: pending.state,
      subject,
      fills: [selection, attack, damageRollFillWithGroups(damage, [[4]])],
    }),
  );
  expect(requireCombatant(resolved.state, targetId).hp).toBe(
    Hp(
      Number(requireCombatant(state, targetId).hp) - 4 - weapon.abilityModifier,
    ),
  );
});
