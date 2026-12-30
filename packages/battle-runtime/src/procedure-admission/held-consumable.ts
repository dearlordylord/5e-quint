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
import { Array as EffectArray, Match, Result } from "effect";

import type {
  HeldConsumableDuration,
  HeldConsumableInit,
  HeldConsumableOutcome,
  HeldConsumableTimedEffect,
} from "../held-consumable.ts";
import { spellEffectsWithoutCasting } from "./spell-effect-without-casting.ts";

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
      () => "its effects do not end early in the way it says",
    ),
    Match.when(
      { tag: "spellEffectUnsupported" },
      ({ spellId }) =>
        `Battle cannot give the effect of the spell ${spellId} without a casting`,
    ),
    Match.exhaustive,
  );
}

type TimedEffects = ReadonlyNonEmptyArray<HeldConsumableTimedEffect>;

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
    Match.when({ kind: "effect_of_spell" }, (grant) =>
      Result.fromOption(spellEffectsWithoutCasting(grant, unitCatalog), () => ({
        tag: "spellEffectUnsupported" as const,
        spellId: grant.spellId,
      })),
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

type EarlyEndTrigger = NonNullable<
  Extract<
    ConsumableEffectsMechanics["duration"],
    { readonly kind: "timed" }
  >["earlyEnd"]
>[number]["kind"];

/** The first of the triggers that end the effect early, if anything does. */
function earlyEndOfEffect({
  kind,
}: HeldConsumableTimedEffect): EarlyEndTrigger | undefined {
  if (kind === "invisibleUntilTargetAction") return "target_makes_attack_roll";
  return kind === "mistCloudForm" ? "dismissed_by_target" : undefined;
}

// An early end closes the whole duration, so every effect must be one that ends
// in the way it says.
function earlyEndIsSupported(
  duration: ConsumableEffectsMechanics["duration"],
  effects: TimedEffects,
): boolean {
  const earlyEnd =
    duration.kind === "timed" ? duration.earlyEnd?.[0].kind : undefined;
  return effects.every((effect) => earlyEndOfEffect(effect) === earlyEnd);
}

type SetDuration = Extract<
  ConsumableEffectsMechanics["duration"],
  { readonly kind: "timed" }
>;

function admittedDurationTicks({ value }: Pick<SetDuration, "value">) {
  return elapsedTimeTicksFromTimeSpanDuration(value).pipe(
    Result.flatMap(parsePositiveElapsedTimeTicks),
    Result.mapError(() => ({ tag: "durationUnsupported" as const })),
  );
}

function admittedDuration(
  duration: ConsumableEffectsMechanics["duration"],
): Result.Result<HeldConsumableDuration, HeldConsumableAdmissionIssue> {
  return Match.value(duration).pipe(
    Match.when({ kind: "timed" }, (timed) =>
      Result.map(admittedDurationTicks(timed), (ticks) => ({
        kind: "fixed" as const,
        ticks,
      })),
    ),
    Match.when({ kind: "rolled_time" }, ({ amount, unit }) =>
      Result.succeed({ kind: "rolled" as const, amount, unit }),
    ),
    Match.exhaustive,
  );
}

function timedOutcome(
  mechanics: ConsumableEffectsMechanics,
  source: HeldConsumableSource,
  unitCatalog: Pick<UnitCatalog, "getUnit">,
): Result.Result<HeldConsumableOutcome, HeldConsumableAdmissionIssue> {
  const duration = admittedDuration(mechanics.duration);
  if (Result.isFailure(duration)) return Result.fail(duration.failure);
  const effects = Result.map(
    Result.all(
      EffectArray.map(mechanics.effects, (effect) =>
        timedEffects(effect, source, unitCatalog),
      ),
    ),
    EffectArray.flatten,
  );
  if (Result.isFailure(effects)) return Result.fail(effects.failure);
  return earlyEndIsSupported(mechanics.duration, effects.success)
    ? Result.succeed({
        kind: "timedEffects",
        duration: duration.success,
        effects: effects.success,
      })
    : Result.fail({ tag: "earlyEndUnsupported" });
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
