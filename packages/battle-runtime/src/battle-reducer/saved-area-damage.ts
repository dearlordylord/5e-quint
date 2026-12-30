// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.WORN_THROWN_DETONATION
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-thrown-detonation
// An area's one damage roll, dealt to every creature in it, half to those that
// saved. The damage is dealt to all of them at once: what each one takes is
// worked out before any of it ends an effect on another.
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  type Ability,
  damageAmount,
  type DamageAmount,
  type DamageType,
} from "@dnd/shared/types";
import type {
  BattleAfterDamageEvent,
  BattleFill,
  BattleHoleId,
  BattleState,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import {
  applyAvailableSourceDamageRollPenalty,
  applyAvailableSpellDamageReduction,
  applySpellDamageReductionConsumption,
  damageTakenByTarget,
  type DamageTaken,
  type SpellDamageReductionConsumption,
} from "./damage-helpers.ts";
import {
  OrderedDamageAnswers,
  invalidDamageAnswer,
  readDamageConsequences,
  readDamageRollAdjustment,
  readUntilSettled,
  type DamageOccurrence,
  type PendingDamageAnswer,
} from "./ordered-damage-answers.ts";
import { settleAttributedCreatureDamage } from "./marked-secondary-damage.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import { reactionSpellTargetFactsForAfterDamage } from "./reaction-triggered-spells.ts";
import { halfDamageSaveResult } from "./save-damage-result.ts";
import { damageAmountByTypeAfterSaveDamageResult } from "./spells-damage-fills.ts";

const SAVED_AREA_DAMAGE_HOLE_PREFIX = "battle:saved-area-damage:";

/** A creature in the area and how its save went. */
export type SavedAreaDamageHit = {
  readonly targetId: CombatantId;
  readonly succeeded: boolean;
};

type SavedAreaDamage = {
  /** The state once the effect is paid for. */
  readonly state: BattleState;
  readonly damageSourceId: CombatantId;
  readonly damageRollId: BattleHoleId;
  /** The save that halves the damage, or does more for a creature with Evasion. */
  readonly ability: Ability;
  readonly rolled: ReadonlyMap<DamageType, number>;
  readonly hits: readonly SavedAreaDamageHit[];
  /** What was answered after the damage roll. */
  readonly fills: readonly BattleFill[];
  readonly spatialFacts: readonly BattleTargetSpatialFact[];
  readonly battleObserverSenses: BattleObserverSenses | undefined;
};

export function settleSavedAreaDamage(area: SavedAreaDamage):
  | PendingDamageAnswer
  | {
      readonly tag: "settled";
      readonly state: BattleState;
      readonly events: readonly BattleAfterDamageEvent[];
    } {
  const answers = new OrderedDamageAnswers(
    SAVED_AREA_DAMAGE_HOLE_PREFIX,
    area.fills,
  );
  const amounts = creatureDamageAmounts(area, answers);
  if (amounts.tag !== "ok") return amounts;
  let { state } = area;
  const events: BattleAfterDamageEvent[] = [];
  for (const amount of amounts.amounts) {
    const dealt = dealCreatureDamage(area, answers, state, amount);
    if (dealt.tag !== "ok") return dealt;
    ({ state } = dealt);
    events.push(...dealt.events);
  }
  return answers.complete
    ? { tag: "settled", state, events }
    : invalidDamageAnswer();
}

type CreatureDamageAmount = {
  readonly targetId: CombatantId;
  readonly amount: DamageAmount;
  readonly damageTypes: DamageTaken["damageTypes"];
  readonly reduction: SpellDamageReductionConsumption;
};

/** What each creature takes, all read from the state the area lands in. */
function creatureDamageAmounts(
  area: SavedAreaDamage,
  answers: OrderedDamageAnswers,
):
  | PendingDamageAnswer
  | { readonly tag: "ok"; readonly amounts: readonly CreatureDamageAmount[] } {
  const { state, damageSourceId, damageRollId, hits } = area;
  if (hits.length === 0) return { tag: "ok", amounts: [] };
  const rolled = readDamageRollAdjustment(
    { answers, occurrenceId: damageRollId, damageSourceId },
    (roll) =>
      applyAvailableSourceDamageRollPenalty(
        state.combatants.get(damageSourceId),
        area.rolled,
        damageRollId,
        roll,
      ),
  );
  if (rolled.tag !== "ok") return rolled;
  const amounts: CreatureDamageAmount[] = [];
  for (const { targetId, succeeded } of hits) {
    const target = state.combatants.get(targetId);
    if (target === undefined) return invalidDamageAnswer();
    const afterSave = damageAmountByTypeAfterSaveDamageResult(
      rolled.damageByType,
      halfDamageSaveResult({
        state,
        target,
        ability: area.ability,
        savingThrowSucceeded: succeeded,
      }),
    );
    const reduced = readDamageRollAdjustment(
      creatureOccurrence(area, answers, targetId),
      (roll) => applyAvailableSpellDamageReduction(target, afterSave, roll),
    );
    if (reduced.tag !== "ok") return reduced;
    const taken = damageTakenByTarget(
      state,
      reduced.target,
      reduced.damageByType,
    );
    amounts.push({
      targetId,
      amount: damageAmount(taken.damageAmount),
      damageTypes: taken.damageTypes,
      reduction: reduced.consumption,
    });
  }
  return { tag: "ok", amounts };
}

/** Each creature's damage is its own occurrence of the area's one roll. */
function creatureOccurrence(
  { damageRollId, damageSourceId }: SavedAreaDamage,
  answers: OrderedDamageAnswers,
  targetId: CombatantId,
): DamageOccurrence {
  return {
    answers,
    occurrenceId: holeId(JSON.stringify([damageRollId, targetId])),
    damageSourceId,
  };
}

function dealCreatureDamage(
  area: SavedAreaDamage,
  answers: OrderedDamageAnswers,
  state: BattleState,
  { targetId, amount, damageTypes, reduction }: CreatureDamageAmount,
):
  | PendingDamageAnswer
  | {
      readonly tag: "ok";
      readonly state: BattleState;
      readonly events: readonly BattleAfterDamageEvent[];
    } {
  const { damageSourceId, spatialFacts, battleObserverSenses } = area;
  const occurrence = creatureOccurrence(area, answers, targetId);
  const current = state.combatants.get(targetId);
  // What an earlier creature's damage set off can take a later one out of the
  // battle, such as a familiar that disappears at 0 Hit Points.
  if (current === undefined) return { tag: "ok", state, events: [] };
  const target = applySpellDamageReductionConsumption(current, reduction);
  const damage = { state, target, damageAmount: amount, damageTypes };
  const lifecycle = readDamageConsequences(occurrence, damage);
  if (lifecycle.tag !== "ok") return lifecycle;
  const settled = readUntilSettled(occurrence, (fills) => {
    const result = settleAttributedCreatureDamage(
      {
        ...damage,
        ...lifecycle.consequences,
        damageSourceId,
        deathFailuresAtZeroHp: 1,
        spatialFacts,
      },
      occurrence.occurrenceId,
      fills,
      battleObserverSenses,
    );
    return result.tag === "settled" ? { ...result, tag: "ok" } : result;
  });
  if (settled.tag !== "ok") return settled;
  const event: BattleAfterDamageEvent = {
    damageSourceId,
    damagedId: targetId,
    damageAmount: amount,
    reactionSpellTargetFacts: reactionSpellTargetFactsForAfterDamage({
      facts: spatialFacts,
      damagedId: targetId,
      damageSourceId,
    }),
  };
  const { state: after, secondaryDamageEvent } = settled;
  return {
    tag: "ok",
    state: after,
    events:
      secondaryDamageEvent === undefined
        ? [event]
        : [event, secondaryDamageEvent],
  };
}
