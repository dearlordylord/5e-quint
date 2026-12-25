// One Reaction that is offered and not taken, on either surface.
import type { Played } from "./damage-reaction-played.test-support.ts";
import type { Answer, Table } from "./damage-reaction-table.test-support.ts";
import type { Surface } from "./surface-connection.test-support.ts";

/**
 * Nobody takes the Reaction that is offered, and the table answers what
 * follows, until the act is resolved or the next Reaction is offered.
 */
export async function passesOnce(
  table: Table,
  surface: Surface,
  offered: Played,
  answers: readonly Answer[],
): Promise<Played> {
  const { decisionHole, replaySubject } =
    offered.operation.result.envelope.frontier;
  if (decisionHole === undefined) throw new Error("No Reaction is offered.");
  const fill = {
    kind: "interruptDecision",
    holeId: decisionHole.holeId,
    value: { kind: "decline", responderId: decisionHole.eligibleResponders[0] },
  };
  const declined =
    surface === "chatgpt"
      ? await table.played("decline_reaction", { fill })
      : await table.answer(replaySubject, fill);
  return table.settle(declined, answers);
}
