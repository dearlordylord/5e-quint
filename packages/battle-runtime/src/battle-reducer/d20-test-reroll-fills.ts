// KERNEL-COVERAGE: runtime-owner BATTLE.D20_TEST.HEROIC_INSPIRATION_REROLL
// KERNEL-COVERAGE: runtime-owner BATTLE.D20_TEST.FAILED_SAVING_THROW_REROLL
// KERNEL-COVERAGE: runtime-owner BATTLE.D20_TEST.DIE_MINIMUM
// KERNEL-COVERAGE: runtime-owner BATTLE.D20_TEST.FAILED_D20_TEST_ADDED_DIE
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.d20-test-natural-one-reroll
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.d20-test-die-minimum
// Checks the after-roll decisions on a subject's rolled D20 Test outcomes
// (ability checks, saving throws, Concentration saves, the saves against a
// Grapple or a Shove, and the save a ward asks for) before the subject
// resolves: the rerolls, then the dice added to a test that stands failed, then
// a creature's choice to succeed on a saving throw it failed. A
// roller who still has a source to decide on is asked the same hole again
// with that option. What the admitted rolls' decisions cost (Heroic
// Inspiration, a use of a failed saving throw reroll, a Bardic Inspiration
// die, a use of a D20 Test feature die) is spent once, before
// the subject's owners read the rolls that stand. An ability check that then
// stands successful opens its Reaction window first
// (ability-check-success-window.ts).

import type { AttackRollMode } from "@dnd/shared-algebras/runtime-hole-algebra";

import { canonicalStructuralKey } from "@dnd/shared/structural-value";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type {
  AdmittedBattleResolutionInput,
  BattleInterruptRouteOptions,
  BattleReactionReductionRangeFactRequest,
  BattleD20TestOutcome,
  BattleFill,
  BattleHole,
  BattleOrdinaryHole,
  BattleResolutionResult,
  BattleSavingThrowOutcome,
  BattleState,
} from "../battle-state-execution.ts";
import { battleSubjectRollerId } from "./frightened-roll-qualification.ts";
import { D20_TEST_REROLL_DECISION_REQUIRED_MESSAGE } from "./d20-test-natural-one-reroll.ts";
import { Match } from "effect";

import { abilityCheckD20TestDieMinimum } from "./d20-test-die-minimum.ts";
import {
  abilityCheckAfterRollDecisions,
  abilityCheckHoleAskedAfterRoll,
  battleStateAfterAbilityCheckAfterRollUses,
  battleStateAfterSavingThrowAfterRollUses,
  savingThrowAfterRollDecisions,
  savingThrowHoleAskedAfterRoll,
  type AbilityCheckAfterRollAsk,
  type AbilityCheckAfterRollUses,
  type D20TestAfterRoll,
  type SavingThrowAfterRollAsk,
  type SavingThrowAfterRollUses,
} from "./d20-test-after-roll-decisions.ts";
import { retainAcceptedHeroicInspirationDamageReroll } from "./heroic-inspiration-weapon-damage.ts";
import { invalidResult } from "./result-helpers.ts";
import { subjectContinuationPhaseFor } from "./subject-continuation-phase.ts";
import { optionalProperty } from "../optional-property.ts";
import { abilityCheckValueAfterAcceptedReductions } from "./reaction-lowered-rolls.ts";
import {
  isD20TestOutcome,
  type D20TestAbilityCheckValue,
} from "./d20-test-rolls-that-stand.ts";
import {
  savingThrowOutcomeRollModeIssue,
  strengthOrDexteritySaveOutcomeIssue,
  targetingSaveInterdictionRollIssue,
} from "./saving-throw-outcome-check.ts";
import { isStrengthOrDexteritySaveHole } from "../d20-test-circumstance.ts";
import type { CombatantId } from "../identity.ts";
import {
  abilityCheckSuccessWindow,
  type StandingAbilityCheck,
} from "./ability-check-success-window.ts";

export const D20_TEST_REROLL_ROLLER_REQUIRED_MESSAGE =
  "Saving Throw after-roll decisions need the discovered hole that names the creature making the save.";

/**
 * What the decisions on an answer cost, when a journaled action got the answer
 * after a Reaction window: it is paid on the battle that window left.
 */
export type D20TestDecisionPaidAfterWindow = {
  /** How many windows the action had passed. */
  readonly windows: number;
  readonly pay: (state: BattleState) => BattleState;
};
type PaidAfterWindows = {
  readonly paidAfterWindows?: readonly D20TestDecisionPaidAfterWindow[];
};
type D20TestRerollPrefixResolver = (
  input: AdmittedBattleResolutionInput & PaidAfterWindows,
) => BattleResolutionResult;

