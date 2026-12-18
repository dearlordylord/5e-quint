import {
  currentArmorClass,
  type ArmorClassBaseSource,
  type ArmorClassState,
} from "@dnd/shared-algebras/armor-class-algebra";
import { Result } from "effect";
import { AbilityScore } from "@dnd/shared/types";
import {
  type CharacterSheetArmorClassProjection,
  type CharacterSheetArmorClassStateInput,
  type CharacterSheetIssue,
} from "./sheet-types.ts";
export declare function characterSheetArmorClassState(
  input: CharacterSheetArmorClassStateInput,
): Result.Result<ArmorClassState, CharacterSheetIssue>;
/**
 * The Strength score the selected armor requires, when it lists one.
 * RAW: .references/srd-5.2.1/equipment.md, "Strength": "that armor reduces
 * the wearer's speed by 10 feet unless the wearer has a Strength score equal
 * to or higher than the listed score."
 */
export declare function characterSheetSelectedArmorStrengthRequirement(
  input: CharacterSheetArmorClassStateInput,
): Result.Result<AbilityScore | undefined, CharacterSheetIssue>;
export declare function characterSheetUnarmoredArmorClassBase(
  input: CharacterSheetArmorClassStateInput & {
    readonly wieldingShield: boolean;
  },
): Result.Result<
  Extract<
    ArmorClassBaseSource,
    {
      readonly kind: "ability_sum";
    }
  >,
  CharacterSheetIssue
>;
export declare function characterSheetArmorClass(
  input: CharacterSheetArmorClassStateInput,
): Result.Result<ReturnType<typeof currentArmorClass>, CharacterSheetIssue>;
export declare function characterSheetArmorClassProjection(
  input: CharacterSheetArmorClassStateInput,
): Result.Result<CharacterSheetArmorClassProjection, CharacterSheetIssue>;
