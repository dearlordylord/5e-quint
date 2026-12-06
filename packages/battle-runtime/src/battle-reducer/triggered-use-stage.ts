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
  BattleHitOrderResumePoint,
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
 *
 * A use whose body is another attack (Cleave's, Horde Breaker's) is a follow-up
 * attack. It is ordered with the other things at the hit, after the attack's
 * damage. When its turn comes the run stops and hands it to the attack
 * procedure, which makes the attack, with its own questions and Reaction
 * windows, and then resumes the run after it.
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
export type TriggeredUseBodyEntry = {
  readonly kind: "body";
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
): TriggeredUseBodyEntry {
  return {
    kind: "body",
    offered,
    decide: (decisions, point, earlier) => {
      const decision = triggeredUseDecision(decisions, point, offered);
      return decision.tag === "chosen"
        ? { tag: "chosen", body: body(decision.choice, earlier) }
        : decision;
    },
  };
}

/**
 * A follow-up attack its trigger offered at a hit. Its owner decides it in
 * the attack's own steps when its turn comes, and it acts on a creature the
 * attack procedure asks for then, so only its owner must still be alive for a
 * turn after the damage.
 */
export type OfferedFollowUpAttack = {
  readonly useRef: BattleProcedureExecutionRef;
  /** The procedure that makes the attack when its turn comes. */
  readonly procedure: FollowUpAttackProcedure;
  readonly actorId: CombatantId;
  readonly label: string;
};

/** The procedures that make a follow-up attack at a hit. */
export const FOLLOW_UP_ATTACK_PROCEDURES = [
  "weaponMasteryCleave",
  "huntersPreyHordeBreaker",
] as const;

export type FollowUpAttackProcedure =
  (typeof FOLLOW_UP_ATTACK_PROCEDURES)[number];

/** A follow-up attack offered at a hit, which the attack procedure makes. */
export type FollowUpAttackEntry = {
  readonly kind: "followUpAttack";
  readonly offered: OfferedFollowUpAttack;
};

export function followUpAttackEntry(
  offered: OfferedFollowUpAttack,
): FollowUpAttackEntry {
  return { kind: "followUpAttack", offered };
}

/** One thing offered at a point: a use with a body, or a follow-up attack. */
export type TriggeredUseEntry = TriggeredUseBodyEntry | FollowUpAttackEntry;

/**
 * The run of a point's uses stopped at a follow-up attack, whose turn has
 * come: the uses before it ran, and what they did is kept for the uses after
 * it.
 */
export type FollowUpAttackTurn = {
  readonly tag: "followUpAttack";
  readonly useRef: BattleProcedureExecutionRef;
  readonly procedure: FollowUpAttackProcedure;
  readonly state: BattleState;
  readonly shovePushes: readonly BattleShovePushOutcome[];
  readonly movedCreatureIds: readonly CombatantId[];
  /** What the uses before the follow-up attack did, its own run included. */
  readonly earlier: EarlierTriggeredUses;
  /** The things ordered after the follow-up attack, still to come. */
  readonly remaining: readonly TriggeredUseEntry[];
};

/** The input of the uses at one Outcome Point. */
type TriggeredUsesAtPointInput<
  Entry extends TriggeredUseEntry = TriggeredUseBodyEntry,
> = {
  readonly state: BattleState;
  readonly fills: TriggeredUseFills;
  readonly point: BattleAttackOutcomePoint;
  readonly entries: readonly Entry[];
};

/**
 * The input of the uses at a weapon attack's hit, where the attack's damage
 * happens too. `damageUses` are the uses whose effect joins the damage
 * (Sneak Attack's extra dice): they are not ordered on their own, and each is
 * decided when the damage's turn comes.
 */
type AttackHitUsesAtPointInput =
  TriggeredUsesAtPointInput<TriggeredUseEntry> & {
    readonly damageUses: readonly OfferedTriggeredUse[];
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
  const ordered = orderedSimultaneousEffects(input, NO_ATTACK_DAMAGE);
  if (ordered.tag !== "ordered") return ordered;
  return runOrderedTriggeredUses(input, ordered.uses, NO_EARLIER_USES);
}

/** The uses at an attack's hit that ran, and the uses joining its damage that their owners took. */
type TriggeredUsesWithDamageUses = Extract<
  TriggeredUseBodyResult,
  { readonly tag: "ok" }
> & {
  /** The uses joining the damage that their owners took. */
  readonly chosenDamageUses: readonly BattleProcedureExecutionRef[];
};

