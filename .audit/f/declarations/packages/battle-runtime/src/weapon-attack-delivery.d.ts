import { Schema } from "effect";
import type { CharacterWeaponAttackExecutionWeapon } from "./character-weapon-execution-schema.ts";
export declare const AdmittedThrownWeaponDeliverySchema: Schema.Struct<{
  readonly kind: Schema.Literal<"thrown">;
  readonly range: Schema.Struct<{
    readonly normal: Schema.Finite;
    readonly long: Schema.Finite;
  }>;
}>;
export type AdmittedThrownWeaponDelivery =
  typeof AdmittedThrownWeaponDeliverySchema.Type;
export declare function explicitThrownWeaponDelivery(
  weapon: Pick<CharacterWeaponAttackExecutionWeapon, "usage" | "properties">,
): AdmittedThrownWeaponDelivery | undefined;
export declare function weaponDeliveryBelongsToWeapon(input: {
  readonly weapon: Pick<
    CharacterWeaponAttackExecutionWeapon,
    "usage" | "properties"
  >;
  readonly weaponDelivery?: AdmittedThrownWeaponDelivery;
}): boolean;
