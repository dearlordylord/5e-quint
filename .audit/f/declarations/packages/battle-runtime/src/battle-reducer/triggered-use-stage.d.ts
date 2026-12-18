import { holeInstanceKey } from "@dnd/shared-algebras/runtime-hole-algebra";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type {
  BattleAttackOutcomePoint,
  BattleCreatureState,
  BattleFill,
  BattleHoleId,
  BattleOrdinaryHole,
  BattleResolutionResult,
  BattleShovePushOutcome,
  BattleHitOrderResumePoint,
  BattleHitSpellCastStep,
  BattleInterruptedProcedure,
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
import type { BattleSubject } from "../battle-subjects.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import { USE_OR_DECLINE_CHOICES } from "../battle-state-execution.ts";
/** No use ref starts with `#`, so the order hole is no use's key. */
export declare function simultaneousEffectOrderHoleId(
  point: BattleAttackOutcomePoint,
): BattleHoleId;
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
export declare function offeredTriggeredUse(
  use: Omit<OfferedTriggeredUse, "choices">,
): OfferedTriggeredUse<typeof USE_OR_DECLINE_CHOICES>;
export declare function triggeredUseDecisionHoleId(
  point: BattleAttackOutcomePoint,
  useRef: BattleProcedureExecutionRef,
): BattleHoleId;
/** A follow-up a chosen use's body asks for: its hole, and the fill's kind. */
export type TriggeredUseFollowUp<
  Kind extends TriggeredUseFollowUpFillKind = TriggeredUseFollowUpFillKind,
> = {
  readonly holeId: BattleHoleId;
  readonly holeInstanceKey: ReturnType<typeof holeInstanceKey>;
  readonly kind: Kind;
};
/** The hole of one step a chosen use's body asks for (Topple's save). */
export declare function triggeredUseFollowUp<
  Kind extends TriggeredUseFollowUpFillKind,
>(
  point: BattleAttackOutcomePoint,
  useRef: BattleProcedureExecutionRef,
  step: string,
  kind: Kind,
): TriggeredUseFollowUp<Kind>;
/**
 * The fill for a follow-up, if received. The point has already rejected a
 * fill of another kind at a requested follow-up's hole.
 */
export declare function triggeredUseFollowUpFill<
  Kind extends TriggeredUseFollowUpFillKind,
>(
  fills: TriggeredUseFills,
  followUp: TriggeredUseFollowUp<Kind>,
):
  | Extract<
      TriggeredUseFollowUpFill,
      {
        readonly kind: Kind;
      }
    >
  | undefined;
/** Whether `fill` answers one use's decision or follow-up at a point. */
export declare function isTriggeredUseFillOf(
  fill: BattleFill,
  point: BattleAttackOutcomePoint,
  useRef: BattleProcedureExecutionRef,
): boolean;
export declare function isTriggeredUseHoleId(candidate: BattleHoleId): boolean;
/** The fill, if it is a follow-up a chosen use asked for: its hole is keyed by the use. */
export declare function triggeredUseFollowUpFillOf(
  fill: BattleFill,
): TriggeredUseFollowUpFill | null;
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
  | {
      readonly tag: "declined";
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
export declare function triggeredUseDecision<
  Choices extends TriggeredUseDecisionChoices,
>(
  decisions: readonly BattleTriggeredUseDecisionFill[],
  point: BattleAttackOutcomePoint,
  use: OfferedTriggeredUse<Choices>,
): TriggeredUseDecisionOutcome<Choices>;
/** What a chosen use's body asks for and does at its point. */
export type ChosenTriggeredUse = {
  /**
   * The follow-ups the body asks for (a save, a move), so the point checks
   * its fills before any body runs.
   */
  readonly followUps: readonly TriggeredUseFollowUp[];
  readonly run: (state: BattleState) => TriggeredUseBodyResult;
};
/** What a use's body, or the uses that ran at a point, did to the battle. */
export type TriggeredUsesDone = {
  readonly state: BattleState;
  readonly shovePushes: readonly BattleShovePushOutcome[];
  /**
   * The creatures the body moved with a move of their own (Remarkable
   * Athlete's, Forceful Blow's); the creatures it pushed are in
   * `shovePushes`.
   */
  readonly movedCreatureIds: readonly CombatantId[];
};
/** A question that stops a point's uses: a hole to fill, or a fill they can't take. */
export type TriggeredUseQuestion =
  | {
      readonly tag: "needsHoles";
      readonly holes: ReadonlyNonEmptyArray<BattleOrdinaryHole>;
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
/**
 * The Reaction trigger a use's step sets off: the creature the use acts on
 * failed the use's saving throw, or the use's casting of a spell reached a
 * step a Reaction answers.
 */
export type TriggeredUseReactionTrigger =
  | {
      readonly trigger: "saveFailed";
      readonly targetId: CombatantId;
    }
  | TriggeredUseSpellCastStep;
/**
 * A step of a use's casting of a spell that a Reaction answers: the casting
 * itself, before the spell takes effect (Counterspell's), or the casting done
 * (a spell Readied for a casting). The use stops there while the window is
 * open, and `next` is the rest of it: run at once when no creature can react,
 * or on the replay once the window closes, which resumes the use at
 * `windowClosesAt`.
 */
export type TriggeredUseSpellCastStep = {
  readonly trigger: "spellCastStep";
  readonly windowClosesAt: BattleHitSpellCastStep;
  /** The step's window on `state`, or null when no creature can react to it. */
  readonly openWindow: (input: {
    readonly state: BattleState;
    readonly subject: BattleSubject;
    readonly continuation: BattleInterruptedProcedure;
  }) => Extract<
    BattleResolutionResult,
    {
      readonly tag: "needsHoles";
    }
  > | null;
  readonly next: (state: BattleState) => TriggeredUseBodyResult;
};
/**
 * What a use's body comes back with: it ran in full (and its last step may
 * have set off a Reaction trigger), it reached a step of a spell's casting
 * that a Reaction answers, or it stops with a question.
 */
export type TriggeredUseBodyResult =
  | ({
      readonly tag: "ok";
    } & TriggeredUsesDone)
  | ({
      readonly tag: "reactionTriggered";
      readonly reactionTrigger: TriggeredUseReactionTrigger;
    } & TriggeredUsesDone)
  | TriggeredUseQuestion;
/**
 * A body's result after `targetId` failed the use's saving throw: once the
 * body has run in full, the failed save is a Reaction trigger.
 */
export declare function afterFailedSave(
  result: TriggeredUseBodyResult,
  targetId: CombatantId,
): TriggeredUseBodyResult;
/**
 * A step of the uses at a point that set off a Reaction trigger, with what the
 * run has done up to and including it.
 */
export type TriggeredUseReactionStep = TriggeredUsesDone & {
  readonly useRef: BattleProcedureExecutionRef;
  readonly reactionTrigger: TriggeredUseReactionTrigger;
  /** What the uses up to and including this one did, at the point. */
  readonly earlier: EarlierTriggeredUses;
};
/** The Reaction window a step opened, which stops the run there. */
export type TriggeredUseReactionWindow = {
  readonly tag: "reactionWindow";
  readonly result: Extract<
    BattleResolutionResult,
    {
      readonly tag: "needsHoles";
    }
  >;
};
/**
 * Opens the Reaction window a step sets off, or `null` when no creature can
 * react to it, and the run goes on.
 */
export type TriggeredUseReactionWindows<
  Window extends TriggeredUseReactionWindow,
> = (step: TriggeredUseReactionStep) => Window | null;
/**
 * At a point whose uses open no Reaction window of their own (an attack whose
 * procedure gives none yet), a step's trigger opens none, and the run goes on.
 */
export declare const NO_REACTION_WINDOWS: TriggeredUseReactionWindows<never>;
/** What the uses at a point come back with: done, a question, or the window a step opened. */
export type TriggeredUsesRunResult<
  Window extends TriggeredUseReactionWindow = never,
> =
  | ({
      readonly tag: "ok";
    } & TriggeredUsesDone)
  | TriggeredUseQuestion
  | Window;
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
  | {
      readonly tag: "atHit";
    }
  | {
      readonly tag: "fresh";
      readonly facts: readonly BattleTargetSpatialFact[];
    }
  | {
      readonly tag: "needsFacts";
      readonly hole: BattleTargetChoiceHole;
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
export declare function tableFactsAtUse(input: {
  readonly fills: TriggeredUseFills;
  readonly earlier: EarlierTriggeredUses;
  readonly step: TriggeredUseFollowUp<"targetChoice">;
  readonly useRef: BattleProcedureExecutionRef;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  /** The question the follow-up asks the table. */
  readonly label: string;
}): TableFactsAtUse;
/** One use offered at a point, with the body its owner's choice selects. */
export type TriggeredUseBodyEntry = {
  readonly kind: "body";
  readonly offered: OfferedTriggeredUse;
  readonly decide: (
    decisions: readonly BattleTriggeredUseDecisionFill[],
    point: BattleAttackOutcomePoint,
    earlier: EarlierTriggeredUses,
  ) =>
    | Exclude<
        TriggeredUseDecisionOutcome,
        {
          readonly tag: "chosen";
        }
      >
    | {
        readonly tag: "chosen";
        readonly body: ChosenTriggeredUse;
      };
};
/** An offered use with the body each of its choices selects. */
export declare function triggeredUseEntry<
  Choices extends TriggeredUseDecisionChoices,
>(
  offered: OfferedTriggeredUse<Choices>,
  body: (
    choice: Exclude<Choices[number], "decline">,
    earlier: EarlierTriggeredUses,
  ) => ChosenTriggeredUse,
): TriggeredUseBodyEntry;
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
export declare const FOLLOW_UP_ATTACK_PROCEDURES: readonly [
  "weaponMasteryCleave",
  "huntersPreyHordeBreaker",
];
export type FollowUpAttackProcedure =
  (typeof FOLLOW_UP_ATTACK_PROCEDURES)[number];
/** A follow-up attack offered at a hit, which the attack procedure makes. */
export type FollowUpAttackEntry = {
  readonly kind: "followUpAttack";
  readonly offered: OfferedFollowUpAttack;
};
export declare function followUpAttackEntry(
  offered: OfferedFollowUpAttack,
): FollowUpAttackEntry;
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
export declare function resolveTriggeredUsesAtPoint(
  input: TriggeredUsesAtPointInput,
): TriggeredUsesRunResult;
/** The uses at an attack's hit that ran, and the uses joining its damage that their owners took. */
type TriggeredUsesWithDamageUses = Extract<
  TriggeredUsesRunResult,
  {
    readonly tag: "ok";
  }
> & {
  /** The uses joining the damage that their owners took. */
  readonly chosenDamageUses: readonly ChosenAttackDamageUse[];
};
/**
 * {@link resolveTriggeredUsesAtPoint} at the hit of an attack whose damage is
 * not ordered among the things there (a follow-up attack's), with the uses
 * that join that damage decided once the uses at the point have run.
 */
export declare function resolveTriggeredUsesAtPointWithDamageUses(
  input: AttackHitUsesAtPointInput,
): TriggeredUsesWithDamageUses | TriggeredUseQuestion;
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
export declare function resolveTriggeredUsesBeforeAttackDamage<
  Window extends TriggeredUseReactionWindow,
>(
  input: AttackHitUsesAtPointInput & {
    readonly reactionWindows: TriggeredUseReactionWindows<Window>;
  },
): TriggeredUsesBeforeAttackDamage | TriggeredUseQuestion | Window;
/** The uses at a hit that ran before its damage, the damage's uses taken, and the things after it. */
export type TriggeredUsesBeforeAttackDamage = TriggeredUsesWithDamageUses & {
  readonly afterDamage: TriggeredUsesAfterAttackDamage;
};
/**
 * Where a hit's order resumes at a use ordered before its damage, once a
 * Reaction window a step of the use opened has closed: right after the use, or
 * within it, at a step of the casting of the spell it casts (which the use's
 * entry takes from the replay).
 */
export type TriggeredUseResume =
  | {
      readonly kind: "afterUse";
      readonly useRef: BattleProcedureExecutionRef;
    }
  | {
      readonly kind: "withinUse";
      readonly useRef: BattleProcedureExecutionRef;
    };
/**
 * {@link resolveTriggeredUsesBeforeAttackDamage} from where the hit's order
 * stopped: at `resume`, a use ordered before the damage whose step opened a
 * Reaction window, once that window has closed (ASSUMPTIONS.md A90). The order
 * comes from the hit's fills, and its things are built on the battle as it now
 * stands: a use no longer offered there, or whose owner or a creature it acts
 * on is dead by now, is left out (A88). The uses still ordered before the
 * damage (the resumed use first, when the order resumes within it) then run
 * after the ones `earlier`, and the rest goes on as at the hit. An order that
 * does not list the use before the damage is invalid.
 */
export declare function resolveTriggeredUsesBeforeAttackDamageAtUse<
  Window extends TriggeredUseReactionWindow,
>(
  input: AttackHitUsesAtPointInput & {
    readonly reactionWindows: TriggeredUseReactionWindows<Window>;
  },
  earlier: EarlierTriggeredUses,
  resume: TriggeredUseResume,
): TriggeredUsesBeforeAttackDamage | TriggeredUseQuestion | Window;
/**
 * {@link resolveTriggeredUsesBeforeAttackDamage} once the hit's order has
 * reached its damage and stopped there: a use that joins the damage cast a
 * spell, and a Reaction window on the casting has closed. Every use ordered
 * before the damage has run, so only the uses that join the damage are
 * decided again, from the hit's fills, and the things after the damage come
 * back from the order as at the hit. Without an order fill the hit had no use
 * before or after its damage, and at most one follow-up attack after it.
 */
export declare function resolveTriggeredUsesAtAttackDamage(
  input: AttackHitUsesAtPointInput,
  earlier: EarlierTriggeredUses,
): TriggeredUsesBeforeAttackDamage | TriggeredUseQuestion;
/**
 * A use joining a weapon attack's damage that its owner took, with what they
 * chose: to take it, or the damage type its extra damage takes.
 */
export type ChosenAttackDamageUse = {
  readonly useRef: BattleProcedureExecutionRef;
  readonly choice: Exclude<TriggeredUseChoice, "decline">;
};
/**
 * The things a weapon attack's hit ordered after `resumeAfter` (its damage, or
 * a follow-up attack ordered after the damage), from the order its fills give,
 * for the hit's work that waited for a Reaction or a follow-up attack. The
 * entries are built on the battle as it now stands; a use no longer offered
 * there is left out. Without an order fill the hit had no use after its damage
 * and at most one follow-up attack, which comes right after the damage. An
 * order that does not list `resumeAfter` is invalid.
 */
export declare function triggeredUsesAfterAttackDamageFromOrder(
  input: AttackHitUsesAtPointInput,
  earlier: EarlierTriggeredUses,
  resumeAfter: BattleHitOrderResumePoint,
):
  | {
      readonly tag: "ok";
      readonly afterDamage: TriggeredUsesAfterAttackDamage;
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
/**
 * The things ordered after a weapon attack's damage, decided and run on the
 * battle as the damage left it, until a follow-up attack's turn comes. A use
 * whose creature, or a creature it acts on, is dead (or gone from the battle)
 * is not asked (ASSUMPTIONS.md A88).
 */
export declare function resolveTriggeredUsesAfterAttackDamage<
  Window extends TriggeredUseReactionWindow,
>(input: {
  readonly state: BattleState;
  readonly fills: TriggeredUseFills;
  readonly afterDamage: TriggeredUsesAfterAttackDamage;
  readonly reactionWindows: TriggeredUseReactionWindows<Window>;
}): TriggeredUsesRunResult<Window> | FollowUpAttackTurn;
/**
 * The uses ordered after the damage of an attack whose hit offers no follow-up
 * attack (a Reaction attack): the run never stops for one, and a follow-up
 * attack among the things after the damage is invalid.
 */
export declare function resolveTriggeredUseBodiesAfterAttackDamage(
  input: Omit<
    Parameters<typeof resolveTriggeredUsesAfterAttackDamage>[0],
    "reactionWindows"
  >,
): TriggeredUsesRunResult;
/**
 * A step of a use on one creature of the attack, as the uses before it at the
 * point left the battle. No use at a point removes a creature from the
 * battle; a use whose creature has gone is invalid rather than acting on a
 * stale copy.
 */
export declare function withCombatantAtPoint<
  Result extends TriggeredUseBodyResult = TriggeredUseBodyResult,
>(
  state: BattleState,
  combatantId: CombatantId,
  step: (combatant: BattleCreatureState) => Result,
): Result | TriggeredUseQuestion;
/** The triggered use fills a command has received so far, by kind. */
export type ReceivedTriggeredUseFills = {
  readonly orders: BattleSimultaneousEffectOrderFill[];
  readonly decisions: BattleTriggeredUseDecisionFill[];
  readonly followUps: TriggeredUseFollowUpFill[];
};
export declare function receivedTriggeredUseFills(): ReceivedTriggeredUseFills;
/**
 * What became of a received fill: not a triggered use fill, kept, or refused
 * because its hole names no Outcome Point the act has (no point can ask for
 * it) or because its hole was already filled.
 */
export type TriggeredUseFillAdmission =
  | {
      readonly tag: "notTriggeredUse";
    }
  | {
      readonly tag: "admitted";
    }
  | {
      readonly tag: "unknownPoint";
    }
  | {
      readonly tag: "duplicate";
      readonly fill: "order" | "decision" | "followUp";
    };
/** Keeps a triggered use fill among the received fills of its kind, once per hole. */
export declare function admitTriggeredUseFill(
  received: ReceivedTriggeredUseFills,
  fill: BattleFill,
  points: readonly BattleAttackOutcomePoint[],
): TriggeredUseFillAdmission;
/** Whether a triggered use hole belongs to one of these Outcome Points. */
export declare function triggeredUseHoleNamesPoint(
  candidate: BattleHoleId,
  points: readonly BattleAttackOutcomePoint[],
): boolean;
/**
 * The issue with a fill at a point whose uses ask no follow-up: an order where
 * fewer than two uses were offered, or one that does not list every offered
 * use once; a decision for a use its trigger did not offer there (or the
 * attack never reached the point); or any follow-up. The Outcome Points
 * checked outside `resolveTriggeredUsesAtPoint` (Graze at a miss, and the
 * damage-dealt point of an attack that dealt no damage) check their fills
 * here, with nothing offered when the trigger did not fire.
 */
export declare function triggeredUseFillsAtPointIssue(
  fills: TriggeredUseFills,
  point: BattleAttackOutcomePoint,
  offered: readonly OfferedTriggeredUse[],
): string | null;
/** Whether the command received any triggered use fill. */
export declare function triggeredUseFillsArePresent(
  fills: TriggeredUseFills,
): boolean;
/** A redirected single attack only resolves the hit point of its own roll. */
export declare function triggeredUseFillsOutsidePoint(
  fills: TriggeredUseFills,
  point: BattleAttackOutcomePoint,
): boolean;
/** Whether any triggered use fill names a point of this attack roll. */
export declare function triggeredUseFillsNameAttack(
  fills: TriggeredUseFills,
  attackRollHoleId: BattleHoleId,
): boolean;
export {};