/**
 * The one way the uses at an attack's hit are run: the point's fills are
 * checked and its order asked, the uses ordered before the damage (all of
 * them, when the damage is not among the things there) are decided and run,
 * and then each use that joins the damage is decided.
 */
function runTriggeredUsesWithDamageUses(
  input: AttackHitUsesAtPointInput,
  attackDamage: boolean,
):
  | {
      readonly tag: "ok";
      readonly result: TriggeredUsesWithDamageUses;
      readonly usesAfterDamage: readonly TriggeredUseEntry[];
    }
  | Exclude<TriggeredUseBodyResult, { readonly tag: "ok" }> {
  const ordered = orderedSimultaneousEffects(input, {
    attackDamage,
    damageUses: input.damageUses,
  });
  if (ordered.tag !== "ordered") return ordered;
  const result = runOrderedTriggeredUses(input, ordered.uses, NO_EARLIER_USES);
  if (result.tag !== "ok") return result;
  const damageUses = attackDamageUsesDecided(
    input.fills.decisions,
    input.point,
    input.damageUses,
  );
  return damageUses.tag === "decided"
    ? {
        tag: "ok",
        result: { ...result, chosenDamageUses: damageUses.chosen },
        usesAfterDamage: ordered.usesAfterDamage,
      }
    : damageUses;
}

/**
 * {@link resolveTriggeredUsesAtPoint} at the hit of an attack whose damage is
 * not ordered among the things there (a follow-up attack's), with the uses
 * that join that damage decided once the uses at the point have run.
 */
export function resolveTriggeredUsesAtPointWithDamageUses(
  input: AttackHitUsesAtPointInput,
):
  | TriggeredUsesWithDamageUses
  | Exclude<TriggeredUseBodyResult, { readonly tag: "ok" }> {
  const run = runTriggeredUsesWithDamageUses(input, false);
  return run.tag === "ok" ? run.result : run;
}

/**
 * The things at a weapon attack's hit still to come after its damage, in the
 * order the turn's creature gave them, with what the uses before them did.
 */
export type TriggeredUsesAfterAttackDamage = {
  readonly point: BattleAttackOutcomePoint;
  readonly entries: readonly TriggeredUseEntry[];
  readonly earlier: EarlierTriggeredUses;
  /**
   * The uses the hit offered to join its damage, whose decisions stay among
   * the hit's fills.
   */
  readonly damageUses: readonly OfferedTriggeredUse[];
};

/**
 * The uses offered at a weapon attack's hit, with the attack's damage among
 * the things that happen at the same time (ASSUMPTIONS.md A88): the point's
 * fills are checked, the order is asked when the things there could come in
 * more than one order (so one use and the damage ask it), and the uses ordered
 * before the damage are decided and run. Then the damage's turn comes, and
 * each use that joins it is decided; the chosen ones come back with the
 * things ordered after the damage, for
 * {@link resolveTriggeredUsesAfterAttackDamage} once the damage is dealt.
 */
export function resolveTriggeredUsesBeforeAttackDamage(
  input: AttackHitUsesAtPointInput,
):
  | (TriggeredUsesWithDamageUses & {
      readonly afterDamage: TriggeredUsesAfterAttackDamage;
    })
  | Exclude<TriggeredUseBodyResult, { readonly tag: "ok" }> {
  const run = runTriggeredUsesWithDamageUses(input, true);
  if (run.tag !== "ok") return run;
  return {
    ...run.result,
    afterDamage: {
      point: input.point,
      entries: run.usesAfterDamage,
      damageUses: input.damageUses,
      earlier: {
        relocatedCreatureIds: relocatedCreatureIds(
          run.result.shovePushes,
          run.result.movedCreatureIds,
        ),
      },
    },
  };
}

/**
 * The decisions of the uses that join a weapon attack's damage, asked
 * together when the damage's turn comes.
 */
function attackDamageUsesDecided(
  decisions: readonly BattleTriggeredUseDecisionFill[],
  point: BattleAttackOutcomePoint,
  damageUses: readonly OfferedTriggeredUse[],
):
  | {
      readonly tag: "decided";
      readonly chosen: readonly BattleProcedureExecutionRef[];
    }
  | Exclude<TriggeredUseBodyResult, { readonly tag: "ok" }> {
  const chosen: BattleProcedureExecutionRef[] = [];
  const holes: BattleTriggeredUseDecisionHole[] = [];
  for (const use of damageUses) {
    const decision = triggeredUseDecision(decisions, point, use);
    if (decision.tag === "invalid") return decision;
    if (decision.tag === "needsDecision") holes.push(decision.hole);
    if (decision.tag === "chosen") chosen.push(use.useRef);
  }
  const [first, ...rest] = holes;
  return first === undefined
    ? { tag: "decided", chosen }
    : { tag: "needsHoles", holes: [first, ...rest] };
}

