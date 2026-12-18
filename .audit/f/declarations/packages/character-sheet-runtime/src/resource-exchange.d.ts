import { type UnitCatalog } from "@dnd/character-creation-runtime/consumer-protocol";
import type {
  ResourceExchange,
  ResourceExchangeSpend,
  UnitRecord,
} from "@dnd/surface/surface/types";
import { type SpellSlotLevel } from "@dnd/shared/types";
import { Result } from "effect";
import {
  type CharacterSheet,
  type CharacterSheetIssue,
  type CharacterSheetSpellSlotSource,
  type SheetBuildHistory,
} from "./sheet-types.ts";
/** What the caller spends; it selects one of the feature's exchanges. */
export type CharacterSheetResourceExchangeSpend =
  | {
      readonly tag: "spellSlot";
      readonly spellLevel: SpellSlotLevel;
      readonly spellSlotSource?: CharacterSheetSpellSlotSource;
    }
  | {
      readonly tag: "classFeatureUse";
      readonly resourceUnitId: UnitRecord["id"];
    }
  | {
      readonly tag: "classFeaturePoints";
      readonly resourceUnitId: UnitRecord["id"];
      /** The level of the Spell Slot the points create; it sets their cost. */
      readonly createdSpellSlotLevel: SpellSlotLevel;
    };
/** Input to {@link exchangeCharacterSheetResource}. */
export type CharacterSheetResourceExchangeInput<
  History extends SheetBuildHistory,
> = {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly featureUnitId: UnitRecord["id"];
  readonly spend: CharacterSheetResourceExchangeSpend;
  /**
   * Present only during the character's own turn, saying whether this exchange
   * was already made this turn. The Character Sheet has no turns, so an
   * exchange limited to once on each of the character's turns needs it.
   */
  readonly ownTurn?: {
    readonly exchangedThisTurn: boolean;
  };
};
/**
 * Make one of a feature's resource exchanges: spend what the caller names and
 * gain what the feature's record names, as one change to the sheet.
 */
export declare function exchangeCharacterSheetResource<
  History extends SheetBuildHistory,
>(
  input: CharacterSheetResourceExchangeInput<History>,
): Result.Result<CharacterSheet<History>, CharacterSheetIssue>;
/** The earned feature's exchange whose spend matches the given spend. */
export declare function characterSheetResourceExchange(input: {
  readonly build: CharacterSheet<SheetBuildHistory>["build"];
  readonly unitLibrary: UnitCatalog;
  readonly featureUnitId: UnitRecord["id"];
  readonly spend: ResourceExchangeSpend;
}): Result.Result<ResourceExchange, CharacterSheetIssue>;
