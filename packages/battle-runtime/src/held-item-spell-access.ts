// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.HELD_CHARGE_SPELLCASTING
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.held-charge-spellcasting

// The spells a held item lets its holder cast for its charges (SRD 5.2.1
// magic-items.md, "Spells Cast from Items").
import {
  difficultyClass,
  movementFeet,
  resourceCount,
  spellSlotLevel,
  type ResourceCount,
  type SpellSlotLevel,
} from "@dnd/shared/types";
import {
  itemChargeSpellCastingCost,
  type ItemChargeSpellCasting,
  type SpellcastingChargePoolMagicItemMechanicsSchema,
} from "@dnd/surface/surface/schema";
import type { SpellRecord, UnitRecord } from "@dnd/surface/surface/types";

import { admitRegisteredSpellProcedureMechanics } from "./battle-reducer/spell-procedure-profiles/admission-registry.ts";
import type { HeldItemChargePoolInit } from "./held-item-charge-pool.ts";
import { projectSpellDefinitionRuleFacts } from "./procedure-admission/spell-definition-rule-facts.ts";
import type {
  CharacterSpellCastingSource,
  SpellDefinitionRuleFacts,
} from "./procedure-execution/spell-rule-facts.ts";
import { canonicalStructuralKey } from "@dnd/shared/structural-value";

/** The item in hand, and the record of each spell its charges cast. */
export type CharacterBattleHeldItemSpellAccessInit = {
  readonly source: {
    readonly tag: "heldItem";
    readonly sourceUnit: {
      readonly id: UnitRecord["id"];
      readonly mechanics: typeof SpellcastingChargePoolMagicItemMechanicsSchema.Type;
    };
  };
  /**
   * The highest of the holder's own spellcasting ability modifiers, which
   * spells cast from an item use, or +0 when the holder has no spellcasting
   * ability (ASSUMPTIONS A156).
   */
  readonly spellcastingAbilityModifier: number;
  readonly spells: readonly SpellRecord[];
};

/** One level a held item casts its spell at, and what that costs. */
export type HeldItemCastOption = {
  readonly castLevel: SpellSlotLevel;
  readonly chargeCost: ResourceCount;
};

export type HeldItemSpellAccessEntry = {
  readonly spell: SpellRecord;
  readonly preparation: "alwaysPrepared";
  readonly itemCasting: ItemChargeSpellCasting;
};

export function heldItemSpellAccessEntries({
  source,
  spells,
}: CharacterBattleHeldItemSpellAccessInit): readonly HeldItemSpellAccessEntry[] {
  return source.sourceUnit.mechanics.castings.flatMap((itemCasting) =>
    spells
      .filter(({ id }) => id === itemCasting.spellId)
      .map((spell) => ({
        spell,
        preparation: "alwaysPrepared" as const,
        itemCasting,
      })),
  );
}

export function heldItemCastOptions(
  casting: ItemChargeSpellCasting,
): readonly HeldItemCastOption[] {
  const { minimum, maximum } = casting.castLevels;
  return Array.from({ length: maximum - minimum + 1 }, (_, higherLevels) => {
    const castLevel = spellSlotLevel(minimum + higherLevels);
    return {
      castLevel,
      chargeCost: resourceCount(itemChargeSpellCastingCost(casting, castLevel)),
    };
  });
}

/** What the item prints for its spell instead of the caster's or spell's own. */
export function heldItemPrintedCastingFacts({
  saveDc,
  areaOverride,
  allowedOptions,
}: ItemChargeSpellCasting): Pick<
  Extract<CharacterSpellCastingSource, { readonly tag: "spellAccess" }>,
  "printedSaveDc" | "printedConeLengthFeet" | "printedOptions"
> {
  return {
    ...(saveDc === undefined
      ? {}
      : { printedSaveDc: difficultyClass(saveDc.dc) }),
    ...(areaOverride === undefined
      ? {}
      : { printedConeLengthFeet: movementFeet(areaOverride.lengthFeet) }),
    ...(allowedOptions === undefined ? {} : { printedOptions: allowedOptions }),
  };
}

/**
 * A spell cast from an item needs none of its components, so nothing that
 * watches for them notices the casting.
 */
