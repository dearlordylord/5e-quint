import { describe, expect, test } from "vitest";
import { discoverBattleActs } from "./battle-act-composition.ts";
import { boundAttackExecutionSelectionMatchesOption } from "./battle-action-options.ts";
import {
  attackActionOptionsAfterWeaponChange,
  attackActionOptionsForActor,
} from "./battle-reducer/attack-damage-apply.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  endBattleRuntimeTurn,
  resolveBattleRuntimeSubject,
} from "./battle-session-execution.ts";
import type { BattleFill } from "./battle-state-execution.ts";
import {
  attackBonus,
  attackRollFill,
  attackTargetFill,
  battleAbilityModifier,
  battleId,
  battleObjectId,
  battleTablePositionId,
  characterSeed,
  fighterId,
  goblinId,
  startBattleSessionRight,
  statBlockCreatureInit,
  testDaggerAttack,
  testQuarterstaffAttack,
} from "./battle-runtime.test-support.ts";

const firstDagger = battleObjectId("main:weapon_dagger");
const secondDagger = battleObjectId("main:weapon_dagger#2");
const thirdDagger = battleObjectId("main:weapon_dagger#3");

function wizardWithThreeDaggers(main: "quarterstaff" | "dagger") {
  const dagger = {
    ...testDaggerAttack(),
    ability: "dex" as const,
    abilityModifier: battleAbilityModifier(1),
    attackBonus: attackBonus(4),
  };
  const spareCopies = [
    { itemId: secondDagger, attack: dagger },
    { itemId: thirdDagger, attack: dagger },
  ] as const;
  return startBattleSessionRight({
    battleId: battleId(`thrown-copies-${main}`),
    combatants: [
      characterSeed({
        displayName: "Wizard",
        initiative: 20,
        classLevels: [{ className: "wizard", level: 5 }],
        attack: main === "quarterstaff" ? testQuarterstaffAttack() : dagger,
        otherOwnedWeapons:
          main === "quarterstaff"
            ? [{ itemId: firstDagger, attack: dagger }, ...spareCopies]
            : spareCopies,
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
}

function thrownChoices(session: BattleRuntimeSession) {
  return discoverBattleActs(session).flatMap((act) => {
    const subject = act.subject;
    if (
      subject.tag !== "action" ||
      subject.action !== "attack" ||
      !("weaponDelivery" in subject) ||
      subject.weaponDelivery !== "thrown"
    )
      return [];
    const change = "weaponChange" in subject ? subject.weaponChange : undefined;
    const options =
      change === undefined
        ? attackActionOptionsForActor(session.state, fighterId)
        : attackActionOptionsAfterWeaponChange(
            session.state,
            fighterId,
            change,
          );
    const attack = options.find((candidate) =>
      boundAttackExecutionSelectionMatchesOption(subject, candidate),
    );
    if (attack?.kind !== "weapon") throw new Error("Expected bound weapon.");
    return [{ act, subject, change, attack }];
  });
}

function afterQuarterstaffIsPutAway(kind: "stow" | "drop") {
  const session = wizardWithThreeDaggers("quarterstaff");
  const act = discoverBattleActs(session).find(
    ({ subject, presentation }) =>
      subject.tag === "action" &&
      subject.action === "attack" &&
      "weaponChange" in subject &&
      subject.weaponChange?.kind === kind &&
      presentation.kind === "attack" &&
      presentation.name === "Unarmed Strike",
  );
  if (act === undefined) throw new Error("Expected offered put-away attack.");
  const fills: BattleFill[] = [];
  const drop = act.initialHoles.find(
    (hole) => hole.kind === "weaponDropPosition",
  );
  if (drop !== undefined)
    fills.push({
      kind: drop.kind,
      holeId: drop.holeId,
      value: { positionId: battleTablePositionId("quarterstaff-at-feet") },
    });
  const target = resolveBattleRuntimeSubject({
    session,
    subject: act.subject,
    fills,
  });
  if (target.envelope.frontier.kind !== "holes")
    throw new Error("Expected target question.");
  const targetHole = target.envelope.frontier.holes.find(
    (hole) => hole.kind === "targetChoice",
  );
  if (targetHole === undefined) throw new Error("Expected attack target.");
  fills.push(attackTargetFill(targetHole, fighterId, goblinId));
  const roll = resolveBattleRuntimeSubject({
    session,
    subject: act.subject,
    fills,
  });
  if (roll.envelope.frontier.kind !== "holes")
    throw new Error("Expected attack roll question.");
  const rollHole = roll.envelope.frontier.holes.find(
    (hole) => hole.kind === "attackRoll",
  );
  if (rollHole === undefined) throw new Error("Expected attack roll.");
  fills.push(attackRollFill(rollHole, { total: 2, naturalD20: 2 }));
  const missed = resolveBattleRuntimeSubject({
    session,
    subject: act.subject,
    fills,
  });
  if (missed.tag !== "resolved") throw new Error("Expected missed attack.");
  const opponentTurn = endBattleRuntimeTurn({
    session: missed.session,
    actorId: fighterId,
  });
  if (opponentTurn.tag !== "resolved")
    throw new Error("Expected opponent turn.");
  const nextTurn = endBattleRuntimeTurn({
    session: opponentTurn.session,
    actorId: goblinId,
  });
  if (nextTurn.tag !== "resolved")
    throw new Error("Expected next Wizard turn.");
  return nextTurn.session;
}

function expectDistinctText(choices: ReturnType<typeof thrownChoices>) {
  const text = choices.map(({ act }) =>
    JSON.stringify([act.label, act.summary]),
  );
  expect(new Set(text).size).toBe(choices.length);
}

describe("physical copies in thrown weapon choices", () => {
  test.each(["stow", "drop"] as const)(
    "after %s, distinguishes throwing the equipped Dagger from another carried copy",
    (kind) => {
      const choices = thrownChoices(afterQuarterstaffIsPutAway(kind)).filter(
        ({ change }) =>
          change?.kind === "equip" &&
          change.objectId === firstDagger &&
          change.slot === "mainWeapon",
      );
      expect(choices).toHaveLength(2);
      expect(choices.map(({ attack }) => attack.weaponObjectId)).toEqual([
        firstDagger,
        secondDagger,
      ]);
      expectDistinctText(choices);
      const equipped = choices.find(
        ({ attack }) => attack.weaponObjectId === firstDagger,
      );
      const carried = choices.find(
        ({ attack }) => attack.weaponObjectId === secondDagger,
      );
      expect(equipped?.act.summary).toMatch(/equipped|main.hand/i);
      expect(carried?.act.summary).toMatch(/carried|another|different/i);
    },
  );

  test("without a change, distinguishes the held Dagger from a carried copy", () => {
    const choices = thrownChoices(wizardWithThreeDaggers("dagger")).filter(
      ({ change }) => change === undefined,
    );
    expect(choices).toHaveLength(2);
    expectDistinctText(choices);
    const held = choices.find(
      ({ attack }) => attack.weaponObjectId === firstDagger,
    );
    const carried = choices.find(
      ({ attack }) => attack.weaponObjectId === secondDagger,
    );
    expect(held?.act.summary).toMatch(/held|main.hand/i);
    expect(carried?.act.summary).toMatch(/carried|draw/i);
  });

  test("three interchangeable carried Daggers still offer one ordinary throw", () => {
    const choices = thrownChoices(
      wizardWithThreeDaggers("quarterstaff"),
    ).filter(({ change }) => change === undefined);
    expect(choices).toHaveLength(1);
    expect(choices[0]?.attack.weaponObjectId).toBe(firstDagger);
    expect(choices[0]?.act.summary).toBe(
      "Take the Attack action by throwing Dagger.",
    );
  });
});