const D20_TEST_REROLL_DECISION_HOLE_KINDS = [
  "abilityCheck",
  "concentrationSavingThrow",
  "grappleOutcome",
  "savingThrowOutcome",
  "shoveOutcome",
  "spellcastingAbilityCheck",
  "targetingSaveInterdictionOutcome",
] as const satisfies readonly BattleOrdinaryHole["kind"][];
type D20TestRerollDecisionHoleKind =
  (typeof D20_TEST_REROLL_DECISION_HOLE_KINDS)[number];

type D20TestRerollDecisionHole = Extract<
  BattleOrdinaryHole,
  { readonly kind: D20TestRerollDecisionHoleKind }
>;

/** The hole asked again with what its roller decides next, if it is the hole the ask names. */
function d20TestRerollDecisionHoleAskedAgain(
  hole: D20TestRerollDecisionHole,
  reask: D20TestAfterRollReask,
): BattleOrdinaryHole | undefined {
  if (hole.kind !== reask.holeKind) return undefined;
  if (reask.testKind === "savingThrow") {
    return isAfterRollSavingThrowHole(hole)
      ? savingThrowHoleAskedAfterRoll(hole, reask.ask)
      : undefined;
  }
  if (
    hole.kind !== "abilityCheck" &&
    hole.kind !== "spellcastingAbilityCheck"
  ) {
    return undefined;
  }
  return abilityCheckHoleAskedAgain(hole, reask.ask);
}

/** A saving throw hole that is asked again for its after-roll decisions. */
type AfterRollSavingThrowHole = Exclude<
  D20TestRerollDecisionHole,
  | { readonly kind: "abilityCheck" | "spellcastingAbilityCheck" }
  | { readonly mode: "escapeCheck" }
>;

function isAfterRollSavingThrowHole(
  hole: D20TestRerollDecisionHole,
): hole is AfterRollSavingThrowHole {
  return (
    hole.kind !== "abilityCheck" &&
    hole.kind !== "spellcastingAbilityCheck" &&
    !(hole.kind === "grappleOutcome" && hole.mode === "escapeCheck")
  );
}

function abilityCheckHoleAskedAgain(
  hole: Extract<
    D20TestRerollDecisionHole,
    { readonly kind: "abilityCheck" | "spellcastingAbilityCheck" }
  >,
  ask: AbilityCheckAfterRollAsk | AbilityCheckSuccessReactionRangeAsk,
): BattleOrdinaryHole {
  return ask.stage === "reactionReductionRange"
    ? { ...hole, reactionReductionRangeFactRequests: ask.requests }
    : abilityCheckHoleAskedAfterRoll(hole, ask);
}

function isD20TestRerollDecisionHole(
  hole: BattleOrdinaryHole,
): hole is D20TestRerollDecisionHole {
  return D20_TEST_REROLL_DECISION_HOLE_KINDS.some((kind) => kind === hole.kind);
}

/** A check that stands successful asks the table to place the reactors who could lower it. */
type AbilityCheckSuccessReactionRangeAsk = {
  readonly stage: "reactionReductionRange";
  readonly requests: ReadonlyNonEmptyArray<BattleReactionReductionRangeFactRequest>;
};

/**
 * The hole a roller is asked again, with what its roll kind offers next: a
 * saving throw also offers a failed saving throw reroll, and the choice to
 * succeed on a failure.
 */
type D20TestAfterRollReask =
  | {
      readonly testKind: "abilityCheck";
      readonly holeKind: "abilityCheck" | "spellcastingAbilityCheck";
      readonly ask:
        | AbilityCheckAfterRollAsk
        | AbilityCheckSuccessReactionRangeAsk;
    }
  | {
      readonly testKind: "savingThrow";
      readonly holeKind: AfterRollSavingThrowHole["kind"];
      readonly ask: SavingThrowAfterRollAsk;
    };

type D20TestRerollFillValidation =
  | {
      readonly tag: "ok";
      /** The state after every cost the fills' decisions spend. */
      readonly state: BattleState;
      readonly paidAfterWindows: readonly D20TestDecisionPaidAfterWindow[];
      /** The fills' ability checks with the totals that stand, in fill order. */
      readonly abilityChecks: readonly StandingAbilityCheck[];
    }
  | { readonly tag: "invalid"; readonly message: string }
  | {
      readonly tag: "decisionsRequired";
      readonly fillIndex: number;
      readonly holeId: BattleFill["holeId"];
      readonly reask: D20TestAfterRollReask;
      /** The state after the costs the earlier fills' decisions spend. */
      readonly state: BattleState;
      readonly paidAfterWindows: readonly D20TestDecisionPaidAfterWindow[];
    };

