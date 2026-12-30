// How far a caster moves a spell's area: Moonbeam's cylinder, Flaming Sphere
// (which also rams) and Conjure Animals' pack.
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MOONBEAM_MOVABLE_ZONE_LIFECYCLE BATTLE.SPELL.FLAMING_SPHERE_HAZARD_LIFECYCLE
import type {
  BattleFill,
  BattleMovableZoneRepositionMovementHole,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";

/** The command that moves an area its caster controls. */
export type MovableZoneRepositionSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "movableZoneReposition";
  }
>;

export type MovableZoneRepositionFill = Extract<
  BattleFill,
  { readonly kind: "movableZoneRepositionMovement" }
>;

/** Why an area can't be moved this far, or null. */
export function movableZoneDistanceIssue(input: {
  readonly movement: "reposition" | "ram";
  readonly moveFeet: number;
  readonly maxMoveFeet: number;
}): string | null {
  const { movement, moveFeet, maxMoveFeet } = input;
  if (!Number.isInteger(moveFeet) || moveFeet <= 0) {
    return `Movable zone ${movement} movement distance must be a positive integer.`;
  }
  return moveFeet > maxMoveFeet
    ? `Movable zone ${movement} movement distance exceeds the spell's maximum.`
    : null;
}

/** Why a reposition's movement fill doesn't answer its hole, or null. */
export function repositionMovementFillIssue(
  fill: MovableZoneRepositionFill,
  hole: BattleMovableZoneRepositionMovementHole,
): string | null {
  if (fill.holeId !== hole.holeId) {
    return "Movable zone reposition movement must use the selected movement hole.";
  }
  const distanceIssue = movableZoneDistanceIssue({
    movement: "reposition",
    moveFeet: Number(fill.value.moveFeet),
    maxMoveFeet: Number(hole.movableZone.maxMoveFeet),
  });
  if (distanceIssue !== null) return distanceIssue;
  const needsSight = hole.movableZone.destination !== undefined;
  if ((fill.value.casterSightFacts !== undefined) === needsSight) return null;
  return needsSight
    ? "The space the area moves to must be one its caster sees: supply casterSightFacts."
    : "Caster sight facts apply only to an area that moves to a space its caster must see.";
}
