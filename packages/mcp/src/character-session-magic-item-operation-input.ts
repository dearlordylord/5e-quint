import {
  CharacterItemAttunementSchema,
  CheckedDawnOccurrenceSchema,
} from "@dnd/character-creation-runtime";
import { UnitId } from "@dnd/shared/game-facts";
import { DAMAGE_TYPES } from "@dnd/shared/types";
import { Schema } from "effect";

export const RolledDiceFillArgsSchema = Schema.Struct({
  kind: Schema.Literal("rolledDice"),
  holeId: Schema.String,
  value: Schema.NonEmptyArray(
    Schema.Struct({
      results: Schema.Array(Schema.Int.check(Schema.isGreaterThanOrEqualTo(1))),
    }),
  ),
});

export const GiveMagicItemOperationArgsSchema = Schema.Struct({
  kind: Schema.Literal("giveMagicItem"),
  item: Schema.Union([
    Schema.Struct({
      kind: Schema.Literal("itemInstance"),
      unitId: UnitId,
      charges: Schema.optionalKey(
        Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)).annotate({
          description:
            "The charges a wand or staff has when it is given, or the beads on a Necklace of Fireballs. Omit it for all of a wand's or staff's charges, and for an item without charges. The table rolls a necklace's 1d6 + 3 beads, so always give their number.",
        }),
      ),
      damageType: Schema.optionalKey(
        Schema.Literals(DAMAGE_TYPES).annotate({
          description:
            "The damage type that the GM chooses for an item that leaves it open, such as a Ring of Resistance. Omit it for any other item.",
        }),
      ),
    }).annotate({
      description:
        "A potion, wand, staff or worn item: its magic_item Unit id from list_catalog_units.",
    }),
    Schema.Struct({
      kind: Schema.Literal("catalogItem"),
      unitId: UnitId,
      magicVariantId: Schema.Trimmed.check(Schema.isNonEmpty()),
    }).annotate({
      description:
        "A weapon, suit of armor or Shield that a template makes magic: its own Unit id, such as weapon_longsword, and a variant id of a weapon_template, armor_template or shield_template Unit, such as magic_item_weapon_plus_1.",
    }),
  ]),
}).annotate({
  description:
    "Give the character one magic item that the GM decides they get. The result's item names it: pass its instanceId as setEquipmentLoadout's heldItem or in wornItems, beside every item the character still wears, or its itemId as weapon, armor or shield, and the whole reference as completeShortRest's attunementFocus.item when the item requires Attunement.",
});

export const AttunementFocusArgsSchema = Schema.Struct({
  kind: Schema.Literals(["attune", "endAttunement"]),
  item: CharacterItemAttunementSchema,
}).annotate({
  description:
    "The one magic item the character focuses on for the whole Short Rest, to attune to it or to end their Attunement. To attune, they are in physical contact with it, and this isn't the Short Rest in which they learned the item's properties: the table checks both. Copy item from giveMagicItem's result.",
});

export const PassDawnOperationArgsSchema = Schema.Struct({
  kind: Schema.Literal("passDawn"),
  occurrence: CheckedDawnOccurrenceSchema.annotate({
    description:
      "Which dawn this is. occurrenceId is the table's own name for it, such as day-3, and each item recharges once for each name. origin is localDawn, or gmSubstitute for the time the GM sets where there is no dawn.",
  }),
  fills: Schema.Array(RolledDiceFillArgsSchema),
}).annotate({
  description:
    "Dawn comes for the character, and every wand, staff or other item they own that regains charges at dawn does so. A magic weapon whose property can't be used again until the next dawn, such as a Javelin of Lightning, gets it back without a roll. Call it with fills: [] first: a dawnNeedsHoles result lists a roll for each item that needs one. Then call it again with the same occurrence and one fill for each of those holes. No other operation passes a dawn, a Long Rest included.",
});
