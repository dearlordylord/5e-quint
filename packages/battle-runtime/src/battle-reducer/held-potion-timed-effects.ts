// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.OWNED_CONSUMABLE_EFFECTS
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.owned-consumable-effects
import {
  elapsedTimeTicksFromUnit,
  parsePositiveElapsedTimeTicks,
  type PositiveElapsedTimeTicks,
} from "@dnd/shared-algebras/elapsed-time-algebra";
import { rolledDiceTotal } from "@dnd/shared-algebras/runtime-dice-algebra";
import { Match, Result } from "effect";
import type { BattleActiveEffectSource } from "../active-effect/source.ts";
import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleActiveEffectOccurrenceTemplate } from "../effect-execution-ref.ts";
import type {
  HeldConsumableDuration,
  HeldConsumableOutcome,
  HeldConsumableTimedEffect,
} from "../held-consumable.ts";
import type { CombatantId } from "../identity.ts";
import { battleStateWithCreatureSizeChange } from "./creature-size-change-application.ts";
import { applyTemporaryHitPoints } from "./damage-apply.ts";
import {
  creatureWithPotionEffect,
  invalidPotionFill,
  potionOutcomeResult,
  potionRoll,
  potionRollHole,
  potionWithoutQuestions,
  stateWithCreature,
  type PotionOutcomeInput,
  type PotionOutcomeResolution,
} from "./held-potion-outcome.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { battleStateWithCurrentActorSpellGrantedActionResourcesForTargets } from "./spell-granted-action-resource.ts";

type TimedEffectsInput = PotionOutcomeInput & {
  readonly outcome: Extract<
    HeldConsumableOutcome,
    { readonly kind: "timedEffects" }
  >;
  readonly sourceProcedureRef: BattleActiveEffectSource["sourceProcedureRef"];
};

type RolledDuration = Extract<
  HeldConsumableDuration,
  { readonly kind: "rolled" }
>;

type TimedEffectFields = BattleActiveEffectSource & {
  readonly expiresAt: {
    readonly kind: "duration";
    readonly durationTicks: PositiveElapsedTimeTicks;
  };
};

/** Gives the potion's effects to the creature that swallowed it. */
export function resolvePotionTimedEffects(
  input: TimedEffectsInput,
): PotionOutcomeResolution {
  return Match.value(input.outcome.duration).pipe(
    Match.when({ kind: "fixed" }, ({ ticks }) =>
      potionWithoutQuestions(input, () => stateWithTimedEffects(input, ticks)),
    ),
    Match.when({ kind: "rolled" }, (duration) =>
      resolveRolledDuration(input, duration),
    ),
    Match.exhaustive,
  );
}

function resolveRolledDuration(
  input: TimedEffectsInput,
  { amount, unit }: RolledDuration,
): PotionOutcomeResolution {
  const { opening, subject, fills } = input;
  const hole = potionRollHole(
    input,
    "duration",
    `Potion duration (${amount.dice}d${amount.dieSize} ${unit}s)`,
  );
  const [fill, ...extraFills] = fills;
  if (fill === undefined)
    return potionOutcomeResult(needsHolesResult(opening, subject, [hole]));
  if (extraFills.length > 0)
    return invalidPotionFill(input, "This potion asks for one duration roll.");
  const roll = potionRoll(fill, hole, amount);
  if (Result.isFailure(roll)) return invalidPotionFill(input, roll.failure);
  const ticks = elapsedTimeTicksFromUnit(
    unit,
    rolledDiceTotal(roll.success.value),
  ).pipe(Result.flatMap(parsePositiveElapsedTimeTicks));
  return Result.isFailure(ticks)
    ? invalidPotionFill(input, "The roll gives this potion no duration.")
    : { tag: "ok", state: stateWithTimedEffects(input, ticks.success) };
}

