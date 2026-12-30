// The Concentration saves that one damage asks of several creatures, in the
// order of the damage (ASSUMPTIONS.md A229).
//
// RAW: .references/srd-5.2.1/rules-glossary.md, "Simultaneous Effects" and
// "Concentration": "Your Concentration ends if you have the Incapacitated
// condition or you die."; spells.md, "Warding Bond": "each time it takes
// damage, you take the same amount of damage", and "Haste": "When the spell
// ends, the target is Incapacitated".
import type { DamageType, ReadonlyNonEmptyArray } from "@dnd/shared/types";
import { isReadonlyArrayNonEmpty } from "effect/Array";

import type {
  BattleAttackDamageDisposition,
  BattleConcentrationSavingThrowHole,
  BattleCreatureState,
  BattleFill,
  BattleHoleId,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { optionalProperty } from "../optional-property.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";
import { concentrationSavingThrowFillThatStands } from "./d20-test-rolls-that-stand.ts";
import {
  breakBattleConcentration,
  damageLifecycleConcentrationSavingThrowHoles,
  finishBattleHitPointDamage,
  prepareBattleHitPointDamage,
} from "./damage-apply.ts";
import { enemyZeroHitPointTemporaryHitPointsProcedures } from "./enemy-zero-hit-point-temporary-hit-points.ts";
import { battleStateAfterLinkedDefenseResistanceDamageShareCasterZeroHitPoints } from "./linked-defense-damage-share.ts";
import { checkSharedDamageDispositions } from "./shared-damage-disposition.ts";

type ConcentrationSavingThrowFill = Extract<
  BattleFill,
  { readonly kind: "concentrationSavingThrow" }
>;

type OrderedConcentrationDamage = {
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
  readonly damageTypes: readonly DamageType[];
};

type OrderedDamages = {
  readonly state: BattleState;
  readonly damages: readonly OrderedConcentrationDamage[];
  readonly damageDispositions: ReadonlyMap<
    CombatantId,
    BattleAttackDamageDisposition
  >;
  /** The hole that tells this damage from any other: its roll's. */
  readonly damageEventHoleId: BattleHoleId;
  /** The answers of the creatures that share the damage, among others. */
  readonly sharedDispositionFills: readonly BattleFill[];
};

type PendingSharedDisposition = Exclude<
  ReturnType<typeof checkSharedDamageDispositions>,
  { readonly tag: "ok" }
>;

/**
 * The saves asked now, or all of them once each has its answer. A creature that the damage drops to 0 Hit
 * Points, its own or shared, loses Concentration and makes no save. Whether a
 * creature that shares the damage avoids 0 Hit Points is asked before the
 * saves. A failed save ends Concentration before the saves of the others. A
 * save waits while an earlier save that could change it has no answer.
 */
export function orderedConcentrationSavingThrowHoles(
  input: OrderedDamages & {
    readonly fills: readonly ConcentrationSavingThrowFill[];
  },
):
  | PendingSharedDisposition
  | {
      readonly tag: "needsHoles";
      readonly holes: ReadonlyNonEmptyArray<BattleConcentrationSavingThrowHole>;
    }
  | {
      readonly tag: "ok";
      readonly holes: readonly BattleConcentrationSavingThrowHole[];
    } {
  const order: ConcentrationSaveOrder = {
    holes: [],
    asked: [],
    failed: [],
    unanswered: [],
  };
  const dropped = battleAfterTheDrops(input);
  if (dropped.tag !== "ok") return dropped;
  const base = dropped.state;
  for (const damage of input.damages) {
    for (const baseHole of concentrationHolesIn(base, damage)) {
      if (order.holes.some(({ holeId }) => holeId === baseHole.holeId))
        continue;
      takeConcentrationSave(order, input.fills, base, damage, baseHole);
    }
  }
  const { asked, holes } = order;
  return isReadonlyArrayNonEmpty(asked)
    ? { tag: "needsHoles", holes: asked }
    : { tag: "ok", holes };
}

type ConcentrationSaveOrder = {
  readonly holes: BattleConcentrationSavingThrowHole[];
  readonly asked: BattleConcentrationSavingThrowHole[];
  readonly failed: CombatantId[];
  readonly unanswered: CombatantId[];
};

function takeConcentrationSave(
  order: ConcentrationSaveOrder,
  fills: readonly ConcentrationSavingThrowFill[],
  base: BattleState,
  damage: OrderedConcentrationDamage,
  baseHole: BattleConcentrationSavingThrowHole,
): void {
  const saver = baseHole.combatantId;
  const holeAfter = (ended: readonly CombatantId[]) =>
    concentrationHolesIn(
      ended.reduce(breakBattleConcentration, base),
      damage,
    ).find(({ holeId }) => holeId === baseHole.holeId);
  const hole = holeAfter(order.failed);
  if (hole === undefined) return;
  order.holes.push(hole);
  const fill = fills.find(({ holeId }) => holeId === hole.holeId);
  if (fill !== undefined) {
    if (!concentrationSavingThrowFillThatStands(fill).value.succeeded)
      order.failed.push(saver);
    return;
  }
  // Ending Concentration only takes effects away, so if the save is the same
  // once every earlier unanswered save has failed, it is the same when some do.
  if (
    sameConcentrationSave(
      hole,
      holeAfter([...order.failed, ...order.unanswered]),
    )
  )
    order.asked.push(hole);
  order.unanswered.push(saver);
}

/**
 * The battle once the damage has dropped creatures to 0 Hit Points, with their
 * Concentration ended and every other creature as it was. A creature that could
 * gain Temporary Hit Points as an earlier creature drops isn't sure to drop, so
 * it keeps its save.
 */
function battleAfterTheDrops(
  input: OrderedDamages,
):
  | PendingSharedDisposition
  | { readonly tag: "ok"; readonly state: BattleState } {
  let dealt = input.state;
  let earlierDrop = false;
  const uncertain = new Set<CombatantId>();
  for (const damage of input.damages) {
    const step = damageDealt(input, dealt, damage);
    if (step.tag !== "ok") return step;
    if (earlierDrop)
      for (const creature of fallenBetween(dealt, step.state))
        if (mayGainTemporaryHitPointsAsAnEnemyDrops(creature))
          uncertain.add(creature.combatantId);
    earlierDrop = earlierDrop || step.targetDropped;
    dealt = step.state;
  }
  return {
    tag: "ok",
    state: battleWithTheFallen(
      input.state,
      dealt,
      fallenBetween(input.state, dealt).filter(
        ({ combatantId }) => !uncertain.has(combatantId),
      ),
    ),
  };
}

/** One creature's damage, dealt to it and to those that share it. */
function damageDealt(
  input: OrderedDamages,
  state: BattleState,
  {
    target: { combatantId },
    damageAmount,
    damageTypes,
  }: OrderedConcentrationDamage,
):
  | PendingSharedDisposition
  | {
      readonly tag: "ok";
      readonly state: BattleState;
      readonly targetDropped: boolean;
    } {
  const target = state.combatants.get(combatantId);
  if (target === undefined) return { tag: "ok", state, targetDropped: false };
  const shared = checkSharedDamageDispositions({
    state,
    target,
    damageAmount,
    damageEventHoleId: input.damageEventHoleId,
    fills: input.sharedDispositionFills,
  });
  if (shared.tag !== "ok") return shared;
  const prepared = prepareBattleHitPointDamage({
    state,
    target,
    damageAmount,
    damageTypes,
    deathFailuresAtZeroHp: 1,
    ...optionalProperty(
      "damageDisposition",
      input.damageDispositions.get(combatantId),
    ),
    sharedDamageDispositions: shared.dispositions,
    saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
  });
  return {
    tag: "ok",
    state: finishBattleHitPointDamage(prepared, undefined),
    targetDropped: prepared.targetReducedToZeroHitPoints,
  };
}

/** Who had Hit Points before and has none after. */
function fallenBetween(
  before: BattleState,
  after: BattleState,
): readonly BattleCreatureState[] {
  return [...before.combatants.values()].filter(
    ({ combatantId, hp }) =>
      hp > 0 && (after.combatants.get(combatantId)?.hp ?? 0) === 0,
  );
}

/** The battle before the damage, with only the fallen as the damage left them. */
function battleWithTheFallen(
  before: BattleState,
  after: BattleState,
  fallen: readonly BattleCreatureState[],
): BattleState {
  const ids = fallen.map(({ combatantId }) => combatantId);
  const broken = ids.reduce(breakBattleConcentration, before);
  const combatants = new Map(broken.combatants);
  for (const id of ids) {
    const creature = after.combatants.get(id);
    if (creature !== undefined) combatants.set(id, creature);
  }
  return battleStateAfterLinkedDefenseResistanceDamageShareCasterZeroHitPoints({
    ...broken,
    combatants,
  });
}

function mayGainTemporaryHitPointsAsAnEnemyDrops(
  creature: BattleCreatureState,
): boolean {
  return (
    isCharacterBattleCreatureState(creature) &&
    enemyZeroHitPointTemporaryHitPointsProcedures(creature).length > 0
  );
}

function concentrationHolesIn(
  state: BattleState,
  { target, damageAmount }: OrderedConcentrationDamage,
): readonly BattleConcentrationSavingThrowHole[] {
  return damageLifecycleConcentrationSavingThrowHoles({
    state,
    target: state.combatants.get(target.combatantId) ?? target,
    damageAmount,
  });
}

function sameConcentrationSave(
  hole: BattleConcentrationSavingThrowHole,
  other: BattleConcentrationSavingThrowHole | undefined,
): boolean {
  return (
    other !== undefined &&
    hole.rollMode === other.rollMode &&
    JSON.stringify(hole.targetBonuses) === JSON.stringify(other.targetBonuses)
  );
}
