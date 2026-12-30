import {
  endTurn,
  findAct,
  interruptDecisionFill,
  readyDeclarationFillForTest,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  type BattleState,
} from "./battle-runtime.test-support.ts";
import type { CombatantId } from "./identity.ts";
import { requireResultHole } from "./unit-profile-admission-creature-fixture.test-support.ts";

/**
 * A Hide the hider readies on its turn and releases on the next creature's,
 * up to its check.
 */
export function releasedReadiedHide(input: {
  readonly state: BattleState;
  readonly hiderId: CombatantId;
  readonly nextId: CombatantId;
}) {
  const released = releasedReadiedAction({ ...input, action: "hide" });
  return {
    state: released.state,
    subject: released.frontier.replaySubject,
    check: requireResultHole(released, "abilityCheck"),
  };
}

/** An action readied on this creature's turn and released on the next one's, up to its first question. */
export function releasedReadiedAction(input: {
  readonly state: BattleState;
  readonly hiderId: CombatantId;
  readonly nextId: CombatantId;
  readonly action: "hide" | "tendFallenCreature";
}) {
  const { hiderId, nextId, action } = input;
  const ready = { tag: "action", actorId: hiderId, action: "ready" } as const;
  const declaration = findAct(input.state, ready).initialHoles[0];
  if (declaration?.kind !== "readyDeclaration")
    throw new Error("Expected the Ready declaration.");
  const readiedAction = declaration.responseChoices.find(
    (response) =>
      response.kind === "action" &&
      response.subject.tag === "action" &&
      response.subject.action === action,
  );
  if (readiedAction === undefined)
    throw new Error(`Expected ${action} to be offered.`);
  const readied = requireResolved(
    resolveBattleSubject({
      state: input.state,
      subject: ready,
      fills: [
        readyDeclarationFillForTest(declaration, "a noise", readiedAction),
      ],
    }),
  ).state;
  const reported = resolveBattleSubject({
    state: requireResolved(endTurn({ state: readied, actorId: hiderId })).state,
    subject: {
      tag: "runtimeCommand",
      actorId: nextId,
      command: "reportReadyTrigger",
      readiedActorId: hiderId,
    },
    fills: [],
  });
  if (reported.tag !== "needsHoles")
    throw new Error("Expected the readied creature's window.");
  const released = resolveBattleInterrupt({
    state: reported.state,
    fill: interruptDecisionFill(
      requireResultHole(reported, "interruptDecision"),
      {
        kind: "resolve",
        responderId: hiderId,
        choice: { kind: "releaseReadiedAction", fills: [] },
      },
    ),
  });
  if (released.tag !== "needsHoles" || released.frontier.kind !== "holes")
    throw new Error("Expected the released action's question.");
  return { ...released, frontier: released.frontier };
}