/**
 * The things a weapon attack's hit ordered after `resumeAfter` (its damage, or
 * a follow-up attack ordered after the damage), from the order its fills give,
 * for the hit's work that waited for a Reaction or a follow-up attack. The
 * entries are built on the battle as it now stands; a use no longer offered
 * there is left out. Without an order fill the hit had no use after its damage
 * and at most one follow-up attack, which comes right after the damage. An
 * order that does not list `resumeAfter` is invalid.
 */
export function triggeredUsesAfterAttackDamageFromOrder(
  input: AttackHitUsesAtPointInput,
  earlier: EarlierTriggeredUses,
  resumeAfter: BattleHitOrderResumePoint,
):
  | { readonly tag: "ok"; readonly afterDamage: TriggeredUsesAfterAttackDamage }
  | { readonly tag: "invalid"; readonly message: string } {
  const id = simultaneousEffectOrderHoleId(input.point);
  const order = input.fills.orders.find((fill) => fill.holeId === id);
  if (order === undefined) {
    // A body and the damage would have required an order at the hit.
    // The implicit follow-up attack uses its own decision hole.
    const issue = triggeredUseFillsAtPointIssue(
      input.fills,
      input.point,
      input.damageUses,
    );
    if (issue !== null) return { tag: "invalid", message: issue };
    return {
      tag: "ok",
      afterDamage: {
        point: input.point,
        entries: thingsAfterWithoutOrder(input.entries, resumeAfter),
        earlier,
        damageUses: input.damageUses,
      },
    };
  }
  const resumeKey = simultaneousEffectKey(resumePointEffect(resumeAfter));
  const index = order.value.effects.findIndex(
    (effect) => simultaneousEffectKey(effect) === resumeKey,
  );
  if (index === -1) {
    return {
      tag: "invalid",
      message:
        "A simultaneous effect order does not list the thing the hit's work resumes after.",
    };
  }
  return {
    tag: "ok",
    afterDamage: {
      point: input.point,
      entries: order.value.effects
        .slice(index + 1)
        .flatMap((effect) => entriesOfEffect(input.entries, effect)),
      earlier,
      damageUses: input.damageUses,
    },
  };
}

/**
 * The things after `resumeAfter` at a hit that asked no order: the one
 * follow-up attack, if any, right after the damage, and nothing after it.
 */
function thingsAfterWithoutOrder(
  entries: readonly TriggeredUseEntry[],
  resumeAfter: BattleHitOrderResumePoint,
): readonly TriggeredUseEntry[] {
  return Match.value(resumeAfter).pipe(
    Match.discriminatorsExhaustive("kind")({
      attackDamage: () => followUpAttackEntries(entries),
      followUpAttack: () => [],
    }),
  );
}

/** The thing in a hit's order that a resume point names. */
function resumePointEffect(
  resumeAfter: BattleHitOrderResumePoint,
): BattleSimultaneousEffectRef {
  return Match.value(resumeAfter).pipe(
    Match.discriminatorsExhaustive("kind")({
      attackDamage: (): BattleSimultaneousEffectRef => ({
        kind: "attackDamage",
      }),
      followUpAttack: ({ useRef }): BattleSimultaneousEffectRef => ({
        kind: "triggeredUse",
        useRef,
      }),
    }),
  );
}

/**
 * The things ordered after a weapon attack's damage, decided and run on the
 * battle as the damage left it, until a follow-up attack's turn comes. A use
 * whose creature, or a creature it acts on, is dead (or gone from the battle)
 * is not asked (ASSUMPTIONS.md A88).
 */
export function resolveTriggeredUsesAfterAttackDamage(input: {
  readonly state: BattleState;
  readonly fills: TriggeredUseFills;
  readonly afterDamage: TriggeredUsesAfterAttackDamage;
}): TriggeredUseBodyResult | FollowUpAttackTurn {
  const inPlay = input.afterDamage.entries.filter((entry) =>
    creaturesOfEntry(entry).every((id) => {
      const creature = input.state.combatants.get(id);
      return creature !== undefined && !zeroHpLifecycleIsTerminal(creature);
    }),
  );
  return runOrderedThingsToFollowUpAttack(
    {
      state: input.state,
      fills: input.fills,
      point: input.afterDamage.point,
    },
    inPlay,
    input.afterDamage.earlier,
  );
}