type D20TestRerollAbilityCheckHole = Extract<
  BattleHole,
  { readonly kind: "abilityCheck" | "spellcastingAbilityCheck" }
>;

type D20TestRerollSavingThrowOutcomeHole = Extract<
  BattleHole,
  { readonly kind: "savingThrowOutcome" }
>;

type D20TestRerollFillContext = {
  readonly resolutionInput: AdmittedBattleResolutionInput & PaidAfterWindows;
  readonly fillIndex: number;
  readonly resolvePrefix: D20TestRerollPrefixResolver;
  /** The answers a replayed subject had accepted before its Reaction window. */
  readonly recordedFills: readonly BattleFill[];
};

/** A rolled fill being checked, with the holes its subject asks before it. */
type D20TestRerollFillCheck<Fill extends BattleFill> =
  D20TestRerollFillContext & {
    readonly fill: Fill;
    readonly askedHoles: readonly BattleHole[];
    /**
     * Whether a replayed subject had this answer before its Reaction window. It
     * was checked then, so what the Reaction changed doesn't judge its roll
     * again.
     */
    readonly recorded: boolean;
  };

function fillIsRecorded(
  fill: BattleFill,
  recordedFills: readonly BattleFill[],
): boolean {
  return recordedFills.some(
    (recorded) =>
      recorded.holeId === fill.holeId &&
      canonicalStructuralKey(recorded) === canonicalStructuralKey(fill),
  );
}

function pendingHolesBeforeFill(
  input: D20TestRerollFillContext,
): readonly BattleHole[] {
  const pending = input.resolvePrefix({
    ...input.resolutionInput,
    fills: input.resolutionInput.fills.slice(0, input.fillIndex),
  });
  if (pending.tag !== "needsHoles") return [];
  return pending.frontier.kind === "holes"
    ? pending.frontier.holes
    : [pending.frontier.decisionHole];
}

/**
 * The ability check hole a fill answers, and the holes the subject asked
 * with it: those don't depend on how the check turns out.
 */
function abilityCheckHoleForFill({
  fill,
  askedHoles,
}: D20TestRerollFillCheck<
  Extract<BattleFill, { readonly kind: "abilityCheck" }>
>): {
  readonly hole: D20TestRerollAbilityCheckHole | undefined;
  readonly askedWithHoleIds: readonly BattleFill["holeId"][];
} {
  return {
    hole: askedHoles.find(
      (hole): hole is D20TestRerollAbilityCheckHole =>
        (hole.kind === "abilityCheck" ||
          hole.kind === "spellcastingAbilityCheck") &&
        hole.holeId === fill.holeId,
    ),
    askedWithHoleIds: askedHoles.map((hole) => hole.holeId),
  };
}

function savingThrowOutcomeHoleForFill(
  input: D20TestRerollFillCheck<
    Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>
  >,
): D20TestRerollSavingThrowOutcomeHole | undefined {
  return input.askedHoles.find(
    (hole): hole is D20TestRerollSavingThrowOutcomeHole =>
      hole.kind === "savingThrowOutcome" && hole.holeId === input.fill.holeId,
  );
}

/** A saving throw hole that one creature, named by the hole, answers. */
type OneRollerSavingThrowHole = Exclude<
  AfterRollSavingThrowHole,
  { readonly kind: "savingThrowOutcome" }
>;
type OneRollerSavingThrowFill = Extract<
  BattleFill,
  { readonly kind: OneRollerSavingThrowHole["kind"] }
>;

function oneRollerSavingThrowHoleForFill(
  input: D20TestRerollFillCheck<OneRollerSavingThrowFill>,
): OneRollerSavingThrowHole | undefined {
  return input.askedHoles.find(
    (hole): hole is OneRollerSavingThrowHole =>
      hole.kind === input.fill.kind &&
      hole.holeId === input.fill.holeId &&
      !(hole.kind === "grappleOutcome" && hole.mode === "escapeCheck"),
  );
}

/** The creature that makes the saving throw a hole asks for. */
function savingThrowRollerId(hole: OneRollerSavingThrowHole): CombatantId {
  return Match.value(hole).pipe(
    Match.discriminatorsExhaustive("kind")({
      concentrationSavingThrow: ({ combatantId }) => combatantId,
      grappleOutcome: ({ targetId }) => targetId,
      shoveOutcome: ({ targetId }) => targetId,
      targetingSaveInterdictionOutcome: ({ triggeringCombatantId }) =>
        triggeringCombatantId,
    }),
  );
}