function stateWithTimedEffects(
  { used, subject, recipient, outcome, sourceProcedureRef }: TimedEffectsInput,
  durationTicks: PositiveElapsedTimeTicks,
): BattleState {
  return outcome.effects.reduce(
    (state, effect) =>
      stateWithTimedEffect(state, recipient.combatantId, effect, {
        sourceCombatantId: subject.actorId,
        sourceProcedureRef,
        expiresAt: { kind: "duration", durationTicks },
      }),
    used,
  );
}

function stateWithTimedEffect(
  state: BattleState,
  creatureId: CombatantId,
  effect: HeldConsumableTimedEffect,
  fields: TimedEffectFields,
): BattleState {
  const changed = (
    change: (creature: BattleCreatureState) => BattleCreatureState,
  ): BattleState => {
    const creature = state.combatants.get(creatureId);
    return creature === undefined
      ? state
      : stateWithCreature(state, creatureId, change(creature));
  };
  const placed = (placedEffect: BattleActiveEffectOccurrenceTemplate) =>
    changed((creature) => creatureWithPotionEffect(creature, placedEffect));
  return Match.value(effect).pipe(
    Match.when({ kind: "temporaryHitPoints" }, ({ amount }) =>
      changed((creature) => applyTemporaryHitPoints(creature, amount)),
    ),
    Match.when({ kind: "damageResistance" }, (grant) =>
      placed({ ...grant, ...fields }),
    ),
    Match.when({ kind: "d20RollModifier" }, (modifier) =>
      placed({ ...modifier, skillFilter: { kind: "none" }, ...fields }),
    ),
    Match.when({ kind: "invisibleUntilTargetAction" }, () =>
      placed({
        kind: "condition",
        conditions: ["invisible"],
        end: { kind: "targetAction" },
        turnStartDamage: null,
        turnRestriction: null,
        speed: null,
        ...fields,
      }),
    ),
    Match.when({ kind: "speedEqualToSpeed" }, ({ speedKind }) =>
      placed({
        kind: "specialSpeedGrant",
        ...(speedKind === "fly"
          ? { speedKind, hover: true }
          : { speedKind, hover: false }),
        speed: { kind: "equalToSpeed" },
        ...fields,
      }),
    ),
    Match.when({ kind: "climbingCheckAdvantage" }, (advantage) =>
      placed({ ...advantage, ...fields }),
    ),
    Match.when({ kind: "abilityScoreFloor" }, (floor) =>
      placed({ ...floor, ...fields }),
    ),
    Match.when({ kind: "creatureSizeChange" }, ({ direction }) =>
      battleStateWithCreatureSizeChange(state, creatureId, {
        kind: "spellCreatureSizeChange",
        direction,
        ...fields,
      }),
    ),
    Match.when(
      { kind: "speedRatio" },
      ({ spellCombiningKey, numerator, denominator }) =>
        placed({
          kind: "speedModifier",
          change: { kind: "ratio", numerator, denominator },
          overlap: { kind: "sameSpell", spellCombiningKey },
          ...fields,
        }),
    ),
    Match.when({ kind: "armorClassBonus" }, ({ spellCombiningKey, bonus }) =>
      placed({
        kind: "spellArmorClassBonus",
        spellCombiningKey,
        bonus,
        negatesRepeatedDamageAllocation: false,
        ...fields,
      }),
    ),
    Match.when({ kind: "savingThrowAdvantage" }, ({ ability }) =>
      placed({
        kind: "savingThrowRollMode",
        ability,
        mode: "advantage",
        ...fields,
      }),
    ),
    Match.when(
      { kind: "additionalAction" },
      ({ spellCombiningKey, restriction }) =>
        battleStateWithCurrentActorSpellGrantedActionResourcesForTargets(
          placed({
            kind: "spellGrantedActionResource",
            spellCombiningKey,
            restriction,
            ...fields,
          }),
          [creatureId],
        ),
    ),
    Match.exhaustive,
  );
}
