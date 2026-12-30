// Puts the header on a compiled rule and gives the rules of a fight to the
// prototype's unedited judge. Only here does a Unit have an id and a name.
import type { Rule } from "../prototype/schema";
import { decodeRule } from "../prototype/schema";
import { documents } from "../prototype/table";
import { THIS_RULE, compileRecord } from "./compile";
import { handwritten, neighbours, thirtyOne, unitOf } from "./records";
import type { Unit } from "./records";

export function ruleOf(unit: Unit, second = true): Rule | undefined {
  const { rule, dropped } = compileRecord(unit, second);
  if (!rule) return undefined;
  const { id, name, provenance, rulesExcerpt } = unit;
  const named = JSON.parse(
    JSON.stringify(rule).replaceAll(`"${THIS_RULE}"`, JSON.stringify(name)),
  );
  return decodeRule({
    ...{ id, name, ...named },
    srd: [{ quote: rulesExcerpt, at: provenance.section }],
    omits: dropped.map(({ what }) => what),
  });
}
/** The prototype calls two Units by another id. */
export const idInPlay = (id: string): string => handwritten(id)?.id ?? id;

/** The written rules, with every one that compiles in place of its JSON. */
export function withCompiled(
  replaced: ReadonlyMap<string, Unit> = new Map(),
  ids: readonly string[] = [...thirtyOne, ...Object.keys(neighbours)],
): ReadonlyMap<string, unknown> {
  const published = new Map<string, unknown>(documents);
  for (const id of ids) {
    const rule = ruleOf(replaced.get(id) ?? unitOf(id));
    if (rule) published.set(idInPlay(id), { ...rule, id: idInPlay(id) });
  }
  return published;
}
/** Three rules with "that you can see" put back, which their records leave out. */
export function withSight(
  published: ReadonlyMap<string, unknown>,
): ReadonlyMap<string, unknown> {
  const seeing = new Map<string, any>(published);
  for (const id of ["hold_person", "bane", "magic_missile"]) {
    const rule = structuredClone(seeing.get(id));
    rule.spell.targets.if.push({ kind: "sees", who: "me", whom: "target" });
    seeing.set(id, rule);
  }
  return seeing;
}
