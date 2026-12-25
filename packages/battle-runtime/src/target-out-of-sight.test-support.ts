import type { BattleFill } from "./battle-state-execution.ts";

type TargetFill = Extract<BattleFill, { readonly kind: "targetChoice" }>;

/** The table's answer when nothing lets the attacker or caster see its target. */
export function outOfSightForTest(fill: TargetFill): TargetFill {
  return {
    ...fill,
    spatialFacts: (fill.spatialFacts ?? []).map((fact) =>
      fact.kind === "attackTargetDistance" || fact.kind === "spellTarget"
        ? {
            ...fact,
            targetSightFacts: {
              hasSightLine: false,
              illumination: "brightLight",
            },
          }
        : fact,
    ),
  };
}
