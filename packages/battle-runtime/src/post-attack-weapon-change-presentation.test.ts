import { describe, expect, test } from "vitest";
import { discoverBattleActs } from "./battle-act-composition.ts";
import { battleGroundObjectState } from "./battle-reducer/object-custody-queries.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  battleRuntimeContextForTest,
  battleRuntimeSessionForTest,
} from "./battle-runtime-session.test-support.ts";
import { settleBattleRuntimeTransaction } from "./battle-runtime-transaction.ts";
import {
  admitCharacterWeaponAttackExecutionWeapon,
  attackRollFill,
  attackTargetFill,
  battleAbilityModifier,
  battleId,
  battleObjectId,
  characterSeed,
  fighterId,
  goblinId,
  startBattleSessionRight,
  statBlockCreatureInit,
  unitLibrary,
} from "./battle-runtime.test-support.ts";

const flailId = battleObjectId("flail");
const firstJavelinId = battleObjectId("javelin-a");
const secondJavelinId = battleObjectId("javelin-b");
const spearId = battleObjectId("spear");

function weaponAttack(recordId: string, objectId: typeof flailId) {
  const weapon = unitLibrary.requireUnit(recordId);
  if (weapon.kind !== "weapon") throw new Error("Expected a weapon record.");
  return {
    kind: "weapon" as const,
    ...admitCharacterWeaponAttackExecutionWeapon(weapon, objectId),
    ability: "str" as const,
    abilityModifier: battleAbilityModifier(3),
  };
}

