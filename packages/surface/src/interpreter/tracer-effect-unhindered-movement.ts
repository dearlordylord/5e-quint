import { Match } from "effect";
import type { AreaDirectEffectAtom } from "../surface/types.ts";
import type { TraceNode, TraceNodeId } from "./tracer-model.ts";
import type { IdGen } from "./tracer-rule-labels.ts";

type UnhinderedMovementEffectAtom = Extract<
  AreaDirectEffectAtom,
  {
    readonly kind:
      | "ignore_difficult_terrain"
      | "block_magical_speed_reduction"
      | "block_magical_condition"
      | "escape_nonmagical_restraints";
  }
>;

function unhinderedMovementLabel(e: UnhinderedMovementEffectAtom): string {
  return Match.value(e).pipe(
    Match.discriminators("kind")({
      ignore_difficult_terrain: ({ kind }) => kind,
      block_magical_speed_reduction: ({ kind }) => kind,
      block_magical_condition: ({ kind, condition }) => `${kind}\n${condition}`,
      escape_nonmagical_restraints: ({ kind, movementCostFeet }) =>
        `${kind}\nfor ${movementCostFeet} ft of movement`,
    }),
    Match.exhaustive,
  );
}

export function traceUnhinderedMovementEffectAtom(
  e: UnhinderedMovementEffectAtom,
  nodes: TraceNode[],
  ids: IdGen,
): TraceNodeId {
  const id = ids("eff");
  nodes.push({
    id,
    category: "effect",
    atomKind: e.kind,
    label: unhinderedMovementLabel(e),
  });
  return id;
}
