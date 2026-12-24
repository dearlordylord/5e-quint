// A chosen Reaction attack that the table's facts rule out ends, as if it had
// been declined. The MCP tests play it on; these cover what no surface shows.
import { expect, test } from "vitest";
import { ATTACK_TARGET_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  attackTargetDistanceSpatialFact,
  battleFrontierInterruptDecisionForState,
  battleResolutionHolesForTest,
  endTurn,
  fighterAttackSubject,
  fighterId,
  fighterVsGoblinBattle,
  goblinId,
  interruptDecisionFill,
  movementFeet,
  readyDeclarationFillForTest,
  requireHole,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
} from "./battle-runtime.test-support.ts";
import type { BattleState } from "./battle-runtime.test-support.ts";

/** The Fighter readied a Longsword attack, and the Goblin's turn triggers it. */
function readiedLongswordReleased() {
  const start = fighterVsGoblinBattle();
  const { procedureRef, ...selection } =
    attackExecutionSelectionForSubjectForTest(
      fighterAttackSubject(start, "Longsword"),
    );
  const ready = {
    tag: "action",
    actorId: fighterId,
    action: "ready",
  } as const;
  const declaration = requireHole(
    resolveBattleSubject({ state: start, subject: ready, fills: [] }),
    "readyDeclaration",
  );
  const response = declaration.responseChoices.find(
    (candidate) =>
      candidate.kind === "attack" &&
      candidate.selection.procedureRef === procedureRef,
  );
  if (response === undefined) throw new Error("Expected the Longsword.");
  const readied = requireResolved(
    resolveBattleSubject({
      state: start,
      subject: ready,
      fills: [
        readyDeclarationFillForTest(declaration, "the goblin moves", response),
      ],
    }),
  );
  const awaiting = resolveBattleSubject({
    state: requireResolved(
      endTurn({ state: readied.state, actorId: fighterId }),
    ).state,
    subject: {
      tag: "runtimeCommand",
      actorId: goblinId,
      command: "reportReadyTrigger",
      readiedActorId: fighterId,
    },
    fills: [],
  });
  if (awaiting.tag !== "needsHoles") throw new Error("Expected the trigger.");
  const pending = battleFrontierInterruptDecisionForState(awaiting.state);
  if (pending === null) throw new Error("Expected the readied attack.");
  const released = resolveBattleInterrupt({
    state: awaiting.state,
    fill: interruptDecisionFill(pending.decisionHole, {
      kind: "resolve",
      responderId: fighterId,
      choice: {
        kind: "releaseReadiedAttack",
        targetId: goblinId,
        procedureRef,
        fills: [],
      },
    }),
  });
  if (released.tag !== "needsHoles" || released.frontier.kind !== "holes") {
    throw new Error("Expected the readied attack's target question.");
  }
  const { state, frontier } = released;
  return {
    released: { ...released, state, frontier },
    selection: { procedureRef, ...selection },
  };
}

const reactionIsAvailable = (state: BattleState) =>
  state.combatants.get(fighterId)?.reactionAvailable;

test("a readied attack that can't reach its target ends, and stays readied", () => {
  const { released, selection } = readiedLongswordReleased();
  expect(battleResolutionHolesForTest(released)).toMatchObject([
    { kind: "targetChoice", attack: { endsReactionIfImpossible: true } },
  ]);
  expect(reactionIsAvailable(released.state)).toBe(false);

  const ended = requireResolved(
    resolveBattleSubject({
      state: released.state,
      subject: released.frontier.replaySubject,
      fills: [
        {
          kind: "targetSpatialFacts",
          holeId: ATTACK_TARGET_HOLE_ID,
          spatialFacts: [
            attackTargetDistanceSpatialFact(
              fighterId,
              goblinId,
              selection,
              movementFeet(30),
            ),
          ],
        },
      ],
    }),
  );
  expect(reactionIsAvailable(ended.state)).toBe(true);
  expect(ended.state.readiedResponses.has(fighterId)).toBe(true);
  expect(ended.state.interruptStack).toEqual([]);
  requireResolved(endTurn({ state: ended.state, actorId: goblinId }));
});