function savingThrowOutcomeRollModeForTarget(
  hole: D20TestRerollSavingThrowOutcomeHole,
  targetId: BattleSavingThrowOutcome["targetId"],
): AttackRollMode | undefined {
  return hole.targetRollModes.find(
    (projection) => projection.targetId === targetId,
  )?.rollMode;
}

/** What an admitted roll's after-roll decisions cost, by its roll kind. */
type D20TestRollCheckUses =
  | { readonly kind: "abilityCheck"; readonly uses: AbilityCheckAfterRollUses }
  | { readonly kind: "savingThrow"; readonly uses: SavingThrowAfterRollUses };

/** One rolled D20 Test's check, in the shape the fill validation folds. */
type D20TestRollCheck =
  | {
      readonly tag: "admitted";
      readonly uses: D20TestRollCheckUses;
      /** An ability check's hole and the total that stands, once decided. */
      readonly abilityCheck?: StandingAbilityCheck;
    }
  | Extract<D20TestRerollFillValidation, { readonly tag: "invalid" }>
  | Omit<
      Extract<
        D20TestRerollFillValidation,
        { readonly tag: "decisionsRequired" }
      >,
      "state" | "paidAfterWindows"
    >;

type D20TestRollCheckHole = Pick<
  Extract<D20TestRerollFillValidation, { readonly tag: "decisionsRequired" }>,
  "fillIndex" | "holeId"
>;

function abilityCheckRollCheck<Roll extends D20TestAbilityCheckValue>(
  decisions: D20TestAfterRoll<
    Roll,
    AbilityCheckAfterRollAsk,
    AbilityCheckAfterRollUses
  >,
  hole: D20TestRollCheckHole & {
    readonly holeKind: "abilityCheck" | "spellcastingAbilityCheck";
    readonly fill: Extract<BattleFill, { readonly kind: "abilityCheck" }>;
    readonly hole: D20TestRerollAbilityCheckHole | undefined;
    readonly askedWithHoleIds: readonly BattleFill["holeId"][];
    readonly stateBefore: BattleState;
  },
): D20TestRollCheck {
  if (decisions.tag === "resolved")
    return {
      tag: "admitted",
      uses: { kind: "abilityCheck", uses: decisions.uses },
      ...optionalProperty(
        "abilityCheck",
        hole.hole === undefined
          ? undefined
          : {
              fillIndex: hole.fillIndex,
              fill: hole.fill,
              hole: hole.hole,
              askedWithHoleIds: hole.askedWithHoleIds,
              total: decisions.roll.total,
              stateBefore: hole.stateBefore,
            },
      ),
    };
  if (decisions.tag === "invalid")
    return { tag: "invalid", message: decisions.issue };
  return {
    tag: "decisionsRequired",
    fillIndex: hole.fillIndex,
    holeId: hole.holeId,
    reask: {
      testKind: "abilityCheck",
      holeKind: hole.holeKind,
      ask: decisions.ask,
    },
  };
}

function savingThrowRollCheck<Roll>(
  decisions: D20TestAfterRoll<
    Roll,
    SavingThrowAfterRollAsk,
    SavingThrowAfterRollUses
  >,
  hole: D20TestRollCheckHole & {
    readonly holeKind: AfterRollSavingThrowHole["kind"];
  },
): D20TestRollCheck {
  if (decisions.tag === "resolved")
    return {
      tag: "admitted",
      uses: { kind: "savingThrow", uses: decisions.uses },
    };
  if (decisions.tag === "invalid")
    return { tag: "invalid", message: decisions.issue };
  return {
    tag: "decisionsRequired",
    fillIndex: hole.fillIndex,
    holeId: hole.holeId,
    reask: {
      testKind: "savingThrow",
      holeKind: hole.holeKind,
      ask: decisions.ask,
    },
  };
}

function battleStateAfterRollCheckUses(
  state: BattleState,
  uses: D20TestRollCheckUses,
): BattleState {
  return Match.value(uses).pipe(
    Match.discriminatorsExhaustive("kind")({
      abilityCheck: ({ uses: abilityCheckUses }) =>
        battleStateAfterAbilityCheckAfterRollUses(state, [abilityCheckUses]),
      savingThrow: ({ uses: savingThrowUses }) =>
        battleStateAfterSavingThrowAfterRollUses(state, [savingThrowUses]),
    }),
  );
}

