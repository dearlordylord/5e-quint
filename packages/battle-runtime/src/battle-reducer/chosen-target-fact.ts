// The fact that a question asks of the table about its chosen target. The
// question and the check of its answer both read the one request.
import type { BattleTargetSpatialFact } from "../battle-state-execution.ts";

type FactKind = BattleTargetSpatialFact["kind"];

/** Whether the table's fact says everything that the request states. */
export function factAnswersRequest<Kind extends FactKind>(
  fact: BattleTargetSpatialFact,
  request: { readonly kind: Kind },
): fact is Extract<BattleTargetSpatialFact, { readonly kind: Kind }> {
  const said: Readonly<Record<string, unknown>> = fact;
  return Object.entries(request).every(
    ([field, asked]) => said[field] === asked,
  );
}
