// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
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
  BattleState,
  BattleTriggeredUseDecisionFill,
  BattleTriggeredUseDecisionHole,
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

/**
 * Triggered uses: a record whose Attack Outcome Trigger fires at a point of an
 * attack, and whose body then runs at that point.
 *
 * A use whose text says its owner "can" use it is offered with one
 * `triggeredUseDecision` hole, keyed by the point and the use's record: take
 * it or decline it, or pick one of its body's effects or decline. A use that
 * just happens (Sap) is not asked. A decision for a use the point did not
 * offer is invalid, so a use can't run where its trigger did not fire.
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

/** A use its trigger offered at one point, before its owner decides. */
export type OfferedTriggeredUse<
  Choices extends TriggeredUseDecisionChoices = TriggeredUseDecisionChoices,
> = {
  readonly useRef: BattleProcedureExecutionRef;
  readonly actorId: CombatantId;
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
  const key = `${useKey(point, useRef)}:${step}`;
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
    }
  | {
      readonly tag: "needsHoles";
      readonly holes: ReadonlyNonEmptyArray<BattleOrdinaryHole>;
    }
  | { readonly tag: "invalid"; readonly message: string };

/** One use offered at a point, with the body its owner's choice selects. */
export type TriggeredUseEntry = {
  readonly offered: OfferedTriggeredUse;
  readonly decide: (
    decisions: readonly BattleTriggeredUseDecisionFill[],
    point: BattleAttackOutcomePoint,
  ) =>
    | Exclude<TriggeredUseDecisionOutcome, { readonly tag: "chosen" }>
    | { readonly tag: "chosen"; readonly body: ChosenTriggeredUse };
};

/** An offered use with the body each of its choices selects. */
export function triggeredUseEntry<Choices extends TriggeredUseDecisionChoices>(
  offered: OfferedTriggeredUse<Choices>,
  body: (choice: Exclude<Choices[number], "decline">) => ChosenTriggeredUse,
): TriggeredUseEntry {
  return {
    offered,
    decide: (decisions, point) => {
      const decision = triggeredUseDecision(decisions, point, offered);
      return decision.tag === "chosen"
        ? { tag: "chosen", body: body(decision.choice) }
        : decision;
    },
  };
}

/**
 * The uses offered at one Outcome Point, run as one operation: the point's
 * fills are checked against what it offered, each offered use's decision is
 * asked, and then the chosen bodies run in the order given. A question asked
 * here carries no part of the point's effects, so the caller keeps the state
 * from before the point.
 */
export function resolveTriggeredUsesAtPoint(input: {
  readonly state: BattleState;
  readonly fills: TriggeredUseFills;
  readonly point: BattleAttackOutcomePoint;
  readonly entries: readonly TriggeredUseEntry[];
}): TriggeredUseBodyResult {
  const decisions = input.entries.map((entry) =>
    entry.decide(input.fills.decisions, input.point),
  );
  const bodies = decisions.flatMap((decision) =>
    decision.tag === "chosen" ? [decision.body] : [],
  );
  const issue = triggeredUseFillsAtPointIssue(
    input.fills,
    input.point,
    input.entries.map((entry) => entry.offered),
    bodies.flatMap((body) => body.followUps),
  );
  if (issue !== null) return { tag: "invalid", message: issue };
  const invalid = decisions.find((decision) => decision.tag === "invalid");
  if (invalid !== undefined) return invalid;
  const unanswered = decisions.find(
    (decision) => decision.tag === "needsDecision",
  );
  if (unanswered !== undefined) {
    return { tag: "needsHoles", holes: [unanswered.hole] };
  }
  return runTriggeredUseBodies(input.state, bodies);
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

function runTriggeredUseBodies(
  state: BattleState,
  bodies: readonly ChosenTriggeredUse[],
): TriggeredUseBodyResult {
  let current = state;
  const shovePushes: BattleShovePushOutcome[] = [];
  for (const body of bodies) {
    const result = body.run(current);
    if (result.tag !== "ok") return result;
    current = result.state;
    shovePushes.push(...result.shovePushes);
  }
  return { tag: "ok", state: current, shovePushes };
}

/** The triggered use fills a command has received so far, by kind. */
export type ReceivedTriggeredUseFills = {
  readonly decisions: BattleTriggeredUseDecisionFill[];
  readonly followUps: TriggeredUseFollowUpFill[];
};

export function receivedTriggeredUseFills(): ReceivedTriggeredUseFills {
  return { decisions: [], followUps: [] };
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
  | { readonly tag: "duplicate"; readonly fill: "decision" | "followUp" };

/** Keeps a triggered use fill among the received fills of its kind, once per hole. */
export function admitTriggeredUseFill(
  received: ReceivedTriggeredUseFills,
  fill: BattleFill,
  points: readonly BattleAttackOutcomePoint[],
): TriggeredUseFillAdmission {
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
  kind: "decision" | "followUp",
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
 * The issue with a fill at this point that the point did not ask for: a
 * decision for a use its trigger did not offer there (or the attack never
 * reached the point), or a follow-up no chosen use requested, or of another
 * kind than it asked for. Every Outcome Point an attack can reach checks its
 * fills here, with nothing offered when its trigger did not fire.
 */
export function triggeredUseFillsAtPointIssue(
  fills: TriggeredUseFills,
  point: BattleAttackOutcomePoint,
  offered: readonly OfferedTriggeredUse[],
  requestedFollowUps: readonly TriggeredUseFollowUp[],
): string | null {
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
  const unrequested = fills.followUps.find(
    (fill) =>
      String(fill.holeId).startsWith(prefix) &&
      !requestedFollowUps.some(
        (followUp) =>
          followUp.holeId === fill.holeId && followUp.kind === fill.kind,
      ),
  );
  return unrequested === undefined
    ? null
    : `A fill names a triggered use step the ${point.outcome} outcome did not ask for.`;
}

/** Whether the command received any triggered use fill. */
export function triggeredUseFillsArePresent(fills: TriggeredUseFills): boolean {
  return fills.decisions.length > 0 || fills.followUps.length > 0;
}

/** Whether any triggered use fill names a point of this attack roll. */
export function triggeredUseFillsNameAttack(
  fills: TriggeredUseFills,
  attackRollHoleId: BattleHoleId,
): boolean {
  const prefix = `${TRIGGERED_USE_HOLE_ID_PREFIX}${String(attackRollHoleId)}:`;
  return [...fills.decisions, ...fills.followUps].some((fill) =>
    String(fill.holeId).startsWith(prefix),
  );
}