function d20TestRollChecksForFill(
  input: D20TestRerollFillContext & { readonly fill: BattleFill },
): readonly D20TestRollCheck[] {
  const fill = input.fill;
  if (!isRolledD20TestFill(fill)) return [];
  const askedHoles = pendingHolesBeforeFill(input);
  // After a Reaction a subject can go on past the point that asked for a save:
  // the ward ended or moved the attack, or the ray or the step of the hit is
  // already dealt with. The save's decisions were checked and paid for then.
  if (
    !askedHoles.some((hole) => hole.holeId === fill.holeId) &&
    acceptedSavingThrowDecisions(input.resolutionInput).includes(fill.holeId)
  )
    return [];
  const recorded = fillIsRecorded(fill, input.recordedFills);
  const check = { ...input, fill, askedHoles, recorded };
  if (fill.kind === "abilityCheck") {
    return abilityCheckRollChecks({ ...check, fill });
  }
  return fill.kind === "savingThrowOutcome"
    ? savingThrowOutcomeRollChecks({ ...check, fill })
    : oneRollerSavingThrowRollChecks({ ...check, fill });
}

type RolledD20TestFill =
  | Extract<
      BattleFill,
      { readonly kind: "abilityCheck" | "savingThrowOutcome" }
    >
  | OneRollerSavingThrowFill;

function isRolledD20TestFill(fill: BattleFill): fill is RolledD20TestFill {
  return (
    fill.kind === "abilityCheck" ||
    fill.kind === "savingThrowOutcome" ||
    fill.kind === "concentrationSavingThrow" ||
    fill.kind === "grappleOutcome" ||
    fill.kind === "shoveOutcome" ||
    fill.kind === "targetingSaveInterdictionOutcome"
  );
}

function abilityCheckRollChecks(
  input: D20TestRerollFillCheck<
    Extract<BattleFill, { readonly kind: "abilityCheck" }>
  >,
): readonly D20TestRollCheck[] {
  const { state, subject } = input.resolutionInput;
  const scope = { kind: "subject", subject } as const;
  const fill = input.fill;
  const { hole, askedWithHoleIds } = abilityCheckHoleForFill(input);
  const abilityCheckHole = hole?.kind === "abilityCheck" ? hole : undefined;
  const dieMinimum = abilityCheckD20TestDieMinimum(
    abilityCheckHole,
    fill.value,
  );
  if (dieMinimum.tag === "invalid") {
    return [{ tag: "invalid", message: dieMinimum.issue }];
  }
  return [
    abilityCheckRollCheck(
      abilityCheckAfterRollDecisions({
        state,
        scope,
        roll: {
          rollerId: battleSubjectRollerId(subject),
          holeId: fill.holeId,
        },
        // A check a Reaction lowered is judged, and offered its added dice,
        // as it stands after the reduction (ASSUMPTIONS.md A70).
        value: abilityCheckValueAfterAcceptedReductions({
          state,
          subject,
          holeId: fill.holeId,
          value: fill.value,
        }),
        requiredRollMode: abilityCheckHole?.rollMode,
        dieMinimum: dieMinimum.countedMinimum,
        dc: hole?.dc,
      }),
      {
        fillIndex: input.fillIndex,
        holeId: fill.holeId,
        holeKind: hole?.kind ?? "abilityCheck",
        fill,
        hole,
        askedWithHoleIds,
        stateBefore: state,
      },
    ),
  ];
}

function savingThrowOutcomeRollChecks(
  input: D20TestRerollFillCheck<
    Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>
  >,
): readonly D20TestRollCheck[] {
  const { state, subject } = input.resolutionInput;
  const scope = { kind: "subject", subject } as const;
  const fill = input.fill;
  const hole = savingThrowOutcomeHoleForFill(input);
  return fill.value.outcomes.map((outcome) => {
    // Without its hole, nothing says how the target rolls.
    const rollModeIssue =
      hole === undefined || input.recorded
        ? null
        : savingThrowOutcomeRollModeIssue({
            outcome,
            requiredRollMode: savingThrowOutcomeRollModeForTarget(
              hole,
              outcome.targetId,
            ),
          });
    /* v8 ignore start -- @preserve -- Malformed resolution input: a saving-throw roll whose mode contradicts the discovered target's D20 Test mode. */
    if (rollModeIssue !== null)
      return { tag: "invalid", message: rollModeIssue };
    /* v8 ignore stop -- @preserve */
    return savingThrowRollCheck(
      savingThrowAfterRollDecisions({
        state,
        scope,
        roll: { rollerId: outcome.targetId, holeId: fill.holeId },
        outcome,
      }),
      {
        fillIndex: input.fillIndex,
        holeId: fill.holeId,
        holeKind: "savingThrowOutcome",
      },
    );
  });
}

