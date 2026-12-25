// A Reaction that is offered and not taken, on either surface.
import type { Played } from "./damage-reaction-played.test-support.ts";
import type { Table } from "./damage-reaction-table.test-support.ts";
import type { Surface } from "./surface-connection.test-support.ts";

/** Who can still take the Reaction that is offered. */
export const respondersOffered = (played: Played) =>
  played.operation.result.envelope.frontier.decisionHole?.eligibleResponders;

/** Whether a Reaction is offered, other than an Opportunity Attack. */
export const isPassable = (played: Played): boolean => {
  const { decisionHole } = played.operation.result.envelope.frontier;
  return (
    decisionHole !== undefined && decisionHole.trigger !== "opportunityAttack"
  );
};

/** This creature, by default the first of them, doesn't take the Reaction that is offered. */
export async function declines(
  table: Table,
  surface: Surface,
  offered: Played,
  responderId?: string,
): Promise<Played> {
  const { decisionHole, replaySubject } =
    offered.operation.result.envelope.frontier;
  if (decisionHole === undefined) throw new Error("No Reaction is offered.");
  const fill = {
    kind: "interruptDecision",
    holeId: decisionHole.holeId,
    value: {
      kind: "decline",
      responderId: responderId ?? decisionHole.eligibleResponders[0],
    },
  };
  return surface === "chatgpt"
    ? table.played("decline_reaction", { fill })
    : table.answer(replaySubject, fill);
}
