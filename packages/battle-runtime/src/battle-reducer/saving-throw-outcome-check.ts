// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.GRADED_SAVING_THROW_ON_HIT
// Checks each saving throw fill against the hole it answers, for the facts
// that hold for every saving throw route: the cover on its outcomes, the
// targets that fail or succeed without rolling, whether a failure was by 5 or
// more, and the ruling on line of sight to the effect's source, which only some
// end-turn saves take.
// RAW: .references/srd-5.2.1/rules-glossary.md, "Paralyzed", "Petrified",
// "Stunned" and "Unconscious": "You automatically fail Strength and Dexterity
// saving throws."
import { Result } from "effect";
import {
  d20TestRollMode,
  type AttackRollMode,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import type {
  BattleD20TestOutcome,
  BattleFill,
  BattleGrappleOutcomeValue,
  BattleHole,
  BattleResolutionResult,
  BattleSavingThrowOutcome,
  BattleSavingThrowRelationshipFact,
  BattleTargetingSaveInterdictionOutcomeHole,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import {
  admittedTableSource,
  combineD20TestRollMode,
  mechanicalD20TestRollModeSources,
  type StrengthOrDexteritySaveHole,
} from "../d20-test-circumstance.ts";
import {
  d20TestOutcomeThatStands,
  isD20TestOutcome,
} from "./d20-test-rolls-that-stand.ts";
import { parseSavingThrowRelationshipFacts } from "./roll-trigger-relationship-facts.ts";
import { savingThrowOutcomeCoverIssue } from "./saving-throw-cover.ts";

type SavingThrowOutcomeHole = Extract<
  BattleHole,
  { readonly kind: "savingThrowOutcome" }
>;
type SavingThrowOutcomeFill = Extract<
  BattleFill,
  { readonly kind: "savingThrowOutcome" }
>;

function isFailureWithoutRoll(outcome: BattleD20TestOutcome): boolean {
  return outcome.withoutRoll === true && !outcome.succeeded;
}

/**
 * Why a saving throw fill's outcomes don't answer the targets its hole says
 * fail without rolling, or null. Each such target's outcome is a failure
 * without a roll.
 */
export function savingThrowOutcomeAutomaticFailureIssue(input: {
  readonly fill: SavingThrowOutcomeFill;
  readonly hole: SavingThrowOutcomeHole;
}): string | null {
  const failingTargetIds = new Set(
    input.hole.targetAutomaticFailures.map(({ targetId }) => targetId),
  );
  const outcome = input.fill.value.outcomes.find(
    (candidate) =>
      failingTargetIds.has(candidate.targetId) &&
      !isFailureWithoutRoll(candidate),
  );
  return outcome === undefined
    ? null
    : `${outcome.targetId} automatically fails this saving throw; its outcome is a failure without a roll.`;
}

/**
 * Why a saving throw's roll doesn't have the mode its hole asks for, with the
 * Advantage or Disadvantage the table ruled for this roll, or null.
 */
export function savingThrowOutcomeRollModeIssue(input: {
  readonly outcome: BattleD20TestOutcome;
  readonly requiredRollMode: AttackRollMode | undefined;
}): string | null {
  const { d20TestRoll } = input.outcome;
  if (d20TestRoll === undefined) return null;
  const required = combineD20TestRollMode(
    mechanicalD20TestRollModeSources(input.requiredRollMode),
    admittedTableSource(input.outcome),
  );
  return d20TestRollMode(d20TestRoll) === required
    ? null
    : SAVING_THROW_ROLL_MODE_MESSAGES[required];
}

/** Why a saving throw rolled in another mode than its hole asks for is refused. */
export const SAVING_THROW_ROLL_MODE_MESSAGES = {
  advantage:
    'This saving throw is rolled with Advantage: roll two d20s, use the higher, and send both in d20TestRoll with rollMode "advantage".',
  normal:
    "This saving throw is rolled with one d20, with neither Advantage nor Disadvantage.",
  disadvantage:
    'This saving throw is rolled with Disadvantage: roll two d20s, use the lower, and send both in d20TestRoll with rollMode "disadvantage".',
} as const satisfies Readonly<Record<AttackRollMode, string>>;

/** Why a saving throw's outcome without a roll, or word that there was none, is refused. */
export const SAVING_THROW_ROLL_REQUIRED_MESSAGE =
  "The target's saving throw outcome needs its d20TestRoll, or withoutRoll when it made none.";

/**
 * Why a saving throw fill's outcomes don't answer the targets its hole says
 * succeed without rolling, or null. Such a target rolls nothing: its outcome is
 * a success without a roll, or a failure it chose without one (ASSUMPTIONS.md
 * A153, A164).
 */
function savingThrowOutcomeAutomaticSuccessIssue(input: {
  readonly fill: SavingThrowOutcomeFill;
  readonly hole: SavingThrowOutcomeHole;
}): string | null {
  const succeedingTargetIds = new Set(input.hole.targetAutomaticSuccesses);
  const outcome = input.fill.value.outcomes.find(
    (candidate) =>
      succeedingTargetIds.has(candidate.targetId) &&
      candidate.withoutRoll !== true,
  );
  if (outcome === undefined) return null;
  // Sleep has the creatures it exempts left out of the outcomes.
  const exemption =
    "areaInput" in input.hole &&
    input.hole.areaInput?.kind === "stagedConditionAreaMembership"
      ? " If it does not sleep or has Immunity to the Exhaustion condition, leave it out of the outcomes instead."
      : "";
  return `${automaticSuccessRequiredMessage(outcome.targetId)}${exemption}`;
}

function automaticSuccessRequiredMessage(rollerId: CombatantId): string {
  return `${rollerId} automatically succeeds on this saving throw: give a success without a roll. Whoever plays it can also choose a failure without a roll.`;
}

/**
 * Why the outcome of the save a ward asks for doesn't have the roll its hole
 * asks for, or null: none for a creature that succeeds without rolling, or else
 * one with the hole's roll mode.
 */
export function targetingSaveInterdictionRollIssue(
  hole: Pick<
    BattleTargetingSaveInterdictionOutcomeHole,
    "automaticSuccess" | "rollMode" | "triggeringCombatantId"
  >,
  outcome: BattleD20TestOutcome,
): string | null {
  if (hole.automaticSuccess !== true)
    return savingThrowOutcomeRollModeIssue({
      outcome,
      requiredRollMode: hole.rollMode,
    });
  return outcome.withoutRoll === true
    ? null
    : automaticSuccessRequiredMessage(hole.triggeringCombatantId);
}

/**
 * Why a Grapple or Shove outcome doesn't answer its target's saving throw
 * choices, or null. A target that fails both the Strength and the Dexterity
 * save without rolling can't succeed, whichever it chooses. Another target
 * rolls with the mode of a save it can choose.
 */
export function strengthOrDexteritySaveOutcomeIssue(
  { targetId, targetSavingThrowChoices }: StrengthOrDexteritySaveHole,
  outcome: BattleD20TestOutcome,
): string | null {
  const rolledChoices = targetSavingThrowChoices.filter(
    (choice) =>
      !choice.targetAutomaticFailures.some(
        (failure) => failure.targetId === targetId,
      ),
  );
  if (rolledChoices.length === 0) {
    return isFailureWithoutRoll(outcome)
      ? null
      : `${targetId} automatically fails Strength and Dexterity saving throws; its outcome is a failure without a roll.`;
  }
  const issues = rolledChoices.map((choice) => ({
    ability: choice.ability,
    issue: savingThrowOutcomeRollModeIssue({
      outcome,
      requiredRollMode: choice.targetRollModes.find(
        (projection) => projection.targetId === targetId,
      )?.rollMode,
    }),
  }));
  if (issues.some(({ issue }) => issue === null)) return null;
  const messages = new Set(issues.map(({ issue }) => issue));
  return messages.size === 1
    ? [...messages].join("")
    : issues.map(({ ability, issue }) => `${ability}: ${issue}`).join(" ");
}

/**
 * A Grapple or Shove outcome's saving throw and relationship facts, when the
 * outcome answers its hole.
 */
export function admitStrengthOrDexteritySaveOutcome<
  Value extends BattleGrappleOutcomeValue,
>(input: {
  readonly hole: StrengthOrDexteritySaveHole;
  readonly outcome: {
    readonly value: Value;
    readonly relationshipFacts?: readonly BattleSavingThrowRelationshipFact[];
  };
  readonly relationshipFactsIssue: string;
}): Result.Result<
  {
    readonly savingThrow: Value & BattleD20TestOutcome;
    readonly relationshipFacts: readonly BattleSavingThrowRelationshipFact[];
  },
  string
> {
  const savingThrow = input.outcome.value;
  if (!isD20TestOutcome(savingThrow)) {
    return Result.fail(SAVING_THROW_ROLL_REQUIRED_MESSAGE);
  }
  const outcomeIssue = strengthOrDexteritySaveOutcomeIssue(
    input.hole,
    savingThrow,
  );
  if (outcomeIssue !== null) return Result.fail(outcomeIssue);
  const relationshipFacts = parseSavingThrowRelationshipFacts(
    input.outcome.relationshipFacts ?? [],
    input.hole.actorId,
    [input.hole.targetId],
    input.hole.relationshipFactRequest !== undefined,
  );
  return relationshipFacts === null
    ? Result.fail(input.relationshipFactsIssue)
    : Result.succeed({ savingThrow, relationshipFacts });
}

/**
 * Why an outcome doesn't say, exactly where it matters, whether the roll that
 * stands failed by 5 or more, or null.
 */
export function savingThrowFailureMarginIssue(
  outcome: BattleSavingThrowOutcome,
  failureByFiveOrMoreIsWorse: boolean,
): string | null {
  const says = outcome.failedByFiveOrMore !== undefined;
  const mustSay = failureByFiveOrMoreIsWorse && isRolledFailure(outcome);
  if (says === mustSay) return null;
  return mustSay
    ? `${outcome.targetId}'s failed saving throw must say whether it failed by 5 or more.`
    : `${outcome.targetId}'s saving throw outcome can't say whether it failed by 5 or more: only a failed roll does, where the hole asks for it.`;
}

/**
 * Whether a roll failed once its rerolls and added dice are in. A creature that
 * then chooses to succeed still says its roll's margin: it gives the margin
 * before it is asked, and keeps it on the fill that carries the choice.
 */
function isRolledFailure(outcome: BattleSavingThrowOutcome): boolean {
  return (
    outcome.withoutRoll !== true &&
    (outcome.failedSavingThrowSuccess?.kind === "succeed" ||
      !d20TestOutcomeThatStands(outcome).succeeded)
  );
}

/** The same for every outcome of a fill, as its hole asks. */
function savingThrowOutcomeFailureMarginIssue(input: {
  readonly fill: SavingThrowOutcomeFill;
  readonly hole: SavingThrowOutcomeHole;
}): string | null {
  const failureByFiveOrMoreIsWorse =
    "statBlockAttackHitSave" in input.hole &&
    input.hole.statBlockAttackHitSave.failureByFiveOrMoreIsWorse === true;
  return input.fill.value.outcomes.reduce<string | null>(
    (issue, outcome) =>
      issue ??
      savingThrowFailureMarginIssue(outcome, failureByFiveOrMoreIsWorse),
    null,
  );
}

/**
 * Why a saving throw fill lacks the ruling on line of sight to the effect's
 * source that its hole asks for, or brings one it doesn't, or null.
 */
export function savingThrowLineOfSightIssue(input: {
  readonly value: SavingThrowOutcomeFill["value"];
  readonly hole: SavingThrowOutcomeHole;
}): string | null {
  const asked =
    "conditionEndTurnSave" in input.hole &&
    input.hole.conditionEndTurnSave.onlyWithoutLineOfSightToSource === true;
  if (asked === bringsLineOfSightRuling(input.value)) return null;
  return asked
    ? "This end-turn Saving Throw needs the ruling on line of sight to its source."
    : "This Saving Throw doesn't depend on line of sight to its source.";
}

function bringsLineOfSightRuling(
  value: SavingThrowOutcomeFill["value"],
): boolean {
  return (
    "lineOfSightToSource" in value && value.lineOfSightToSource !== undefined
  );
}

/** Why a fill doesn't answer the saving throw hole it fills, or null. */
function savingThrowOutcomeIssue(input: {
  readonly fill: SavingThrowOutcomeFill;
  readonly hole: SavingThrowOutcomeHole;
}): string | null {
  return (
    savingThrowOutcomeCoverIssue(input) ??
    savingThrowOutcomeAutomaticFailureIssue(input) ??
    savingThrowOutcomeAutomaticSuccessIssue(input) ??
    savingThrowOutcomeFailureMarginIssue(input) ??
    savingThrowLineOfSightIssue({ value: input.fill.value, hole: input.hole })
  );
}

// A fill whose every outcome is a failure without a roll can't break the cover
// or the automatic outcome checks, so without a line of sight ruling it needs
// no replay. The end of the turn itself refuses a ruling that is missing.
function savingThrowFillNeedsHole(fill: SavingThrowOutcomeFill): boolean {
  return (
    bringsLineOfSightRuling(fill.value) ||
    fill.value.outcomes.some((outcome) => !isFailureWithoutRoll(outcome))
  );
}

/** The open saving throw hole a fill answers, when the frontier has it. */
function frontierSavingThrowHole(
  result: BattleResolutionResult,
  fill: SavingThrowOutcomeFill,
): SavingThrowOutcomeHole | undefined {
  if (result.tag !== "needsHoles" || result.frontier.kind !== "holes") {
    return undefined;
  }
  return result.frontier.holes.find(
    (hole): hole is SavingThrowOutcomeHole =>
      hole.kind === "savingThrowOutcome" && hole.holeId === fill.holeId,
  );
}

/**
 * Why a saving throw fill doesn't answer the hole it fills, or null. Resolve
 * all other fills to discover the hole, since a fill set's facts are not
 * ordered by their position in the input array. Duplicate or unrelated fills
 * remain the resolver's responsibility.
 */
export function savingThrowFillsOutcomeIssue(
  fills: readonly BattleFill[],
  resolveFills: (fills: readonly BattleFill[]) => BattleResolutionResult,
): string | null {
  for (const [index, fill] of fills.entries()) {
    if (fill.kind !== "savingThrowOutcome") continue;
    if (!savingThrowFillNeedsHole(fill)) continue;
    const hole = frontierSavingThrowHole(
      resolveFills(
        fills.filter((_, candidateIndex) => candidateIndex !== index),
      ),
      fill,
    );
    if (hole === undefined) continue;
    const issue = savingThrowOutcomeIssue({ fill, hole });
    if (issue !== null) return issue;
  }
  return null;
}

/**
 * Resolves fills after checking each saving throw fill against its hole. The
 * check replays only the unchecked resolution, so it never nests.
 */
export function resolveWithSavingThrowOutcomeCheck(input: {
  readonly fills: readonly BattleFill[];
  readonly resolveFills: (
    fills: readonly BattleFill[],
  ) => BattleResolutionResult;
  readonly invalid: (message: string) => BattleResolutionResult;
}): BattleResolutionResult {
  const issue = savingThrowFillsOutcomeIssue(input.fills, input.resolveFills);
  return issue === null
    ? input.resolveFills(input.fills)
    : input.invalid(issue);
}
