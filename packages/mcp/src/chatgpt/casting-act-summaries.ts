import {
  battleActSpellPresentation,
  type AvailableBattleAct,
} from "@dnd/battle-runtime";
import { Match } from "effect";

type SpellInvocation = NonNullable<
  ReturnType<typeof battleActSpellPresentation>
>["invocation"];

/**
 * Castings of one spell read the same whichever slot or class they use, and an
 * Act's key says nothing, so the summary of each of those also names what it
 * casts through.
 */
export function actsWithCastingSummaries(
  acts: readonly AvailableBattleAct[],
): readonly AvailableBattleAct[] {
  const text = ({ label, summary }: AvailableBattleAct) =>
    JSON.stringify([label, summary]);
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const key of acts.map(text)) (seen.has(key) ? repeated : seen).add(key);
  return acts.map((act) => {
    const invocation = battleActSpellPresentation(act)?.invocation;
    return invocation === undefined || !repeated.has(text(act))
      ? act
      : {
          ...act,
          summary: [act.summary, ...castingParts(invocation)].join(" "),
        };
  });
}

/** The class is named only where the caster has several, as the pool is. */
function castingParts(invocation: SpellInvocation): readonly string[] {
  const className =
    "source" in invocation && invocation.source.tag === "classSpellcasting"
      ? invocation.source.className
      : undefined;
  const paidWith = Match.value(invocation).pipe(
    Match.when(
      { tag: "spellSlot" },
      ({ slotLevel, slotPool }) =>
        `Level ${slotLevel} ${slotPool === "pactMagic" ? "Pact Slot" : "Spell Slot"}.`,
    ),
    Match.when(
      { tag: "spellAccessFreeCast" },
      () => "Free casting, no Spell Slot.",
    ),
    Match.when(
      { tag: "heldItemCharges" },
      ({ castLevel }) => `Level ${castLevel} from the item's charges.`,
    ),
    Match.orElse(() => undefined),
  );
  return [
    ...(className === undefined
      ? []
      : [`${className.charAt(0).toUpperCase()}${className.slice(1)} spell.`]),
    ...(paidWith === undefined ? [] : [paidWith]),
  ];
}
