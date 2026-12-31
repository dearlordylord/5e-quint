import type { BattleState } from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { combatantCanTakeReactions } from "./creature-state-leaves.ts";
import { interruptedProcedureSubject } from "./subject-continuation-phase.ts";

/**
 * Whether the creature that holds a readied spell can release it: the release
 * is its Reaction (rules-glossary.md, "Ready [Action]"), whether a Reaction
 * window or the table's act starts it.
 */
export function casterCanReleaseReadiedSpell(
  state: BattleState,
  casterId: CombatantId,
): boolean {
  const caster = state.combatants.get(casterId);
  return (
    combatantCanTakeReactions(state, caster) &&
    // A creature in the form a spell gave it can't cast spells.
    caster?.trueForm === undefined
  );
}

/**
 * Whether a window interrupts the release of the caster's readied spell, however
 * the release began. A spell being released is no longer held (ASSUMPTIONS.md
 * A190).
 */
export function readiedSpellIsBeingReleased(
  { interruptStack }: BattleState,
  casterId: CombatantId,
): boolean {
  return interruptStack.some((entry) => {
    if (entry.kind !== "interruptCheckpoint") return false;
    const work = interruptedProcedureSubject(entry.frame.continuation);
    return (
      work.tag === "runtimeCommand" &&
      work.command === "releaseReadiedSpell" &&
      work.readiedSpellCasterId === casterId
    );
  });
}
