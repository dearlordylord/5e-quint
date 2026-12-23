import type { EquipmentPredicate } from "../surface/types.ts";
import type { TraceNode, TraceNodeId } from "./tracer-model.ts";
import type { IdGen } from "./tracer-rule-labels.ts";

type SingleEquipmentPredicate = Exclude<
  EquipmentPredicate,
  { kind: "always" | "all_of" }
>;

/** The predicate's kind, and what it names besides. */
function predicateLabel(p: SingleEquipmentPredicate): string {
  if ("categories" in p) return `${p.kind}\n[${p.categories.join(", ")}]`;
  if ("weaponKind" in p) return `${p.kind}\n${p.weaponKind}`;
  return p.kind;
}

export function traceEquipmentPredicate(
  p: Exclude<EquipmentPredicate, { kind: "always" }>,
  nodes: TraceNode[],
  ids: IdGen,
): TraceNodeId[] {
  if (p.kind === "all_of")
    return p.predicates.flatMap((predicate) =>
      traceEquipmentPredicate(predicate, nodes, ids),
    );
  const id = ids("pred");
  nodes.push({
    id,
    category: "resolution",
    atomKind: p.kind,
    label: predicateLabel(p),
  });
  return [id];
}
