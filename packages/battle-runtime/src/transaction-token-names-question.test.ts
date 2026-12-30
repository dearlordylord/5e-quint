// Two walks of one turn ask with the same hole id. The session and transaction
// token that a host submits with an answer say which walk it is for.
import { expect, it } from "vitest";
import {
  battleId,
  characterSeed,
  fighterId,
  findAct,
  movementFill,
  startBattleSessionRight,
  statBlockCreatureInit,
} from "./battle-runtime.test-support.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import { settleBattleRuntimeTransaction } from "./battle-runtime-transaction.ts";
import type { BattleFill } from "./battle-state-execution.ts";

/** Begins a walk, whose question the token names. */
function beginsWalk(session: BattleRuntimeSession) {
  const { subject } = findAct(session, {
    tag: "runtimeCommand",
    actorId: fighterId,
    command: "move",
  });
  const begun = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: { kind: "ordinarySubject", subject, fills: [] },
  });
  if (begun.tag !== "needsHoles") throw new Error("Expected a question.");
  const { frontier } = begun.resolution.envelope;
  if (frontier.kind !== "holes") throw new Error("Expected a movement hole.");
  const answersWith = (fill: BattleFill) =>
    settleBattleRuntimeTransaction({
      session: begun.resolution.session,
      transaction: begun.transaction,
      operation: { kind: "ordinarySubject", subject, fills: [fill] },
    });
  return { hole: frontier.holes[0], answersWith };
}

const walked = (result: ReturnType<typeof settleBattleRuntimeTransaction>) => {
  if (result.tag !== "settled") throw new Error(`The walk is ${result.tag}.`);
  const { session } = result;
  const spentFeet = result.resolution.envelope.checkpoint.combatants.find(
    ({ combatantId }) => combatantId === fighterId,
  )?.movement.spentFeet;
  return { session, spentFeet };
};

it("takes a repeated answer for the question whose token comes with it", () => {
  const first = beginsWalk(
    startBattleSessionRight({
      battleId: battleId("battle:token-names-question"),
      combatants: [
        characterSeed({ initiative: 20 }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    }),
  );
  const tenFeet = movementFill(first.hole, {
    distanceFeet: 10,
    provokedOpportunityAttacks: [],
  });
  const once = walked(first.answersWith(tenFeet));
  expect(once.spentFeet).toBe(10);

  const second = beginsWalk(once.session);
  expect(second.hole.holeId).toBe(first.hole.holeId);

  expect(walked(first.answersWith(tenFeet)).spentFeet).toBe(10);
  // The first answer beside the second token: the Runtime can't tell.
  expect(walked(second.answersWith(tenFeet)).spentFeet).toBe(20);
});
