import assert from "node:assert/strict";
import { expect, test } from "vitest";
import {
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

test.each(["class_druid", "class_warlock"] as const)(
  "%s starting equipment grants an owned Sickle that can attack",
  (classId) => {
    const classUnitId = unitId(classId);
    const draft = completeSupportedProgressionDraft({
      draftId: `draft:${classId}-sickle-grant`,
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
    const itemId = characterEquipmentItemId({
      slot: "main",
      unitId: requireSuccess(
        characterEquipmentItemUnitId(unitId("weapon_sickle")),
      ),
    });
    expect(build.equipment.owned).toContainEqual({
      kind: "catalogItem",
      itemId,
      quantity: 1,
    });
    expect(build.equipment.owned).not.toContainEqual(
      expect.objectContaining({
        kind: "authoredStartingItem",
        itemName: "Sickle",
      }),
    );
    const loadout = requireSuccess(
      setCharacterSheetEquipmentLoadout({
        build,
        patch: { weapon: { itemId, grip: "one_handed" } },
        unitLibrary,
      }),
    );
    const actorId = combatantId(`${classId}-sickle-user`);
    const targetId = combatantId("sickle-grant-goblin");
    const session = battleSessionFromSheets({
      battleIdText: `battle:${classId}-sickle-grant`,
      characters: [
        characterSheet({
          characterIdText: `character:${classId}-sickle-grant`,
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
    assert(weapon?.kind === "weapon", "Expected a bound Sickle weapon attack.");
    expect(weapon.weaponObjectId).toBe(itemId);
    const heldAttacks = discoverBattleActs(session).flatMap(
      ({ subject, presentation }) =>
        subject.tag === "action" &&
        subject.action === "attack" &&
        subject.actorId === actorId &&
        subject.procedureRef === weapon.procedureRef &&
        !("weaponChange" in subject) &&
        !("weaponDelivery" in subject) &&
        presentation.kind === "attack" &&
        presentation.name === "Sickle"
          ? [subject]
          : [],
    );
    assert.equal(heldAttacks.length, 1, "Expected one equipped Sickle attack.");
    const [subject] = heldAttacks;
    assert(subject !== undefined);
    expect(subject.attackDamageType).toBe("slashing");
    const target = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    );
    const selection = attackTargetFill(target, actorId, targetId, "Sickle");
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
    const shot = requireResolved(
      resolveBattleSubject({
        state: pending.state,
        subject,
        fills: [selection, attack, damageRollFillWithGroups(damage, [[4]])],
      }),
    );
    expect(requireCombatant(shot.state, targetId).hp).toBe(
      Hp(
        Number(requireCombatant(state, targetId).hp) -
          4 -
          weapon.abilityModifier,
      ),
    );
  },
);
