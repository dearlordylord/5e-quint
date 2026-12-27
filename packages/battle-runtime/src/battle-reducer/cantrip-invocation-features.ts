// The Eldritch Invocations tied to one cantrip (SRD 5.2.1 classes.md:
// Agonizing Blast, Eldritch Spear, Repelling Blast): each counts only when the
// caster casts that cantrip as a spell of the invocation's class.
import type { UnitId } from "@dnd/shared/game-facts";
import type { CharacterBattleInvocationFeature } from "../character-creature-execution-facts.ts";
import type { SpellCastingSource } from "../procedure-execution/spell-rule-facts.ts";

type CantripInvocationFeature = Extract<
  CharacterBattleInvocationFeature,
  { readonly spellId: UnitId }
>;

/** The caster's invocations of this kind that this cast of the cantrip takes. */
export function cantripInvocationFeatures<
  Tag extends CantripInvocationFeature["tag"],
>(input: {
  readonly invocationFeatures: readonly CharacterBattleInvocationFeature[];
  readonly spellId: UnitId;
  readonly castingSource: SpellCastingSource;
  readonly tag: Tag;
}): readonly Extract<CantripInvocationFeature, { readonly tag: Tag }>[] {
  const source = input.castingSource;
  if (source.tag !== "classSpellcasting") return [];
  return input.invocationFeatures.filter(
    (
      feature,
    ): feature is Extract<CantripInvocationFeature, { readonly tag: Tag }> =>
      feature.tag === input.tag &&
      "spellId" in feature &&
      feature.spellId === input.spellId &&
      feature.className === source.className,
  );
}