function oneRollerSavingThrowRollChecks(
  input: D20TestRerollFillCheck<OneRollerSavingThrowFill>,
): readonly D20TestRollCheck[] {
  const { state, subject } = input.resolutionInput;
  const fill = input.fill;
  const outcome = fill.value;
  // An escape check's outcome, which its owner reads; a saving throw's owner
  // refuses it.
  if (!isD20TestOutcome(outcome)) return [];
  const hole = oneRollerSavingThrowHoleForFill(input);
  if (hole === undefined) return savingThrowWithoutHoleChecks(outcome);
  const outcomeIssue = input.recorded
    ? null
    : oneRollerSavingThrowOutcomeIssue(hole, outcome);
  if (outcomeIssue !== null) return [{ tag: "invalid", message: outcomeIssue }];
  return [
    savingThrowRollCheck(
      savingThrowAfterRollDecisions({
        state,
        scope: { kind: "subject", subject },
        roll: { rollerId: savingThrowRollerId(hole), holeId: fill.holeId },
        outcome,
      }),
      {
        fillIndex: input.fillIndex,
        holeId: fill.holeId,
        holeKind: hole.kind,
      },
    ),
  ];
}

/** Why an outcome doesn't have the roll its hole asks for, or null. */
function oneRollerSavingThrowOutcomeIssue(
  hole: OneRollerSavingThrowHole,
  outcome: BattleD20TestOutcome,
): string | null {
  if (hole.kind === "targetingSaveInterdictionOutcome")
    return targetingSaveInterdictionRollIssue(hole, outcome);
  return isStrengthOrDexteritySaveHole(hole)
    ? strengthOrDexteritySaveOutcomeIssue(hole, outcome)
    : null;
}

/** A saving throw the subject never asked for can't bring decisions. */
function savingThrowWithoutHoleChecks(
  outcome: BattleD20TestOutcome,
): readonly D20TestRollCheck[] {
  /* v8 ignore start -- @preserve -- Malformed resolution input: after-roll decisions on a saving throw that the subject never asked for. */
  return hasAfterRollDecisions(outcome)
    ? [{ tag: "invalid", message: D20_TEST_REROLL_ROLLER_REQUIRED_MESSAGE }]
    : [];
  /* v8 ignore stop -- @preserve */
}

function hasAfterRollDecisions(outcome: BattleD20TestOutcome): boolean {
  return (
    outcome.d20TestRerolls !== undefined ||
    outcome.d20TestAddedDice !== undefined ||
    outcome.failedSavingThrowSuccess !== undefined
  );
}

/** Whether a fill is a saving throw with a decision made after its roll. */
function isDecidedSavingThrow(fill: BattleFill): boolean {
  if (!isRolledD20TestFill(fill) || fill.kind === "abilityCheck") return false;
  if (fill.kind === "savingThrowOutcome")
    return fill.value.outcomes.some(hasAfterRollDecisions);
  return isD20TestOutcome(fill.value) && hasAfterRollDecisions(fill.value);
}

function acceptedSavingThrowDecisions({
  state,
  subject,
}: AdmittedBattleResolutionInput): readonly BattleFill["holeId"][] {
  return (
    subjectContinuationPhaseFor(state, subject).acceptedSavingThrowDecisions ??
    []
  );
}

/** The state that remembers this saving throw's decisions were accepted, for the rest of its subject. */
function stateWithAcceptedDecisions(
  input: AdmittedBattleResolutionInput,
  fill: BattleFill,
): BattleState {
  const accepted = acceptedSavingThrowDecisions(input);
  if (!isDecidedSavingThrow(fill) || accepted.includes(fill.holeId))
    return input.state;
  return {
    ...input.state,
    subjectResolutionPhase: {
      ...subjectContinuationPhaseFor(input.state, input.subject),
      acceptedSavingThrowDecisions: [fill.holeId, ...accepted],
    },
  };
}

/**
 * Where a fill's roll is judged: for an answer given after a window, the battle
 * of the question it answers, else the state the earlier decisions left.
 */
function whereFillIsJudged(
  resolutionInput: AdmittedBattleResolutionInput & PaidAfterWindows,
  resolvePrefix: D20TestRerollPrefixResolver,
  fillIndex: number,
  windows: number,
): Pick<D20TestRerollFillContext, "resolutionInput" | "resolvePrefix"> {
  if (windows === 0) return { resolutionInput, resolvePrefix };
  const asked = resolvePrefix({
    ...resolutionInput,
    fills: resolutionInput.fills.slice(0, fillIndex),
  });
  return asked.tag === "needsHoles"
    ? {
        resolutionInput: { ...resolutionInput, state: asked.state },
        resolvePrefix: () => asked,
      }
    : { resolutionInput, resolvePrefix };
}

