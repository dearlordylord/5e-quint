import { describe, expect, test } from "vitest";
import { discoverBattleActs } from "./battle-act-composition.ts";
import { boundAttackExecutionSelectionMatchesOption } from "./battle-action-options.ts";
import {
  attackActionOptionsAfterWeaponChange,
  attackActionOptionsForActor,
} from "./battle-reducer/attack-damage-apply.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import { settleBattleRuntimeTransaction } from "./battle-runtime-transaction.ts";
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
  return afterMissAndNextTurn(session, act);
}

function afterMissAndNextTurn(
  session: BattleRuntimeSession,
  act: ReturnType<typeof discoverBattleActs>[number],
) {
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
  const target = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: {
      kind: "ordinarySubject",
      subject: act.subject,
      fills: [...fills],
    },
  });
  if (
    target.tag !== "needsHoles" ||
    target.resolution.envelope.frontier.kind !== "holes"
  )
    throw new Error("Expected target question.");
  const targetHole = target.resolution.envelope.frontier.holes.find(
    (hole) => hole.kind === "targetChoice",
  );
  if (targetHole === undefined) throw new Error("Expected attack target.");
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
    throw new Error("Expected attack roll question.");
  const rollHole = roll.resolution.envelope.frontier.holes.find(
    (hole) => hole.kind === "attackRoll",
  );
  if (rollHole === undefined) throw new Error("Expected attack roll.");
  const missed = settleBattleRuntimeTransaction({
    session: roll.resolution.session,
    transaction: roll.transaction,
    operation: {
      kind: "ordinarySubject",
      subject: act.subject,
      fills: [attackRollFill(rollHole, { total: 2, naturalD20: 2 })],
    },
  });
  if (missed.tag !== "settled") {
    const frontier = missed.resolution.envelope.frontier;
    throw new Error(
      `Expected missed attack: ${JSON.stringify({
        transactionKind: missed.tag,
        domainReason:
          missed.resolution.tag === "invalid"
            ? missed.resolution.reason
            : undefined,
        frontierKind: frontier.kind,
        holeKinds:
          frontier.kind === "holes"
            ? frontier.holes.map(({ kind }) => kind)
            : [],
      })}`,
    );
  }
  const endWizardTurn = discoverBattleActs(missed.session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "endTurn" &&
      subject.actorId === fighterId,
  );
  if (endWizardTurn === undefined)
    throw new Error("Expected offered Wizard turn end.");
  const opponentTurn = settleBattleRuntimeTransaction({
    session: missed.session,
    transaction: null,
    operation: {
      kind: "ordinarySubject",
      subject: endWizardTurn.subject,
      fills: [],
    },
  });
  if (opponentTurn.tag !== "settled")
    throw new Error("Expected opponent turn.");
  const endOpponentTurn = discoverBattleActs(opponentTurn.session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "endTurn" &&
      subject.actorId === goblinId,
  );
  if (endOpponentTurn === undefined)
    throw new Error("Expected offered opponent turn end.");
  const nextTurn = settleBattleRuntimeTransaction({
    session: opponentTurn.session,
    transaction: null,
    operation: {
      kind: "ordinarySubject",
      subject: endOpponentTurn.subject,
      fills: [],
    },
  });
  if (nextTurn.tag !== "settled") throw new Error("Expected next Wizard turn.");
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
    "%s distinguishes the main-hand and off-hand Daggers without removing actions",
    (kind) => {
      const dagger = testDaggerAttack();
      const session = startBattleSessionRight({
        battleId: battleId(`two-held-daggers-${kind}`),
        combatants: [
          characterSeed({
            initiative: 20,
            attack: dagger,
            offHandAttack: dagger,
            selectedLoadout: {
              weapon: {
                itemId: firstDagger,
                unitId: dagger.weapon.weaponUnitId,
                grip: "one_handed",
              },
              offHandWeapon: {
                itemId: secondDagger,
                unitId: dagger.weapon.weaponUnitId,
              },
            },
          }),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      });
      for (const action of ["attack", "grapple", "shove"] as const) {
        const choices = discoverBattleActs(session).filter(
          ({ subject, presentation }) =>
            subject.tag === "action" &&
            subject.action === action &&
            "weaponChange" in subject &&
            subject.weaponChange?.kind === kind &&
            (action !== "attack" ||
              (presentation.kind === "attack" &&
                presentation.name === "Unarmed Strike")),
        );
        expect(choices).toHaveLength(2);
        const byObject = choices.map((act) => {
          const subject = act.subject;
          if (
            subject.tag !== "action" ||
            !("weaponChange" in subject) ||
            subject.weaponChange === undefined
          )
            throw new Error("Expected admitted weapon change.");
          return { objectId: subject.weaponChange.objectId, act };
        });
        expect(byObject.map(({ objectId }) => objectId)).toEqual([
          firstDagger,
          secondDagger,
        ]);
        expect(
          new Set(
            choices.map(({ label, summary }) =>
              JSON.stringify([label, summary]),
            ),
          ).size,
        ).toBe(2);
        expect(byObject[0]?.act.summary).toMatch(/Dagger.*main.hand/i);
        expect(byObject[1]?.act.summary).toMatch(/Dagger.*off.hand/i);
      }
    },
  );
  test("grounded pickup and carried draw remain different equipment choices", () => {
    const ready = afterQuarterstaffIsPutAway("stow");
    const thrown = thrownChoices(ready).find(
      ({ change, attack }) =>
        change?.kind === "equip" &&
        change.objectId === firstDagger &&
        attack.weaponObjectId === firstDagger,
    );
    if (thrown === undefined) throw new Error("Expected equipped-copy throw.");
    const next = afterMissAndNextTurn(ready, thrown.act);
    const choices = discoverBattleActs(next).filter(
      ({ subject, presentation }) =>
        subject.tag === "action" &&
        subject.action === "attack" &&
        "weaponChange" in subject &&
        subject.weaponChange?.kind === "equip" &&
        subject.weaponChange.slot === "mainWeapon" &&
        presentation.kind === "attack" &&
        presentation.name === "Unarmed Strike",
    );
    const grounded = choices.find(
      ({ subject }) =>
        subject.tag === "action" &&
        subject.action === "attack" &&
        "weaponChange" in subject &&
        subject.weaponChange?.objectId === firstDagger,
    );
    const carried = choices.find(
      ({ subject }) =>
        subject.tag === "action" &&
        subject.action === "attack" &&
        "weaponChange" in subject &&
        subject.weaponChange?.objectId === secondDagger,
    );
    expect(grounded).toBeDefined();
    expect(carried).toBeDefined();
    expect(choices).toContain(grounded);
    expect(choices).toContain(carried);
    expect(grounded?.summary).not.toBe(carried?.summary);
    expect(grounded?.summary).toMatch(/pick up.*ground/i);
    expect(carried?.summary).toMatch(/draw.*carried/i);
  });

  test("an already held Dagger is not offered as an equip slot transfer", () => {
    const choices = discoverBattleActs(wizardWithThreeDaggers("dagger")).filter(
      ({ subject }) =>
        subject.tag === "action" &&
        subject.action === "attack" &&
        "weaponChange" in subject &&
        subject.weaponChange?.kind === "equip" &&
        subject.weaponChange.objectId === firstDagger &&
        subject.weaponChange.slot === "offWeapon",
    );
    expect(choices).toHaveLength(0);
  });

  test("stow then throw identifies the just-stowed weapon versus another spare", () => {
    const choices = thrownChoices(wizardWithThreeDaggers("dagger")).filter(
      ({ change }) =>
        change?.kind === "stow" && change.objectId === firstDagger,
    );
    expect(choices).toHaveLength(2);
    expect(choices.map(({ attack }) => attack.weaponObjectId)).toEqual([
      firstDagger,
      secondDagger,
    ]);
    expectDistinctText(choices);
    expect(
      choices.find(({ attack }) => attack.weaponObjectId === firstDagger)?.act
        .summary,
    ).toMatch(/just.stowed/i);
    expect(
      choices.find(({ attack }) => attack.weaponObjectId === secondDagger)?.act
        .summary,
    ).toMatch(/another carried/i);
  });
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
