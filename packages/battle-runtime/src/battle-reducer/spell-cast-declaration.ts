import type {
  BattleExecutableSpellInvocation,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { stateAfterConcentrationCastingStarts } from "./concentration-procedures.ts";
import { combatantIdsReachableBy } from "./enclosing-barrier.ts";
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

/**
 * The creatures that only the end of the old spell brings into the caster's
 * reach. Whom a casting can target is settled as it starts, so they are no
 * targets of it.
 */
export function broughtIntoReach(
  before: BattleState,
  after: BattleState,
  casterId: CombatantId,
): readonly CombatantId[] {
  const reached = combatantIdsReachableBy(before, casterId);
  return combatantIdsReachableBy(after, casterId).filter(
    (id) => !reached.includes(id),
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
