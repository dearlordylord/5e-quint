import { isAttackDamageUseLabel } from "@dnd/battle-runtime";

/** The fill that declines a use the hit offers to join its damage roll. */
export type DeclinedAttackDamageUseFill = {
  readonly kind: "triggeredUseDecision";
  readonly holeId: string;
  readonly value: "decline";
};

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * The fill declining the first hole that asks whether a use joins the hit's
 * damage roll (the Soldier's Savage Attacker, say), or null when none asks.
 */
export function declinedAttackDamageUseFill(
  holes: unknown,
): DeclinedAttackDamageUseFill | null {
  if (!Array.isArray(holes)) return null;
  const use: unknown = holes.find(
    (hole) =>
      isRecord(hole) &&
      hole.kind === "triggeredUseDecision" &&
      typeof hole.label === "string" &&
      isAttackDamageUseLabel(hole.label),
  );
  return isRecord(use)
    ? {
        kind: "triggeredUseDecision",
        holeId: String(use.holeId),
        value: "decline",
      }
    : null;
}

/**
 * Declines, one fill at a time, each use a hit offers that joins its damage
 * roll, and returns the payload that then asks for the damage roll. A payload
 * that offers none is returned as it is.
 */
export function declineAttackDamageUses<Payload>(
  payload: Payload,
  holesOf: (payload: Payload) => unknown,
  fillHole: (fill: DeclinedAttackDamageUseFill) => Payload,
): Payload {
  let current = payload;
  for (
    let fill = declinedAttackDamageUseFill(holesOf(current));
    fill !== null;
    fill = declinedAttackDamageUseFill(holesOf(current))
  ) {
    current = fillHole(fill);
  }
  return current;
}

/** {@link declineAttackDamageUses} for a client whose tool calls are async. */
export async function declineAttackDamageUsesAsync<Payload>(
  payload: Payload,
  holesOf: (payload: Payload) => unknown,
  fillHole: (fill: DeclinedAttackDamageUseFill) => Promise<Payload>,
): Promise<Payload> {
  let current = payload;
  for (
    let fill = declinedAttackDamageUseFill(holesOf(current));
    fill !== null;
    fill = declinedAttackDamageUseFill(holesOf(current))
  ) {
    current = await fillHole(fill);
  }
  return current;
}
