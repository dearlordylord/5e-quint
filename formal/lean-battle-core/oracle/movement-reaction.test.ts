import fs from "node:fs";
import { afterAll, expect, test } from "vitest";
import { settleBattleRuntimeTransaction } from "../../../packages/battle-runtime/src/battle-runtime-transaction.ts";
import {
  attackDamageDispositionFill,
  attackRollFill,
  damageRollFillWithGroups,
  findHole,
  interruptDecisionFill,
  opportunityAttackProcedureSelectionForTest,
  testLongswordAttack,
} from "../../../packages/battle-runtime/src/battle-runtime.test-support.ts";
import {
  overgrows,
  plantGrowthBattle,
  thicketId,
  walkFill,
} from "../../../packages/battle-runtime/src/movement-cost-area.test-support.ts";
import {
  discoverBattleActs,
  snapshotBattle,
  type BattleRuntimeSession,
  type BattleSubject,
} from "../../../packages/battle-runtime/src/index.ts";
import {
  spellCasterId,
  spellTargetId,
} from "../../../packages/battle-runtime/src/unit-profile-admission-catalog.test-support.ts";
import { movementFeet } from "../../../packages/shared/src/types.ts";

type Input = Parameters<typeof settleBattleRuntimeTransaction>[0];
type Transaction = Input["transaction"];
const evidence: Record<string, unknown[]> = {};
afterAll(() => {
  if (process.env.MOVEMENT_REACTION_EVIDENCE)
    fs.writeFileSync(
      process.env.MOVEMENT_REACTION_EVIDENCE,
      JSON.stringify(
        {
          histories: evidence,
          faultHits:
            (globalThis as { __movementReactionFaultHits?: number })
              .__movementReactionFaultHits ?? 0,
        },
        null,
        2,
      ) + "\n",
    );
});
const creature = (session: BattleRuntimeSession, id: string) => {
  const found = snapshotBattle(session.state).combatants.find(
    (c) => c.combatantId === id,
  );
  if (!found) throw new Error("Expected creature.");
  return found;
};
const mover = (session: BattleRuntimeSession) =>
  creature(session, spellCasterId);
