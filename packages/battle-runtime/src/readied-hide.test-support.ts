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
  const { hiderId, nextId } = input;
  const ready = { tag: "action", actorId: hiderId, action: "ready" } as const;
  const declaration = findAct(input.state, ready).initialHoles[0];
  if (declaration?.kind !== "readyDeclaration")
    throw new Error("Expected the Ready declaration.");
  const hide = declaration.responseChoices.find(
    (response) =>
      response.kind === "action" &&
      response.subject.tag === "action" &&
      response.subject.action === "hide",
  );
  if (hide === undefined) throw new Error("Expected Hide to be offered.");
  const readied = requireResolved(
    resolveBattleSubject({
      state: input.state,
      subject: ready,
      fills: [readyDeclarationFillForTest(declaration, "a noise", hide)],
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
    throw new Error("Expected the released Hide's check.");
  return {
    state: released.state,
    subject: released.frontier.replaySubject,
    check: requireResultHole(released, "abilityCheck"),
  };
}
