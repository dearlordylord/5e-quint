import {
  OwnedItemInstanceIdSchema,
  PositiveInteger,
  resourceCount,
  type DamageType,
  type ResourceCount,
} from "@dnd/shared/types";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { Match, Option, Result, Schema } from "effect";

import type { CharacterItemAttunement } from "./character-build-attunement.ts";
import {
  characterBuildEquipmentIssueMessage,
  ownedConsumableDefinition,
  ownedItemChargePoolDefinition,
} from "./character-build-equipment.ts";
import { wornThrownDetonationDefinition } from "./character-build-worn-detonation.ts";
import { validateRetainedCharacterEquipment } from "./character-development.ts";
import type { RetainedCharacterEquipment } from "./character-development-types.ts";
import {
  characterEquipmentItemId,
  characterEquipmentItemSourceFromId,
  characterEquipmentItemStockKey,
  type CharacterBuildOwnedItemInstance,
  type CharacterBuildProjection,
  type CharacterEquipmentItemId,
  type CharacterEquipmentItemUnitId,
  type CharacterEquipmentMagicVariantId,
  type UnitCatalog,
} from "./types.ts";

/**
 * A magic item that the GM gives a character: a copy of an item with a record of
 * its own, or a weapon, suit of armor or Shield made magic by a template.
 */
export type CharacterMagicItemGift =
  | {
      readonly kind: "itemInstance";
      readonly definitionId: CharacterBuildOwnedItemInstance["definitionId"];
      /**
       * The charges it has when it is given. Omission means all of them, and is
       * refused for an item whose table rolls how many it starts with.
       */
      readonly remaining?: ResourceCount;
      /** The damage type, for an item whose record leaves it to the GM. */
      readonly damageType?: DamageType;
    }
  | {
      readonly kind: "catalogItem";
      readonly unitId: CharacterEquipmentItemUnitId;
      readonly magicVariantId: CharacterEquipmentMagicVariantId;
    };

/**
 * The character's equipment with one more magic item, not worn, held or attuned
 * to yet, and a reference to the item for a later loadout or Attunement.
 */
export function characterBuildEquipmentWithMagicItem(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly gift: CharacterMagicItemGift;
}): Result.Result<
  {
    readonly equipment: CharacterBuildProjection["equipment"];
    readonly item: CharacterItemAttunement;
  },
  { readonly message: string }
> {
  const { build, unitLibrary, gift } = input;
  const { owned } = build.equipment;
  return Result.gen(function* () {
    const given = yield* Match.value(gift).pipe(
      Match.when({ kind: "itemInstance" }, (instance) =>
        withItemInstance(owned, instance, unitLibrary),
      ),
      Match.when({ kind: "catalogItem" }, (template) =>
        withTemplateItem(owned, template, unitLibrary),
      ),
      Match.exhaustive,
    );
    const equipment = { ...build.equipment, owned: given.owned };
    yield* Result.mapError(
      validateRetainedCharacterEquipment({ build, equipment, unitLibrary }),
      ({ causes }) => ({
        message: causes.map(characterBuildEquipmentIssueMessage).join(" "),
      }),
    );
    return { equipment, item: given.item };
  });
}

type OwnedWithGift = {
  readonly owned: RetainedCharacterEquipment["owned"];
  readonly item: CharacterItemAttunement;
};

function withItemInstance(
  owned: RetainedCharacterEquipment["owned"],
  gift: Extract<CharacterMagicItemGift, { readonly kind: "itemInstance" }>,
  unitLibrary: UnitCatalog,
): Result.Result<OwnedWithGift, { readonly message: string }> {
  const { definitionId, damageType } = gift;
  const instanceId = unusedInstanceId(owned, definitionId);
  const definition = Option.getOrUndefined(unitLibrary.getUnit(definitionId));
  const remaining = gift.remaining ?? unspentUses(definition, unitLibrary);
  if (remaining === undefined)
    return Result.fail({
      message: `Say how many charges ${definitionId} has. The table rolls for them.`,
    });
  return Result.succeed({
    owned: [
      ...owned,
      {
        kind: "itemInstance",
        instanceId,
        definitionId,
        remaining,
        ...(damageType === undefined ? {} : { damageType }),
      },
    ],
    item: { kind: "itemInstance", instanceId },
  });
}

/**
 * What a copy that nobody has used has left: most worn items count no uses.
 * Undefined for charges that the item's own dice decide, such as the "1d6 + 3
 * beads" of a Necklace of Fireballs.
 */
function unspentUses(
  definition: UnitRecord | undefined,
  unitLibrary: UnitCatalog,
): ResourceCount | undefined {
  if (definition === undefined) return resourceCount(0);
  if (wornThrownDetonationDefinition(definition, unitLibrary) !== undefined)
    return undefined;
  if (ownedConsumableDefinition(definition) !== undefined)
    return resourceCount(1);
  const charged = ownedItemChargePoolDefinition(definition);
  return resourceCount(charged?.mechanics.pool.cap.uses ?? 0);
}

/** The item's id and the first number that no copy the character owns has. */
function unusedInstanceId(
  owned: RetainedCharacterEquipment["owned"],
  definitionId: CharacterBuildOwnedItemInstance["definitionId"],
): CharacterBuildOwnedItemInstance["instanceId"] {
  const used = new Set(
    owned.flatMap((item): readonly string[] =>
      item.kind === "itemInstance" ? [item.instanceId] : [],
    ),
  );
  let copy = 1;
  while (used.has(`${definitionId}:${copy}`)) copy += 1;
  return Schema.decodeSync(OwnedItemInstanceIdSchema)(
    `${definitionId}:${copy}`,
  );
}

function withTemplateItem(
  owned: RetainedCharacterEquipment["owned"],
  gift: Extract<CharacterMagicItemGift, { readonly kind: "catalogItem" }>,
  unitLibrary: UnitCatalog,
): Result.Result<OwnedWithGift, { readonly message: string }> {
  const slot = templateItemSlot(
    Option.getOrUndefined(unitLibrary.getUnit(gift.unitId)),
  );
  if (slot === undefined)
    return Result.fail({
      message: `Unit ${gift.unitId} isn't a weapon, a suit of armor or a Shield, so it takes no magic variant.`,
    });
  const itemId = characterEquipmentItemId({
    slot,
    unitId: gift.unitId,
    magicVariantId: gift.magicVariantId,
  });
  return Result.succeed({
    owned: withOneMore(owned, itemId),
    item: { kind: "catalogItem", itemId },
  });
}

function templateItemSlot(unit: UnitRecord | undefined) {
  return Match.value(unit?.kind).pipe(
    Match.when("weapon", () => "main" as const),
    Match.when("armor", () => "armor" as const),
    Match.when("shield", () => "shield" as const),
    Match.orElse(() => undefined),
  );
}

function withOneMore(
  owned: RetainedCharacterEquipment["owned"],
  itemId: CharacterEquipmentItemId,
): RetainedCharacterEquipment["owned"] {
  const stock = stockKey(itemId);
  const index = owned.findIndex(
    (item) => item.kind === "catalogItem" && stockKey(item.itemId) === stock,
  );
  return index === -1
    ? [...owned, { kind: "catalogItem", itemId, quantity: PositiveInteger(1) }]
    : owned.map((item, at) =>
        at === index && item.kind === "catalogItem"
          ? { ...item, quantity: PositiveInteger(item.quantity + 1) }
          : item,
      );
}

function stockKey(itemId: CharacterEquipmentItemId): string {
  return characterEquipmentItemStockKey(
    characterEquipmentItemSourceFromId(itemId),
  );
}