/**
 * The uses ordered after the damage of an attack whose hit offers no follow-up
 * attack (a Reaction attack): the run never stops for one, and a follow-up
 * attack among the things after the damage is invalid.
 */
export function resolveTriggeredUseBodiesAfterAttackDamage(
  input: Parameters<typeof resolveTriggeredUsesAfterAttackDamage>[0],
): TriggeredUseBodyResult {
  const result = resolveTriggeredUsesAfterAttackDamage(input);
  return result.tag === "followUpAttack"
    ? {
        tag: "invalid",
        message:
          "A follow-up attack is ordered after the damage of an attack that offers none.",
      }
    : result;
}

/** The creatures that must be alive for a thing after the damage to happen. */
function creaturesOfEntry(entry: TriggeredUseEntry): readonly CombatantId[] {
  return Match.value(entry).pipe(
    Match.discriminatorsExhaustive("kind")({
      body: ({ offered }) => [offered.actorId, ...offered.actsOn],
      followUpAttack: ({ offered }) => [offered.actorId],
    }),
  );
}

const NO_EARLIER_USES: EarlierTriggeredUses = {
  relocatedCreatureIds: new Set(),
};

/**
 * Whether a point orders an attack's damage among its things, and the uses
 * that join the damage.
 */
type AttackDamageAtPoint = {
  readonly attackDamage: boolean;
  readonly damageUses: readonly OfferedTriggeredUse[];
};

const NO_ATTACK_DAMAGE: AttackDamageAtPoint = {
  attackDamage: false,
  damageUses: [],
};

type OrderedSimultaneousEffects =
  | {
      readonly tag: "ordered";
      /** The uses before the attack's damage, or all of them at a point without it. */
      readonly uses: readonly TriggeredUseBodyEntry[];
      readonly usesAfterDamage: readonly TriggeredUseEntry[];
    }
  | Exclude<TriggeredUseBodyResult, { readonly tag: "ok" }>;

/**
 * The point's uses and follow-up attacks, and its attack's damage when
 * `attackDamage`, in the order the turn's creature gave them, after the
 * point's fills are checked against what it offered. A follow-up attack comes
 * after the damage, so the order is asked when two or more of the uses and the
 * damage, or two or more follow-up attacks, are there. Otherwise the uses come
 * first, then the damage, then the follow-up attack, if any.
 */
