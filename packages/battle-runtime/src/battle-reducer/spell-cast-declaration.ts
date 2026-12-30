import type {
  BattleExecutableSpellInvocation,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { stateAfterConcentrationCastingStarts } from "./concentration-procedures.ts";
import { revealHidden } from "./hole-helpers.ts";
import { spellInvocationIsSpellcasting } from "./spell-turn-resources.ts";
import { battleStateAfterTargetActionEarlyEndForActor } from "./targeting-save-interdiction.ts";

type SpellCasting = {
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation;
};

/** A Verbal component gives a hidden caster away. */
export function stateAfterVerbalComponent({
  state,
  casterId,
  invocation,
}: SpellCasting): BattleState {
  return spellInvocationIsSpellcasting(invocation) &&
    invocation.spellRuleFacts.components.verbal
    ? revealHidden(state, casterId)
    : state;
}

/** The battle that everything after the start of a casting reads. */
export function stateAfterCastingStarts(casting: SpellCasting): BattleState {
  return stateAfterConcentrationCastingStarts(
    stateAfterVerbalComponent(casting),
    casting.casterId,
    casting.invocation,
  );
}

export function stateAfterSpellCastDeclared(
  casting: SpellCasting,
): BattleState {
  return stateAfterCastingStarts({
    ...casting,
    state: battleStateAfterTargetActionEarlyEndForActor(
      casting.state,
      casting.casterId,
    ),
  });
}
