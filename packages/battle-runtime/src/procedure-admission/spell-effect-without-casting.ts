// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.OWNED_CONSUMABLE_EFFECTS
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.owned-consumable-effects
//
// The spell effects an item gives without a casting. The spell gives only its
// effect: the item sets how long it lasts, and no one concentrates on it.
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type {
  ConsumableMagicItemMechanics,
  SpellRecord,
} from "@dnd/surface/surface/types";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog-core";
import { Option, Schema } from "effect";

import {
  BATTLE_D20_ROLL_MODIFIER_DIE_SIZES,
  BATTLE_D20_ROLL_MODIFIER_KINDS,
} from "../battle-reducer/domain-constants.ts";
import { compositeTargetBuffWithAftermathProfile } from "../battle-reducer/spell-procedure-profiles/composite-target-buff.ts";
import {
  creatureSizeChangeProfile,
  creatureSizeDecreaseProfile,
} from "../battle-reducer/spell-procedure-profiles/creature-size-change.ts";
import type { HeldConsumableTimedEffect } from "../held-consumable.ts";
import { spellAdmissionIdentity } from "../procedure-execution/spell-combining-key.ts";
import { projectSpellDefinitionRuleFacts } from "./spell-definition-rule-facts.ts";

/** An item's grant of a spell's effect. */
export type SpellEffectGrant = Extract<
  Extract<
    ConsumableMagicItemMechanics,
    { readonly family: "consumable_effects" }
  >["effects"][number],
  { readonly kind: "effect_of_spell" }
>;

type SpellEffects = ReadonlyNonEmptyArray<HeldConsumableTimedEffect>;

/** A bonus or penalty in dice on the target's own rolls. */
const SpellRollModifierOperationsSchema = Schema.Tuple([
  Schema.Struct({
    trigger: Schema.Struct({ kind: Schema.Literal("passive") }),
    effect: Schema.Struct({
      kind: Schema.Literal("modify_roll_numeric"),
      on: Schema.NonEmptyArray(Schema.Literals(BATTLE_D20_ROLL_MODIFIER_KINDS)),
      delta: Schema.Struct({
        kind: Schema.Literal("fixed_dice"),
        dice: Schema.Int,
        dieSize: Schema.Literals(BATTLE_D20_ROLL_MODIFIER_DIE_SIZES),
        sign: Schema.Literals(["+", "-"]),
      }),
    }),
  }),
]);
const decodeSpellRollModifierOperations = Schema.decodeUnknownOption(
  SpellRollModifierOperationsSchema,
  { onExcessProperty: "error" },
);

function rollModifierEffects(spell: SpellRecord): Option.Option<SpellEffects> {
  if (spell.mechanics.family !== "ongoing_effect") return Option.none();
  return decodeSpellRollModifierOperations(spell.mechanics.operations).pipe(
    Option.map(([{ effect }]) => [
      {
        kind: "d20RollModifier",
        spellCombiningKey: spellAdmissionIdentity(spell).spellCombiningKey,
        on: effect.on,
        delta: {
          dice: effect.delta.dice,
          dieSize: effect.delta.dieSize,
          sign: effect.delta.sign,
        },
      },
    ]),
  );
}

function spellMechanicsSource({ mechanics }: SpellRecord) {
  return {
    mechanics,
    spellDefinitionRuleFacts: projectSpellDefinitionRuleFacts(mechanics),
  };
}

/** The size change a spell's mode makes, for a spell whose caster picks one. */
function sizeChangeEffects(
  spell: SpellRecord,
  modeId: string,
): Option.Option<SpellEffects> {
  if (spell.mechanics.family !== "activation") return Option.none();
  const directions = spell.mechanics.phases.flatMap((phase) =>
    phase.kind === "save_gate" && phase.onFail.kind === "choose_effect_mode"
      ? phase.onFail.options
          .filter(({ id }) => id === modeId)
          .flatMap(({ effects }) =>
            effects.flatMap((effect) =>
              effect.kind === "modify_size_category" ? [effect.direction] : [],
            ),
          )
      : [],
  );
  const [direction] = directions;
  if (direction === undefined || directions.length > 1) return Option.none();
  const profile =
    direction === "increase"
      ? creatureSizeChangeProfile
      : creatureSizeDecreaseProfile;
  return profile.admitMechanics(spellMechanicsSource(spell)).tag === "supported"
    ? Option.some([{ kind: "creatureSizeChange", direction }])
    : Option.none();
}

/** Everything a buff of several parts does, except what it does as it ends. */
function compositeBuffEffectsWithoutAftermath(
  spell: SpellRecord,
): Option.Option<SpellEffects> {
  const inspection = compositeTargetBuffWithAftermathProfile.admitMechanics(
    spellMechanicsSource(spell),
  );
  if (inspection.tag !== "supported") return Option.none();
  const {
    speedRatio,
    armorClassBonus,
    savingThrowAdvantage,
    actionRestriction,
  } = inspection.admitted.facts;
  const { spellCombiningKey } = spellAdmissionIdentity(spell);
  return Option.some([
    {
      kind: "speedRatio",
      spellCombiningKey,
      numerator: speedRatio.numerator,
      denominator: speedRatio.denominator,
    },
    { kind: "armorClassBonus", spellCombiningKey, bonus: armorClassBonus },
    { kind: "savingThrowAdvantage", ability: savingThrowAdvantage.ability },
    {
      kind: "additionalAction",
      spellCombiningKey,
      restriction: actionRestriction,
    },
  ]);
}

/**
 * What the grant gives, or none when Battle can't give it without a casting. A
 * spell whose caster picks a mode needs one, a spell that does something as it
 * ends needs the item to leave that out, and other spells take neither. The
 * effects keep the spell's combining key, so the item and a casting of the same
 * spell don't add up (ASSUMPTIONS A123).
 */
export function spellEffectsWithoutCasting(
  { spellId, modeId, aftermath }: SpellEffectGrant,
  unitCatalog: Pick<UnitCatalog, "getUnit">,
): Option.Option<SpellEffects> {
  return unitCatalog.getUnit(spellId).pipe(
    Option.flatMap((unit) => {
      if (unit.kind !== "spell") return Option.none();
      if (modeId !== undefined)
        return aftermath === undefined
          ? sizeChangeEffects(unit, modeId)
          : Option.none();
      return aftermath === undefined
        ? rollModifierEffects(unit)
        : compositeBuffEffectsWithoutAftermath(unit);
    }),
  );
}
