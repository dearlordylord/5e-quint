/** The label of the use a hit offers to join its damage roll. */
export const ATTACK_DAMAGE_USE_LABEL = "Use with this hit's damage roll";

/**
 * The label of that use once the tools name what it uses: "Use Sneak Attack
 * with this hit's damage roll". A spell's `name` also says what it costs.
 */
export function namedAttackDamageUseLabel(name: string): string {
  return `Use ${name} with this hit's damage roll`;
}

/** Whether a label asks about a use that joins the hit's damage roll. */
export function isAttackDamageUseLabel(label: string): boolean {
  return (
    label === ATTACK_DAMAGE_USE_LABEL ||
    (label.startsWith("Use ") && label.endsWith(" with this hit's damage roll"))
  );
}
