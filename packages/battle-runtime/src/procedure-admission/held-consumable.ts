// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.OWNED_CONSUMABLE_HEALING BATTLE.ITEM.OWNED_CONSUMABLE_EFFECTS BATTLE.ITEM.OWNED_CONSUMABLE_RESTORATION BATTLE.ITEM.OWNED_CONSUMABLE_POISON
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.owned-consumable-healing magic-item.owned-consumable-effects magic-item.owned-consumable-restoration magic-item.owned-consumable-poison
import {
  elapsedTimeTicksFromTimeSpanDuration,
  parsePositiveElapsedTimeTicks,
} from "@dnd/shared-algebras/elapsed-time-algebra";
import {
  DAMAGE_TYPES,
  difficultyClass,
  movementFeet,
  type DamageType,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type { ConsumableMagicItemMechanics } from "@dnd/surface/surface/types";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog-core";
import { Array as EffectArray, Match, Option, Result, Schema } from "effect";

import {
  BATTLE_D20_ROLL_MODIFIER_DIE_SIZES,
  BATTLE_D20_ROLL_MODIFIER_KINDS,
} from "../battle-reducer/domain-constants.ts";
import type {
  HeldConsumableInit,
  HeldConsumableOutcome,
  HeldConsumableTimedEffect,
} from "../held-consumable.ts";
import { spellAdmissionIdentity } from "../procedure-execution/spell-combining-key.ts";

type ConsumableEffectsMechanics = Extract<
  ConsumableMagicItemMechanics,
  { readonly family: "consumable_effects" }
>;
type ConsumableRestorationMechanics = Extract<
  ConsumableMagicItemMechanics,
  { readonly family: "consumable_restoration" }
>;
type ConsumablePoisonMechanics = Extract<
  ConsumableMagicItemMechanics,
  { readonly family: "consumable_poison" }
>;
type ConsumableEffect = ConsumableEffectsMechanics["effects"][number];

/** An owned item that is used up, and the choice the GM made for this copy. */
export type HeldConsumableSource = {
  readonly definitionId: HeldConsumableInit["definitionId"];
  readonly mechanics: ConsumableMagicItemMechanics;
  /** The copy's damage type, for an item that leaves one to the GM. */
  readonly damageType?: DamageType | undefined;
};

export type HeldConsumableAdmissionIssue =
  | { readonly tag: "copyDamageTypeUnsettled" }
  | { readonly tag: "durationUnsupported" }
  | { readonly tag: "earlyEndUnsupported" }
  | { readonly tag: "spellEffectUnsupported"; readonly spellId: string };

export function heldConsumableAdmissionIssueMessage(
  issue: HeldConsumableAdmissionIssue,
): string {
  return Match.value(issue).pipe(
    Match.when(
      { tag: "copyDamageTypeUnsettled" },
      () => "this copy needs one of its damage types",
    ),
    Match.when(
      { tag: "durationUnsupported" },
      () => "its duration is not a whole number of rounds",
    ),
    Match.when(
      { tag: "earlyEndUnsupported" },
      () => "only the Invisible condition can end with its target's action",
    ),
    Match.when(
      { tag: "spellEffectUnsupported" },
      ({ spellId }) =>
        `Battle cannot give the effect of the spell ${spellId} without a casting`,
    ),
    Match.exhaustive,
  );
}

/**
 * The spell effects an item can give without a casting: a bonus or penalty in
 * dice on the target's own rolls, lasting for as long as the spell does.
 */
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

type TimedEffects = ReadonlyNonEmptyArray<HeldConsumableTimedEffect>;

// The spell gives only its effect: the item sets how long it lasts, and no one
// concentrates on it. The spell's combining key comes along, so the item and a
// casting of the same spell don't add up (ASSUMPTIONS A123).
function effectOfSpell(
  spellId: string,
  unitCatalog: Pick<UnitCatalog, "getUnit">,
): Result.Result<TimedEffects, HeldConsumableAdmissionIssue> {
  return Result.fromOption(
    unitCatalog.getUnit(spellId).pipe(
      Option.flatMap((unit) =>
        unit.kind === "spell" && unit.mechanics.family === "ongoing_effect"
          ? decodeSpellRollModifierOperations(unit.mechanics.operations).pipe(
              Option.map(
                ([{ effect }]): TimedEffects => [
                  {
                    kind: "d20RollModifier",
                    spellCombiningKey:
                      spellAdmissionIdentity(unit).spellCombiningKey,
                    on: effect.on,
                    delta: {
                      dice: effect.delta.dice,
                      dieSize: effect.delta.dieSize,
                      sign: effect.delta.sign,
                    },
                  },
                ],
              ),
            )
          : Option.none(),
      ),
    ),
    () => ({ tag: "spellEffectUnsupported" as const, spellId }),
  );
}

function resistances(
  { damageType }: Extract<ConsumableEffect, { kind: "grant_resistance" }>,
  copyDamageType: DamageType | undefined,
): Result.Result<TimedEffects, HeldConsumableAdmissionIssue> {
  const resistance = (type: DamageType): HeldConsumableTimedEffect => ({
    kind: "damageResistance",
    damageType: type,
  });
  if (damageType.kind === "all_damage_types")
    return Result.succeed(EffectArray.map(DAMAGE_TYPES, resistance));
  return copyDamageType !== undefined &&
    damageType.value.options.some((option) => option === copyDamageType)
    ? Result.succeed([resistance(copyDamageType)])
    : Result.fail({ tag: "copyDamageTypeUnsettled" });
}

function timedEffects(
  effect: ConsumableEffect,
  { damageType }: HeldConsumableSource,
  unitCatalog: Pick<UnitCatalog, "getUnit">,
): Result.Result<TimedEffects, HeldConsumableAdmissionIssue> {
  return Match.value(effect).pipe(
    Match.when({ kind: "grant_resistance" }, (grant) =>
      resistances(grant, damageType),
    ),
    Match.when({ kind: "grant_temp_hp" }, ({ amount }) =>
      Result.succeed<TimedEffects>([
        { kind: "temporaryHitPoints", amount: amount.expr.flat },
      ]),
    ),
    Match.when({ kind: "effect_of_spell" }, ({ spellId }) =>
      effectOfSpell(spellId, unitCatalog),
    ),
    Match.when({ kind: "apply_condition" }, () =>
      Result.succeed<TimedEffects>([{ kind: "invisibleUntilTargetAction" }]),
    ),
    Match.when({ kind: "grant_speed" }, ({ speedKind }) =>
      Result.succeed<TimedEffects>([{ kind: "speedEqualToSpeed", speedKind }]),
    ),
    Match.when({ kind: "modify_roll_advantage" }, () =>
      Result.succeed<TimedEffects>([{ kind: "climbingCheckAdvantage" }]),
    ),
    Match.when({ kind: "set_ability_score" }, ({ ability, value }) =>
      Result.succeed<TimedEffects>([
        { kind: "abilityScoreFloor", ability, score: value },
      ]),
    ),
    Match.exhaustive,
  );
}

// An early end closes the whole duration, so it must be there exactly when
// every effect is one that ends with its target's action.
function earlyEndIsSupported({
  duration,
  effects,
}: ConsumableEffectsMechanics): boolean {
  return effects.every(
    ({ kind }) =>
      (kind === "apply_condition") === (duration.earlyEnd !== undefined),
  );
}

function admittedDurationTicks({
  value,
}: Pick<ConsumableEffectsMechanics["duration"], "value">) {
  return elapsedTimeTicksFromTimeSpanDuration(value).pipe(
    Result.flatMap(parsePositiveElapsedTimeTicks),
    Result.mapError(() => ({ tag: "durationUnsupported" as const })),
  );
}

function timedOutcome(
  mechanics: ConsumableEffectsMechanics,
  source: HeldConsumableSource,
  unitCatalog: Pick<UnitCatalog, "getUnit">,
): Result.Result<HeldConsumableOutcome, HeldConsumableAdmissionIssue> {
  if (!earlyEndIsSupported(mechanics))
    return Result.fail({ tag: "earlyEndUnsupported" });
  const durationTicks = admittedDurationTicks(mechanics.duration);
  if (Result.isFailure(durationTicks))
    return Result.fail(durationTicks.failure);
  return Result.map(
    Result.all(
      EffectArray.map(mechanics.effects, (effect) =>
        timedEffects(effect, source, unitCatalog),
      ),
    ),
    (effects) => ({
      kind: "timedEffects" as const,
      durationTicks: durationTicks.success,
      effects: EffectArray.flatten(effects),
    }),
  );
}

/**
 * What the item ends on whoever takes it. The rest happens outside a battle and
 * is left to the table: curing magical contagions, and the most Hit Points from
 * each Hit Point Die spent on a rest (ASSUMPTIONS A138).
 */
function restorationOutcome({
  effects,
}: ConsumableRestorationMechanics): HeldConsumableOutcome {
  return {
    kind: "restoration",
    conditions: effects.flatMap((effect) =>
      effect.kind === "remove_condition" ? effect.condition : [],
    ),
    allExhaustion: effects.some(({ kind }) => kind === "remove_exhaustion"),
  };
}

function poisonOutcome({
  damage,
  savingThrow: { ability, dc, onFail },
}: ConsumablePoisonMechanics): Result.Result<
  HeldConsumableOutcome,
  HeldConsumableAdmissionIssue
> {
  return Result.map(
    admittedDurationTicks(onFail.duration),
    (durationTicks) => ({
      kind: "poison" as const,
      damage: { amount: damage.amount.expr, damageType: damage.damageType },
      savingThrow: { ability, dc: difficultyClass(dc.dc) },
      condition: onFail.condition,
      durationTicks,
    }),
  );
}

function admittedOutcome(
  source: HeldConsumableSource,
  unitCatalog: Pick<UnitCatalog, "getUnit">,
): Result.Result<HeldConsumableOutcome, HeldConsumableAdmissionIssue> {
  return Match.value(source.mechanics).pipe(
    Match.when({ family: "consumable_healing" }, ({ amount }) =>
      Result.succeed<HeldConsumableOutcome>({
        kind: "healing",
        amount: amount.expr,
      }),
    ),
    Match.when({ family: "consumable_effects" }, (mechanics) =>
      timedOutcome(mechanics, source, unitCatalog),
    ),
    Match.when({ family: "consumable_restoration" }, (mechanics) =>
      Result.succeed(restorationOutcome(mechanics)),
    ),
    Match.when({ family: "consumable_poison" }, poisonOutcome),
    Match.exhaustive,
  );
}

/** What Battle runs for one owned copy of an item that is used up. */
export function admitHeldConsumable(
  source: HeldConsumableSource,
  unitCatalog: Pick<UnitCatalog, "getUnit">,
): Result.Result<HeldConsumableInit, HeldConsumableAdmissionIssue> {
  const { definitionId, mechanics } = source;
  return Result.map(admittedOutcome(source, unitCatalog), (outcome) => ({
    definitionId,
    administerRangeFeet: movementFeet(mechanics.recipient.administerRangeFeet),
    outcome,
  }));
}