function orderedSimultaneousEffects(
  input: TriggeredUsesAtPointInput<TriggeredUseEntry>,
  { attackDamage, damageUses }: AttackDamageAtPoint,
): OrderedSimultaneousEffects {
  const uses = useBodyEntries(input.entries);
  const followUpAttacks = followUpAttackEntries(input.entries);
  const issue = triggeredUseFillsOfferedAtPointIssue(input.fills, input.point, {
    uses: uses.map((entry) => entry.offered),
    followUpAttacks: followUpAttacks.map((entry) => entry.offered),
    attackDamage,
    damageUses,
  });
  if (issue !== null) return { tag: "invalid", message: issue };
  const freelyOrdered: readonly BattleSimultaneousEffectOrderOption[] = [
    ...uses.map((entry) => simultaneousEffectOrderOption(entry.offered)),
    ...(attackDamage
      ? [{ kind: "attackDamage" as const, label: ATTACK_DAMAGE_LABEL }]
      : []),
  ];
  const [first, second, ...rest] = [
    ...freelyOrdered,
    ...followUpAttacks.map((entry) =>
      simultaneousEffectOrderOption(entry.offered),
    ),
  ];
  if (
    first === undefined ||
    second === undefined ||
    comeInOneOrder(freelyOrdered.length, followUpAttacks.length)
  ) {
    return { tag: "ordered", uses, usesAfterDamage: followUpAttacks };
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
  return usesAroundAttackDamage(input.entries, order.value.effects);
}

function useBodyEntries(
  entries: readonly TriggeredUseEntry[],
): readonly TriggeredUseBodyEntry[] {
  return entries.flatMap((entry) =>
    Match.value(entry).pipe(
      Match.discriminatorsExhaustive("kind")({
        body: (body) => [body],
        followUpAttack: () => [],
      }),
    ),
  );
}

function followUpAttackEntries(
  entries: readonly TriggeredUseEntry[],
): readonly FollowUpAttackEntry[] {
  return entries.flatMap((entry) =>
    Match.value(entry).pipe(
      Match.discriminatorsExhaustive("kind")({
        body: () => [],
        followUpAttack: (followUpAttack) => [followUpAttack],
      }),
    ),
  );
}

/**
 * Whether the things at a point come in only one order: fewer than two of the
 * uses and the damage, which are ordered freely, and fewer than two follow-up
 * attacks, which come after the damage.
 */
function comeInOneOrder(
  freelyOrderedCount: number,
  followUpAttackCount: number,
): boolean {
  return freelyOrderedCount < 2 && followUpAttackCount < 2;
}

function simultaneousEffectOrderOption(
  offered: OfferedTriggeredUse | OfferedFollowUpAttack,
): BattleSimultaneousEffectOrderOption {
  return {
    kind: "triggeredUse",
    useRef: offered.useRef,
    actorId: offered.actorId,
    label: offered.label,
  };
}

/** The entries an order's effect names: none for the attack's damage. */
function entriesOfEffect(
  entries: readonly TriggeredUseEntry[],
  effect: BattleSimultaneousEffectRef,
): readonly TriggeredUseEntry[] {
  return Match.value(effect).pipe(
    Match.discriminatorsExhaustive("kind")({
      triggeredUse: (use) =>
        entries.filter((entry) => entry.offered.useRef === use.useRef),
      attackDamage: () => [],
    }),
  );
}

/**
 * The entries of the things an order lists, in its order: the uses before the
 * attack's damage, and the things after it. An order without the damage lists
 * every use before. An order that puts a follow-up attack before the damage is
 * refused: a follow-up attack is made once the damage is dealt.
 */
function usesAroundAttackDamage(
  entries: readonly TriggeredUseEntry[],
  effects: readonly BattleSimultaneousEffectRef[],
): OrderedSimultaneousEffects {
  const split = effects.reduce<{
    readonly before: readonly TriggeredUseEntry[];
    readonly after: readonly TriggeredUseEntry[];
    readonly damageOrdered: boolean;
  }>(
    (current, effect) =>
      Match.value(effect).pipe(
        Match.discriminatorsExhaustive("kind")({
          attackDamage: () => ({ ...current, damageOrdered: true }),
          triggeredUse: (use) =>
            current.damageOrdered
              ? {
                  ...current,
                  after: [...current.after, ...entriesOfEffect(entries, use)],
                }
              : {
                  ...current,
                  before: [...current.before, ...entriesOfEffect(entries, use)],
                },
        }),
      ),
    { before: [], after: [], damageOrdered: false },
  );
  const usesBefore = useBodyEntries(split.before);
  return usesBefore.length === split.before.length
    ? { tag: "ordered", uses: usesBefore, usesAfterDamage: split.after }
    : {
        tag: "invalid",
        message:
          "A simultaneous effect order must put each follow-up attack after the attack's damage.",
      };
}

/** How an order hole names a weapon attack's own damage among its hit's uses. */
const ATTACK_DAMAGE_LABEL = "The attack's damage";

type OrderedUsesInput = {
  readonly state: BattleState;
  readonly fills: TriggeredUseFills;
  readonly point: BattleAttackOutcomePoint;
};

/**
 * Each use in order: its decision is asked when its turn comes, and a chosen
 * body runs on the battle the uses before it left, in full, before the next
 * use is asked. A use's steps are checked when its turn comes, since only then
 * is it known what it asks for.
 */
function runOrderedTriggeredUses(
  input: OrderedUsesInput,
  entries: readonly TriggeredUseBodyEntry[],
  before: EarlierTriggeredUses,
): TriggeredUseBodyResult {
  return runUseBodies(
    input,
    entries,
    before,
    entries.map((entry) => entry.offered),
  );
}

/**
 * The things ordered after a weapon attack's damage, run as
 * {@link runOrderedTriggeredUses} runs uses until a follow-up attack's turn
 * comes, where the run stops and hands back what is still to come.
 */
function runOrderedThingsToFollowUpAttack(
  input: OrderedUsesInput,
  entries: readonly TriggeredUseEntry[],
  before: EarlierTriggeredUses,
): TriggeredUseBodyResult | FollowUpAttackTurn {
  const offered = useBodyEntries(entries).map((entry) => entry.offered);
  const followUpAttack = followUpAttackEntries(entries)[0];
  if (followUpAttack === undefined) {
    return runUseBodies(input, useBodyEntries(entries), before, offered);
  }
  const index = entries.indexOf(followUpAttack);
  const ran = runUseBodies(
    input,
    useBodyEntries(entries.slice(0, index)),
    before,
    offered,
  );
  if (ran.tag !== "ok") return ran;
  return {
    tag: "followUpAttack",
    useRef: followUpAttack.offered.useRef,
    procedure: followUpAttack.offered.procedure,
    state: ran.state,
    shovePushes: ran.shovePushes,
    movedCreatureIds: ran.movedCreatureIds,
    earlier: {
      relocatedCreatureIds: new Set([
        ...before.relocatedCreatureIds,
        ...relocatedCreatureIds(ran.shovePushes, ran.movedCreatureIds),
      ]),
    },
    remaining: entries.slice(index + 1),
  };
}

/**
 * The uses' bodies in order. `offered` is every use offered with them, by
 * which a step's fill is matched to its use.
 */
function runUseBodies(
  input: OrderedUsesInput,
  entries: readonly TriggeredUseBodyEntry[],
  before: EarlierTriggeredUses,
  offered: readonly OfferedTriggeredUse[],
): TriggeredUseBodyResult {
  let current = input.state;
  const shovePushes: BattleShovePushOutcome[] = [];
  const movedCreatureIds: CombatantId[] = [];
  for (const entry of entries) {
    const earlier = {
      relocatedCreatureIds: new Set([
        ...before.relocatedCreatureIds,
        ...relocatedCreatureIds(shovePushes, movedCreatureIds),
      ]),
    };
    const decision = entry.decide(input.fills.decisions, input.point, earlier);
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
    followUpAttacks: [],
    attackDamage: false,
    damageUses: [],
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
 * no offered use with a body. Checked before any use
 * runs, since a later use's follow-ups are known only when its turn comes.
 */
function triggeredUseFillsOfferedAtPointIssue(
  fills: TriggeredUseFills,
  point: BattleAttackOutcomePoint,
  simultaneous: SimultaneousEffects,
): string | null {
  const orderIssue = simultaneousEffectOrderIssue(fills, point, simultaneous);
  if (orderIssue !== null) return orderIssue;
  const offered = [...simultaneous.uses, ...simultaneous.damageUses];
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
  // A use joining the damage has no body, so it asks for no steps.
  const ofNoOfferedUse = fills.followUps.find(
    (fill) =>
      String(fill.holeId).startsWith(prefix) &&
      triggeredUseOfStep(fill.holeId, point, simultaneous.uses) === null,
  );
  return ofNoOfferedUse === undefined
    ? null
    : `A fill names a triggered use step the ${point.outcome} outcome did not ask for.`;
}

/** What happens at a point at the same time. */
type SimultaneousEffects = {
  readonly uses: readonly OfferedTriggeredUse[];
  /** The follow-up attacks, which come after the attack's damage. */
  readonly followUpAttacks: readonly OfferedFollowUpAttack[];
  /** Whether the attack's own damage is among them (a weapon attack's hit). */
  readonly attackDamage: boolean;
  /** The uses that join the attack's damage, decided but not ordered. */
  readonly damageUses: readonly OfferedTriggeredUse[];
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
 * only in its one order hole, only when the things there could come in more
 * than one order, and the order lists each of them once.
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
  const freelyOrdered = [
    ...simultaneous.uses.map((use) =>
      simultaneousEffectKey({ kind: "triggeredUse", useRef: use.useRef }),
    ),
    ...(simultaneous.attackDamage
      ? [simultaneousEffectKey({ kind: "attackDamage" })]
      : []),
  ];
  if (
    comeInOneOrder(freelyOrdered.length, simultaneous.followUpAttacks.length)
  ) {
    return `A simultaneous effect order names the ${point.outcome} outcome, where the things that happen come in only one order.`;
  }
  const expected = [
    ...freelyOrdered,
    ...simultaneous.followUpAttacks.map((attack) =>
      simultaneousEffectKey({ kind: "triggeredUse", useRef: attack.useRef }),
    ),
  ];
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

/** A redirected single attack only resolves the hit point of its own roll. */
export function triggeredUseFillsOutsidePoint(
  fills: TriggeredUseFills,
  point: BattleAttackOutcomePoint,
): boolean {
  const prefix = pointKey(point);
  return [...fills.orders, ...fills.decisions, ...fills.followUps].some(
    (fill) => !String(fill.holeId).startsWith(prefix),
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
