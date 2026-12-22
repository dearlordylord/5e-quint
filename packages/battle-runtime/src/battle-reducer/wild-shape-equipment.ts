// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.WILD_SHAPE_FORM_LIFECYCLE
import {
  HELD_WEAPON_LOADOUT_SLOTS,
  type CharacterBattleLoadoutRef,
  type HeldWeaponLoadoutSlot,
} from "../character-creature-execution-facts.ts";
import type {
  BattleState,
  CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import {
  characterEffectiveLoadoutFromOrigin,
  heldItemBattleObjectId,
  loadoutWeaponIsStowed,
} from "./character-effective-loadout.ts";
import {
  battleObjectIsOnGround,
  ownedWeaponObjectIds,
} from "./object-custody-queries.ts";
import type { BattleObjectId } from "../identity.ts";
import { wornItemSetsAbilityScore } from "@dnd/shared-algebras/worn-item-algebra";
import {
  type ActiveWildShapeEquipmentDisposition,
  type ResolvedWildShapeEquipmentDisposition,
  type WildShapeEffectiveLoadoutWornKind,
  type WildShapeEquipmentDispositionChoice,
  type WildShapeFormLimbObjectHandlingWitness,
  type WildShapeLoadoutObjectRef,
  type WildShapeEquipmentObjectRef,
  type WildShapeWornLoadoutObjectRef,
} from "../procedure-execution/wild-shape-equipment.ts";
export {
  WILD_SHAPE_ARMOR_CLASS_WORN_KINDS,
  WILD_SHAPE_EFFECTIVE_LOADOUT_WORN_KINDS,
  WILD_SHAPE_EQUIPMENT_DISPOSITIONS,
  WILD_SHAPE_FORM_LIMB_OBJECT_HANDLING_WITNESSES,
  type ActiveWildShapeEquipmentDisposition,
  type ResolvedWildShapeEquipmentDisposition,
  type WildShapeArmorClassWornKind,
  type WildShapeEffectiveLoadoutWornKind,
  type WildShapeEquipmentDisposition,
  type WildShapeEquipmentDispositionChoice,
  type WildShapeFormLimbObjectHandlingWitness,
  type WildShapeLoadoutObjectRef,
  type WildShapeEquipmentObjectRef,
  type WildShapeWearPracticalityWitness,
  type WildShapeWornLoadoutObjectRef,
} from "../procedure-execution/wild-shape-equipment.ts";

export type WildShapeEquipmentDispositionFillValue = {
  readonly formLimbs: WildShapeFormLimbObjectHandlingWitness;
  readonly choices: readonly WildShapeEquipmentDispositionChoice[];
};

export function wildShapeLoadoutObjectRefs(
  loadout: CharacterBattleLoadoutRef,
): readonly WildShapeLoadoutObjectRef[] {
  return [
    ...(loadout.armor === undefined
      ? []
      : [
          {
            kind: "armor" as const,
            objectId: loadout.armor.itemId,
          },
        ]),
    ...(loadout.shield === undefined
      ? []
      : [
          {
            kind: "shield" as const,
            objectId: loadout.shield.itemId,
          },
        ]),
    ...(loadout.weapon === undefined
      ? []
      : [
          {
            kind: "mainWeapon" as const,
            objectId: loadout.weapon.itemId,
          },
        ]),
    ...(loadout.offHandWeapon === undefined
      ? []
      : [
          {
            kind: "offHandWeapon" as const,
            objectId: loadout.offHandWeapon.itemId,
          },
        ]),
  ];
}

/** The effective loadout, worn magic items and carried weapons that still accompany this character. */
export function wildShapeEquipmentObjectRefs(
  state: BattleState,
  actor: CharacterBattleCreatureState,
): readonly WildShapeEquipmentObjectRef[] {
  const selected = wildShapeLoadoutObjectRefs(actor.origin.selectedLoadout);
  const carried = characterEffectiveLoadoutFromOrigin(
    state,
    actor.combatantId,
    actor.origin,
  );
  return [
    ...wildShapeLoadoutObjectRefs(carried),
    ...[
      ...(carried.heldItem === undefined ? [] : [carried.heldItem]),
      ...(carried.wornItems ?? []),
    ].map(({ instanceId }) => ({
      kind: "ownedItem" as const,
      objectId: heldItemBattleObjectId(
        actor.origin.execution.scopeRef,
        instanceId,
      ),
    })),
    ...ownedWeaponObjectIds(actor).flatMap((objectId) =>
      battleObjectIsOnGround(state, actor.combatantId, objectId) ||
      (selected.some((item) => item.objectId === objectId) &&
        !loadoutWeaponIsStowed(state, actor.combatantId, objectId))
        ? []
        : [{ kind: "carriedWeapon" as const, objectId }],
    ),
  ];
}

/**
 * The worn magic items that can't fall when the character assumes a form: an
 * item that sets an ability score merges with the form or stays worn. The
 * character's attack bonuses, spell save DCs and Hit Point maximum were worked
 * out with it when the battle began (ASSUMPTIONS.md A117).
 */
export function wildShapeEquipmentThatCannotFall(
  actor: CharacterBattleCreatureState,
  candidates: readonly WildShapeEquipmentObjectRef[],
): readonly WildShapeEquipmentObjectRef[] {
  const { execution, selectedLoadout } = actor.origin;
  const kept = (selectedLoadout.wornItems ?? [])
    .filter(wornItemSetsAbilityScore)
    .map(({ instanceId }) =>
      heldItemBattleObjectId(execution.scopeRef, instanceId),
    );
  return candidates.filter(({ objectId }) => kept.includes(objectId));
}

export type WildShapeEquipmentDispositionValidation =
  | {
      readonly tag: "valid";
      readonly dispositions: readonly ResolvedWildShapeEquipmentDisposition[];
    }
  | { readonly tag: "invalid"; readonly message: string };

export function validateWildShapeEquipmentDispositionFill(input: {
  readonly candidates: readonly WildShapeEquipmentObjectRef[];
  readonly cannotFall?: readonly WildShapeEquipmentObjectRef[];
  readonly value: WildShapeEquipmentDispositionFillValue;
}): WildShapeEquipmentDispositionValidation {
  const choicesByKey = new Map<string, WildShapeEquipmentDispositionChoice>();

  for (const choice of input.value.choices) {
    const key = wildShapeEquipmentObjectKey(choice.item);
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (
      !input.candidates.some((candidate) =>
        sameEquipmentObject(candidate, choice.item),
      )
    ) {
      return {
        tag: "invalid",
        message:
          "Druid Wild Shape equipment disposition includes an item outside the character's carried equipment.",
      };
    }
    /* v8 ignore stop -- @preserve */
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (choicesByKey.has(key)) {
      return {
        tag: "invalid",
        message:
          "Druid Wild Shape equipment disposition includes duplicate item choices.",
      };
    }
    /* v8 ignore stop -- @preserve */
    choicesByKey.set(key, choice);
  }

  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (choicesByKey.size !== input.candidates.length) {
    return {
      tag: "invalid",
      message:
        "Druid Wild Shape equipment disposition must choose a disposition for every carried equipment item.",
    };
  }
  /* v8 ignore stop -- @preserve */

  const dispositions: ResolvedWildShapeEquipmentDisposition[] = [];
  for (const candidate of input.candidates) {
    const choice = choicesByKey.get(wildShapeEquipmentObjectKey(candidate));
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (choice === undefined) {
      return {
        tag: "invalid",
        message:
          "Druid Wild Shape equipment disposition must choose a disposition for every carried equipment item.",
      };
    }
    /* v8 ignore stop -- @preserve */
    const disposition = resolvedDispositionForChoice(choice);
    dispositions.push(disposition);
  }

  return dispositions.some((disposition) =>
    wildShapeDispositionDropsAnyOf(disposition, input.cannotFall ?? []),
  )
    ? {
        tag: "invalid",
        message:
          "Druid Wild Shape can't drop a worn item that sets an ability score: it must merge with the form or be worn.",
      }
    : { tag: "valid", dispositions };
}

function wildShapeDispositionDropsAnyOf(
  disposition: ResolvedWildShapeEquipmentDisposition,
  items: readonly WildShapeEquipmentObjectRef[],
): boolean {
  return (
    disposition.disposition === "falls" &&
    items.some((item) => sameEquipmentObject(item, disposition.item))
  );
}

function resolvedDispositionForChoice(
  choice: WildShapeEquipmentDispositionChoice,
): ResolvedWildShapeEquipmentDisposition {
  if (choice.disposition === "worn") {
    if (choice.practicality.kind === "notPracticalToWear") {
      if (choice.practicality.fallback.disposition === "falls") {
        return resolvedFallenEquipmentDisposition(
          choice.item,
          choice.practicality.fallback.fallInActorSpace,
        );
      }
      return resolvedEquipmentDisposition(choice.item, "merges");
    }
    return resolvedEquipmentDisposition(choice.item, "worn");
  }
  if (choice.disposition === "falls") {
    return resolvedFallenEquipmentDisposition(
      choice.item,
      choice.fallInActorSpace,
    );
  }
  return resolvedEquipmentDisposition(choice.item, "merges");
}

function resolvedEquipmentDisposition(
  item: WildShapeEquipmentObjectRef,
  disposition: Exclude<
    ResolvedWildShapeEquipmentDisposition["disposition"],
    "falls"
  >,
): ResolvedWildShapeEquipmentDisposition {
  return {
    item,
    disposition,
  };
}

function resolvedFallenEquipmentDisposition(
  item: WildShapeEquipmentObjectRef,
  fallInActorSpace: Extract<
    ResolvedWildShapeEquipmentDisposition,
    { readonly disposition: "falls" }
  >["fallInActorSpace"],
): ResolvedWildShapeEquipmentDisposition {
  return {
    item,
    disposition: "falls",
    fallInActorSpace,
  };
}

export function wildShapeActiveEquipmentDispositions(
  dispositions: readonly ResolvedWildShapeEquipmentDisposition[],
): readonly ActiveWildShapeEquipmentDisposition[] {
  return dispositions.flatMap(
    (disposition): readonly ActiveWildShapeEquipmentDisposition[] =>
      disposition.disposition === "falls" ? [] : [disposition],
  );
}

export function wildShapeEquipmentDispositionWearsKind(
  dispositions: readonly ActiveWildShapeEquipmentDisposition[],
  kind: WildShapeEffectiveLoadoutWornKind,
): boolean {
  return dispositions.some(
    (disposition) =>
      disposition.disposition === "worn" && disposition.item.kind === kind,
  );
}

export function wildShapeEquipmentDispositionWearsObject(
  dispositions: readonly ActiveWildShapeEquipmentDisposition[],
  item: WildShapeEquipmentObjectRef,
): boolean {
  return dispositions.some(
    (disposition) =>
      disposition.disposition === "worn" &&
      sameEquipmentObject(disposition.item, item),
  );
}

export function wildShapeCanUseWornLoadoutObject(input: {
  readonly loadout: CharacterBattleLoadoutRef;
  readonly formLimbs: WildShapeFormLimbObjectHandlingWitness;
  readonly equipmentDisposition: readonly ActiveWildShapeEquipmentDisposition[];
  readonly objectKind: WildShapeEffectiveLoadoutWornKind;
  readonly objectId: BattleObjectId;
}): boolean {
  return wildShapeWornLoadoutObjectForUse(input) !== undefined;
}

export function loadoutHasUsableHeldWeaponItem(input: {
  readonly loadout: CharacterBattleLoadoutRef;
  readonly activeWildShape: {
    readonly formLimbs: WildShapeFormLimbObjectHandlingWitness;
    readonly equipmentDisposition: readonly ActiveWildShapeEquipmentDisposition[];
  } | null;
  readonly itemId: BattleObjectId;
}): boolean {
  return HELD_WEAPON_LOADOUT_SLOTS.some((objectKind) =>
    loadoutHeldWeaponSlotIsUsable({
      ...input,
      objectKind,
    }),
  );
}

export function loadoutHeldWeaponSlotIsUsable(input: {
  readonly loadout: CharacterBattleLoadoutRef;
  readonly activeWildShape: {
    readonly formLimbs: WildShapeFormLimbObjectHandlingWitness;
    readonly equipmentDisposition: readonly ActiveWildShapeEquipmentDisposition[];
  } | null;
  readonly objectKind: HeldWeaponLoadoutSlot;
  readonly itemId: BattleObjectId;
}): boolean {
  const slotContainsItem = wildShapeLoadoutObjectRefs(input.loadout).some(
    (candidate) =>
      candidate.kind === input.objectKind &&
      candidate.objectId === input.itemId,
  );
  return (
    slotContainsItem &&
    (input.activeWildShape === null ||
      wildShapeCanUseWornLoadoutObject({
        loadout: input.loadout,
        formLimbs: input.activeWildShape.formLimbs,
        equipmentDisposition: input.activeWildShape.equipmentDisposition,
        objectKind: input.objectKind,
        objectId: input.itemId,
      }))
  );
}

export function wildShapeWornLoadoutObjectForUse(input: {
  readonly loadout: CharacterBattleLoadoutRef;
  readonly formLimbs: WildShapeFormLimbObjectHandlingWitness;
  readonly equipmentDisposition: readonly ActiveWildShapeEquipmentDisposition[];
  readonly objectKind: WildShapeEffectiveLoadoutWornKind;
  readonly objectId: BattleObjectId;
}): WildShapeWornLoadoutObjectRef | undefined {
  if (!wildShapeFormLimbsCanHandleObjects(input.formLimbs)) {
    return undefined;
  }
  const item = wildShapeLoadoutObjectRefs(input.loadout).find(
    (candidate): candidate is WildShapeWornLoadoutObjectRef =>
      candidate.kind === input.objectKind &&
      candidate.objectId === input.objectId,
  );
  return item !== undefined &&
    wildShapeEquipmentDispositionWearsObject(input.equipmentDisposition, item)
    ? item
    : undefined;
}

export function wildShapeFormLimbsCanHandleObjects(
  witness: WildShapeFormLimbObjectHandlingWitness,
): boolean {
  return witness.kind === "canHandleObjects";
}

function sameEquipmentObject(
  left: WildShapeEquipmentObjectRef,
  right: WildShapeEquipmentObjectRef,
): boolean {
  return left.kind === right.kind && left.objectId === right.objectId;
}

function wildShapeEquipmentObjectKey(
  item: WildShapeEquipmentObjectRef,
): string {
  return `${item.kind}:${item.objectId}`;
}
