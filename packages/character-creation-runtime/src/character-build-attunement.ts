// KERNEL-COVERAGE: runtime-owner SHEET.ITEM.ATTUNEMENT
import type { UnattunedTemplateMagic } from "@dnd/shared-algebras/armor-magic-algebra";
import type {
  MagicItemAttunement,
  UnitRecord,
} from "@dnd/surface/surface/types";
import {
  resolveMagicTemplateVariant,
  type MagicTemplateVariantResolution,
} from "@dnd/surface/surface/unit-catalog-core";
import { Match, Option, Result } from "effect";

import type { RetainedCharacterEquipment } from "./character-development-types.ts";
import type { CharacterItemAttunementSchema } from "./character-build-value-schemas.ts";
import { classUnitIdToClassName } from "./character-progression-algebra.ts";
import { progressionClassUnitIds } from "./character-progression-types.ts";
import { characterBuildSpeciesTraitSpellGrants } from "./species-lineage.ts";
import {
  characterEquipmentItemSourceFromId,
  characterEquipmentItemStockKey,
  nonEmptyReadonlyArray,
  type CharacterBuildLoadout,
  type CharacterBuildProjection,
  type CharacterEquipmentItemId,
  type UnitCatalog,
} from "./types.ts";

/**
 * SRD 5.2.1 equipment.md "No More Than Three Items": "You can be attuned to no
 * more than three magic items at a time."
 */
export const ATTUNED_ITEM_LIMIT = 3;

/** The owned item a character is attuned to: one item instance, or one copy of a catalog item. */
export type CharacterItemAttunement = typeof CharacterItemAttunementSchema.Type;

type AttunementRestriction = NonNullable<
  Extract<
    MagicItemAttunement,
    { readonly requiresAttunement: true }
  >["attunementRestriction"]
>;

export type CharacterBuildAttunementIssue =
  | {
      readonly tag:
        | "attunedItemNotOwned"
        | "attunedItemRequiresNoAttunement"
        | "attunedItemCopyRepeated";
      readonly item: CharacterItemAttunement;
    }
  | {
      readonly tag: "attunementPrerequisiteUnmet";
      readonly item: CharacterItemAttunement;
      readonly restriction: AttunementRestriction;
    }
  | { readonly tag: "attunedItemLimitExceeded"; readonly attuned: number };

/** The build facts that Attunement prerequisites ask about. */
type AttunementPrerequisiteBuild = Pick<
  CharacterBuildProjection,
  | "progression"
  | "species"
  | "speciesChoiceFacts"
  | "spellcasting"
  | "magicInitiateSpellAccesses"
>;

/**
 * What stops the character from being attuned to these items at once. An item
 * must be owned, ask for Attunement and accept this character; the character
 * can't be attuned to a fourth item or to a second copy of one.
 */
export function characterBuildAttunementIssues(input: {
  readonly build: AttunementPrerequisiteBuild;
  readonly equipment: RetainedCharacterEquipment;
  readonly unitLibrary: UnitCatalog;
}): readonly CharacterBuildAttunementIssue[] {
  const attuned = input.equipment.attunements ?? [];
  const seen = new Set<string>();
  const issues: CharacterBuildAttunementIssue[] = [];
  for (const item of attuned) {
    const magic = attunedItemMagic({ ...input, item });
    if (Result.isFailure(magic)) {
      issues.push(magic.failure);
      continue;
    }
    const { magicItemId, restriction } = magic.success;
    if (seen.has(magicItemId))
      issues.push({ tag: "attunedItemCopyRepeated", item });
    seen.add(magicItemId);
    if (
      restriction !== undefined &&
      !attunementRestrictionMet({ ...input, restriction })
    )
      issues.push({ tag: "attunementPrerequisiteUnmet", item, restriction });
  }
  if (attuned.length > ATTUNED_ITEM_LIMIT)
    issues.push({ tag: "attunedItemLimitExceeded", attuned: attuned.length });
  return issues;
}

type AttunedItemMagic = {
  /** The magic item this is a copy of: its template variant or its own Unit. */
  readonly magicItemId: string;
  readonly restriction: AttunementRestriction | undefined;
};