export function withoutSpellComponents(
  facts: SpellDefinitionRuleFacts,
): SpellDefinitionRuleFacts {
  return {
    ...facts,
    components: {
      verbal: false,
      somatic: false,
      hasMaterial: false,
      hasPricedOrConsumedMaterial: false,
    },
  };
}

/** Why these spells aren't the ones the item in hand casts, or null. */
export function heldItemSpellAccessInitIssue(
  pool: HeldItemChargePoolInit | undefined,
  accesses: readonly CharacterBattleHeldItemSpellAccessInit[],
): string | null {
  const casts = poolThatCastsSpells(pool);
  if (accesses.length !== (casts === undefined ? 0 : 1))
    return "A held item that casts spells needs exactly one Spell Access, and no other item has one.";
  const [access] = accesses;
  if (casts === undefined || access === undefined) return null;
  const { sourceUnit } = access.source;
  if (
    sourceUnit.id !== casts.definitionId ||
    canonicalStructuralKey(sourceUnit.mechanics) !==
      canonicalStructuralKey(casts.mechanics)
  )
    return "Held item Spell Access must come from the item in hand.";
  return heldItemSpellsIssue(casts.mechanics.castings, access.spells);
}

function poolThatCastsSpells(pool: HeldItemChargePoolInit | undefined) {
  if (pool === undefined || !("castings" in pool.mechanics)) return undefined;
  const { definitionId, mechanics } = pool;
  return { definitionId, mechanics };
}

function heldItemSpellsIssue(
  castings: readonly ItemChargeSpellCasting[],
  spells: readonly SpellRecord[],
): string | null {
  if (
    spells.length !== castings.length ||
    !castings.every(({ spellId }) => spells.some(({ id }) => id === spellId))
  )
    return "Held item Spell Access must contain exactly the spells its item casts.";
  const everyCasting = (
    fits: (casting: ItemChargeSpellCasting, spell: SpellRecord) => boolean,
  ) =>
    castings.every((casting) =>
      spells.some(
        (spell) => spell.id === casting.spellId && fits(casting, spell),
      ),
    );
  if (
    !everyCasting(
      ({ castLevels }, { mechanics }) => mechanics.level <= castLevels.minimum,
    )
  )
    return "A held item can't cast a spell below the spell's own level.";
  if (
    !everyCasting(
      ({ saveDc }, spell) =>
        saveDc === undefined || battleKeepsPrintedSaveDc(spell),
    )
  )
    return "Battle doesn't support a save DC that an item prints for this spell.";
  return everyCasting(spellHasWhatItemChanges)
    ? null
    : "A held item can only change the Cone or the options that its spell has.";
}

/**
 * Whether Battle uses the DC an item prints for every save of this spell. The
 * first save of a casting has it, and a save-gated condition keeps it for the
 * saves that follow. Other procedures store the caster's own DC for later saves.
 * A spell that Battle doesn't cast asks for no save.
 */
function battleKeepsPrintedSaveDc({ mechanics }: SpellRecord): boolean {
  const admission = admitRegisteredSpellProcedureMechanics({
    mechanics,
    spellDefinitionRuleFacts: projectSpellDefinitionRuleFacts(mechanics),
  });
  if (admission.tag !== "admitted") return true;
  const repeatsItsSave =
    mechanics.family === "activation" &&
    mechanics.phases.some(
      (phase) => phase.kind === "save_gate" && phase.repeatSaves !== undefined,
    );
  return admission.procedures.every(
    ({ procedure }) =>
      procedure === "saveGatedCondition" ||
      procedure === "saveGatedShapeShift" ||
      ((procedure === "saveGatedDamage" ||
        procedure === "compelledNextTurnBehavior") &&
        !repeatsItsSave),
  );
}

function spellHasWhatItemChanges(
  { areaOverride, allowedOptions }: ItemChargeSpellCasting,
  { mechanics }: SpellRecord,
): boolean {
  const saveGates =
    mechanics.family === "activation"
      ? mechanics.phases.filter((phase) => phase.kind === "save_gate")
      : [];
  return (
    (areaOverride === undefined ||
      saveGates.some(
        ({ attachment }) =>
          attachment.kind === "area" &&
          attachment.origin.kind === "self" &&
          attachment.shape.kind === "cone",
      )) &&
    (allowedOptions === undefined ||
      saveGates.some(
        ({ onFail }) => onFail.kind === "compelled_target_next_turn",
      ))
  );
}
