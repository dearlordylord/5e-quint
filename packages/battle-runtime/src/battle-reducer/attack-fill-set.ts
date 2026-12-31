import { reactionSpatialFactsFillIssue } from "./reaction-spatial-facts-validation.ts";
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.WEAPON_MASTERY_GRAZE
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.weapon-mastery-graze
// Attack replay fill parser extracted from attack-resolution.ts.
// Owns classification of attack fills and the uniqueness invariant for attack target distance facts.
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.PRONE_TARGET_ROLL_MODE
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-ray-of-enfeeblement-damage-penalty
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.brutal-strike
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.ORDINARY_OBJECT_PROCEDURE BATTLE.DAMAGE.OBJECT_DAMAGE_TRANSITION

import { isSpellEmanationTargetDamageTypeHoleId } from "./spell-emanation-target-damage.ts";
import { Match } from "effect";
import {
  ATTACK_OUTCOME_POINT_EVENTS,
  type BattleAttackOutcomePoint,
  type BattleFill,
  type BattleRolledDiceFill,
  type BattleState,
  type BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import {
  admitTriggeredUseFill,
  receivedTriggeredUseFills,
  type ReceivedTriggeredUseFills,
  type TriggeredUseFillAdmission,
} from "./triggered-use-stage.ts";
import {
  ATTACK_DAMAGE_DISPOSITION_HOLE_ID,
  ATTACK_ROLL_HOLE_ID,
  ATTACK_TARGET_HOLE_ID,
  FRENZY_DAMAGE_TYPE_HOLE_ID,
  ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID,
  type AttackFillSet,
  type SelectedAttackFillSet,
} from "./battle-runtime-protocol.ts";
import type { CombatantId } from "../identity.ts";
import {
  parseAttackTargetChoiceFill,
  type BattleAttackTargetChoiceFill,
  type TargetChoiceFill,
} from "./roll-trigger-relationship-facts.ts";
import {
  isSourceDamageRollPenaltyRollFill,
  isSpellDamageReductionRollFill,
  LOWERING_DIE_MISMATCH,
} from "./damage-helpers.ts";
import {
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DAMAGE_TYPE_HOLE_ID,
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DECISION_HOLE_ID,
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DAMAGE_HOLE_ID,
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SAVE_HOLE_ID,
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_TARGET_HOLE_ID,
  BRUTAL_STRIKE_DECISION_HOLE_ID,
  SMOTHERING_DECISION_HOLE_ID,
  TACTICAL_MASTER_REPLACEMENT_DECISION_HOLE_ID,
  HUNTERS_PREY_HORDE_BREAKER_TACTICAL_MASTER_HOLE_ID,
  WEAPON_MASTERY_CLEAVE_ATTACK_ROLL_HOLE_ID,
  WEAPON_MASTERY_CLEAVE_DAMAGE_DISPOSITION_HOLE_ID,
  WEAPON_MASTERY_CLEAVE_DAMAGE_HOLE_ID,
  WEAPON_MASTERY_CLEAVE_DECISION_HOLE_ID,
  WEAPON_MASTERY_CLEAVE_TARGET_HOLE_ID,
  HUNTERS_PREY_HORDE_BREAKER_ATTACK_ROLL_HOLE_ID,
  HUNTERS_PREY_HORDE_BREAKER_DAMAGE_DISPOSITION_HOLE_ID,
  HUNTERS_PREY_HORDE_BREAKER_DAMAGE_HOLE_ID,
  HUNTERS_PREY_HORDE_BREAKER_DECISION_HOLE_ID,
  HUNTERS_PREY_HORDE_BREAKER_TARGET_HOLE_ID,
  CUNNING_STRIKE_MOVEMENT_HOLE_ID,
  CUNNING_STRIKE_END_TURN_COVER_HOLE_ID,
  CUNNING_STRIKE_SAVE_HOLE_ID,
  CUNNING_STRIKE_OPTION_HOLE_ID,
  CUNNING_STRIKE_TOOL_POSSESSION_HOLE_ID,
} from "./domain-constants.ts";
import { isSaveGatedConditionWithRepeatDamageRepeatSaveFill } from "./staged-condition-repeat-save.ts";
import {
  duplicateHitInterceptionRollHoleId,
  isDuplicateHitInterceptionDuplicateRollFill,
} from "./duplicate-hit-interception.ts";
import {
  isEnemyZeroHitPointTemporaryHitPointChoice,
  DamageRelationshipDecisionsByHole,
} from "./damage-relationship-decisions.ts";
import { answersSharedDamageDisposition } from "./shared-damage-disposition.ts";
import {
  ATTACK_HIT_SPELL_CAST_REACTION_FACTS_FILLED_TWICE_MESSAGE,
  parseSpellCastReactionFactsFill,
} from "./spell-cast-reaction-facts-fill.ts";
import { ongoingFeatureEnemyRelationshipDecisionRequired } from "./attack-roll.ts";

export function attackDamageReductionRedirectDamageTypeValue(
  fillSet: Pick<
    Extract<AttackFillSet, { readonly tag: "ok" }>,
    "attackDamageReductionRedirectDamageType"
  >,
) {
  return fillSet.attackDamageReductionRedirectDamageType?.value;
}

function hordeBreakerTacticalMasterFillIssue(
  context: ReturnType<typeof createSelectedAttackFillContext>,
  options: { readonly hordeBreakerTacticalMasterAllowed: true } | undefined,
) {
  return context.hordeBreakerTacticalMasterReplacementDecision !== undefined &&
    (options?.hordeBreakerTacticalMasterAllowed !== true ||
      context.objectTarget !== undefined)
    ? selectedAttackFillError(
        "Horde Breaker Tactical Master requires a creature attack that can host Horde Breaker.",
      )
    : null;
}

/** Whether to use Cleave or Horde Breaker: the first attack's answers end here. */
export const isFollowUpAttackDecisionFill = (fill: BattleFill): boolean =>
  fill.kind === "unitFeatureDecision" &&
  (fill.holeId === WEAPON_MASTERY_CLEAVE_DECISION_HOLE_ID ||
    fill.holeId === HUNTERS_PREY_HORDE_BREAKER_DECISION_HOLE_ID);

/**
 * The fills without the Resistance dice answered after Cleave's or Horde
 * Breaker's decision: they are the second target's, whose attack takes them.
 */
function withoutFollowUpAttackReductionDice(
  fills: readonly BattleFill[],
): readonly BattleFill[] {
  const followUpStart = fills.findIndex(isFollowUpAttackDecisionFill);
  return followUpStart === -1
    ? fills
    : fills.filter(
        (fill, index) =>
          index < followUpStart ||
          fill.kind !== "rolledDice" ||
          !isSpellDamageReductionRollFill(fill),
      );
}

export function selectedAttackFillSet(
  fills: readonly BattleFill[],
  attackerId: CombatantId,
  state: BattleState,
  attackRollRelationshipFactsAllowed = false,
  options?: { readonly hordeBreakerTacticalMasterAllowed: true },
): SelectedAttackFillSet {
  const attackRelationshipDecisionRequired =
    ongoingFeatureEnemyRelationshipDecisionRequired(
      state,
      attackerId,
      "attackRollAgainstEnemy",
    );
  const context = createSelectedAttackFillContext();
  const collectionIssue = collectSelectedAttackFills({
    fills: withoutFollowUpAttackReductionDice(fills),
    attackerId,
    context,
    attackRelationshipDecisionRequired,
    attackRollRelationshipFactsAllowed,
  });
  if (collectionIssue !== null) return collectionIssue;
  const masteryIssue = hordeBreakerTacticalMasterFillIssue(context, options);
  if (masteryIssue !== null) return masteryIssue;

  const {
    targetId,
    objectTarget,
    targetSpatialFacts,
    targetRelationshipFacts,
    attackRollRelationshipFacts,
    attackRoll,
    frenzyDamageTypeChoice,
    concentrationSavingThrows,
    damageDisposition,
    damageDispositionFilled,
    weaponMasteryCleaveDamageDisposition,
    weaponMasteryCleaveDamageDispositionFilled,
    huntersPreyHordeBreakerDamageDisposition,
    huntersPreyHordeBreakerDamageDispositionFilled,
    damageRoll,
    duplicateHitInterceptionRoll,
    spellDamageReductionRoll,
    attackDamageReductionRedirectReductionRoll,
    sourceDamageRollPenaltyRolls,
    attackDamageReductionRedirectDamageType,
    attackDamageReductionRedirectDecision,
    attackDamageReductionRedirectTarget,
    attackDamageReductionRedirectSave,
    attackDamageReductionRedirectDamage,
    tacticalMasterReplacementDecision,
    hordeBreakerTacticalMasterReplacementDecision,
    brutalStrikeDecision,
    smotheringDecision,
    cunningStrikeOption,
    cunningStrikeSavingThrow,
    cunningStrikeMovement,
    cunningStrikeToolPossession,
    cunningStrikeEndTurnCover,
    saveGatedConditionWithRepeatDamageRepeatSaves,
    weaponMasteryCleaveDecision,
    weaponMasteryCleaveTarget,
    weaponMasteryCleaveAttackRoll,
    weaponMasteryCleaveDuplicateHitInterceptionRoll,
    weaponMasteryCleaveDamageRoll,
    huntersPreyHordeBreakerDecision,
    huntersPreyHordeBreakerTarget,
    huntersPreyHordeBreakerAttackRoll,
    huntersPreyHordeBreakerDuplicateHitInterceptionRoll,
    huntersPreyHordeBreakerDamageRoll,
    triggeredUseFills,
    hitSpellCastReactionFacts,
  } = context;

  if (objectTarget !== undefined) {
    const incompatibleFills = fills.filter(
      (fill) =>
        !(
          (fill.kind === "objectTargetChoice" &&
            fill.holeId === ATTACK_TARGET_HOLE_ID) ||
          (fill.kind === "attackRoll" && fill.holeId === ATTACK_ROLL_HOLE_ID) ||
          fill === frenzyDamageTypeChoice ||
          fill === damageRoll
        ),
    );
    if (incompatibleFills.length > 0) {
      return {
        tag: "invalid",
        message:
          "Object attacks do not accept these creature-only fills: " +
          incompatibleFills.map((fill) => fill.kind).join(", ") +
          ".",
      };
    }
    return {
      tag: "objectTarget",
      target: objectTarget,
      attackRoll,
      frenzyDamageTypeChoice,
      damageRoll,
    };
  }

  const relationshipDecisions = DamageRelationshipDecisionsByHole.parse({
    fills,
    damageEventHoleIds: new Set(
      [
        damageRoll,
        weaponMasteryCleaveDamageRoll,
        huntersPreyHordeBreakerDamageRoll,
        attackDamageReductionRedirectDamage,
      ]
        .flatMap((fill) => (fill === undefined ? [] : [fill.holeId]))
        .concat(damageRoll === undefined ? [ATTACK_ROLL_HOLE_ID] : []),
    ),
    owner: "an Attack",
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (relationshipDecisions.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed attack fill set: discovery is the canonical hole contract; this parser rejects a duplicate, wrong-kind, wrong-hole, or contradictory attack fill. */
    return {
      tag: "invalid",
      message: relationshipDecisions.message,
    };
  }
  /* v8 ignore stop -- @preserve */

  return {
    tag: "ok",
    targetId,
    targetSpatialFacts,
    damageRelationshipDecisions:
      relationshipDecisions.decisionsByRelationshipHole,
    targetRelationshipFacts,
    attackRollRelationshipFacts,
    attackRoll,
    frenzyDamageTypeChoice,
    concentrationSavingThrows,
    saveGatedConditionWithRepeatDamageRepeatSaves,
    damageDisposition,
    damageDispositionFilled,
    damageRoll,
    duplicateHitInterceptionRoll,
    spellDamageReductionRoll,
    attackDamageReductionRedirectReductionRoll,
    sourceDamageRollPenaltyRolls,
    attackDamageReductionRedirectDamageType,
    attackDamageReductionRedirectDecision,
    attackDamageReductionRedirectTarget,
    attackDamageReductionRedirectSave,
    attackDamageReductionRedirectDamage,
    tacticalMasterReplacementDecision,
    hordeBreakerTacticalMasterReplacementDecision,
    brutalStrikeDecision,
    smotheringDecision,
    cunningStrikeOption,
    cunningStrikeSavingThrow,
    cunningStrikeMovement,
    cunningStrikeToolPossession,
    cunningStrikeEndTurnCover,
    weaponMasteryCleaveDecision,
    weaponMasteryCleaveTarget,
    weaponMasteryCleaveAttackRoll,
    weaponMasteryCleaveDuplicateHitInterceptionRoll,
    weaponMasteryCleaveDamageRoll,
    weaponMasteryCleaveDamageDisposition,
    weaponMasteryCleaveDamageDispositionFilled,
    huntersPreyHordeBreakerDecision,
    huntersPreyHordeBreakerTarget,
    huntersPreyHordeBreakerAttackRoll,
    huntersPreyHordeBreakerDuplicateHitInterceptionRoll,
    huntersPreyHordeBreakerDamageRoll,
    huntersPreyHordeBreakerDamageDisposition,
    huntersPreyHordeBreakerDamageDispositionFilled,
    triggeredUseFills,
    hitSpellCastReactionFacts,
  };
}

type SelectedAttackObjectTarget = {
  readonly objectId: import("../identity.ts").BattleObjectId;
  readonly spatialFacts: readonly Extract<
    BattleTargetSpatialFact,
    { readonly kind: "attackObjectTarget" }
  >[];
};

type MutableFields<Value> = {
  -readonly [Key in keyof Value]: Value[Key];
};
type SelectedAttackCreatureFillContext = Omit<
  MutableFields<Extract<AttackFillSet, { readonly tag: "ok" }>>,
  | "tag"
  | "damageRelationshipDecisions"
  | "concentrationSavingThrows"
  | "saveGatedConditionWithRepeatDamageRepeatSaves"
  | "sourceDamageRollPenaltyRolls"
  | "triggeredUseFills"
  | "weaponMasteryCleaveTarget"
  | "huntersPreyHordeBreakerTarget"
>;
type SelectedAttackFillContext = SelectedAttackCreatureFillContext & {
  objectTarget: SelectedAttackObjectTarget | undefined;
  targetSpatialFactsFilled: boolean;
  attackRollFill:
    | Extract<BattleFill, { readonly kind: "attackRoll" }>
    | undefined;
  concentrationSavingThrows: Extract<
    BattleFill,
    { readonly kind: "concentrationSavingThrow" }
  >[];
  saveGatedConditionWithRepeatDamageRepeatSaves: Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[];
  sourceDamageRollPenaltyRolls: BattleRolledDiceFill[];
  triggeredUseFills: ReceivedTriggeredUseFills;
  weaponMasteryCleaveTarget: BattleAttackTargetChoiceFill | undefined;
  huntersPreyHordeBreakerTarget: BattleAttackTargetChoiceFill | undefined;
  concentrationSavingThrowHoleIdsBeforeCleave: Set<string>;
  concentrationSavingThrowHoleIdsAfterCleave: Set<string>;
};
type SelectedAttackFillError = Extract<
  SelectedAttackFillSet,
  { readonly tag: "invalid" }
>;
type SelectedAttackFillProcessingResult =
  | SelectedAttackFillError
  | null
  | undefined;

function createSelectedAttackFillContext(): SelectedAttackFillContext {
  return {
    targetId: undefined,
    objectTarget: undefined,
    targetSpatialFacts: [],
    targetRelationshipFacts: [],
    attackRollRelationshipFacts: [],
    targetSpatialFactsFilled: false,
    attackRoll: undefined,
    attackRollFill: undefined,
    frenzyDamageTypeChoice: undefined,
    concentrationSavingThrows: [],
    concentrationSavingThrowHoleIdsBeforeCleave: new Set<string>(),
    concentrationSavingThrowHoleIdsAfterCleave: new Set<string>(),
    damageDisposition: { kind: "ordinaryDamage" },
    damageDispositionFilled: false,
    weaponMasteryCleaveDamageDisposition: { kind: "ordinaryDamage" },
    weaponMasteryCleaveDamageDispositionFilled: false,
    huntersPreyHordeBreakerDamageDisposition: { kind: "ordinaryDamage" },
    huntersPreyHordeBreakerDamageDispositionFilled: false,
    damageRoll: undefined,
    duplicateHitInterceptionRoll: undefined,
    spellDamageReductionRoll: undefined,
    attackDamageReductionRedirectReductionRoll: undefined,
    sourceDamageRollPenaltyRolls: [],
    attackDamageReductionRedirectDamageType: undefined,
    attackDamageReductionRedirectDecision: undefined,
    attackDamageReductionRedirectTarget: undefined,
    attackDamageReductionRedirectSave: undefined,
    attackDamageReductionRedirectDamage: undefined,
    tacticalMasterReplacementDecision: undefined,
    hordeBreakerTacticalMasterReplacementDecision: undefined,
    brutalStrikeDecision: undefined,
    smotheringDecision: undefined,
    cunningStrikeOption: undefined,
    cunningStrikeSavingThrow: undefined,
    cunningStrikeMovement: undefined,
    cunningStrikeToolPossession: undefined,
    cunningStrikeEndTurnCover: undefined,
    saveGatedConditionWithRepeatDamageRepeatSaves: [],
    weaponMasteryCleaveDecision: undefined,
    weaponMasteryCleaveTarget: undefined,
    weaponMasteryCleaveAttackRoll: undefined,
    weaponMasteryCleaveDuplicateHitInterceptionRoll: undefined,
    weaponMasteryCleaveDamageRoll: undefined,
    huntersPreyHordeBreakerDecision: undefined,
    huntersPreyHordeBreakerTarget: undefined,
    huntersPreyHordeBreakerAttackRoll: undefined,
    huntersPreyHordeBreakerDuplicateHitInterceptionRoll: undefined,
    huntersPreyHordeBreakerDamageRoll: undefined,
    triggeredUseFills: receivedTriggeredUseFills(),
    hitSpellCastReactionFacts: undefined,
  };
}

function selectedAttackFillError(message: string): SelectedAttackFillError {
  return { tag: "invalid", message };
}

/**
 * The first Resistance die is the attack target's or the redirect target's;
 * a second, different one can only be the redirect target's.
 */
function rememberSpellDamageReductionRoll(
  fill: BattleRolledDiceFill,
  context: SelectedAttackFillContext,
): SelectedAttackFillError | null {
  const first = context.spellDamageReductionRoll;
  if (first === undefined || first.holeId === fill.holeId) {
    return rememberSelectedAttackFill(
      first,
      fill,
      "Spell damage reduction roll was filled twice.",
      (value) => {
        context.spellDamageReductionRoll = value;
      },
    );
  }
  return rememberSelectedAttackFill(
    context.attackDamageReductionRedirectReductionRoll,
    fill,
    "Spell damage reduction roll was filled twice.",
    (value) => {
      context.attackDamageReductionRedirectReductionRoll = value;
    },
  );
}

function rememberSelectedAttackFill<T>(
  existing: T | undefined,
  value: T,
  message: string,
  assign: (value: T) => void,
): SelectedAttackFillError | null {
  if (existing !== undefined) return selectedAttackFillError(message);
  assign(value);
  return null;
}

/** Outcome points that can carry a triggered-use fill. */
const ATTACK_OUTCOME_POINTS_WITH_USES: readonly BattleAttackOutcomePoint[] = [
  ...[
    ATTACK_ROLL_HOLE_ID,
    HUNTERS_PREY_HORDE_BREAKER_ATTACK_ROLL_HOLE_ID,
  ].flatMap((attackRollHoleId) =>
    ATTACK_OUTCOME_POINT_EVENTS.map((outcome) => ({
      attackRollHoleId,
      outcome,
    })),
  ),
  {
    attackRollHoleId: WEAPON_MASTERY_CLEAVE_ATTACK_ROLL_HOLE_ID,
    outcome: "attackHit",
  },
];

/**
 * The error for a triggered use fill the attack refused: one whose hole names
 * no Outcome Point of the attack (no point can ask for it), or a second fill
 * for one hole.
 */
function triggeredUseAdmissionError(
  admission: Exclude<
    TriggeredUseFillAdmission,
    { readonly tag: "notTriggeredUse" }
  >,
): SelectedAttackFillError | null {
  return Match.value(admission).pipe(
    Match.when({ tag: "admitted" }, () => null),
    Match.when({ tag: "unknownPoint" }, () =>
      selectedAttackFillError(
        "A triggered use fill names an Outcome Point the attack does not have.",
      ),
    ),
    Match.when({ tag: "duplicate", fill: "order" }, () =>
      selectedAttackFillError("A simultaneous effect order was filled twice."),
    ),
    Match.when({ tag: "duplicate", fill: "decision" }, () =>
      selectedAttackFillError("A triggered use decision was filled twice."),
    ),
    Match.when({ tag: "duplicate", fill: "followUp" }, () =>
      selectedAttackFillError("A triggered use's follow-up was filled twice."),
    ),
    Match.exhaustive,
  );
}

/**
 * An attack's triggered use fills alone, for its hit's work that waited for a
 * Reaction to the damage: the rest of the attack's fills were admitted when its
 * damage was dealt.
 */
export function attackTriggeredUseFills(
  fills: readonly BattleFill[],
):
  | { readonly tag: "ok"; readonly fills: ReceivedTriggeredUseFills }
  | SelectedAttackFillError {
  const received = receivedTriggeredUseFills();
  for (const fill of fills) {
    const admission = admitTriggeredUseFill(
      received,
      fill,
      ATTACK_OUTCOME_POINTS_WITH_USES,
    );
    const error =
      admission.tag === "notTriggeredUse"
        ? null
        : triggeredUseAdmissionError(admission);
    if (error !== null) return error;
  }
  return { tag: "ok", fills: received };
}

function collectSelectedAttackFills(input: {
  readonly fills: readonly BattleFill[];
  readonly attackerId: CombatantId;
  readonly context: SelectedAttackFillContext;
  readonly attackRelationshipDecisionRequired: boolean;
  readonly attackRollRelationshipFactsAllowed: boolean;
}): SelectedAttackFillError | null {
  for (const fill of input.fills) {
    const reactionFactsIssue = reactionSpatialFactsFillIssue(fill);
    if (reactionFactsIssue !== null)
      return selectedAttackFillError(reactionFactsIssue);
    const result = processSelectedAttackFill({
      fill,
      attackerId: input.attackerId,
      context: input.context,
      attackRelationshipDecisionRequired:
        input.attackRelationshipDecisionRequired,
      attackRollRelationshipFactsAllowed:
        input.attackRollRelationshipFactsAllowed,
    });
    if (result !== null && result !== undefined) return result;
  }
  return redirectReductionRollIssue(input.context);
}

/** A second Resistance die belongs to the redirect target, so one must be chosen. */
function redirectReductionRollIssue(
  context: SelectedAttackFillContext,
): SelectedAttackFillError | null {
  return context.attackDamageReductionRedirectReductionRoll !== undefined &&
    context.attackDamageReductionRedirectTarget === undefined
    ? selectedAttackFillError(LOWERING_DIE_MISMATCH)
    : null;
}

function processSelectedAttackFill(input: {
  readonly fill: BattleFill;
  readonly attackerId: CombatantId;
  readonly context: SelectedAttackFillContext;
  readonly attackRelationshipDecisionRequired: boolean;
  readonly attackRollRelationshipFactsAllowed: boolean;
}): SelectedAttackFillProcessingResult {
  const { fill } = input;
  const result = Match.value(fill).pipe(
    Match.when(isSelectedAttackSupportedFill, (supportedFill) =>
      processSelectedAttackSupportedFill({
        ...input,
        fill: supportedFill,
      }),
    ),
    Match.when(isSelectedAttackUnsupportedFill, unsupportedAttackFill),
    Match.exhaustive,
  );
  return result;
}

const SELECTED_ATTACK_SUPPORTED_FILL_KINDS = [
  "damageRelationshipDecisions",
  "temporaryHitPointChoice",
  "targetingSaveInterdictionOutcome",
  "unitFeatureDecision",
  "triggeredUseDecision",
  "simultaneousEffectOrder",
  "movement",
  "targetChoice",
  "objectTargetChoice",
  "targetSpatialFacts",
  "attackRoll",
  "savingThrowOutcome",
  "rolledDice",
  "concentrationSavingThrow",
  "attackDamageDisposition",
  "damageTypeChoice",
  "toolPossessionFacts",
  "cunningStrikeOption",
  "cunningStrikeEndTurnCoverFacts",
  "grappleOutcome",
] as const satisfies readonly BattleFill["kind"][];

type SelectedAttackSupportedFillKind =
  (typeof SELECTED_ATTACK_SUPPORTED_FILL_KINDS)[number];
type SelectedAttackSupportedFill = Extract<
  BattleFill,
  { readonly kind: SelectedAttackSupportedFillKind }
>;
const SELECTED_ATTACK_SUPPORTED_FILL_KIND_SET: ReadonlySet<BattleFill["kind"]> =
  new Set(SELECTED_ATTACK_SUPPORTED_FILL_KINDS);

function isSelectedAttackSupportedFill(
  fill: BattleFill,
): fill is SelectedAttackSupportedFill {
  return SELECTED_ATTACK_SUPPORTED_FILL_KIND_SET.has(fill.kind);
}

function isSelectedAttackUnsupportedFill(
  fill: BattleFill,
): fill is Exclude<BattleFill, SelectedAttackSupportedFill> {
  return !isSelectedAttackSupportedFill(fill);
}

function processSelectedAttackSupportedFill(input: {
  readonly fill: SelectedAttackSupportedFill;
  readonly attackerId: CombatantId;
  readonly context: SelectedAttackFillContext;
  readonly attackRelationshipDecisionRequired: boolean;
  readonly attackRollRelationshipFactsAllowed: boolean;
}): SelectedAttackFillProcessingResult {
  const { fill, context } = input;
  const triggeredUse = admitTriggeredUseFill(
    context.triggeredUseFills,
    fill,
    ATTACK_OUTCOME_POINTS_WITH_USES,
  );
  if (triggeredUse.tag !== "notTriggeredUse") {
    return triggeredUseAdmissionError(triggeredUse);
  }
  if (fill.kind === "temporaryHitPointChoice") {
    return isEnemyZeroHitPointTemporaryHitPointChoice(fill)
      ? null
      : {
          tag: "invalid",
          message:
            "Attack Temporary Hit Point choices require an emitted Blessing receipt.",
        };
  }
  return Match.value(fill).pipe(
    Match.when({ kind: "damageRelationshipDecisions" }, () => null),
    Match.when({ kind: "targetingSaveInterdictionOutcome" }, () => null),
    Match.when({ kind: "unitFeatureDecision" }, (value) =>
      processUnitFeatureDecisionFill(value, context),
    ),
    /* v8 ignore start -- @preserve -- Internal invariant: triggered use decisions and orders are admitted above. */
    Match.when({ kind: "triggeredUseDecision" }, () => null),
    Match.when({ kind: "simultaneousEffectOrder" }, () => null),
    /* v8 ignore stop -- @preserve */
    Match.when({ kind: "movement" }, (value) =>
      processMovementFill(value, context),
    ),
    Match.when({ kind: "targetChoice" }, (value) =>
      processTargetChoiceFill({
        fill: value,
        context,
        attackerId: input.attackerId,
        attackRelationshipDecisionRequired:
          input.attackRelationshipDecisionRequired,
      }),
    ),
    Match.when({ kind: "objectTargetChoice" }, (value) =>
      processObjectTargetChoiceFill(value, context),
    ),
    Match.when({ kind: "targetSpatialFacts" }, (value) =>
      value.holeId === ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID
        ? processHitSpellCastReactionFactsFill(value, context)
        : processTargetSpatialFactsFill(value, context),
    ),
    Match.when({ kind: "attackRoll" }, (value) =>
      processAttackRollFill({
        fill: value,
        context,
        attackRollRelationshipFactsAllowed:
          input.attackRollRelationshipFactsAllowed,
      }),
    ),
    Match.when({ kind: "savingThrowOutcome" }, (value) =>
      processSavingThrowOutcomeFill(value, context),
    ),
    Match.when({ kind: "rolledDice" }, (value) =>
      processRolledDiceFill(value, context),
    ),
    Match.when({ kind: "concentrationSavingThrow" }, (value) =>
      processConcentrationSavingThrowFill(value, context),
    ),
    Match.when({ kind: "attackDamageDisposition" }, (value) =>
      processAttackDamageDispositionFill(value, context),
    ),
    Match.when({ kind: "damageTypeChoice" }, (value) =>
      processDamageTypeChoiceFill(value, context),
    ),
    Match.when({ kind: "toolPossessionFacts" }, (value) =>
      processToolPossessionFill(value, context),
    ),
    Match.when({ kind: "cunningStrikeOption" }, (value) =>
      processCunningStrikeOptionFill(value, context),
    ),
    Match.when({ kind: "cunningStrikeEndTurnCoverFacts" }, (value) =>
      processCunningStrikeEndTurnCoverFill(value, context),
    ),
    Match.when({ kind: "grappleOutcome" }, () =>
      selectedAttackFillError(
        "Grapple outcome fill uses an unexpected Attack hole.",
      ),
    ),
    Match.exhaustive,
  );
}

function unsupportedAttackFill(fill: BattleFill): SelectedAttackFillError {
  return selectedAttackFillError(
    "Fill " + fill.kind + " does not match the Attack replay holes.",
  );
}

type UseWithTargetQuestion = {
  readonly decision:
    | "weaponMasteryCleaveDecision"
    | "huntersPreyHordeBreakerDecision"
    | "attackDamageReductionRedirectDecision";
  readonly target:
    | "weaponMasteryCleaveTarget"
    | "huntersPreyHordeBreakerTarget"
    | "attackDamageReductionRedirectTarget";
};

/** The uses whose target question takes a decline, by that question. */
const USE_DECLINED_AT_TARGET_HOLE: ReadonlyMap<
  BattleFill["holeId"],
  UseWithTargetQuestion
> = new Map([
  [
    WEAPON_MASTERY_CLEAVE_TARGET_HOLE_ID,
    {
      decision: "weaponMasteryCleaveDecision",
      target: "weaponMasteryCleaveTarget",
    },
  ],
  [
    HUNTERS_PREY_HORDE_BREAKER_TARGET_HOLE_ID,
    {
      decision: "huntersPreyHordeBreakerDecision",
      target: "huntersPreyHordeBreakerTarget",
    },
  ],
  [
    ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_TARGET_HOLE_ID,
    {
      decision: "attackDamageReductionRedirectDecision",
      target: "attackDamageReductionRedirectTarget",
    },
  ],
]);

/**
 * A chosen use with nobody to target counts as declined, as if its own
 * decision had said so: nothing is spent, and no later answer of the use fits.
 */
function declineUseWithoutTarget(
  fill: Extract<BattleFill, { readonly kind: "unitFeatureDecision" }>,
  use: UseWithTargetQuestion,
  context: SelectedAttackFillContext,
): SelectedAttackFillProcessingResult {
  const decision = context[use.decision];
  if (
    fill.value !== "decline" ||
    decision?.value !== "use" ||
    context[use.target] !== undefined
  )
    return selectedAttackFillError(
      "Only a chosen use whose target isn't named yet can be declined at its target question.",
    );
  context[use.decision] = { ...decision, value: "decline" };
  return null;
}

function processUnitFeatureDecisionFill(
  fill: Extract<BattleFill, { readonly kind: "unitFeatureDecision" }>,
  context: SelectedAttackFillContext,
): SelectedAttackFillProcessingResult {
  const use = USE_DECLINED_AT_TARGET_HOLE.get(fill.holeId);
  if (use !== undefined) return declineUseWithoutTarget(fill, use, context);
  if (
    fill.holeId ===
    ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DECISION_HOLE_ID
  ) {
    return rememberSelectedAttackFill(
      context.attackDamageReductionRedirectDecision,
      fill,
      "Attack damage reduction redirect decision was filled twice.",
      (value) => {
        context.attackDamageReductionRedirectDecision = value;
      },
    );
  }
  const first = processUnitFeatureDecisionGroupA(fill, context);
  return first === undefined
    ? processUnitFeatureDecisionGroupB(fill, context)
    : first;
}

function processUnitFeatureDecisionGroupA(
  fill: Extract<BattleFill, { readonly kind: "unitFeatureDecision" }>,
  context: SelectedAttackFillContext,
): SelectedAttackFillProcessingResult {
  if (fill.holeId === HUNTERS_PREY_HORDE_BREAKER_DECISION_HOLE_ID) {
    return rememberSelectedAttackFill(
      context.huntersPreyHordeBreakerDecision,
      fill,
      "Hunter's Prey Horde Breaker decision was filled twice.",
      (value) => {
        context.huntersPreyHordeBreakerDecision = value;
      },
    );
  }
  if (fill.holeId === WEAPON_MASTERY_CLEAVE_DECISION_HOLE_ID) {
    return rememberSelectedAttackFill(
      context.weaponMasteryCleaveDecision,
      fill,
      "Weapon Mastery Cleave decision was filled twice.",
      (value) => {
        context.weaponMasteryCleaveDecision = value;
      },
    );
  }
  return undefined;
}

function processUnitFeatureDecisionGroupB(
  fill: Extract<BattleFill, { readonly kind: "unitFeatureDecision" }>,
  context: SelectedAttackFillContext,
): SelectedAttackFillProcessingResult {
  if (fill.holeId === TACTICAL_MASTER_REPLACEMENT_DECISION_HOLE_ID) {
    return rememberSelectedAttackFill(
      context.tacticalMasterReplacementDecision,
      fill,
      "Tactical Master replacement decision was filled twice.",
      (value) => {
        context.tacticalMasterReplacementDecision = value;
      },
    );
  }
  if (fill.holeId === HUNTERS_PREY_HORDE_BREAKER_TACTICAL_MASTER_HOLE_ID) {
    return rememberSelectedAttackFill(
      context.hordeBreakerTacticalMasterReplacementDecision,
      fill,
      "Horde Breaker Tactical Master replacement decision was filled twice.",
      (value) => {
        context.hordeBreakerTacticalMasterReplacementDecision = value;
      },
    );
  }
  if (fill.holeId === BRUTAL_STRIKE_DECISION_HOLE_ID) {
    return rememberSelectedAttackFill(
      context.brutalStrikeDecision,
      fill,
      "Brutal Strike decision was filled twice.",
      (value) => {
        context.brutalStrikeDecision = value;
      },
    );
  }
  if (fill.holeId === SMOTHERING_DECISION_HOLE_ID) {
    return rememberSelectedAttackFill(
      context.smotheringDecision,
      fill,
      "Smothering decision was filled twice.",
      (value) => {
        context.smotheringDecision = value;
      },
    );
  }
  return selectedAttackFillError(
    "Unit feature decision fill uses an unexpected Attack hole.",
  );
}

function processMovementFill(
  fill: Extract<BattleFill, { readonly kind: "movement" }>,
  context: SelectedAttackFillContext,
): SelectedAttackFillProcessingResult {
  if (fill.holeId === CUNNING_STRIKE_MOVEMENT_HOLE_ID) {
    return rememberSelectedAttackFill(
      context.cunningStrikeMovement,
      fill,
      "Cunning Strike movement was filled twice.",
      (value) => {
        context.cunningStrikeMovement = value;
      },
    );
  }
  return selectedAttackFillError(
    "Movement fill uses an unexpected Attack hole.",
  );
}

function parseAndRememberAttackTargetChoice(
  fill: TargetChoiceFill,
  existing: BattleAttackTargetChoiceFill | undefined,
  message: string,
  attackerId: CombatantId,
  relationshipRequired: boolean,
  assign: (value: BattleAttackTargetChoiceFill) => void,
): SelectedAttackFillError | null {
  if (existing !== undefined) return selectedAttackFillError(message);
  const parsed = parseAttackTargetChoiceFill(
    fill,
    attackerId,
    relationshipRequired,
  );
  if (parsed.tag === "invalid") return parsed;
  assign(parsed.fill);
  return null;
}

/**
 * Only the attack's own targets answer whether they are the attacker's enemy.
 * The redirect's target is the reactor's to choose, so it has no such question.
 */
function processTargetChoiceFill(input: {
  readonly fill: TargetChoiceFill;
  readonly context: SelectedAttackFillContext;
  readonly attackerId: CombatantId;
  readonly attackRelationshipDecisionRequired: boolean;
}): SelectedAttackFillProcessingResult {
  const { fill, context } = input;
  if (fill.holeId === HUNTERS_PREY_HORDE_BREAKER_TARGET_HOLE_ID) {
    return processHuntersPreyHordeBreakerTargetFill(input);
  }
  if (fill.holeId === WEAPON_MASTERY_CLEAVE_TARGET_HOLE_ID) {
    return processWeaponMasteryCleaveTargetFill(input);
  }
  if (fill.holeId === ATTACK_TARGET_HOLE_ID) {
    return processPrimaryAttackTargetChoiceFill(input);
  }
  if (
    fill.holeId === ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_TARGET_HOLE_ID
  ) {
    return processAttackDamageReductionRedirectTargetFill(fill, context);
  }
  return selectedAttackFillError(
    "Target choice fill uses an unexpected Attack hole.",
  );
}

function processHuntersPreyHordeBreakerTargetFill(input: {
  readonly fill: TargetChoiceFill;
  readonly context: SelectedAttackFillContext;
  readonly attackerId: CombatantId;
  readonly attackRelationshipDecisionRequired: boolean;
}): SelectedAttackFillProcessingResult {
  return parseAndRememberAttackTargetChoice(
    input.fill,
    input.context.huntersPreyHordeBreakerTarget,
    "Hunter's Prey Horde Breaker target was filled twice.",
    input.attackerId,
    input.attackRelationshipDecisionRequired,
    (value) => {
      input.context.huntersPreyHordeBreakerTarget = value;
    },
  );
}

function processWeaponMasteryCleaveTargetFill(input: {
  readonly fill: TargetChoiceFill;
  readonly context: SelectedAttackFillContext;
  readonly attackerId: CombatantId;
  readonly attackRelationshipDecisionRequired: boolean;
}): SelectedAttackFillProcessingResult {
  return parseAndRememberAttackTargetChoice(
    input.fill,
    input.context.weaponMasteryCleaveTarget,
    "Weapon Mastery Cleave target was filled twice.",
    input.attackerId,
    input.attackRelationshipDecisionRequired,
    (value) => {
      input.context.weaponMasteryCleaveTarget = value;
    },
  );
}

function processPrimaryAttackTargetChoiceFill(input: {
  readonly fill: TargetChoiceFill;
  readonly context: SelectedAttackFillContext;
  readonly attackerId: CombatantId;
  readonly attackRelationshipDecisionRequired: boolean;
}): SelectedAttackFillProcessingResult {
  const parsed = parseAttackTargetChoiceFill(
    input.fill,
    input.attackerId,
    input.attackRelationshipDecisionRequired,
  );
  if (parsed.tag === "invalid") return parsed;
  if (
    input.context.targetId !== undefined ||
    input.context.objectTarget !== undefined
  ) {
    return selectedAttackFillError("Attack target was filled twice.");
  }
  if (input.context.targetSpatialFactsFilled) {
    return selectedAttackFillError(
      "Attack target spatial facts were filled twice.",
    );
  }
  input.context.targetId = input.fill.value;
  input.context.targetSpatialFacts = input.fill.spatialFacts ?? [];
  input.context.targetRelationshipFacts = parsed.fill.relationshipFacts ?? [];
  input.context.targetSpatialFactsFilled = true;
  const spatialFactValidation = validateUniqueAttackTargetSpatialFacts(
    input.context.targetSpatialFacts,
  );
  return spatialFactValidation === null
    ? null
    : selectedAttackFillError(spatialFactValidation);
}

function processAttackDamageReductionRedirectTargetFill(
  fill: TargetChoiceFill,
  context: SelectedAttackFillContext,
): SelectedAttackFillProcessingResult {
  return (
    rememberSelectedAttackFill(
      context.attackDamageReductionRedirectTarget,
      fill,
      "Attack damage reduction redirect target was filled twice.",
      (value) => {
        context.attackDamageReductionRedirectTarget = value;
      },
    ) ??
    (fill.relationshipFacts !== undefined
      ? selectedAttackFillError(
          "Attack damage redirect target relationship facts do not match a requested target decision.",
        )
      : null)
  );
}

function processObjectTargetChoiceFill(
  fill: Extract<BattleFill, { readonly kind: "objectTargetChoice" }>,
  context: SelectedAttackFillContext,
): SelectedAttackFillProcessingResult {
  if (context.objectTarget !== undefined || context.targetId !== undefined) {
    return selectedAttackFillError("Attack target was filled twice.");
  }
  const spatialFacts = fill.spatialFacts.filter(
    (
      fact,
    ): fact is Extract<
      BattleTargetSpatialFact,
      { readonly kind: "attackObjectTarget" }
    > => fact.kind === "attackObjectTarget",
  );
  if (spatialFacts.length !== fill.spatialFacts.length) {
    return selectedAttackFillError(
      "Ordinary object attacks require object attack table facts.",
    );
  }
  context.objectTarget = { objectId: fill.value, spatialFacts };
  return null;
}

function processTargetSpatialFactsFill(
  fill: Extract<BattleFill, { readonly kind: "targetSpatialFacts" }>,
  context: SelectedAttackFillContext,
): SelectedAttackFillProcessingResult {
  if (context.targetSpatialFactsFilled) {
    return selectedAttackFillError(
      "Attack target spatial facts were filled twice.",
    );
  }
  context.targetSpatialFacts = fill.spatialFacts;
  context.targetSpatialFactsFilled = true;
  const spatialFactValidation = validateUniqueAttackTargetSpatialFacts(
    context.targetSpatialFacts,
  );
  return spatialFactValidation === null
    ? null
    : selectedAttackFillError(spatialFactValidation);
}

/** The table's facts for the Reaction window on a spell cast at the hit. */
function processHitSpellCastReactionFactsFill(
  fill: Extract<BattleFill, { readonly kind: "targetSpatialFacts" }>,
  context: SelectedAttackFillContext,
): SelectedAttackFillProcessingResult {
  if (context.hitSpellCastReactionFacts !== undefined) {
    return selectedAttackFillError(
      ATTACK_HIT_SPELL_CAST_REACTION_FACTS_FILLED_TWICE_MESSAGE,
    );
  }
  const parsed = parseSpellCastReactionFactsFill(
    fill,
    ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID,
  );
  return Match.value(parsed).pipe(
    Match.when({ tag: "ok" }, ({ facts }) => {
      context.hitSpellCastReactionFacts = facts;
      return null;
    }),
    Match.when({ tag: "invalid" }, ({ message }) =>
      selectedAttackFillError(message),
    ),
    /* v8 ignore next -- @preserve -- Internal invariant: the caller routes only the spell-cast Reaction facts hole here. */
    Match.when({ tag: "notSpellCastReactionFactsFill" }, () => null),
    Match.exhaustive,
  );
}

function processAdditionalAttackRollFill(
  fill: Extract<BattleFill, { readonly kind: "attackRoll" }>,
  existing: Extract<BattleFill, { readonly kind: "attackRoll" }> | undefined,
  duplicateMessage: string,
  relationshipMessage: string,
  relationshipFactsAllowed: boolean,
  assign: (value: Extract<BattleFill, { readonly kind: "attackRoll" }>) => void,
): SelectedAttackFillError | null {
  const duplicate = rememberSelectedAttackFill(
    existing,
    fill,
    duplicateMessage,
    assign,
  );
  if (duplicate !== null) return duplicate;
  return relationshipFactsAllowed || fill.relationshipFacts === undefined
    ? null
    : selectedAttackFillError(relationshipMessage);
}

function processAttackRollFill(input: {
  readonly fill: Extract<BattleFill, { readonly kind: "attackRoll" }>;
  readonly context: SelectedAttackFillContext;
  readonly attackRollRelationshipFactsAllowed: boolean;
}): SelectedAttackFillProcessingResult {
  const { fill, context } = input;
  if (fill.holeId === HUNTERS_PREY_HORDE_BREAKER_ATTACK_ROLL_HOLE_ID) {
    return processAdditionalAttackRollFill(
      fill,
      context.huntersPreyHordeBreakerAttackRoll,
      "Hunter's Prey Horde Breaker attack roll was filled twice.",
      "Hunter's Prey Horde Breaker attack-roll relationship facts were not requested.",
      false,
      (value) => {
        context.huntersPreyHordeBreakerAttackRoll = value;
      },
    );
  }
  if (fill.holeId === WEAPON_MASTERY_CLEAVE_ATTACK_ROLL_HOLE_ID) {
    return processAdditionalAttackRollFill(
      fill,
      context.weaponMasteryCleaveAttackRoll,
      "Weapon Mastery Cleave attack roll was filled twice.",
      "Weapon Mastery Cleave attack-roll relationship facts were not requested.",
      false,
      (value) => {
        context.weaponMasteryCleaveAttackRoll = value;
      },
    );
  }
  if (fill.holeId === ATTACK_ROLL_HOLE_ID) {
    return processAdditionalAttackRollFill(
      fill,
      context.attackRollFill,
      "Attack roll was filled twice.",
      "Attack roll relationship facts do not match a requested attack-roll decision.",
      input.attackRollRelationshipFactsAllowed,
      (value) => {
        context.attackRollFill = value;
        context.attackRoll = value.value;
        context.attackRollRelationshipFacts = value.relationshipFacts ?? [];
      },
    );
  }
  return selectedAttackFillError(
    "Attack roll fill uses an unexpected Attack hole.",
  );
}

function processSavingThrowOutcomeFill(
  fill: Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>,
  context: SelectedAttackFillContext,
): SelectedAttackFillProcessingResult {
  if (
    fill.holeId === ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SAVE_HOLE_ID
  ) {
    return rememberSelectedAttackFill(
      context.attackDamageReductionRedirectSave,
      fill,
      "Attack damage reduction redirect save was filled twice.",
      (value) => {
        context.attackDamageReductionRedirectSave = value;
      },
    );
  }
  if (fill.holeId === CUNNING_STRIKE_SAVE_HOLE_ID) {
    return rememberSelectedAttackFill(
      context.cunningStrikeSavingThrow,
      fill,
      "Cunning Strike Saving Throw was filled twice.",
      (value) => {
        context.cunningStrikeSavingThrow = value;
      },
    );
  }
  if (isSaveGatedConditionWithRepeatDamageRepeatSaveFill(fill)) {
    if (
      context.saveGatedConditionWithRepeatDamageRepeatSaves.some(
        (candidate) => candidate.holeId === fill.holeId,
      )
    ) {
      return selectedAttackFillError(
        "Staged-condition damage repeat save was filled twice.",
      );
    }
    context.saveGatedConditionWithRepeatDamageRepeatSaves.push(fill);
    return null;
  }
  return selectedAttackFillError(
    "Saving throw fill uses an unexpected Attack hole.",
  );
}

/** The attack whose hit a duplicate-interception roll answers. */
function duplicateHitInterceptionRollSlot(fill: BattleRolledDiceFill) {
  if (
    fill.holeId ===
    duplicateHitInterceptionRollHoleId(
      WEAPON_MASTERY_CLEAVE_ATTACK_ROLL_HOLE_ID,
    )
  ) {
    return "weaponMasteryCleaveDuplicateHitInterceptionRoll" as const;
  }
  return fill.holeId ===
    duplicateHitInterceptionRollHoleId(
      HUNTERS_PREY_HORDE_BREAKER_ATTACK_ROLL_HOLE_ID,
    )
    ? ("huntersPreyHordeBreakerDuplicateHitInterceptionRoll" as const)
    : ("duplicateHitInterceptionRoll" as const);
}

function processRolledDiceFill(
  fill: BattleRolledDiceFill,
  context: SelectedAttackFillContext,
): SelectedAttackFillProcessingResult {
  if (isDuplicateHitInterceptionDuplicateRollFill(fill)) {
    const slot = duplicateHitInterceptionRollSlot(fill);
    return rememberSelectedAttackFill(
      context[slot],
      fill,
      "Duplicate-interception roll was filled twice.",
      (value) => {
        context[slot] = value;
      },
    );
  }
  if (isSpellDamageReductionRollFill(fill)) {
    return rememberSpellDamageReductionRoll(fill, context);
  }
  if (isSourceDamageRollPenaltyRollFill(fill)) {
    if (
      context.sourceDamageRollPenaltyRolls.some(
        (candidate) => candidate.holeId === fill.holeId,
      )
    ) {
      return selectedAttackFillError(
        "Source damage roll penalty was filled twice.",
      );
    }
    context.sourceDamageRollPenaltyRolls.push(fill);
    return null;
  }
  if (
    fill.holeId === ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DAMAGE_HOLE_ID
  ) {
    return rememberSelectedAttackFill(
      context.attackDamageReductionRedirectDamage,
      fill,
      "Attack damage reduction redirect damage was filled twice.",
      (value) => {
        context.attackDamageReductionRedirectDamage = value;
      },
    );
  }
  if (fill.holeId === WEAPON_MASTERY_CLEAVE_DAMAGE_HOLE_ID) {
    return rememberSelectedAttackFill(
      context.weaponMasteryCleaveDamageRoll,
      fill,
      "Weapon Mastery Cleave damage was filled twice.",
      (value) => {
        context.weaponMasteryCleaveDamageRoll = value;
      },
    );
  }
  if (fill.holeId === HUNTERS_PREY_HORDE_BREAKER_DAMAGE_HOLE_ID) {
    return rememberSelectedAttackFill(
      context.huntersPreyHordeBreakerDamageRoll,
      fill,
      "Hunter's Prey Horde Breaker damage was filled twice.",
      (value) => {
        context.huntersPreyHordeBreakerDamageRoll = value;
      },
    );
  }
  return rememberSelectedAttackFill(
    context.damageRoll,
    fill,
    "Attack damage was filled twice.",
    (value) => {
      context.damageRoll = value;
    },
  );
}

function processConcentrationSavingThrowFill(
  fill: Extract<BattleFill, { readonly kind: "concentrationSavingThrow" }>,
  context: SelectedAttackFillContext,
): SelectedAttackFillProcessingResult {
  const ids =
    context.weaponMasteryCleaveDecision === undefined &&
    context.huntersPreyHordeBreakerDecision === undefined
      ? context.concentrationSavingThrowHoleIdsBeforeCleave
      : context.concentrationSavingThrowHoleIdsAfterCleave;
  const id = String(fill.holeId);
  if (ids.has(id)) {
    return selectedAttackFillError(
      "Concentration Saving Throw hole was filled twice.",
    );
  }
  ids.add(id);
  context.concentrationSavingThrows.push(fill);
  return null;
}

function processAttackDamageDispositionFill(
  fill: Extract<BattleFill, { readonly kind: "attackDamageDisposition" }>,
  context: SelectedAttackFillContext,
): SelectedAttackFillProcessingResult {
  // Read with the damage relationship answers, once the damage is dealt.
  if (answersSharedDamageDisposition(fill)) return null;
  if (fill.holeId === ATTACK_DAMAGE_DISPOSITION_HOLE_ID) {
    return rememberSelectedAttackFill(
      context.damageDispositionFilled ? context.damageDisposition : undefined,
      fill.value,
      "Attack damage disposition was filled twice.",
      (value) => {
        context.damageDispositionFilled = true;
        context.damageDisposition = value;
      },
    );
  }
  if (fill.holeId === WEAPON_MASTERY_CLEAVE_DAMAGE_DISPOSITION_HOLE_ID) {
    return rememberSelectedAttackFill(
      context.weaponMasteryCleaveDamageDispositionFilled
        ? context.weaponMasteryCleaveDamageDisposition
        : undefined,
      fill.value,
      "Weapon Mastery Cleave damage disposition was filled twice.",
      (value) => {
        context.weaponMasteryCleaveDamageDispositionFilled = true;
        context.weaponMasteryCleaveDamageDisposition = value;
      },
    );
  }
  if (fill.holeId === HUNTERS_PREY_HORDE_BREAKER_DAMAGE_DISPOSITION_HOLE_ID) {
    return rememberSelectedAttackFill(
      context.huntersPreyHordeBreakerDamageDispositionFilled
        ? context.huntersPreyHordeBreakerDamageDisposition
        : undefined,
      fill.value,
      "Hunter's Prey Horde Breaker damage disposition was filled twice.",
      (value) => {
        context.huntersPreyHordeBreakerDamageDispositionFilled = true;
        context.huntersPreyHordeBreakerDamageDisposition = value;
      },
    );
  }
  return selectedAttackFillError(
    "Attack damage disposition fill uses the wrong hole.",
  );
}

function processDamageTypeChoiceFill(
  fill: Extract<BattleFill, { readonly kind: "damageTypeChoice" }>,
  context: SelectedAttackFillContext,
): SelectedAttackFillProcessingResult {
  // A spell Emanation's extra damage type: the hit reads it from the fills.
  if (isSpellEmanationTargetDamageTypeHoleId(fill.holeId)) return null;
  if (
    fill.holeId ===
    ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DAMAGE_TYPE_HOLE_ID
  ) {
    return rememberSelectedAttackFill(
      context.attackDamageReductionRedirectDamageType,
      fill,
      "Attack damage reduction redirect damage type was filled twice.",
      (value) => {
        context.attackDamageReductionRedirectDamageType = value;
      },
    );
  }
  if (fill.holeId !== FRENZY_DAMAGE_TYPE_HOLE_ID) {
    return selectedAttackFillError(
      "Damage type choice fill uses an unexpected Attack hole.",
    );
  }
  return rememberSelectedAttackFill(
    context.frenzyDamageTypeChoice,
    fill,
    "Frenzy damage type was filled twice.",
    (value) => {
      context.frenzyDamageTypeChoice = value;
    },
  );
}

function processToolPossessionFill(
  fill: Extract<BattleFill, { readonly kind: "toolPossessionFacts" }>,
  context: SelectedAttackFillContext,
): SelectedAttackFillProcessingResult {
  if (fill.holeId !== CUNNING_STRIKE_TOOL_POSSESSION_HOLE_ID) {
    return selectedAttackFillError(
      "Tool-possession fill uses an unexpected Attack hole.",
    );
  }
  return rememberSelectedAttackFill(
    context.cunningStrikeToolPossession,
    fill,
    "Cunning Strike tool-possession facts were filled twice.",
    (value) => {
      context.cunningStrikeToolPossession = value;
    },
  );
}

function processCunningStrikeOptionFill(
  fill: Extract<BattleFill, { readonly kind: "cunningStrikeOption" }>,
  context: SelectedAttackFillContext,
): SelectedAttackFillProcessingResult {
  if (fill.holeId !== CUNNING_STRIKE_OPTION_HOLE_ID) {
    return selectedAttackFillError(
      "Cunning Strike option fill uses an unexpected Attack hole.",
    );
  }
  return rememberSelectedAttackFill(
    context.cunningStrikeOption,
    fill,
    "Cunning Strike option was filled twice.",
    (value) => {
      context.cunningStrikeOption = value;
    },
  );
}

function processCunningStrikeEndTurnCoverFill(
  fill: Extract<
    BattleFill,
    { readonly kind: "cunningStrikeEndTurnCoverFacts" }
  >,
  context: SelectedAttackFillContext,
): SelectedAttackFillProcessingResult {
  if (fill.holeId !== CUNNING_STRIKE_END_TURN_COVER_HOLE_ID) {
    return selectedAttackFillError(
      "Cunning Strike end-turn cover facts use an unexpected Attack hole.",
    );
  }
  return rememberSelectedAttackFill(
    context.cunningStrikeEndTurnCover,
    fill,
    "Cunning Strike end-turn cover facts were filled twice.",
    (value) => {
      context.cunningStrikeEndTurnCover = value;
    },
  );
}

export function attackFillSet(
  fills: readonly BattleFill[],
  attackerId: CombatantId,
  state: BattleState,
  attackRollRelationshipFactsAllowed = false,
  options?: { readonly hordeBreakerTacticalMasterAllowed: true },
): AttackFillSet {
  return Match.value(
    selectedAttackFillSet(
      fills,
      attackerId,
      state,
      attackRollRelationshipFactsAllowed,
      options,
    ),
  ).pipe(
    Match.when({ tag: "ok" }, (fillSet) => fillSet),
    Match.when({ tag: "invalid" }, (fillSet) => fillSet),
    Match.when({ tag: "objectTarget" }, () =>
      selectedAttackFillError(
        "This attack procedure does not accept an object target.",
      ),
    ),
    Match.exhaustive,
  );
}

export function validateUniqueAttackSightFacts(
  facts: readonly BattleTargetSpatialFact[],
): string | null {
  const sightFacts = facts.filter(
    (fact) =>
      fact.kind === "attackAttackerCannotSeeTarget" ||
      fact.kind === "attackTargetCannotSeeAttacker",
  );
  const duplicate = sightFacts.find((fact, factIndex) =>
    sightFacts
      .slice(0, factIndex)
      .some(
        (previous) =>
          previous.kind === fact.kind &&
          previous.attackerId === fact.attackerId &&
          previous.targetId === fact.targetId,
      ),
  );
  if (duplicate === undefined) {
    return null;
  }
  return "Attack sight facts must contain at most one witness for each direction, attacker, and target.";
}

function validateUniqueAttackTargetSpatialFacts(
  spatialFacts: readonly BattleTargetSpatialFact[],
): string | null {
  return (
    validateUniqueAttackTargetDistanceFacts(spatialFacts) ??
    validateUniqueAttackSightFacts(spatialFacts) ??
    validateUniqueAttackMovementFacts(
      spatialFacts,
      "attackForcedMovement",
      "Attack forced movement",
    ) ??
    validateUniqueAttackMovementFacts(
      spatialFacts,
      "attackerMovedStraightTowardTarget",
      "Attacker straight movement",
    )
  );
}

function validateUniqueAttackMovementFacts(
  facts: readonly BattleTargetSpatialFact[],
  kind: "attackForcedMovement" | "attackerMovedStraightTowardTarget",
  label: string,
): string | null {
  const movements = facts.flatMap((fact) =>
    fact.kind === kind
      ? [JSON.stringify([fact.attackerId, fact.targetId])]
      : [],
  );
  return new Set(movements).size === movements.length
    ? null
    : `${label} facts must contain at most one movement for each attacker and target.`;
}

function validateUniqueAttackTargetDistanceFacts(
  facts: readonly BattleTargetSpatialFact[],
): string | null {
  const distanceFacts = facts.filter(
    (fact) => fact.kind === "attackTargetDistance",
  );
  const duplicate = distanceFacts.find((fact, factIndex) =>
    distanceFacts
      .slice(0, factIndex)
      .some(
        (previous) =>
          previous.actorId === fact.actorId &&
          previous.targetId === fact.targetId &&
          previous.procedureRef === fact.procedureRef,
      ),
  );
  return duplicate === undefined
    ? null
    : "Attack target distance facts must contain at most one distance for each actor, target, and attack.";
}