function validateD20TestRerollFills(input: {
  readonly resolutionInput: AdmittedBattleResolutionInput;
  readonly resolvePrefix: D20TestRerollPrefixResolver;
  readonly interruptRouteOptions: BattleInterruptRouteOptions;
  readonly windowsBeforeFills?: readonly number[];
}): D20TestRerollFillValidation {
  // Each fill is checked against the state after the decision costs the
  // earlier fills spend, a damage die's reroll included, so a later roll is not
  // offered a spent source.
  let resolutionInput: AdmittedBattleResolutionInput & PaidAfterWindows =
    input.resolutionInput;
  const abilityChecks: StandingAbilityCheck[] = [];
  for (const [fillIndex, fill] of input.resolutionInput.fills.entries()) {
    const windows = input.windowsBeforeFills?.[fillIndex] ?? 0;
    const fillUses: D20TestRollCheckUses[] = [];
    for (const check of d20TestRollChecksForFill({
      ...whereFillIsJudged(
        resolutionInput,
        input.resolvePrefix,
        fillIndex,
        isRolledD20TestFill(fill) ? windows : 0,
      ),
      recordedFills: input.interruptRouteOptions.recordedFills ?? [],
      fillIndex,
      fill,
    })) {
      if (check.tag === "decisionsRequired") {
        return {
          ...check,
          state: resolutionInput.state,
          paidAfterWindows: resolutionInput.paidAfterWindows ?? [],
        };
      }
      if (check.tag !== "admitted") return check;
      fillUses.push(check.uses);
      if (check.abilityCheck !== undefined)
        abilityChecks.push(check.abilityCheck);
    }
    const beforeFill = resolutionInput;
    const payDamageDie = damageDieRerollPayment({
      resolutionInput: beforeFill,
      resolvePrefix: input.resolvePrefix,
      fillIndex,
      fill,
    });
    const pay = (state: BattleState): BattleState => {
      const paid = {
        ...beforeFill,
        state: fillUses.reduce(battleStateAfterRollCheckUses, state),
      };
      return payDamageDie(stateWithAcceptedDecisions(paid, fill));
    };
    resolutionInput =
      windows === 0
        ? { ...beforeFill, state: pay(beforeFill.state) }
        : {
            ...beforeFill,
            paidAfterWindows: [
              ...(beforeFill.paidAfterWindows ?? []),
              { windows, pay },
            ],
          };
  }
  return {
    tag: "ok",
    state: resolutionInput.state,
    paidAfterWindows: resolutionInput.paidAfterWindows ?? [],
    abilityChecks,
  };
}

/**
 * How a damage die's replacement spends Heroic Inspiration. The
 * attack that owns the die checks the replacement and records the spend; this
 * takes it from the attack's next question.
 */
function damageDieRerollPayment(input: {
  readonly resolutionInput: AdmittedBattleResolutionInput & PaidAfterWindows;
  readonly resolvePrefix: D20TestRerollPrefixResolver;
  readonly fillIndex: number;
  readonly fill: BattleFill;
}): (state: BattleState) => BattleState {
  const { resolutionInput, resolvePrefix, fillIndex, fill } = input;
  if (fill.kind !== "heroicInspirationDamageDieReplacement")
    return (state) => state;
  const asked = resolvePrefix({
    ...resolutionInput,
    fills: resolutionInput.fills.slice(0, fillIndex + 1),
  });
  return (state) =>
    asked.tag === "needsHoles"
      ? retainAcceptedHeroicInspirationDamageReroll(
          state,
          asked.state,
          resolutionInput.subject,
        )
      : state;
}

type D20TestRerollDecisionInput = {
  readonly resolutionInput: AdmittedBattleResolutionInput;
  readonly decision: Extract<
    D20TestRerollFillValidation,
    { readonly tag: "decisionsRequired" }
  >;
  readonly resolvePrefix: D20TestRerollPrefixResolver;
};

/**
 * The refusal of a saving throw that doesn't answer its question, such as one
 * of another creature or without its area. Its roller has nothing to decide:
 * once it is asked, the answer is accepted, and no later one can correct it.
 * The subject's owner, which checks the creatures and the area, reads the roll
 * as it stands.
 */
function savingThrowRefusal({
  resolutionInput,
  decision: { fillIndex, state, paidAfterWindows },
  resolvePrefix,
}: D20TestRerollDecisionInput): BattleResolutionResult | undefined {
  const { fills } = resolutionInput;
  if (fills[fillIndex]?.kind !== "savingThrowOutcome") return undefined;
  const standing = resolvePrefix({
    ...resolutionInput,
    state,
    paidAfterWindows,
    fills: fills.slice(0, fillIndex + 1),
  });
  return standing.tag === "invalid"
    ? invalidResult(resolutionInput.state, standing.reason, standing.message)
    : undefined;
}

