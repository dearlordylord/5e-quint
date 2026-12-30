// One event that damages creatures: who takes it first, and what each owes for it.
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.LINKED_EFFECT_DAMAGE_SHARING
//
// SRD 5.2.1, rules-glossary.md, "Simultaneous Effects": "If two or more things
// happen at the same time on a turn, the person at the game table—player or
// GM—whose turn it is decides the order in which those things happen." Each
// creature is damaged on what the damage before it left (ASSUMPTIONS.md A216).
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { DieRollResult } from "@dnd/shared/types";
import { Equal } from "effect";

import {
  BATTLE_TEMPORARY_HIT_POINT_CHOICES,
  type BattleFill,
  type BattleHoleId,
  type BattleOrdinaryHole,
  type BattleSimultaneousDamageOrderHole,
  type BattleState,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import {
  fillsAnswerDistinctHoles,
  fillsOfKind,
} from "./damage-lifecycle-answers.ts";
import {
  isDamageRelationshipAnswer,
  type UnansweredDamage,
} from "./damage-relationship-decisions.ts";
import { listsEachOnce } from "./lists-each-once.ts";

/** One creature's damage, with everything that it and those who share it owe. */
export type DealtDamage<Result> = {
  readonly tag: "ok";
  readonly state: BattleState;
  readonly result: Result;
  /** The questions it asked. */
  readonly holeIds: readonly BattleHoleId[];
};

export type DamageEvent<Creature, Result> = {
  /** The battle that the first of them is damaged in. */
  readonly state: BattleState;
  readonly damageRollHoleId: BattleHoleId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  /** In the order the table lists them, which decides nothing by itself. */
  readonly creatures: readonly Creature[];
  /** The answers to what the event asks, and no others. */
  readonly fills: readonly BattleFill[];
  /** Damages one creature on the battle it meets. */
  readonly damage: (
    state: BattleState,
    creature: Creature,
    fills: readonly BattleFill[],
  ) => DealtDamage<Result> | UnansweredDamage;
};

type Damaged = { readonly targetId: CombatantId };

export function dealDamageEvent<Creature extends Damaged, Result>(
  event: DamageEvent<Creature, Result>,
):
  | {
      readonly tag: "ok";
      readonly state: BattleState;
      readonly results: readonly Result[];
    }
  | UnansweredDamage {
  const order = damageOrder(event);
  if (order.tag !== "ok") return order;
  let { state } = event;
  const results: Result[] = [];
  const asked = [...order.holeIds];
  for (const creature of order.creatures) {
    const dealt = event.damage(
      state,
      creature,
      event.fills.filter(({ holeId }) => !asked.includes(holeId)),
    );
    if (dealt.tag !== "ok") return dealt;
    ({ state } = dealt);
    results.push(dealt.result);
    asked.push(...dealt.holeIds);
  }
  if (fillsAnswerDistinctHoles(event.fills, asked))
    return { tag: "ok", state, results };
  return {
    tag: "invalid",
    message: event.fills.some(
      (fill) =>
        isDamageRelationshipAnswer(fill) && !asked.includes(fill.holeId),
    )
      ? "Damage relationship answers require their completed damage occurrence."
      : "Each answer to damage must match a question that it asks.",
  };
}

/** The creatures in the order that the turn's owner gives those it matters for. */
function damageOrder<Creature extends Damaged, Result>(
  event: DamageEvent<Creature, Result>,
):
  | {
      readonly tag: "ok";
      readonly creatures: readonly Creature[];
      readonly holeIds: readonly BattleHoleId[];
    }
  | UnansweredDamage {
  const { creatures } = event;
  const given = fillsOfKind(event.fills, "simultaneousDamageOrder");
  const linked = creaturesWhoseOrderMatters(event);
  const [first, second, ...rest] = linked.map(({ targetId }) => targetId);
  if (first === undefined || second === undefined)
    return given.length === 0
      ? { tag: "ok", creatures, holeIds: [] }
      : { tag: "invalid", message: "This damage asks for no order." };
  const key = `battle:damage-order:${event.damageRollHoleId}`;
  const hole: BattleSimultaneousDamageOrderHole = {
    kind: "simultaneousDamageOrder",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: "Choose who takes the damage first",
    sourceProcedureRef: event.sourceProcedureRef,
    actorId: currentActorId(event.state),
    damagedIds: [first, second, ...rest],
  };
  const [fill, ...others] = given;
  if (fill === undefined) return { tag: "needsHoles", holes: [hole] };
  const { damagedIds } = fill.value;
  if (
    others.length > 0 ||
    fill.holeId !== hole.holeId ||
    !listsEachOnce(damagedIds, hole.damagedIds)
  )
    return {
      tag: "invalid",
      message: "The damage order must list each creature it asks about once.",
    };
  const chosen = damagedIds.flatMap((id) =>
    linked.filter(({ targetId }) => targetId === id),
  );
  return {
    tag: "ok",
    creatures: creatures.map((creature) =>
      linked.includes(creature) ? chosen.shift()! : creature,
    ),
    holeIds: [hole.holeId],
  };
}

/**
 * The order of two damages matters if, for some way that the dice and choices
 * fall, the other order ends differently. The others can stand anywhere.
 */
function creaturesWhoseOrderMatters<Creature extends Damaged, Result>(
  event: DamageEvent<Creature, Result>,
): readonly Creature[] {
  const { state, creatures } = event;
  const linkedIn = (battle: BattleState, among: readonly Creature[]) =>
    among.flatMap((one, index) =>
      among
        .slice(index + 1)
        .flatMap((other) =>
          endAlike(event, battle, one, other) ? [] : [one, other],
        ),
    );
  const linked = new Set(linkedIn(state, creatures));
  // What one of them ends can make the order of two others matter.
  for (const creature of creatures.length > linked.size ? [...linked] : [])
    for (const battle of endsOf(event, state, [creature]))
      for (const other of linkedIn(
        battle,
        creatures.filter((candidate) => candidate !== creature),
      ))
        linked.add(other);
  return creatures.filter((creature) => linked.has(creature));
}

/** Whether both orders end the same, however the dice and choices fall. */
function endAlike<Creature, Result>(
  event: DamageEvent<Creature, Result>,
  state: BattleState,
  one: Creature,
  other: Creature,
  answers: SupposedAnswers = new Map(),
): boolean {
  const orders = [
    suppose(event, state, [one, other], answers),
    suppose(event, state, [other, one], answers),
  ] as const;
  const [oneFirst, otherFirst] = orders;
  if (oneFirst.tag === "ended" && otherFirst.tag === "ended")
    return Equal.equals(oneFirst.state, otherFirst.state);
  // Without an answer that this knows, the table decides the order.
  return (
    everyAnswer(orders, answers)?.every((supposed) =>
      endAlike(event, state, one, other, supposed),
    ) ?? false
  );
}

/** Every battle that the damages can leave in this order. */
function endsOf<Creature, Result>(
  event: DamageEvent<Creature, Result>,
  state: BattleState,
  sequence: readonly Creature[],
  answers: SupposedAnswers = new Map(),
): readonly BattleState[] {
  const supposed = suppose(event, state, sequence, answers);
  return supposed.tag === "ended"
    ? [supposed.state]
    : (everyAnswer([supposed], answers) ?? []).flatMap((next) =>
        endsOf(event, state, sequence, next),
      );
}

/**
 * Answers by question. The same roll on the same terms has one result, whatever
 * the order: a save with another DC or another added die is another question.
 */
type SupposedAnswers = ReadonlyMap<string, BattleFill>;
type Supposed =
  | { readonly tag: "ended"; readonly state: BattleState }
  | { readonly tag: "asks"; readonly hole: BattleOrdinaryHole }
  | { readonly tag: "unforeseen" };

const questionKey = (hole: BattleOrdinaryHole): string =>
  JSON.stringify(
    // Whether a creature stays up is the same choice at any amount of damage.
    hole.kind === "attackDamageDisposition"
      ? [hole.kind, hole.targetId, hole.choices]
      : hole,
  );

/** Deals the damages in turn, up to the first question without an answer. */
function suppose<Creature, Result>(
  event: DamageEvent<Creature, Result>,
  state: BattleState,
  sequence: readonly Creature[],
  answers: SupposedAnswers,
): Supposed {
  let battle = state;
  for (const creature of sequence) {
    const fills: BattleFill[] = [];
    let dealt = event.damage(battle, creature, fills);
    while (dealt.tag === "needsHoles") {
      for (const hole of dealt.holes) {
        const answer = answers.get(questionKey(hole));
        if (answer === undefined) return { tag: "asks", hole };
        if (fills.some(({ holeId }) => holeId === hole.holeId))
          return { tag: "unforeseen" };
        fills.push({ ...answer, holeId: hole.holeId });
      }
      dealt = event.damage(battle, creature, fills);
    }
    if (dealt.tag === "invalid") return { tag: "unforeseen" };
    battle = dealt.state;
  }
  return { tag: "ended", state: battle };
}

/** The answers so far with each answer to the first open question, if known. */
function everyAnswer(
  supposed: readonly Supposed[],
  answers: SupposedAnswers,
): readonly SupposedAnswers[] | null {
  const open = supposed.find((order) => order.tag === "asks");
  if (open === undefined) return null;
  return (
    possibleAnswers(open.hole)?.map((answer) =>
      new Map(answers).set(questionKey(open.hole), answer),
    ) ?? null
  );
}

/** What can be answered to a question of damage, a die at its two extremes. */
function possibleAnswers(
  hole: BattleOrdinaryHole,
): readonly BattleFill[] | null {
  const { holeId } = hole;
  const either = [true, false] as const;
  if (hole.kind === "concentrationSavingThrow")
    return either.map((succeeded) => ({
      kind: hole.kind,
      holeId,
      value: { succeeded, withoutRoll: true },
    }));
  if (
    hole.kind === "savingThrowOutcome" &&
    "saveGatedConditionRepeatSave" in hole
  ) {
    const { targetId } = hole.saveGatedConditionRepeatSave;
    return either.map((succeeded) => ({
      kind: hole.kind,
      holeId,
      value: { outcomes: [{ targetId, succeeded, withoutRoll: true }] },
    }));
  }
  if (hole.kind === "rolledDice") return dieAtItsExtremes(hole);
  if (hole.kind === "attackDamageDisposition")
    return hole.choices.map((value) => ({ kind: hole.kind, holeId, value }));
  if (hole.kind === "temporaryHitPointChoice")
    return BATTLE_TEMPORARY_HIT_POINT_CHOICES.map((value) => ({
      kind: hole.kind,
      holeId,
      value,
    }));
  if (hole.kind === "damageRelationshipDecisions") {
    const [first, ...rest] = hole.questions;
    return either.map((answer) => ({
      kind: hole.kind,
      holeId,
      answers: [
        { questionId: first.questionId, answer },
        ...rest.map(({ questionId }) => ({ questionId, answer })),
      ],
    }));
  }
  return null;
}

const dieAtItsExtremes = (
  hole: Extract<BattleOrdinaryHole, { readonly kind: "rolledDice" }>,
): readonly BattleFill[] | null =>
  "spellDamageReduction" in hole
    ? [1, hole.spellDamageReduction.amount.dieSize].map((face) => ({
        kind: hole.kind,
        holeId: hole.holeId,
        value: [{ results: [DieRollResult(face)] }],
      }))
    : null;
