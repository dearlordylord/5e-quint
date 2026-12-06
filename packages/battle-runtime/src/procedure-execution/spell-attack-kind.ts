import { Match } from "effect";
import type { AttackRange } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import type { SpellAttackKind } from "../active-effect/execution-vocabulary.ts";

export function spellAttackKindForRedirect(attackKind: SpellAttackKind) {
  return Match.value(attackKind).pipe(
    Match.when("melee_spell_attack", () => "melee" as const),
    Match.when("ranged_spell_attack", () => "ranged" as const),
    Match.exhaustive,
  );
}

/** Whether a spell's attack roll is a melee or a ranged attack roll. */
export function spellAttackRange(attackKind: SpellAttackKind): AttackRange {
  return Match.value(attackKind).pipe(
    Match.when("melee_spell_attack", (): AttackRange => "melee"),
    Match.when("ranged_spell_attack", (): AttackRange => "ranged"),
    Match.exhaustive,
  );
}
