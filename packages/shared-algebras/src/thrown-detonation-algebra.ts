// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.WORN_THROWN_DETONATION
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-thrown-detonation
import type {
  Ability,
  DamageDieSize,
  DamageType,
  DifficultyClass,
  MovementFeet,
} from "@dnd/shared/types";

/**
 * What charges thrown from a worn item do where they land. SRD 5.2.1
 * magic-items.md "Necklace of Fireballs": "When it reaches the end of its
 * trajectory, the bead detonates as a level 3 _Fireball_ (save DC 15)."
 */
export type ThrownDetonation = {
  readonly throwRangeFeet: MovementFeet;
  /** A Sphere, in which flammable objects that aren't worn or carried burn. */
  readonly radiusFeet: MovementFeet;
  /** A successful save halves the damage. */
  readonly save: {
    readonly ability: Ability;
    readonly dc: DifficultyClass;
  };
  readonly damage: {
    readonly damageType: DamageType;
    readonly dieSize: DamageDieSize;
    /** The dice one charge rolls. */
    readonly dice: number;
    readonly dicePerFurtherCharge: number;
    readonly maximumDice: number;
  };
};

/**
 * The damage dice for charges thrown together. SRD 5.2.1 magic-items.md
 * "Necklace of Fireballs": "increase the damage of the _Fireball_ by 1d6 for
 * each bead after the first (maximum 12d6)."
 */
export function thrownDetonationDamageDice(
  { damage }: ThrownDetonation,
  charges: number,
): { readonly dice: number; readonly dieSize: DamageDieSize } {
  return {
    dice: Math.min(
      damage.dice + damage.dicePerFurtherCharge * (charges - 1),
      damage.maximumDice,
    ),
    dieSize: damage.dieSize,
  };
}
