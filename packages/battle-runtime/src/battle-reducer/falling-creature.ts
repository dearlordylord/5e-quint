// Imports types only: combatant-removal.ts needs these, and an import of what
// else knows about falls would close an import cycle.
import type {
  BattleCreatureState,
  BattleInterruptFrame,
} from "../battle-state-execution.ts";

/** A frame that waits for what the table says of a creature's fall. */
export function isTableFallResolutionFrame(
  frame: BattleInterruptFrame | null,
): frame is Extract<
  BattleInterruptFrame,
  { readonly kind: "grantedFlightEndFallCleanup" | "fallDamageLanding" }
> {
  return (
    frame?.kind === "grantedFlightEndFallCleanup" ||
    frame?.kind === "fallDamageLanding"
  );
}

/** Whether a spell such as Feather Fall slows the creature's fall. */
export function fallIsSlowedBySpell({
  activeEffects,
}: BattleCreatureState): boolean {
  return activeEffects.some(
    ({ kind }) => kind === "fallingCreatureMitigationReaction",
  );
}