function armedFighter() {
  const flail = weaponAttack("weapon_flail", flailId);
  return startBattleSessionRight({
    battleId: battleId("post-attack-weapon-words"),
    combatants: [
      characterSeed({
        initiative: 20,
        attack: flail,
        selectedLoadout: {
          weapon: {
            itemId: flailId,
            unitId: flail.weapon.weaponUnitId,
            grip: "one_handed",
          },
        },
        otherOwnedWeapons: [
          {
            itemId: firstJavelinId,
            attack: weaponAttack("weapon_javelin", firstJavelinId),
          },
          {
            itemId: secondJavelinId,
            attack: weaponAttack("weapon_javelin", secondJavelinId),
          },
          { itemId: spearId, attack: weaponAttack("weapon_spear", spearId) },
        ],
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
}

function afterMiss(thrown: boolean) {
  const session = armedFighter();
  const act = discoverBattleActs(session).find(
    ({ subject, presentation }) =>
      subject.tag === "action" &&
      subject.action === "attack" &&
      (!("weaponChange" in subject) || subject.weaponChange === undefined) &&
      ("weaponDelivery" in subject && subject.weaponDelivery === "thrown") ===
        thrown &&
      presentation.kind === "attack" &&
      presentation.name === (thrown ? "Javelin" : "Flail"),
  );
  if (act === undefined) throw new Error("Expected the offered attack.");
  const target = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: { kind: "ordinarySubject", subject: act.subject, fills: [] },
  });
  if (
    target.tag !== "needsHoles" ||
    target.resolution.envelope.frontier.kind !== "holes"
  )
    throw new Error("Expected the attack target question.");
  const targetHole = target.resolution.envelope.frontier.holes.find(
    (hole) => hole.kind === "targetChoice",
  );
  if (targetHole === undefined) throw new Error("Expected targetChoice.");
  const roll = settleBattleRuntimeTransaction({
    session: target.resolution.session,
    transaction: target.transaction,
    operation: {
      kind: "ordinarySubject",
      subject: act.subject,
      fills: [attackTargetFill(targetHole, fighterId, goblinId)],
    },
  });
  if (
    roll.tag !== "needsHoles" ||
    roll.resolution.envelope.frontier.kind !== "holes"
  )
    throw new Error("Expected the attack roll question.");
  const rollHole = roll.resolution.envelope.frontier.holes.find(
    (hole) => hole.kind === "attackRoll",
  );
  if (rollHole === undefined) throw new Error("Expected attackRoll.");
  const missed = settleBattleRuntimeTransaction({
    session: roll.resolution.session,
    transaction: roll.transaction,
    operation: {
      kind: "ordinarySubject",
      subject: act.subject,
      fills: [attackRollFill(rollHole, { total: 2, naturalD20: 2 })],
    },
  });
  if (missed.tag !== "settled") throw new Error("Expected a settled miss.");
  return missed.session;
}

function postAttackChoices(session: BattleRuntimeSession) {
  return discoverBattleActs(session).flatMap((act) =>
    act.subject.tag === "runtimeCommand" &&
    act.subject.command === "changeWeaponAfterAttack"
      ? [{ ...act, subject: act.subject }]
      : [],
  );
}

describe("post-attack weapon choice words", () => {
  test("names the held weapon and distinguishes a grounded pickup from a carried draw", () => {
    const session = afterMiss(true);
    expect(
      battleGroundObjectState(session.state, fighterId, firstJavelinId),
    ).toBeDefined();
    const choices = postAttackChoices(session);
    expect(choices.map(({ subject }) => subject.weaponChange)).toEqual([
      { kind: "stow", objectId: flailId },
      { kind: "drop", objectId: flailId },
      { kind: "equip", objectId: firstJavelinId, slot: "offWeapon" },
      { kind: "equip", objectId: secondJavelinId, slot: "offWeapon" },
      { kind: "equip", objectId: spearId, slot: "offWeapon" },
    ]);
    const labels = [
      "Stow Flail held in the main hand",
      "Drop Flail held in the main hand",
      "Pick up the grounded Javelin and equip it in the off hand",
      "Draw the carried Javelin and equip it in the off hand",
      "Draw the carried Spear and equip it in the off hand",
    ];
    expect(choices.map(({ label }) => label)).toEqual(labels);
    expect(choices.map(({ summary }) => summary)).toEqual(
      labels.map((label) => `${label} after the attack.`),
    );
    expect(
      choices.map(({ initialHoles }) => initialHoles.map(({ kind }) => kind)),
    ).toEqual([[], ["weaponDropPosition"], [], [], []]);
    expect(choices[1]?.initialHoles[0]).toMatchObject({
      kind: "weaponDropPosition",
      actorId: fighterId,
      objectId: flailId,
    });
    expect(
      choices.every(({ presentation }) => presentation.kind === "intrinsic"),
    ).toBe(true);
  });

  test("preserves the existing carried-copy choices and before-attack wording", () => {
    const choices = postAttackChoices(afterMiss(false));
    expect(choices.map(({ subject }) => subject.weaponChange)).toEqual([
      { kind: "stow", objectId: flailId },
      { kind: "drop", objectId: flailId },
      { kind: "equip", objectId: firstJavelinId, slot: "offWeapon" },
      { kind: "equip", objectId: spearId, slot: "offWeapon" },
    ]);
    expect(choices[2]?.label).toBe(
      "Draw the carried Javelin and equip it in the off hand",
    );
    const before = discoverBattleActs(armedFighter()).find(
      ({ subject, presentation }) =>
        subject.tag === "action" &&
        subject.action === "attack" &&
        "weaponChange" in subject &&
        subject.weaponChange?.kind === "stow" &&
        subject.weaponChange.objectId === flailId &&
        presentation.kind === "attack" &&
        presentation.name === "Unarmed Strike",
    );
    expect(before?.summary).toBe(
      "Take the Attack action with Unarmed Strike. Stow Flail held in the main hand before the attack.",
    );
  });

  test("keeps unavailable weapon presentation explicit without removing choices", () => {
    const session = afterMiss(true);
    const missing = battleRuntimeSessionForTest({
      state: session.state,
      context: battleRuntimeContextForTest(
        new Map(),
        session.context.statBlocks,
      ),
    });
    const choices = postAttackChoices(missing);
    expect(choices.map(({ subject }) => subject)).toEqual(
      postAttackChoices(session).map(({ subject }) => subject),
    );
    expect(choices).toHaveLength(5);
    expect(
      choices.every(
        ({ presentation }) =>
          presentation.kind === "presentationIssue" &&
          presentation.issue.tag === "attackPresentationJoinIssue" &&
          presentation.issue.reason === "characterContextMissing",
      ),
    ).toBe(true);
  });
});
