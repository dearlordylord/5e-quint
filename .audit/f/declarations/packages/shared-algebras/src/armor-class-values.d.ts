import { Brand, Schema } from "effect";
import { Integer, type Ability } from "@dnd/shared/types";
export type ArmorClass = Integer & Brand.Brand<"ArmorClass">;
export declare const ArmorClassSchema: Schema.brand<
  Schema.brand<Schema.Number, "Integer">,
  "ArmorClass"
>;
export declare function armorClass(value: number): ArmorClass;
export type ArmorClassDelta = Integer & Brand.Brand<"ArmorClassDelta">;
export declare const ArmorClassDeltaSchema: Schema.brand<
  Schema.brand<Schema.Number, "Integer">,
  "ArmorClassDelta"
>;
export declare function armorClassDelta(value: number): ArmorClassDelta;
export type AbilityModifier = Integer & Brand.Brand<"AbilityModifier">;
export declare function abilityModifier(value: number): AbilityModifier;
export type AbilityModifierBlock = Readonly<Record<Ability, AbilityModifier>>;
export declare function zeroAbilityModifiers(): AbilityModifierBlock;
