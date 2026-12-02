// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
import { Match } from "effect";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type {
  BattleAttackOutcomePoint,
  BattleCreatureState,
  BattleFill,
  BattleHoleId,
  BattleOrdinaryHole,
  BattleShovePushOutcome,
  BattleSimultaneousEffectOrderOption,
  BattleSimultaneousEffectRef,
  BattleState,
  BattleTargetChoiceHole,
  BattleTargetSpatialFact,
  BattleTriggeredUseDecisionFill,
  BattleTriggeredUseDecisionHole,
  BattleSimultaneousEffectOrderFill,
  TriggeredUseChoice,
  TriggeredUseDecisionChoices,
  TriggeredUseFills,
  TriggeredUseFollowUpFill,
  TriggeredUseFollowUpFillKind,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import {
  TRIGGERED_USE_FOLLOW_UP_FILL_KINDS,
  USE_OR_DECLINE_CHOICES,
} from "../battle-state-execution.ts";
import {
  currentActorId,
  zeroHpLifecycleIsTerminal,
} from "./creature-state-leaves.ts";

/**
 * Triggered uses: a record whose Attack Outcome Trigger fires at a point of an
 * attack, and whose body then runs at that point.
 *
 * A use whose text says its owner "can" use it is offered with one
 * `triggeredUseDecision` hole, keyed by the point and the use's record: take
 * it or decline it, or pick one of its body's effects or decline. A use that
 * just happens (Sap) is not asked. A decision for a use the point did not
 * offer is invalid, so a use can't run where its trigger did not fire.
 *
 * The uses offered at one point happen at the same time, and at a weapon
 * attack's hit so does the attack's damage. When two or more things happen
 * there, the creature whose turn it is orders them first with one
 * `simultaneousEffectOrder` hole (Simultaneous Effects; ASSUMPTIONS.md A88).
 * Then, in that order, each use's decision is asked when its turn comes, and
 * a chosen use's body runs in full before the next thing happens. The uses
 * offered are fixed when the trigger fires; each body runs on the battle as
 * the things before it left it.
 */

const TRIGGERED_USE_HOLE_ID_PREFIX = "battle:triggered-use:";

function pointKey(point: BattleAttackOutcomePoint): string {
  return `${TRIGGERED_USE_HOLE_ID_PREFIX}${String(point.attackRollHoleId)}:${point.outcome}:`;
}

function useKey(
  point: BattleAttackOutcomePoint,
  useRef: BattleProcedureExecutionRef,
): string {
  return `${pointKey(point)}${String(useRef)}`;
}

/** The start of every follow-up hole id of one use at a point. */
function useStepPrefix(
  point: BattleAttackOutcomePoint,
  useRef: BattleProcedureExecutionRef,
): string {
  return `${useKey(point, useRef)}:`;
}

/** No use ref starts with `#`, so the order hole is no use's key. */
export function simultaneousEffectOrderHoleId(
  point: BattleAttackOutcomePoint,
): BattleHoleId {
  return holeId(`${pointKey(point)}#order`);
}

/** A use its trigger offered at one point, before its owner decides. */
export type OfferedTriggeredUse<
  Choices extends TriggeredUseDecisionChoices = TriggeredUseDecisionChoices,
> = {
  readonly useRef: BattleProcedureExecutionRef;
  readonly actorId: CombatantId;
  /**
   * The other creatures the use acts on (the creature the attack hit, for
   * most): a use ordered after the attack's damage is not asked if the damage
   * removed its creature or one of these.
   */
  readonly actsOn: readonly CombatantId[];
  readonly label: string;
  readonly choices: Choices;
};

/** A use with one body, which its owner takes or declines. */
export function offeredTriggeredUse(
  use: Omit<OfferedTriggeredUse, "choices">,
): OfferedTriggeredUse<typeof USE_OR_DECLINE_CHOICES> {
  return { ...use, choices: USE_OR_DECLINE_CHOICES };
}

export function triggeredUseDecisionHoleId(
  point: BattleAttackOutcomePoint,
  useRef: BattleProcedureExecutionRef,
): BattleHoleId {
  return holeId(`${useKey(point, useRef)}:decision`);
}

/** A follow-up a chosen use's body asks for: its hole, and the fill's kind. */
export type TriggeredUseFollowUp<
  Kind extends TriggeredUseFollowUpFillKind = TriggeredUseFollowUpFillKind,
> = {
  readonly holeId: BattleHoleId;
  readonly holeInstanceKey: ReturnType<typeof holeInstanceKey>;
  readonly kind: Kind;
};

/** The hole of one step a chosen use's body asks for (Topple's save). */
export function triggeredUseFollowUp<Kind extends TriggeredUseFollowUpFillKind>(
  point: BattleAttackOutcomePoint,
  useRef: BattleProcedureExecutionRef,
  step: string,
  kind: Kind,
): TriggeredUseFollowUp<Kind> {
  const key = `${useStepPrefix(point, useRef)}${step}`;
  return { holeId: holeId(key), holeInstanceKey: holeInstanceKey(key), kind };
}

/**
 * The fill for a follow-up, if received. The point has already rejected a
 * fill of another kind at a requested follow-up's hole.
 */
export function triggeredUseFollowUpFill<
  Kind extends TriggeredUseFollowUpFillKind,
>(
  fills: TriggeredUseFills,
  followUp: TriggeredUseFollowUp<Kind>,
): Extract<TriggeredUseFollowUpFill, { readonly kind: Kind }> | undefined {
  return fills.followUps.find(
    (
      fill,
    ): fill is Extract<TriggeredUseFollowUpFill, { readonly kind: Kind }> =>
      fill.holeId === followUp.holeId && fill.kind === followUp.kind,
  );
}

export function isTriggeredUseHoleId(candidate: BattleHoleId): boolean {
  return String(candidate).startsWith(TRIGGERED_USE_HOLE_ID_PREFIX);
}

const TRIGGERED_USE_FOLLOW_UP_FILL_KIND_SET: ReadonlySet<BattleFill["kind"]> =
  new Set(TRIGGERED_USE_FOLLOW_UP_FILL_KINDS);

function hasTriggeredUseFollowUpKind(
  fill: BattleFill,
): fill is TriggeredUseFollowUpFill {
  return TRIGGERED_USE_FOLLOW_UP_FILL_KIND_SET.has(fill.kind);
}

/** The fill, if it is a follow-up a chosen use asked for: its hole is keyed by the use. */
export function triggeredUseFollowUpFillOf(
  fill: BattleFill,
): TriggeredUseFollowUpFill | null {
  return hasTriggeredUseFollowUpKind(fill) && isTriggeredUseHoleId(fill.holeId)
    ? fill
    : null;
}

function triggeredUseDecisionHole(
  point: BattleAttackOutcomePoint,
  use: OfferedTriggeredUse,
): BattleTriggeredUseDecisionHole {
  const id = triggeredUseDecisionHoleId(point, use.useRef);
  return {
    kind: "triggeredUseDecision",
    holeId: id,
    holeInstanceKey: holeInstanceKey(String(id)),
    label: use.label,
    useRef: use.useRef,
    actorId: use.actorId,
    point,
    choices: use.choices,
  };
}

/** What the owner of one offered use chose: one of its hole's choices. */
export type TriggeredUseDecisionOutcome<
  Choices extends TriggeredUseDecisionChoices = TriggeredUseDecisionChoices,
> =
  | {
      readonly tag: "needsDecision";
      readonly hole: BattleTriggeredUseDecisionHole;
    }
  | {
      readonly tag: "chosen";
      readonly choice: Exclude<Choices[number], "decline">;
    }
  | { readonly tag: "declined" }
  | { readonly tag: "invalid"; readonly message: string };

function isTakenChoice<Choice extends TriggeredUseChoice>(
  choice: Choice,
): choice is Exclude<Choice, "decline"> {
  return choice !== "decline";
}

export function triggeredUseDecision<
  Choices extends TriggeredUseDecisionChoices,
>(
  decisions: readonly BattleTriggeredUseDecisionFill[],
  point: BattleAttackOutcomePoint,
  use: OfferedTriggeredUse<Choices>,
): TriggeredUseDecisionOutcome<Choices> {
  const id = triggeredUseDecisionHoleId(point, use.useRef);
  const decision = decisions.find((fill) => fill.holeId === id);
  if (decision === undefined) {
    return { tag: "needsDecision", hole: triggeredUseDecisionHole(point, use) };
  }
  const choices: readonly Choices[number][] = use.choices;
  const choice = choices.find((offered) => offered === decision.value);
  if (choice === undefined) {
    return {
      tag: "invalid",
      message:
        "A triggered use decision must choose one of the choices its hole offers.",
    };
  }
  return isTakenChoice(choice)
    ? { tag: "chosen", choice }
    : { tag: "declined" };
}

/** What a chosen use's body asks for and does at its point. */
export type ChosenTriggeredUse = {
  /**
   * The follow-ups the body asks for (a save, a move), so the point checks
   * its fills before any body runs.
   */
  readonly followUps: readonly TriggeredUseFollowUp[];
  readonly run: (state: BattleState) => TriggeredUseBodyResult;
};

export type TriggeredUseBodyResult =
  | {
      readonly tag: "ok";
      readonly state: BattleState;
      readonly shovePushes: readonly BattleShovePushOutcome[];
      /**
       * The creatures the body moved with a move of their own (Remarkable
       * Athlete's, Forceful Blow's); the creatures it pushed are in
       * `shovePushes`.
       */
      readonly movedCreatureIds: readonly CombatantId[];
    }
  | {
      readonly tag: "needsHoles";
      readonly holes: ReadonlyNonEmptyArray<BattleOrdinaryHole>;
    }
  | { readonly tag: "invalid"; readonly message: string };

/** What the uses that ran before a use at its point did. */
export type EarlierTriggeredUses = {
  /** The creatures an earlier use at the point moved or pushed. */
  readonly relocatedCreatureIds: ReadonlySet<CombatantId>;
};

/**
 * The table facts a use reads where the creatures stand: the attack's own,
 * given for the hit, unless a use ordered before it at the point moved or
 * pushed the attacker or the target. Then the use names its target again in a
 * `targetChoice` follow-up for fresh table facts, and reads only those.
 */
export type TableFactsAtUse =
  | { readonly tag: "atHit" }
  | {
      readonly tag: "fresh";
      readonly facts: readonly BattleTargetSpatialFact[];
    }
  | { readonly tag: "needsFacts"; readonly hole: BattleTargetChoiceHole }
  | { readonly tag: "invalid"; readonly message: string };

export function tableFactsAtUse(input: {
  readonly fills: TriggeredUseFills;
  readonly earlier: EarlierTriggeredUses;
  readonly step: TriggeredUseFollowUp<"targetChoice">;
  readonly useRef: BattleProcedureExecutionRef;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  /** The question the follow-up asks the table. */
  readonly label: string;
}): TableFactsAtUse {
  if (
    !input.earlier.relocatedCreatureIds.has(input.attackerId) &&
    !input.earlier.relocatedCreatureIds.has(input.targetId)
  ) {
    return { tag: "atHit" };
  }
  const fill = triggeredUseFollowUpFill(input.fills, input.step);
  if (fill === undefined) {
    return {
      tag: "needsFacts",
      hole: {
        kind: "targetChoice",
        holeId: input.step.holeId,
        holeInstanceKey: input.step.holeInstanceKey,
        label: input.label,
        choices: [input.targetId],
        procedureRef: input.useRef,
        requiresTableSpatialFact: true,
      },
    };
  }
  return fill.value === input.targetId
    ? { tag: "fresh", facts: fill.spatialFacts ?? [] }
    : {
        tag: "invalid",
        message:
          "A use's fresh table facts must name the creature the attack hit.",
      };
}

/** One use offered at a point, with the body its owner's choice selects. */
export type TriggeredUseEntry = {
  readonly offered: OfferedTriggeredUse;
  readonly decide: (
    decisions: readonly BattleTriggeredUseDecisionFill[],
    point: BattleAttackOutcomePoint,
    earlier: EarlierTriggeredUses,
  ) =>
    | Exclude<TriggeredUseDecisionOutcome, { readonly tag: "chosen" }>
    | { readonly tag: "chosen"; readonly body: ChosenTriggeredUse };
};

/** An offered use with the body each of its choices selects. */
export function triggeredUseEntry<Choices extends TriggeredUseDecisionChoices>(
  offered: OfferedTriggeredUse<Choices>,
  body: (
    choice: Exclude<Choices[number], "decline">,
    earlier: EarlierTriggeredUses,
  ) => ChosenTriggeredUse,
): TriggeredUseEntry {
  return {
    offered,
    decide: (decisions, point, earlier) => {
      const decision = triggeredUseDecision(decisions, point, offered);
      return decision.tag === "chosen"
        ? { tag: "chosen", body: body(decision.choice, earlier) }
        : decision;
    },
  };
}

/** The input of the uses at one Outcome Point. */
type TriggeredUsesAtPointInput = {
  readonly state: BattleState;
  readonly fills: TriggeredUseFills;
  readonly point: BattleAttackOutcomePoint;
  readonly entries: readonly TriggeredUseEntry[];
};

/**
 * The uses offered at one Outcome Point, run as one operation: the point's
 * fills are checked against what it offered, the order of its uses is asked
 * when it offers two or more, and then each use in that order is decided and,
 * if chosen, runs. A question asked here carries no part of the point's
 * effects, so the caller keeps the state from before the point.
 */
export function resolveTriggeredUsesAtPoint(
  input: TriggeredUsesAtPointInput,
): TriggeredUseBodyResult {
  const ordered = orderedSimultaneousEffects(input, false);
  if (ordered.tag !== "ordered") return ordered;
  return runOrderedTriggeredUses(input, ordered.uses, NO_EARLIER_USES);
}

/**
 * The uses at a weapon attack's hit still to come after its damage, in the
 * order the turn's creature gave them, with what the uses before the damage
 * did.
 */
export type TriggeredUsesAfterAttackDamage = {
  readonly point: BattleAttackOutcomePoint;
  readonly entries: readonly TriggeredUseEntry[];
  readonly earlier: EarlierTriggeredUses;
};

/**
 * The uses offered at a weapon attack's hit, with the attack's damage among
 * the things that happen at the same time (ASSUMPTIONS.md A88): the point's
 * fills are checked, the order is asked when there are two or more things to
 * order (so one use and the damage ask it), and the uses ordered before the
 * damage are decided and run. The uses ordered after it come back, for
 * {@link resolveTriggeredUsesAfterAttackDamage} once the damage is dealt.
 */
export function resolveTriggeredUsesBeforeAttackDamage(
  input: TriggeredUsesAtPointInput,
):
  | (Extract<TriggeredUseBodyResult, { readonly tag: "ok" }> & {
      readonly afterDamage: TriggeredUsesAfterAttackDamage;
    })
  | Exclude<TriggeredUseBodyResult, { readonly tag: "ok" }> {
  const ordered = orderedSimultaneousEffects(input, true);
  if (ordered.tag !== "ordered") return ordered;
  const result = runOrderedTriggeredUses(input, ordered.uses, NO_EARLIER_USES);
  return result.tag === "ok"
    ? {
        ...result,
        afterDamage: {
          point: input.point,
          entries: ordered.usesAfterDamage,
          earlier: {
            relocatedCreatureIds: relocatedCreatureIds(
              result.shovePushes,
              result.movedCreatureIds,
            ),
          },
        },
      }
    : result;
}

/**
 * The uses a weapon attack's hit ordered after its damage, from the order its
 * fills give, for the hit's work that waited for a Reaction to the damage. The
 * entries are built on the battle as it now stands; a use no longer offered
 * there is left out.
 */
export function triggeredUsesAfterAttackDamageFromOrder(
  input: TriggeredUsesAtPointInput,
  earlier: EarlierTriggeredUses,
): TriggeredUsesAfterAttackDamage {
  const id = simultaneousEffectOrderHoleId(input.point);
  const effects =
    input.fills.orders.find((fill) => fill.holeId === id)?.value.effects ?? [];
  return {
    point: input.point,
    entries: usesAroundAttackDamage(input.entries, effects).after,
    earlier,
  };
}

/**
 * The uses ordered after a weapon attack's damage, decided and run on the
 * battle as the damage left it. A use whose creature, or a creature it acts
 * on, is dead (or gone from the battle) is not asked (ASSUMPTIONS.md A88).
 */
export function resolveTriggeredUsesAfterAttackDamage(input: {
  readonly state: BattleState;
  readonly fills: TriggeredUseFills;
  readonly afterDamage: TriggeredUsesAfterAttackDamage;
}): TriggeredUseBodyResult {
  const inPlay = input.afterDamage.entries.filter((entry) =>
    [entry.offered.actorId, ...entry.offered.actsOn].every((id) => {
      const creature = input.state.combatants.get(id);
      return creature !== undefined && !zeroHpLifecycleIsTerminal(creature);
    }),
  );
  return runOrderedTriggeredUses(
    {
      state: input.state,
      fills: input.fills,
      point: input.afterDamage.point,
    },
    inPlay,
    input.afterDamage.earlier,
  );
}

const NO_EARLIER_USES: EarlierTriggeredUses = {
  relocatedCreatureIds: new Set(),
};

type OrderedSimultaneousEffects =
  | {
      readonly tag: "ordered";
      /** The uses before the attack's damage, or all of them at a point without it. */
      readonly uses: readonly TriggeredUseEntry[];
      readonly usesAfterDamage: readonly TriggeredUseEntry[];
    }
  | Exclude<TriggeredUseBodyResult, { readonly tag: "ok" }>;

/**
 * The point's uses, and its attack's damage when `attackDamage`, in the order
 * the turn's creature gave them, after the point's fills are checked against
 * what it offered. Fewer than two things need no order, and the damage then
 * comes after the use, if any.
 */
function orderedSimultaneousEffects(
  input: TriggeredUsesAtPointInput,
  attackDamage: boolean,
): OrderedSimultaneousEffects {
  const offered = input.entries.map((entry) => entry.offered);
  const issue = triggeredUseFillsOfferedAtPointIssue(input.fills, input.point, {
    uses: offered,
    attackDamage,
  });
  if (issue !== null) return { tag: "invalid", message: issue };
  const options: readonly BattleSimultaneousEffectOrderOption[] = [
    ...offered.map(
      (use): BattleSimultaneousEffectOrderOption => ({
        kind: "triggeredUse",
        useRef: use.useRef,
        actorId: use.actorId,
        label: use.label,
      }),
    ),
    ...(attackDamage
      ? [{ kind: "attackDamage" as const, label: ATTACK_DAMAGE_LABEL }]
      : []),
  ];
  const [first, second, ...rest] = options;
  if (first === undefined || second === undefined) {
    return { tag: "ordered", uses: input.entries, usesAfterDamage: [] };
  }
  const id = simultaneousEffectOrderHoleId(input.point);
  const order = input.fills.orders.find((fill) => fill.holeId === id);
  if (order === undefined) {
    return {
      tag: "needsHoles",
      holes: [
        {
          kind: "simultaneousEffectOrder",
          holeId: id,
          holeInstanceKey: holeInstanceKey(String(id)),
          label: "Order the things that happen at the same time",
          actorId: currentActorId(input.state),
          point: input.point,
          effects: [first, second, ...rest],
        },
      ],
    };
  }
  const split = usesAroundAttackDamage(input.entries, order.value.effects);
  return { tag: "ordered", uses: split.before, usesAfterDamage: split.after };
}

/**
 * The entries of the uses an order lists, in its order: those before the
 * attack's damage, and those after it. An order without the damage lists
 * every use before.
 */
function usesAroundAttackDamage(
  entries: readonly TriggeredUseEntry[],
  effects: readonly BattleSimultaneousEffectRef[],
): {
  readonly before: readonly TriggeredUseEntry[];
  readonly after: readonly TriggeredUseEntry[];
} {
  return effects.reduce<{
    readonly before: readonly TriggeredUseEntry[];
    readonly after: readonly TriggeredUseEntry[];
    readonly damageOrdered: boolean;
  }>(
    (split, effect) =>
      Match.value(effect).pipe(
        Match.discriminatorsExhaustive("kind")({
          triggeredUse: (use) => {
            const uses = entries.filter(
              (entry) => entry.offered.useRef === use.useRef,
            );
            return split.damageOrdered
              ? { ...split, after: [...split.after, ...uses] }
              : { ...split, before: [...split.before, ...uses] };
          },
          attackDamage: () => ({ ...split, damageOrdered: true }),
        }),
      ),
    { before: [], after: [], damageOrdered: false },
  );
}

/** How an order hole names a weapon attack's own damage among its hit's uses. */
const ATTACK_DAMAGE_LABEL = "The attack's damage";

/**
 * Each use in order: its decision is asked when its turn comes, and a chosen
 * body runs on the battle the uses before it left, in full, before the next
 * use is asked. A use's steps are checked when its turn comes, since only
 * then is it known what it asks for.
 */
function runOrderedTriggeredUses(
  input: {
    readonly state: BattleState;
    readonly fills: TriggeredUseFills;
    readonly point: BattleAttackOutcomePoint;
  },
  entries: readonly TriggeredUseEntry[],
  before: EarlierTriggeredUses,
): TriggeredUseBodyResult {
  const offered = entries.map((entry) => entry.offered);
  let current = input.state;
  const shovePushes: BattleShovePushOutcome[] = [];
  const movedCreatureIds: CombatantId[] = [];
  for (const entry of entries) {
    const decision = entry.decide(input.fills.decisions, input.point, {
      relocatedCreatureIds: new Set([
        ...before.relocatedCreatureIds,
        ...relocatedCreatureIds(shovePushes, movedCreatureIds),
      ]),
    });
    if (decision.tag === "invalid") return decision;
    const issue = triggeredUseStepsIssue(
      input.fills,
      input.point,
      offered,
      entry.offered.useRef,
      decision.tag === "chosen" ? decision.body.followUps : [],
    );
    if (issue !== null) return { tag: "invalid", message: issue };
    if (decision.tag === "needsDecision") {
      return { tag: "needsHoles", holes: [decision.hole] };
    }
    if (decision.tag === "chosen") {
      const result = decision.body.run(current);
      if (result.tag !== "ok") return result;
      current = result.state;
      shovePushes.push(...result.shovePushes);
      movedCreatureIds.push(...result.movedCreatureIds);
    }
  }
  return { tag: "ok", state: current, shovePushes, movedCreatureIds };
}

function relocatedCreatureIds(
  shovePushes: readonly BattleShovePushOutcome[],
  movedCreatureIds: readonly CombatantId[],
): ReadonlySet<CombatantId> {
  return new Set([
    ...movedCreatureIds,
    ...shovePushes.flatMap((push) =>
      push.disposition.kind === "pushed" ? [push.targetId] : [],
    ),
  ]);
}

/**
 * The issue with a fill at one use's step that the use, now that its turn has
 * come, does not ask for: any step of a use not chosen (yet), or a step of a
 * chosen use with another kind of fill than its body asks for.
 */
function triggeredUseStepsIssue(
  fills: TriggeredUseFills,
  point: BattleAttackOutcomePoint,
  offered: readonly OfferedTriggeredUse[],
  useRef: BattleProcedureExecutionRef,
  followUps: readonly TriggeredUseFollowUp[],
): string | null {
  const unasked = fills.followUps.find(
    (fill) =>
      triggeredUseOfStep(fill.holeId, point, offered) === useRef &&
      !followUps.some(
        (followUp) =>
          followUp.holeId === fill.holeId && followUp.kind === fill.kind,
      ),
  );
  return unasked === undefined
    ? null
    : `A fill names a triggered use step the ${point.outcome} outcome did not ask for.`;
}

/**
 * The offered use a step's hole is keyed by: the one with the longest key the
 * hole id starts with, so a use ref that begins another's never claims its
 * steps.
 */
function triggeredUseOfStep(
  candidate: BattleHoleId,
  point: BattleAttackOutcomePoint,
  offered: readonly OfferedTriggeredUse[],
): BattleProcedureExecutionRef | null {
  let owner: {
    readonly useRef: BattleProcedureExecutionRef;
    readonly length: number;
  } | null = null;
  for (const use of offered) {
    const prefix = useStepPrefix(point, use.useRef);
    if (
      String(candidate).startsWith(prefix) &&
      (owner === null || prefix.length > owner.length)
    ) {
      owner = { useRef: use.useRef, length: prefix.length };
    }
  }
  return owner?.useRef ?? null;
}

/**
 * A step of a use on one creature of the attack, as the uses before it at the
 * point left the battle. No use at a point removes a creature from the
 * battle; a use whose creature has gone is invalid rather than acting on a
 * stale copy.
 */
export function withCombatantAtPoint(
  state: BattleState,
  combatantId: CombatantId,
  step: (combatant: BattleCreatureState) => TriggeredUseBodyResult,
): TriggeredUseBodyResult {
  const combatant = state.combatants.get(combatantId);
  /* v8 ignore start -- @preserve -- Internal invariant: no use at a point removes a creature from the battle. */
  if (combatant === undefined) {
    return {
      tag: "invalid",
      message: "A triggered use's creature left the battle before the use.",
    };
  }
  /* v8 ignore stop -- @preserve */
  return step(combatant);
}

/** The triggered use fills a command has received so far, by kind. */
export type ReceivedTriggeredUseFills = {
  readonly orders: BattleSimultaneousEffectOrderFill[];
  readonly decisions: BattleTriggeredUseDecisionFill[];
  readonly followUps: TriggeredUseFollowUpFill[];
};

export function receivedTriggeredUseFills(): ReceivedTriggeredUseFills {
  return { orders: [], decisions: [], followUps: [] };
}

/**
 * What became of a received fill: not a triggered use fill, kept, or refused
 * because its hole names no Outcome Point the act has (no point can ask for
 * it) or because its hole was already filled.
 */
export type TriggeredUseFillAdmission =
  | { readonly tag: "notTriggeredUse" }
  | { readonly tag: "admitted" }
  | { readonly tag: "unknownPoint" }
  | {
      readonly tag: "duplicate";
      readonly fill: "order" | "decision" | "followUp";
    };

/** Keeps a triggered use fill among the received fills of its kind, once per hole. */
export function admitTriggeredUseFill(
  received: ReceivedTriggeredUseFills,
  fill: BattleFill,
  points: readonly BattleAttackOutcomePoint[],
): TriggeredUseFillAdmission {
  if (fill.kind === "simultaneousEffectOrder") {
    return admitOnce(received.orders, fill, points, "order");
  }
  if (fill.kind === "triggeredUseDecision") {
    return admitOnce(received.decisions, fill, points, "decision");
  }
  const followUp = triggeredUseFollowUpFillOf(fill);
  return followUp === null
    ? { tag: "notTriggeredUse" }
    : admitOnce(received.followUps, followUp, points, "followUp");
}

function admitOnce<Fill extends { readonly holeId: BattleHoleId }>(
  received: Fill[],
  fill: Fill,
  points: readonly BattleAttackOutcomePoint[],
  kind: "order" | "decision" | "followUp",
): Exclude<TriggeredUseFillAdmission, { readonly tag: "notTriggeredUse" }> {
  if (!triggeredUseHoleNamesPoint(fill.holeId, points)) {
    return { tag: "unknownPoint" };
  }
  if (received.some((candidate) => candidate.holeId === fill.holeId)) {
    return { tag: "duplicate", fill: kind };
  }
  received.push(fill);
  return { tag: "admitted" };
}

/** Whether a triggered use hole belongs to one of these Outcome Points. */
export function triggeredUseHoleNamesPoint(
  candidate: BattleHoleId,
  points: readonly BattleAttackOutcomePoint[],
): boolean {
  return points.some((point) => String(candidate).startsWith(pointKey(point)));
}

/**
 * The issue with a fill at a point whose uses ask no follow-up: an order where
 * fewer than two uses were offered, or one that does not list every offered
 * use once; a decision for a use its trigger did not offer there (or the
 * attack never reached the point); or any follow-up. The Outcome Points
 * checked outside `resolveTriggeredUsesAtPoint` (Graze at a miss, and the
 * damage-dealt point of an attack that dealt no damage) check their fills
 * here, with nothing offered when the trigger did not fire.
 */
export function triggeredUseFillsAtPointIssue(
  fills: TriggeredUseFills,
  point: BattleAttackOutcomePoint,
  offered: readonly OfferedTriggeredUse[],
): string | null {
  const issue = triggeredUseFillsOfferedAtPointIssue(fills, point, {
    uses: offered,
    attackDamage: false,
  });
  if (issue !== null) return issue;
  const prefix = pointKey(point);
  const unrequested = fills.followUps.find((fill) =>
    String(fill.holeId).startsWith(prefix),
  );
  return unrequested === undefined
    ? null
    : `A fill names a triggered use step the ${point.outcome} outcome did not ask for.`;
}

/**
 * The issue with a fill at this point that the point could never ask for,
 * whatever its uses decide: an order it does not ask for, a decision for a use
 * it did not offer or with a choice the use does not offer, or a follow-up of
 * no offered use. Checked before any use
 * runs, since a later use's follow-ups are known only when its turn comes.
 */
function triggeredUseFillsOfferedAtPointIssue(
  fills: TriggeredUseFills,
  point: BattleAttackOutcomePoint,
  simultaneous: SimultaneousEffects,
): string | null {
  const orderIssue = simultaneousEffectOrderIssue(fills, point, simultaneous);
  if (orderIssue !== null) return orderIssue;
  const offered = simultaneous.uses;
  const prefix = pointKey(point);
  const offeredIds = new Set(
    offered.map((use) => String(triggeredUseDecisionHoleId(point, use.useRef))),
  );
  const unoffered = fills.decisions.find(
    (fill) =>
      String(fill.holeId).startsWith(prefix) &&
      !offeredIds.has(String(fill.holeId)),
  );
  if (unoffered !== undefined) {
    return `A triggered use decision names a use the ${point.outcome} outcome did not offer.`;
  }
  const offChoice = fills.decisions.find((fill) =>
    offered.some(
      (use) =>
        triggeredUseDecisionHoleId(point, use.useRef) === fill.holeId &&
        !use.choices.some((choice) => choice === fill.value),
    ),
  );
  if (offChoice !== undefined) {
    return "A triggered use decision must choose one of the choices its hole offers.";
  }
  const ofNoOfferedUse = fills.followUps.find(
    (fill) =>
      String(fill.holeId).startsWith(prefix) &&
      triggeredUseOfStep(fill.holeId, point, offered) === null,
  );
  return ofNoOfferedUse === undefined
    ? null
    : `A fill names a triggered use step the ${point.outcome} outcome did not ask for.`;
}

/** What happens at a point at the same time. */
type SimultaneousEffects = {
  readonly uses: readonly OfferedTriggeredUse[];
  /** Whether the attack's own damage is among them (a weapon attack's hit). */
  readonly attackDamage: boolean;
};

/** One thing at a point, as a key: a use's ref, or `#damage`, which no use ref is. */
function simultaneousEffectKey(effect: BattleSimultaneousEffectRef): string {
  return Match.value(effect).pipe(
    Match.discriminatorsExhaustive("kind")({
      triggeredUse: (use) => String(use.useRef),
      attackDamage: () => "#damage",
    }),
  );
}

/**
 * The issue with the order fill at this point: the point asks for an order
 * only in its one order hole, only when two or more things happen there, and
 * the order lists each of them once.
 */
function simultaneousEffectOrderIssue(
  fills: TriggeredUseFills,
  point: BattleAttackOutcomePoint,
  simultaneous: SimultaneousEffects,
): string | null {
  const id = simultaneousEffectOrderHoleId(point);
  const prefix = pointKey(point);
  const misnamed = fills.orders.find(
    (fill) => String(fill.holeId).startsWith(prefix) && fill.holeId !== id,
  );
  if (misnamed !== undefined) {
    return `A simultaneous effect order names a hole the ${point.outcome} outcome does not ask for.`;
  }
  const order = fills.orders.find((fill) => fill.holeId === id);
  if (order === undefined) return null;
  const expected = [
    ...simultaneous.uses.map((use) =>
      simultaneousEffectKey({ kind: "triggeredUse", useRef: use.useRef }),
    ),
    ...(simultaneous.attackDamage
      ? [simultaneousEffectKey({ kind: "attackDamage" })]
      : []),
  ];
  if (expected.length < 2) {
    return `A simultaneous effect order names the ${point.outcome} outcome, where fewer than two things happen.`;
  }
  const listed = order.value.effects.map(simultaneousEffectKey);
  const listsEachOnce =
    listed.length === expected.length &&
    new Set(listed).size === listed.length &&
    expected.every((key) => listed.includes(key));
  return listsEachOnce
    ? null
    : "A simultaneous effect order must list each thing that happens at its point once.";
}

/** Whether the command received any triggered use fill. */
export function triggeredUseFillsArePresent(fills: TriggeredUseFills): boolean {
  return (
    fills.orders.length > 0 ||
    fills.decisions.length > 0 ||
    fills.followUps.length > 0
  );
}

/** Whether any triggered use fill names a point of this attack roll. */
export function triggeredUseFillsNameAttack(
  fills: TriggeredUseFills,
  attackRollHoleId: BattleHoleId,
): boolean {
  const prefix = `${TRIGGERED_USE_HOLE_ID_PREFIX}${String(attackRollHoleId)}:`;
  return [...fills.orders, ...fills.decisions, ...fills.followUps].some(
    (fill) => String(fill.holeId).startsWith(prefix),
  );
}
