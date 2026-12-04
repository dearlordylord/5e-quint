import assert from "node:assert/strict";
import { Result } from "effect";
import { expect, test } from "vitest";
import {
  battleId,
  battleObjectId,
  battleObjectIsOnGround,
  battleTablePositionId,
  combatantId,
  discoverBattleActs,
  initiativeScore,
  resolveBattleRuntimeSubject,
  resolveBattleSubject,
  startBattle,
  type BattleFill,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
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
import {
  characterSheetId,
  createFreshCharacterSheet,
  parseCharacterSheet,
  retainCharacterSheet,
} from "@dnd/character-sheet-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { Hp, movementFeet } from "@dnd/shared/types";
import { srdStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import { characterSheetBattleInit } from "./index.ts";
import {
  attackRollFill,
  monsterBattleInput,
  requireHole,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const actorId = combatantId("javelin-grant-user");
const goblinId = combatantId("javelin-grant-goblin");
const firstJavelin = battleObjectId("main:weapon_javelin");
const secondJavelin = battleObjectId("main:weapon_javelin#2");

function throwJavelin(
  session: BattleRuntimeSession,
  objectId: ReturnType<typeof battleObjectId>,
  positionId: ReturnType<typeof battleTablePositionId>,
) {
  const actor = session.state.combatants.get(actorId);
  assert(actor?.origin.kind === "character", "Expected the Javelin user.");
  const weapon = [
    actor.origin.attack,
    ...actor.origin.otherOwnedWeaponAttacks,
  ].find((attack) => attack?.weaponObjectId === objectId);
  assert(weapon, "Expected a Battle binding for this Javelin copy.");
  const act = discoverBattleActs(session).find(
    ({ subject, presentation }) =>
      subject.tag === "action" &&
      subject.actorId === actorId &&
      subject.action === "attack" &&
      "weaponDelivery" in subject &&
      subject.weaponDelivery === "thrown" &&
      !("weaponChange" in subject) &&
      subject.procedureRef === weapon.procedureRef &&
      presentation.kind === "attack" &&
      presentation.name === "Javelin",
  );
  const subject = act?.subject;
  assert(
    subject?.tag === "action" && subject.action === "attack",
    "Expected a discovered Javelin throw.",
  );
  const targetHole = requireHole(
    resolveBattleSubject({ state: session.state, subject, fills: [] }),
    "targetChoice",
  );
  assert(targetHole.attack !== undefined, "Expected the attack selection.");
  const target: Extract<BattleFill, { kind: "targetChoice" }> = {
    kind: "targetChoice",
    holeId: targetHole.holeId,
    value: goblinId,
    spatialFacts: [
      {
        kind: "attackTargetDistance",
        actorId,
        targetId: goblinId,
        ...targetHole.attack.selection,
        distanceFeet: movementFeet(15),
      },
      {
        kind: "rangedAttackEnemyProximity",
        attackerId: actorId,
        procedureRef: weapon.procedureRef,
        enemies: [],
      },
      {
        kind: "thrownWeaponLanding",
        attackerId: actorId,
        procedureRef: weapon.procedureRef,
        positionId,
      },
    ],
  };
  const rollHole = requireHole(
    resolveBattleSubject({ state: session.state, subject, fills: [target] }),
    "attackRoll",
  );
  const result = resolveBattleRuntimeSubject({
    session,
    subject,
    fills: [target, attackRollFill(rollHole, { total: 1, naturalD20: 1 })],
  });
  assert(result.tag === "resolved", "Expected the thrown Javelin to land.");
  return result.session;
}

test.each([
  { classId: "class_fighter", quantity: 8 },
  { classId: "class_paladin", quantity: 6 },
] as const)(
  "$classId grants $quantity Javelins with distinct Battle custody",
  ({ classId, quantity }) => {
    const classUnitId = unitId(classId);
    const draft = completeSupportedProgressionDraft({
      draftId: `draft:${classId}-javelin-grant`,
      unitLibrary,
      progression: testProgression(unitLibrary, classUnitId, 1),
      preferredOptionIdsBySource: {
        [testUnitChoiceSourceKey(classUnitId, "class_equipment_choice")]: [
          creationChoiceOptionId("option_a"),
        ],
      },
      fixtureOptionIds: manifestFixtureOptionIds,
      selectLoadout: (source) =>
        source.slot !== "weapon" || source.equipmentUnitId === "weapon_javelin",
    });
    const finalized = finalizeCharacterDraft({ draft, unitLibrary });
    assert(
      finalized.tag === "ready",
      "Expected the starting build to finalize.",
    );
    const fresh = Result.getOrThrow(
      createFreshCharacterSheet({
        characterId: characterSheetId(`character:${classId}-javelin-grant`),
        build: finalized.build,
        unitLibrary,
        hitPointMaximumReduction: Hp(0),
        tempHp: Hp(0),
        conditions: [],
      }),
    );
    const stored = Result.getOrThrow(
      retainCharacterSheet({ sheet: fresh, unitLibrary }),
    );
    const retained = Result.getOrThrow(
      parseCharacterSheet(JSON.parse(JSON.stringify(stored)), unitLibrary),
    );
    expect(retained.build.equipment.owned).toContainEqual({
      kind: "catalogItem",
      itemId: firstJavelin,
      quantity,
    });
    expect(retained.build.equipment.loadout.weapon).toEqual({
      itemId: firstJavelin,
      grip: "one_handed",
    });
    const init = Result.getOrThrow(
      characterSheetBattleInit({
        sheet: retained,
        combatantId: actorId,
        displayName: classId,
        initiative: initiativeScore(20),
        ammunitionStocks: [],
        unitLibrary,
        statBlockCatalog: srdStatBlockCatalog,
      }),
    );
    const spareJavelins = init.creatureInit.otherOwnedWeapons?.flatMap(
      ({ itemId, attack }) =>
        attack.weapon.weaponUnitId === "weapon_javelin" ? [itemId] : [],
    );
    expect(spareJavelins).toEqual(
      Array.from({ length: quantity - 1 }, (_, index) =>
        battleObjectId(`${firstJavelin}#${index + 2}`),
      ),
    );
    const initial = Result.getOrThrow(
      startBattle({
        battleId: battleId(`battle:${classId}-javelin-grant`),
        combatants: [
          init,
          monsterBattleInput(
            goblinId,
            10,
            srdStatBlock(statBlockId("stat_block_goblin_warrior")),
          ),
        ],
      }),
    );
    const first = throwJavelin(
      initial,
      firstJavelin,
      battleTablePositionId("first-javelin-landing"),
    );
    expect(battleObjectIsOnGround(first.state, actorId, firstJavelin)).toBe(
      true,
    );
    expect(battleObjectIsOnGround(first.state, actorId, secondJavelin)).toBe(
      false,
    );
    let nextTurn = first;
    for (const turnOwner of [actorId, goblinId]) {
      const result = resolveBattleRuntimeSubject({
        session: nextTurn,
        subject: {
          tag: "runtimeCommand",
          actorId: turnOwner,
          command: "endTurn",
        },
        fills: [],
      });
      assert(result.tag === "resolved", "Expected the next turn.");
      nextTurn = result.session;
    }
    const second = throwJavelin(
      nextTurn,
      secondJavelin,
      battleTablePositionId("second-javelin-landing"),
    );
    expect(battleObjectIsOnGround(second.state, actorId, firstJavelin)).toBe(
      true,
    );
    expect(battleObjectIsOnGround(second.state, actorId, secondJavelin)).toBe(
      true,
    );
  },
);
