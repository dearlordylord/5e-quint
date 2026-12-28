// What costs a creature half its Speed: standing up from Prone, mounting and
// dismounting.
// RAW: .references/srd-5.2.1/playing-the-game.md, "Mounted Combat", and
// rules-glossary.md, "Prone" and "Round Down".
import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import { effectiveWalkSpeed } from "./movement-speed.ts";

/** SRD 5.2.1 "Round Down": "round down if you end up with a fraction". */
const roundDown = (value: number): number => Math.floor(value);

/**
 * "an amount of movement equal to half your Speed (round down)", or null for a
 * creature whose Speed is too low to pay any.
 */
export function halfSpeedCostFeet(
  state: BattleState,
  creature: BattleCreatureState,
): number | null {
  const costFeet = roundDown(Number(effectiveWalkSpeed(state, creature)) / 2);
  return costFeet > 0 ? costFeet : null;
}
