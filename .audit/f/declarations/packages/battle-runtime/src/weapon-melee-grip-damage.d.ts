import { Result, Schema } from "effect";
import type { WeaponGrip } from "@dnd/shared/types";
import type { CharacterWeaponAttackExecutionWeapon } from "./character-weapon-execution-schema.ts";
export declare const AdmittedVersatileMeleeDamageSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"versatile">;
  readonly damage: Schema.Struct<{
    readonly kind: Schema.Literal<"dice">;
    readonly dice: Schema.Finite;
    readonly dieSize: Schema.Finite;
    readonly damageType: Schema.Literals<
      readonly [
        "bludgeoning",
        "piercing",
        "slashing",
        "acid",
        "cold",
        "fire",
        "force",
        "lightning",
        "necrotic",
        "poison",
        "psychic",
        "radiant",
        "thunder",
      ]
    >;
  }>;
}>;
export type AdmittedVersatileMeleeDamage =
  typeof AdmittedVersatileMeleeDamageSchema.Type;
/**
 * The Versatile damage a main weapon deals when held with two hands for a
 * melee attack, or undefined when it has none. The grip can change during a
 * battle, so a dice Versatile damage is admitted whatever the starting grip.
 * Battle executes only dice Versatile damage: a weapon whose Versatile damage
 * isn't dice may start one-handed and then keeps that grip (see
 * {@link versatileMeleeDamageIsUnsupported}). An off-hand weapon is held in
 * one hand, so only the main weapon is admitted.
 */
export declare function admitVersatileMeleeDamage(
  weapon: CharacterWeaponAttackExecutionWeapon,
  startingGrip: WeaponGrip,
): Result.Result<
  AdmittedVersatileMeleeDamage | undefined,
  {
    readonly tag: "unsupportedVersatileDamage";
    readonly message: string;
  }
>;
/**
 * Whether a melee weapon has Versatile damage Battle can't execute, so it
 * can't be held with two hands.
 */
export declare function versatileMeleeDamageIsUnsupported(
  weapon: Pick<CharacterWeaponAttackExecutionWeapon, "usage" | "properties">,
): boolean;
export declare function meleeGripDamageBelongsToWeapon(input: {
  readonly weapon: Pick<CharacterWeaponAttackExecutionWeapon, "properties">;
  readonly meleeGripDamage?: AdmittedVersatileMeleeDamage;
}): boolean;
