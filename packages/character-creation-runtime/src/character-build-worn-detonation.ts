// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.WORN_THROWN_DETONATION
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-thrown-detonation
import type { ThrownDetonation } from "@dnd/shared-algebras/thrown-detonation-algebra";
import {
  ABILITIES,
  DAMAGE_TYPES,
  DamageDieSizeSchema,
  DifficultyClass,
  movementFeet,
} from "@dnd/shared/types";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { Equal, Option, Schema } from "effect";

import type { UnitCatalog } from "./types.ts";

const PositiveCountSchema = Schema.Int.check(Schema.isGreaterThan(0));

const DetonationAreaSchema = Schema.Struct({
  kind: Schema.Literal("hole"),
  holeId: Schema.String,
  label: Schema.String,
  value: Schema.Struct({
    kind: Schema.Literal("area"),
    origin: Schema.Struct({ kind: Schema.Literal("point_within_range") }),
    shape: Schema.Struct({
      kind: Schema.Literal("sphere"),
      radiusFeet: PositiveCountSchema,
    }),
  }),
});

// A spell that detonates: a Sphere around a point, half damage on a successful
// save, and flammable objects in the same Sphere that burn.
const DetonatingSpellPhasesSchema = Schema.Tuple([
  Schema.Struct({
    kind: Schema.Literal("save_gate"),
    ability: Schema.Literals(ABILITIES),
    dc: Schema.Struct({ kind: Schema.Literal("caster_spell_save_dc") }),
    attachment: DetonationAreaSchema,
    onFail: Schema.Struct({
      kind: Schema.Literal("damage"),
      damageType: Schema.Literals(DAMAGE_TYPES),
      amount: Schema.Struct({
        kind: Schema.Literal("linear_per_level"),
        axis: Schema.Literal("slot"),
        base: Schema.Struct({
          dice: PositiveCountSchema,
          dieSize: DamageDieSizeSchema,
        }),
        perLevel: Schema.Struct({ dice: PositiveCountSchema }),
        startingAtLevel: PositiveCountSchema,
      }),
    }),
    onSuccess: Schema.Struct({ kind: Schema.Literal("half_damage") }),
  }),
  Schema.Struct({
    kind: Schema.Literal("direct"),
    attachment: DetonationAreaSchema,
    effects: Schema.Tuple([
      Schema.Struct({
        kind: Schema.Literal("ignite_objects"),
        filter: Schema.Struct({
          material: Schema.Literal("flammable"),
          targetRelation: Schema.Literal("not_worn_or_carried"),
        }),
      }),
    ]),
  }),
]).check(
  Schema.makeFilter(
    ([save, ignition]) => Equal.equals(save.attachment, ignition.attachment),
    { expected: "one area for the save and for what burns" },
  ),
);
const decodeDetonatingSpellPhases = Schema.decodeUnknownOption(
  DetonatingSpellPhasesSchema,
  { onExcessProperty: "error" },
);

/** The phases of a spell that detonates, undefined for any other Unit. */
function detonatingSpellPhases(
  spellId: string,
  unitLibrary: UnitCatalog,
): typeof DetonatingSpellPhasesSchema.Type | undefined {
  const spell = Option.getOrUndefined(unitLibrary.getUnit(spellId));
  if (
    spell?.kind !== "spell" ||
    !("mechanics" in spell) ||
    spell.mechanics.family !== "activation"
  )
    return undefined;
  return Option.getOrUndefined(
    decodeDetonatingSpellPhases(spell.mechanics.phases),
  );
}

/** A worn item's charges to throw, and what they do. */
export type WornThrownDetonationDefinition = {
  readonly cap: number;
  readonly detonation: ThrownDetonation;
};

/**
 * The charges of a worn item that detonate as a spell when they are thrown, or
 * undefined for any other Unit and for one whose spell doesn't detonate. The
 * area, its save and its damage are the spell record's own.
 */
export function wornThrownDetonationDefinition(
  unit: UnitRecord,
  unitLibrary: UnitCatalog,
): WornThrownDetonationDefinition | undefined {
  if (
    unit.kind !== "magic_item" ||
    !("mechanics" in unit) ||
    unit.mechanics.family !== "thrown_spell_detonation" ||
    unit.destruction.kind !== "none" ||
    unit.requiresAttunement
  )
    return undefined;
  const { pool, detonation, furtherCharges, throwRangeFeet } = unit.mechanics;
  const phases = detonatingSpellPhases(detonation.spellId, unitLibrary);
  if (phases === undefined) return undefined;
  const [save] = phases;
  const { damageType, amount } = save.onFail;
  if (detonation.castLevel < amount.startingAtLevel) return undefined;
  return {
    cap: pool.cap.uses,
    detonation: {
      throwRangeFeet: movementFeet(throwRangeFeet),
      radiusFeet: movementFeet(save.attachment.value.shape.radiusFeet),
      save: {
        ability: save.ability,
        dc: DifficultyClass.make(detonation.saveDc.dc),
      },
      damage: {
        damageType,
        dieSize: amount.base.dieSize,
        dice:
          amount.base.dice +
          amount.perLevel.dice *
            (detonation.castLevel - amount.startingAtLevel),
        dicePerFurtherCharge: furtherCharges.diceEach,
        maximumDice: furtherCharges.maximumDice,
      },
    },
  };
}