function resolveD20TestRerollDecisionHole(
  input: D20TestRerollDecisionInput,
): BattleResolutionResult {
  const pending = input.resolvePrefix({
    ...input.resolutionInput,
    state: input.decision.state,
    paidAfterWindows: input.decision.paidAfterWindows,
    fills: input.resolutionInput.fills.slice(0, input.decision.fillIndex),
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (pending.tag !== "needsHoles" || pending.frontier.kind !== "holes") {
    return invalidResult(
      input.resolutionInput.state,
      "invalidFill",
      D20_TEST_REROLL_DECISION_REQUIRED_MESSAGE,
    );
  }
  /* v8 ignore stop -- @preserve */
  let matched = false;
  const holes = pending.frontier.holes.map((hole): BattleOrdinaryHole => {
    if (!isD20TestRerollDecisionHole(hole)) return hole;
    if (hole.holeId !== input.decision.holeId) return hole;
    const askedAgain = d20TestRerollDecisionHoleAskedAgain(
      hole,
      input.decision.reask,
    );
    if (askedAgain === undefined) return hole;
    matched = true;
    return askedAgain;
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!matched) {
    return invalidResult(
      input.resolutionInput.state,
      "invalidFill",
      D20_TEST_REROLL_DECISION_REQUIRED_MESSAGE,
    );
  }
  /* v8 ignore stop -- @preserve */
  return {
    ...pending,
    frontier: {
      ...pending.frontier,
      holes: [holes[0], ...holes.slice(1)],
    },
  };
}

/** Where a subject's rolled D20 Test outcomes stand before it resolves. */
export type D20TestRerollFills =
  | { readonly tag: "settled"; readonly result: BattleResolutionResult }
  | {
      readonly tag: "admitted";
      /** The input state after the costs of the admitted rolls' decisions. */
      readonly state: BattleState;
      readonly paidAfterWindows: readonly D20TestDecisionPaidAfterWindow[];
    };

/**
 * Checks the after-roll decisions on every rolled D20 Test outcome in the
 * fills. Settles with the hole asked again while a roller has a source to
 * decide on, with an ability check's success Reaction window, or with an
 * invalid result; otherwise admits the fills and gives
 * the state after what their decisions spend.
 */
export function resolveD20TestRerollFills(input: {
  readonly resolutionInput: AdmittedBattleResolutionInput;
  readonly resolvePrefix: D20TestRerollPrefixResolver;
  /** How the subject's owners meet the windows it already handled. */
  readonly interruptRouteOptions: BattleInterruptRouteOptions;
  /** For a journaled action, how many windows it had passed at each fill. */
  readonly windowsBeforeFills?: readonly number[];
}): D20TestRerollFills {
  const validation = validateD20TestRerollFills(input);
  if (validation.tag === "invalid") {
    return {
      tag: "settled",
      result: invalidResult(
        input.resolutionInput.state,
        "invalidFill",
        validation.message,
      ),
    };
  }
  if (validation.tag === "decisionsRequired") {
    const asked = { ...input, decision: validation };
    return {
      tag: "settled",
      result:
        savingThrowRefusal(asked) ?? resolveD20TestRerollDecisionHole(asked),
    };
  }
  const successWindow = abilityCheckSuccessWindow({
    resolutionInput: { ...input.resolutionInput, state: validation.state },
    abilityChecks: validation.abilityChecks,
    interruptRouteOptions: input.interruptRouteOptions,
  });
  return Match.value(successWindow).pipe(
    Match.discriminatorsExhaustive("tag")({
      none: (): D20TestRerollFills => ({
        tag: "admitted",
        state: validation.state,
        paidAfterWindows: validation.paidAfterWindows,
      }),
      windowOpened: ({ result }): D20TestRerollFills => ({
        tag: "settled",
        result,
      }),
      invalidRangeFacts: ({ message }): D20TestRerollFills => ({
        tag: "settled",
        result: invalidResult(
          input.resolutionInput.state,
          "invalidFill",
          message,
        ),
      }),
      rangeRequired: ({ check, requests }): D20TestRerollFills => ({
        tag: "settled",
        result: resolveD20TestRerollDecisionHole({
          ...input,
          decision: {
            tag: "decisionsRequired",
            fillIndex: check.fillIndex,
            holeId: check.fill.holeId,
            reask: {
              testKind: "abilityCheck",
              holeKind: check.hole.kind,
              ask: { stage: "reactionReductionRange", requests },
            },
            state: check.stateBefore,
            paidAfterWindows: validation.paidAfterWindows,
          },
        }),
      }),
    }),
  );
}
