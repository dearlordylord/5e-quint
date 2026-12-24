// The movement fill of an area its caster repositions: Moonbeam's cylinder,
// Flaming Sphere and Conjure Animals' pack.
import type {
  BattleFill,
  BattleMovableZoneRepositionMovementHole,
} from "../battle-state-execution.ts";

export type MovableZoneRepositionFill = Extract<
  BattleFill,
  { readonly kind: "movableZoneRepositionMovement" }
>;

/** Why a reposition's movement fill doesn't answer its hole, or null. */
export function repositionMovementFillIssue(
  fill: MovableZoneRepositionFill,
  hole: BattleMovableZoneRepositionMovementHole,
): string | null {
  const moveFeet = Number(fill.value.moveFeet);
  if (fill.holeId !== hole.holeId) {
    return "Movable zone reposition movement must use the selected movement hole.";
  }
  if (!Number.isInteger(moveFeet) || moveFeet <= 0) {
    return "Movable zone reposition movement distance must be a positive integer.";
  }
  if (moveFeet > Number(hole.movableZone.maxMoveFeet)) {
    return "Movable zone reposition movement distance exceeds the spell's maximum.";
  }
  const needsSight = hole.movableZone.destination !== undefined;
  if ((fill.value.casterSightFacts !== undefined) === needsSight) return null;
  return needsSight
    ? "The space the area moves to must be one its caster sees: supply casterSightFacts."
    : "Caster sight facts apply only to an area that moves to a space its caster must see.";
}