function attunedItemMagic(input: {
  readonly item: CharacterItemAttunement;
  readonly equipment: RetainedCharacterEquipment;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<AttunedItemMagic, CharacterBuildAttunementIssue> {
  const { item, equipment, unitLibrary } = input;
  const magicItem = Match.value(item).pipe(
    Match.when({ kind: "itemInstance" }, ({ instanceId }) =>
      ownedInstanceMagic(instanceId, equipment.owned, unitLibrary),
    ),
    Match.when({ kind: "catalogItem" }, ({ itemId }) =>
      ownedCatalogItemMagic(itemId, equipment.owned, unitLibrary),
    ),
    Match.exhaustive,
  );
  if (magicItem === undefined)
    return Result.fail({ tag: "attunedItemNotOwned", item });
  const { magicItemId, attunement } = magicItem;
  return attunement?.requiresAttunement === true
    ? Result.succeed({
        magicItemId,
        restriction: attunement.attunementRestriction,
      })
    : Result.fail({ tag: "attunedItemRequiresNoAttunement", item });
}

type OwnedItemMagic = {
  readonly magicItemId: string;
  /** Undefined for an item that isn't magic. */
  readonly attunement: MagicItemAttunement | undefined;
};

function ownedInstanceMagic(
  instanceId: Extract<
    CharacterItemAttunement,
    { readonly kind: "itemInstance" }
  >["instanceId"],
  owned: RetainedCharacterEquipment["owned"],
  unitLibrary: UnitCatalog,
): OwnedItemMagic | undefined {
  const copy = owned.find(
    (item) => item.kind === "itemInstance" && item.instanceId === instanceId,
  );
  if (copy?.kind !== "itemInstance") return undefined;
  const definition = Option.getOrUndefined(
    unitLibrary.getUnit(copy.definitionId),
  );
  return {
    magicItemId: copy.definitionId,
    attunement:
      definition?.kind === "magic_item" && "requiresAttunement" in definition
        ? definition
        : undefined,
  };
}

function ownedCatalogItemMagic(
  itemId: CharacterEquipmentItemId,
  owned: RetainedCharacterEquipment["owned"],
  unitLibrary: UnitCatalog,
): OwnedItemMagic | undefined {
  if (ownedCopies(owned, itemId).length === 0) return undefined;
  const { unitId, magicVariantId } = characterEquipmentItemSourceFromId(itemId);
  return magicVariantId === undefined
    ? { magicItemId: unitId, attunement: undefined }
    : {
        magicItemId: magicVariantId,
        attunement: equipmentItemMagicVariant(itemId, unitLibrary)?.variant
          .magic.attunement,
      };
}

/**
 * The magic template variant an owned item carries. Undefined for a nonmagical
 * item, and when no single template defines the variant for its base item.
 */
export function equipmentItemMagicVariant(
  itemId: CharacterEquipmentItemId,
  unitCatalog: UnitCatalog,
): MagicTemplateVariantResolution | undefined {
  const { unitId, magicVariantId: variantId } =
    characterEquipmentItemSourceFromId(itemId);
  const base = Option.getOrUndefined(unitCatalog.getUnit(unitId));
  if (variantId === undefined) return undefined;
  if (
    base?.kind !== "weapon" &&
    base?.kind !== "armor" &&
    base?.kind !== "shield"
  )
    return undefined;
  const resolved = resolveMagicTemplateVariant({
    item: base,
    variantId,
    unitCatalog,
  });
  return Result.getOrUndefined(resolved);
}

/**
 * SRD 5.2.1 magic-items.md "Attunement Prerequisites": "If a magic item has a
 * class prerequisite, a creature must be a member of that class to attune to
 * the item. If a creature must be a spellcaster to attune to an item, the
 * creature qualifies if it can cast at least one spell using its traits or
 * features, not by using a magic item or the like."
 */
function attunementRestrictionMet(input: {
  readonly restriction: AttunementRestriction;
  readonly build: AttunementPrerequisiteBuild;
  readonly unitLibrary: UnitCatalog;
}): boolean {
  const { build, unitLibrary } = input;
  return Match.value(input.restriction).pipe(
    Match.when({ kind: "spellcaster" }, () =>
      Result.getOrElse(
        characterBuildCastsSpells({ build, unitLibrary }),
        () => false,
      ),
    ),
    Match.when({ kind: "class_list" }, ({ classes }) =>
      progressionClassUnitIds(build.progression).some((classUnitId) =>
        Result.match(classUnitIdToClassName({ unitLibrary, classUnitId }), {
          onFailure: () => false,
          onSuccess: (className) => classes.includes(className),
        }),
      ),
    ),
    Match.exhaustive,
  );
}

/**
 * Whether a build casts spells: through a class's Spellcasting, or through
 * spells a feat or species trait grants outside it.
 */
export function characterBuildCastsSpells(input: {
  readonly build: AttunementPrerequisiteBuild;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  boolean,
  Result.Result.Failure<
    ReturnType<typeof characterBuildSpeciesTraitSpellGrants>
  >
> {
  const { build } = input;
  return build.spellcasting !== undefined ||
    build.magicInitiateSpellAccesses.length > 0
    ? Result.succeed(true)
    : Result.map(
        characterBuildSpeciesTraitSpellGrants(input),
        (grants) => grants.length > 0,
      );
}

export function characterBuildAttunementIssueMessage(
  issue: CharacterBuildAttunementIssue,
): string {
  return Match.value(issue).pipe(
    Match.when(
      { tag: "attunedItemNotOwned" },
      ({ item }) => `Attuned item ${attunedItemName(item)} is not owned.`,
    ),
    Match.when(
      { tag: "attunedItemRequiresNoAttunement" },
      ({ item }) => `Item ${attunedItemName(item)} doesn't require Attunement.`,
    ),
    Match.when(
      { tag: "attunedItemCopyRepeated" },
      ({ item }) =>
        `Item ${attunedItemName(item)} is another copy of an item the character is attuned to.`,
    ),
    Match.when(
      { tag: "attunementPrerequisiteUnmet" },
      ({ item, restriction }) =>
        `Attunement to ${attunedItemName(item)} requires ${restriction.kind === "spellcaster" ? "a spellcaster" : `one of these classes: ${restriction.classes.join(", ")}`}.`,
    ),
    Match.when(
      { tag: "attunedItemLimitExceeded" },
      ({ attuned }) =>
        `A character can be attuned to ${ATTUNED_ITEM_LIMIT} magic items at most, not ${attuned}.`,
    ),
    Match.exhaustive,
  );
}

function attunedItemName(item: CharacterItemAttunement): string {
  return item.kind === "itemInstance" ? item.instanceId : item.itemId;
}

/** Whether both name the same owned item, whichever slot each reads it for. */
function sameItemAttunement(
  left: CharacterItemAttunement,
  right: CharacterItemAttunement,
): boolean {
  return left.kind === "itemInstance"
    ? right.kind === "itemInstance" && left.instanceId === right.instanceId
    : right.kind === "catalogItem" &&
        sameEquipmentItemStock(left.itemId, right.itemId);
}

/** Whether both name copies of one weapon, suit of armor or Shield. */
export function sameEquipmentItemStock(
  left: CharacterEquipmentItemId,
  right: CharacterEquipmentItemId,
): boolean {
  return (
    characterEquipmentItemStockKey(characterEquipmentItemSourceFromId(left)) ===
    characterEquipmentItemStockKey(characterEquipmentItemSourceFromId(right))
  );
}

/** The owned item ids that name copies of this item, in the order they are owned. */
function ownedCopies(
  owned: RetainedCharacterEquipment["owned"],
  itemId: CharacterEquipmentItemId,
): readonly CharacterEquipmentItemId[] {
  return owned.flatMap((item) =>
    (item.kind === "catalogItem" || item.kind === "authoredCatalogItem") &&
    sameEquipmentItemStock(item.itemId, itemId)
      ? [item.itemId]
      : [],
  );
}

/** How many copies of this item the character owns. */
export function ownedCopiesQuantity(
  owned: RetainedCharacterEquipment["owned"],
  itemId: CharacterEquipmentItemId,
): number {
  return owned.reduce(
    (total, item) =>
      (item.kind === "catalogItem" || item.kind === "authoredCatalogItem") &&
      sameEquipmentItemStock(item.itemId, itemId)
        ? total + item.quantity
        : total,
    0,
  );
}

/** Whether the character is attuned to this item, or to one copy of it. */
export function equipmentIsAttunedToItem(
  equipment: Pick<RetainedCharacterEquipment, "attunements">,
  item: CharacterItemAttunement,
): boolean {
  return (
    equipment.attunements?.some((attuned) =>
      sameItemAttunement(attuned, item),
    ) ?? false
  );
}

/** Whether this item instance's Unit requires Attunement that its owner lacks. */
export function itemInstanceLacksAttunement(input: {
  readonly unit: UnitRecord;
  readonly instanceId: Extract<
    CharacterItemAttunement,
    { readonly kind: "itemInstance" }
  >["instanceId"];
  readonly equipment: Pick<RetainedCharacterEquipment, "attunements">;
}): boolean {
  const { unit, instanceId, equipment } = input;
  return (
    unit.kind === "magic_item" &&
    "requiresAttunement" in unit &&
    unit.requiresAttunement &&
    !equipmentIsAttunedToItem(equipment, { kind: "itemInstance", instanceId })
  );
}

/**
 * Whether the item the loadout names in this slot is the attuned one. Two
 * copies of one weapon, one in each hand, share an item reference, and the
 * character is attuned to one of them: the main hand's.
 */
export function loadoutItemIsAttuned(
  equipment: Pick<RetainedCharacterEquipment, "attunements" | "loadout">,
  slot: Exclude<keyof CharacterBuildLoadout, "heldItem" | "wornItems">,
): boolean {
  const { loadout } = equipment;
  const itemId = Match.value(slot).pipe(
    Match.when("armor", () => loadout.armor),
    Match.when("shield", () => loadout.shield),
    Match.when("weapon", () => loadout.weapon?.itemId),
    Match.when("offHandWeapon", () =>
      loadout.offHandWeapon !== undefined &&
      loadout.weapon !== undefined &&
      sameEquipmentItemStock(
        loadout.offHandWeapon.itemId,
        loadout.weapon.itemId,
      )
        ? undefined
        : loadout.offHandWeapon?.itemId,
    ),
    Match.exhaustive,
  );
  return (
    itemId !== undefined &&
    equipmentIsAttunedToItem(equipment, { kind: "catalogItem", itemId })
  );
}

/**
 * Whether the attuned copy is among this owned item's spares: no hand holds a
 * copy, and this is the first owned item that names one. A `main:` and an
 * `off:` item of the same weapon are copies of each other.
 */
export function spareWeaponIsAttuned(
  equipment: Pick<
    RetainedCharacterEquipment,
    "attunements" | "loadout" | "owned"
  >,
  itemId: CharacterEquipmentItemId,
): boolean {
  const { weapon, offHandWeapon } = equipment.loadout;
  const [firstOwned] = ownedCopies(equipment.owned, itemId);
  return (
    firstOwned === itemId &&
    ![weapon?.itemId, offHandWeapon?.itemId].some(
      (held) => held !== undefined && sameEquipmentItemStock(held, itemId),
    ) &&
    equipmentIsAttunedToItem(equipment, { kind: "catalogItem", itemId })
  );
}

/**
 * What a template variant's magic is to a holder who lacks the Attunement it
 * requires; undefined when its magic works for them.
 */
export function unattunedTemplateMagic(
  { template, variant }: MagicTemplateVariantResolution,
  attuned: boolean,
): UnattunedTemplateMagic | undefined {
  return variant.magic.attunement.requiresAttunement && !attuned
    ? {
        kind: "unattunedTemplate",
        templateUnitId: template.id,
        variantId: variant.id,
      }
    : undefined;
}

/** The equipment once the character's Attunement to this item has ended. */
export function equipmentWithoutAttunement<
  Equipment extends RetainedCharacterEquipment,
>(equipment: Equipment, item: CharacterItemAttunement) {
  return equipmentWithAttunements(
    equipment,
    (equipment.attunements ?? []).filter(
      (attuned) => !sameItemAttunement(attuned, item),
    ),
  );
}

/** The equipment with these items attuned and no others. */
export function equipmentWithAttunements<
  Equipment extends RetainedCharacterEquipment,
>(
  equipment: Equipment,
  attuned: readonly CharacterItemAttunement[],
): Omit<Equipment, "attunements"> &
  Pick<RetainedCharacterEquipment, "attunements"> {
  const { attunements: _before, ...rest } = equipment;
  const attunements = nonEmptyReadonlyArray(attuned);
  return {
    ...rest,
    ...(attunements === undefined ? {} : { attunements }),
  };
}
