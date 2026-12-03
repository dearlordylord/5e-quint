import assert from "node:assert/strict";
import {
  battleObjectIsOnGround,
  battleTablePositionId,
  combatantId,
  discoverBattleActs,
  resolveBattleRuntimeSubject,
  resolveBattleSubject,
  type BattleFill,
} from "@dnd/battle-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { movementFeet } from "@dnd/shared/types";
import { expect, test } from "vitest";
import {
  attackRollFill,
  battleSessionFromSheets,
  characterSheet,
  levelFiveMartialBuild,
  monsterBattleInput,
  requireCombatant,
  requireHole,
  srdStatBlock,
} from "./sdk-integration.test-support.ts";

test("an owned Dart uses Strength Finesse and lands after a ranged throw", () => {
  const actorId = combatantId("dart-fighter");
  const targetId = combatantId("dart-target");
  const build = levelFiveMartialBuild({
    classUnitId: unitId("class_fighter"),
    weaponUnitId: unitId("weapon_dart"),
    abilityScores: { str: 16, dex: 14, con: 14, int: 10, wis: 10, cha: 10 },
  });
  const session = battleSessionFromSheets({
    battleIdText: "battle:owned-dart",
    characters: [
      characterSheet({
        characterIdText: "character:dart-fighter",
        combatantId: actorId,
        build,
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
  const actor = requireCombatant(session.state, actorId);
  assert(actor.origin.kind === "character");
  const attack = actor.origin.attack;
  assert(attack?.kind === "weapon");
  expect(attack.ability).toBe("str");
  expect(Number(attack.abilityModifier)).toBe(3);
  expect(attack.weapon.damage).toMatchObject({
    kind: "dice",
    dice: 1,
    dieSize: 4,
    damageType: "piercing",
  });
  expect(attack.weapon.properties).toEqual([
    { kind: "finesse" },
    { kind: "thrown", range: { normal: 20, long: 60 } },
  ]);

  const heldThrows = discoverBattleActs(session).filter(
    ({ subject, presentation }) =>
      subject.tag === "action" &&
      subject.action === "attack" &&
      subject.actorId === actorId &&
      subject.procedureRef === attack.procedureRef &&
      !("weaponChange" in subject) &&
      !("weaponDelivery" in subject) &&
      presentation.kind === "attack" &&
      presentation.name === "Dart",
  );
  expect(heldThrows).toHaveLength(1);
  const subject = heldThrows[0]?.subject;
  assert(subject?.tag === "action" && subject.action === "attack");
  const targetHole = requireHole(
    resolveBattleSubject({ state: session.state, subject, fills: [] }),
    "targetChoice",
  );
  assert(targetHole.attack);
  expect(targetHole.attack.targetConstraint).toEqual({
    kind: "rangedRange",
    normalFeet: movementFeet(20),
    longFeet: movementFeet(60),
  });
  expect(targetHole.attack.requiresThrownWeaponLanding).toBe(true);
  const target: Extract<BattleFill, { kind: "targetChoice" }> = {
    kind: "targetChoice",
    holeId: targetHole.holeId,
    value: targetId,
    spatialFacts: [
      {
        kind: "attackTargetDistance",
        actorId,
        targetId,
        ...targetHole.attack.selection,
        distanceFeet: movementFeet(20),
      },
      {
        kind: "rangedAttackEnemyProximity",
        attackerId: actorId,
        procedureRef: attack.procedureRef,
        enemies: [],
      },
      {
        kind: "thrownWeaponLanding",
        attackerId: actorId,
        procedureRef: attack.procedureRef,
        positionId: battleTablePositionId("dart-landing"),
      },
    ],
  };
  const rollHole = requireHole(
    resolveBattleSubject({ state: session.state, subject, fills: [target] }),
    "attackRoll",
  );
  const missed = resolveBattleRuntimeSubject({
    session,
    subject,
    fills: [target, attackRollFill(rollHole, { total: 7, naturalD20: 1 })],
  });
  assert(missed.tag === "resolved", "Expected the missed Dart to land.");
  expect(
    battleObjectIsOnGround(
      missed.session.state,
      actorId,
      attack.weaponObjectId,
    ),
  ).toBe(true);
});