const foe = (session: BattleRuntimeSession) => creature(session, spellTargetId);
function driver(history: string, hp: number) {
  let session = overgrows(
    plantGrowthBattle([], {
      casterHp: hp,
      casterMaxHp: 20,
      targetAttack: testLongswordAttack(),
    }),
  ).session;
  let transaction: Transaction = null;
  const submit = (operation: Input["operation"]) => {
    const before = snapshotBattle(session.state);
    const result = settleBattleRuntimeTransaction({
      session,
      transaction,
      operation,
    });
    const returned =
      result.tag === "settled"
        ? result.session
        : result.tag === "needsHoles" || result.tag === "invalid"
          ? result.resolution.session
          : session;
    (evidence[history] ??= []).push({
      operation,
      tag: result.tag,
      before,
      after: snapshotBattle(returned.state),
      ...(result.tag === "needsHoles"
        ? { frontier: result.resolution.envelope.frontier }
        : {}),
      ...(result.tag === "invalid"
        ? {
            reason: result.resolution.reason,
            message: result.resolution.message,
          }
        : {}),
    });
    if (result.tag === "settled") {
      session = result.session;
      transaction = null;
    }
    if (result.tag === "needsHoles") {
      session = result.resolution.session;
      transaction = result.transaction;
    }
    return result;
  };
  return { submit, session: () => session, transaction: () => transaction };
}
function run(
  history: string,
  { declined = false, rejected = false, hp = 20 } = {},
) {
  const play = driver(history, hp);
  const subject: BattleSubject = {
    tag: "runtimeCommand",
    command: "move",
    actorId: spellCasterId,
  };
  const asking = play.submit({ kind: "ordinarySubject", subject, fills: [] });
  if (
    asking.tag !== "needsHoles" ||
    asking.resolution.envelope.frontier.kind !== "holes"
  )
    throw new Error("Expected movement question.");
  const hole = findHole(asking.resolution.envelope.frontier.holes, "movement");
  expect(
    hole.opportunityAttackReactors.some((r) => r.reactorId === spellTargetId),
  ).toBe(true);
  const route = (feet: number) => {
    const fill = walkFill(hole, {
      path: [{ distanceFeet: feet }],
      inside: [[thicketId, feet]],
    });
    return {
      ...fill,
      value: {
        ...fill.value,
        provokedOpportunityAttacks: [
          { reactorId: spellTargetId, distanceFeet: movementFeet(5) },
        ],
      },
    };
  };
  if (rejected) {
    const beforeState = structuredClone(play.session().state);
    const beforeTransaction = play.transaction();
    const beforeTransactionValue = structuredClone(beforeTransaction);
    const refusal = play.submit({
      kind: "ordinarySubject",
      subject,
      fills: [route(10)],
    });
    expect(refusal.tag).toBe("invalid");
    if (refusal.tag !== "invalid") throw new Error("Expected cost refusal.");
    expect(refusal.resolution.reason).toBe("invalidFill");
    expect(refusal.resolution.session.state).toEqual(beforeState);
    expect(play.transaction()).toBe(beforeTransaction);
    expect(play.transaction()).toEqual(beforeTransactionValue);
    expect(foe(play.session()).reactionAvailable).toBe(true);
    expect(mover(play.session()).movement.spentFeet).toBe(0);
  }
  const offered = play.submit({
    kind: "ordinarySubject",
    subject,
    fills: [route(5)],
  });
  if (
    offered.tag !== "needsHoles" ||
    offered.resolution.envelope.frontier.kind !== "interruptDecision"
  )
    throw new Error("Expected OA window.");
  const window = offered.resolution.envelope.frontier;
  expect(window.decisionHole.trigger).toBe("opportunityAttack");
  expect(mover(play.session()).movement.spentFeet).toBe(0);
  expect(foe(play.session()).reactionAvailable).toBe(true);
  if (declined) {
    const done = play.submit({
      kind: "interruptDecision",
      fill: interruptDecisionFill(window.decisionHole, {
        kind: "decline",
        responderId: spellTargetId,
      }),
    });
    expect(done.tag).toBe("settled");
    expect(mover(play.session()).hp).toBe(20);
    expect(mover(play.session()).movement.spentFeet).toBe(20);
    expect(foe(play.session()).reactionAvailable).toBe(true);
    return play.session();
  }
  const choice = window.choices.find(
    (c) =>
      c.kind === "nestedProcedure" &&
      c.subject.command === "opportunityAttack" &&
      c.subject.attackAbility !== undefined,
  );
  if (!choice || choice.kind !== "nestedProcedure")
    throw new Error("Expected weapon OA choice.");
  const started = play.submit({
    kind: "interruptDecision",
    fill: interruptDecisionFill(window.decisionHole, {
      kind: "resolve",
      responderId: spellTargetId,
      choice: opportunityAttackProcedureSelectionForTest(choice),
    }),
  });
  expect(foe(play.session()).reactionAvailable).toBe(false);
  expect(mover(play.session()).movement.spentFeet).toBe(0);
  if (
    started.tag !== "needsHoles" ||
    started.resolution.envelope.frontier.kind !== "holes"
  )
    throw new Error("Expected attack roll.");
  const roll = findHole(
    started.resolution.envelope.frontier.holes,
    "attackRoll",
  );
  const rolled = play.submit({
    kind: "ordinarySubject",
    subject: choice.subject,
    fills: [attackRollFill(roll, { total: 25, naturalD20: 15 })],
  });
  if (
    rolled.tag !== "needsHoles" ||
    rolled.resolution.envelope.frontier.kind !== "holes"
  )
    throw new Error("Expected damage roll.");
  const damage = findHole(
    rolled.resolution.envelope.frontier.holes,
    "rolledDice",
  );
  let done = play.submit({
    kind: "ordinarySubject",
    subject: choice.subject,
    fills: [damageRollFillWithGroups(damage, [[4]])],
  });
  if (
    hp === 4 &&
    done.tag === "needsHoles" &&
    done.resolution.envelope.frontier.kind === "holes"
  ) {
    const disposition = findHole(
      done.resolution.envelope.frontier.holes,
      "attackDamageDisposition",
    );
    done = play.submit({
      kind: "ordinarySubject",
      subject: choice.subject,
      fills: [
        attackDamageDispositionFill(disposition, { kind: "ordinaryDamage" }),
      ],
    });
  }
  expect(done.tag).toBe("settled");
  expect(mover(play.session()).hp).toBe(hp === 4 ? 0 : 13);
  expect(mover(play.session()).movement.spentFeet).toBe(hp === 4 ? 0 : 20);
  expect(foe(play.session()).reactionAvailable).toBe(false);
  if (hp === 4) {
    expect(mover(play.session()).conditions).toContain("unconscious");
    expect(mover(play.session()).movement.speedFeet).toBe(0);
    expect(
      discoverBattleActs(play.session()).some(
        ({ subject }) =>
          subject.tag === "runtimeCommand" && subject.command === "move",
      ),
    ).toBe(false);
    const ended = play.submit({
      kind: "ordinarySubject",
      subject: {
        tag: "runtimeCommand",
        command: "endTurn",
        actorId: spellCasterId,
      },
      fills: [],
    });
    expect(ended.tag).toBe("settled");
    expect(snapshotBattle(play.session().state).currentActorId).toBe(
      spellTargetId,
    );
    expect(foe(play.session()).reactionAvailable).toBe(true);
  }
  return play.session();
}
test("declined OA charges the overgrown departure but no Reaction or damage", () => {
  run("decline", { declined: true });
});
test("accepted OA charges one Reaction and only then the surviving overgrown departure", () => {
  run("accept");
});
test("cost-invalid threat refuses whole state then exact pending retry matches direct accepted departure", () => {
  const retried = run("rejectRetry", { rejected: true });
  const direct = run("retryControl");
  expect(retried.state).toEqual(direct.state);
});
test("OA dropping mover unconscious spends Reaction but cancels unpaid departure and permits turn recovery", () => {
  run("drop", { hp: 4 });
});
