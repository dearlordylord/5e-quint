// Brutal Strike's choice for one attack roll: whether it is offered, what the
// roll must be, and the turn's one use, for the Attack action's attacks and for
// a Reaction attack on the attacker's own turn alike.
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.brutal-strike
import {
  d20TestRollMode,
  type AttackRollMode,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  attackOutcomeFilterMatches,
  type AttackGrant,
} from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import { Match } from "effect";
import type { SupportedAttackActionOption } from "../battle-action-options.ts";
import type {
  AttackDamageRider,
  BattleAttackHostSubject,
  BattleAttackRollHole,
  BattleAttackRollResult,
  BattleFill,
  BattleState,
  BattleUnitFeatureDecisionHole,
} from "../battle-state-execution.ts";
import { sameBattleSubject } from "../battle-subjects.ts";
import {
  admittedTableSource,
  combineD20TestRollMode,
  mechanicalD20TestRollModeSources,
} from "../d20-test-circumstance.ts";
import type { CharacterProcedureBinding } from "../character-execution-vocabulary.ts";
import type { CombatantId } from "../identity.ts";
import type { BrutalStrikeProfile } from "../procedure-execution/brutal-strike.ts";
import {
  BRUTAL_STRIKE_ROLL_DECISION_CHOICES,
  BRUTAL_STRIKE_SUPPORT_PROFILE,
  type BrutalStrikeRollDecisionChoice,
} from "../unit-feature-execution-constants.ts";
import {
  attackRollModeMatches,
  attackRollModeWithOptionalOngoingFeature,
  attackRollOngoingFeatureActivations,
  type attackRollOngoingFeatureActivationProfile,
} from "./attack-roll.ts";
import { ongoingFeatureProfileIsRecklessAttackForFrenzy } from "./barbarian-frenzy.ts";
import type { AttackFillSet } from "./battle-runtime-protocol.ts";
import type {
  BrutalStrikeEligibleAttack,
  BrutalStrikeSelection,
} from "./brutal-strike-effect.ts";
import {
  activeOngoingFeatureOccurrencesForCombatant,
  ongoingFeatureProfileForSourceKey,
} from "./creature-state-execution.ts";
import {
  BRUTAL_STRIKE_DECISION_HOLE_ID,
  BRUTAL_STRIKE_DECISION_HOLE_INSTANCE,
} from "./domain-constants.ts";
import {
  attackOutcomeFactsForAttack,
  CREATURE_ATTACK_TARGET,
} from "./statblock-attacks.ts";

const byKind = Match.discriminator("kind");

/** The Brutal Strike chosen for an attack roll whose attack isn't over. */
export type BrutalStrikePending = Extract<
  BattleState["currentTurnResources"]["brutalStrike"],
  { readonly kind: "pending" }
>;

/** What an attack roll needs to know of Brutal Strike before it is rolled. */
type BrutalStrikeOnAttackRoll =
  | {
      readonly tag: "settled";
      /** The choice of this attack roll, or null when Brutal Strike isn't on it. */
      readonly pending: BrutalStrikePending | null;
      readonly selection: BrutalStrikeSelection | null;
      /** Whether the roll was already made and its attack is being replayed. */
      readonly replayed: boolean;
    }
  | UnsettledBrutalStrike;

/** Brutal Strike's decision is still to be made, or was answered wrongly. */
type UnsettledBrutalStrike =
  | {
      readonly tag: "needsDecision";
      readonly hole: BattleUnitFeatureDecisionHole;
    }
  | {
      readonly tag: "invalid";
      readonly reason: "invalidFill" | "staleSubject";
      readonly message: string;
    };

type BrutalStrikeAttackRollInput = {
  readonly state: BattleState;
  readonly subject: BattleAttackHostSubject;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly attack: SupportedAttackActionOption;
  readonly grantedBy: AttackGrant;
  readonly rollMode: AttackRollMode | undefined;
  readonly fillSet: Extract<AttackFillSet, { readonly tag: "ok" }>;
};

/**
 * Brutal Strike on an attack roll: "If you use Reckless Attack, you can forgo
 * any Advantage on one Strength-based attack roll of your choice on your turn"
 * (SRD 5.2.1). It is decided before the roll.
 */
export function brutalStrikeOnAttackRoll(
  input: BrutalStrikeAttackRollInput,
): BrutalStrikeOnAttackRoll {
  const { state, attackerId, attack, grantedBy } = input;
  const hole = brutalStrikeDecisionHoleForAttack(
    state,
    attackerId,
    attack,
    grantedBy,
    input.rollMode,
  );
  const selection = brutalStrikeSelection(state, attackerId, attack, grantedBy);
  const replayedPending = brutalStrikePendingForSubject(
    state,
    input.subject,
    input.targetId,
  );
  const unsettled =
    hole === null
      ? decisionWithoutBrutalStrikeOffer(input, selection, replayedPending)
      : unsettledBrutalStrikeOffer(hole, input.fillSet);
  return unsettled ?? settledBrutalStrike(input, selection, replayedPending);
}

/**
 * A Brutal Strike taken on an attack roll that isn't offered it, or null. One
 * declined changes nothing, and a roll replayed after a Reaction to its hit
 * brings that answer along.
 */
function decisionWithoutBrutalStrikeOffer(
  { state, fillSet }: BrutalStrikeAttackRollInput,
  selection: BrutalStrikeSelection | null,
  replayedPending: BrutalStrikePending | null,
): UnsettledBrutalStrike | null {
  const decision = fillSet.brutalStrikeDecision?.value;
  if (decision === undefined || decision === "decline") return null;
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (selection === null || replayedPending === null || decision !== "use") {
    return {
      tag: "invalid",
      reason: "invalidFill",
      message:
        state.currentTurnResources.brutalStrike.kind !== "available"
          ? "Brutal Strike has already been chosen for an attack roll this turn."
          : "Brutal Strike is only valid for an eligible Reckless Strength attack.",
    };
  }
  /* v8 ignore stop -- @preserve */
  return null;
}

/** The offered decision while it isn't answered properly, or null. */
function unsettledBrutalStrikeOffer(
  hole: BattleUnitFeatureDecisionHole,
  fillSet: BrutalStrikeAttackRollInput["fillSet"],
): UnsettledBrutalStrike | null {
  const decision = fillSet.brutalStrikeDecision?.value;
  if (decision === undefined) {
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (fillSet.attackRoll != null || fillSet.damageRoll != null) {
      return {
        tag: "invalid",
        reason: "invalidFill",
        message:
          "Brutal Strike must be chosen or declined before the attack roll.",
      };
    }
    /* v8 ignore stop -- @preserve */
    return { tag: "needsDecision", hole };
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
  if (!isBrutalStrikeRollDecisionChoice(decision)) {
    return {
      tag: "invalid",
      reason: "invalidFill",
      message: "Brutal Strike roll decision must be use or decline.",
    };
  }
  /* v8 ignore stop -- @preserve */
  return null;
}

/** Brutal Strike on the roll, as chosen now or before the roll was replayed. */
function settledBrutalStrike(
  { subject, targetId, fillSet }: BrutalStrikeAttackRollInput,
  selection: BrutalStrikeSelection | null,
  replayedPending: BrutalStrikePending | null,
): BrutalStrikeOnAttackRoll {
  const chosenNow =
    fillSet.brutalStrikeDecision?.value === "use"
      ? ({ kind: "pending", subject, targetId } as const)
      : null;
  const pending = replayedPending ?? chosenNow;
  /* v8 ignore start -- @preserve -- Stale subject: a replayed Brutal Strike roll cannot continue after its admitted support selection disappears. */
  if (pending !== null && selection === null) {
    return {
      tag: "invalid",
      reason: "staleSubject",
      message:
        "Brutal Strike support selection is no longer available for the selected attack.",
    };
  }
  /* v8 ignore stop -- @preserve */
  return {
    tag: "settled",
    pending,
    selection,
    replayed: replayedPending !== null,
  };
}

/** Why a roll can't be the one Brutal Strike was chosen for, or null. */
export function brutalStrikeAttackRollIssue(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly attackRoll: BattleAttackRollResult;
  readonly activation: ReturnType<
    typeof attackRollOngoingFeatureActivationProfile
  >;
  readonly requiredRollMode: AttackRollMode | undefined;
}): string | null {
  const usesRecklessAttack =
    (input.activation !== null &&
      ongoingFeatureProfileIsRecklessAttackForFrenzy(
        input.activation.execution,
      )) ||
    recklessAttackIsActiveForBrutalStrike(input.state, input.attackerId);
  if (!usesRecklessAttack) {
    return "Brutal Strike requires using or already benefiting from Reckless Attack on the chosen attack roll.";
  }
  return brutalStrikeAttackRollModeMatches(
    input.attackRoll,
    input.requiredRollMode,
  )
    ? null
    : "Brutal Strike requires Advantage to forgo and an attack roll matching the remaining circumstances.";
}

function brutalStrikeDecisionHoleForAttack(
  state: BattleState,
  attackerId: CombatantId,
  attack: SupportedAttackActionOption,
  grantedBy: AttackGrant,
  rollMode: AttackRollMode | undefined,
): BattleUnitFeatureDecisionHole | null {
  if (
    state.currentTurnResources.brutalStrike.kind !== "available" ||
    !recklessAttackCanSupplyBrutalStrikeAdvantage(
      state,
      attackerId,
      attack,
      rollMode,
    )
  ) {
    return null;
  }
  const selection = brutalStrikeSelection(state, attackerId, attack, grantedBy);
  return selection === null
    ? null
    : {
        kind: "unitFeatureDecision",
        holeId: BRUTAL_STRIKE_DECISION_HOLE_ID,
        holeInstanceKey: BRUTAL_STRIKE_DECISION_HOLE_INSTANCE,
        label: "Use Brutal Strike",
        choices: BRUTAL_STRIKE_ROLL_DECISION_CHOICES,
      };
}

function recklessAttackCanSupplyBrutalStrikeAdvantage(
  state: BattleState,
  attackerId: CombatantId,
  attack: SupportedAttackActionOption,
  rollMode: AttackRollMode | undefined,
): boolean {
  const attacker = state.combatants.get(attackerId);
  return (
    attacker !== undefined &&
    (attackRollOngoingFeatureActivations(state, attackerId, attack).some(
      (activation) => {
        const profile = ongoingFeatureProfileForSourceKey(
          attacker,
          activation.procedureRef,
        );
        return (
          profile !== null &&
          ongoingFeatureProfileIsRecklessAttackForFrenzy(profile) &&
          attackRollModeWithOptionalOngoingFeature(rollMode, activation) ===
            "advantage"
        );
      },
    ) ||
      (rollMode === "advantage" &&
        recklessAttackIsActiveForBrutalStrike(state, attackerId)))
  );
}

function recklessAttackIsActiveForBrutalStrike(
  state: BattleState,
  attackerId: CombatantId,
): boolean {
  const attacker = state.combatants.get(attackerId);
  if (attacker?.origin.kind !== "character") {
    return false;
  }
  return [
    ...activeOngoingFeatureOccurrencesForCombatant(state, attacker).keys(),
  ].some((sourceKey) => {
    const profile = ongoingFeatureProfileForSourceKey(attacker, sourceKey);
    return (
      profile !== null &&
      ongoingFeatureProfileIsRecklessAttackForFrenzy(profile)
    );
  });
}

export function brutalStrikeSelection(
  state: BattleState,
  attackerId: CombatantId,
  attack: SupportedAttackActionOption,
  grantedBy: AttackGrant,
): BrutalStrikeSelection | null {
  if (attack.kind === "statBlockAttack") {
    return null;
  }
  const attacker = state.combatants.get(attackerId);
  if (attacker?.origin.kind !== "character") {
    return null;
  }
  // Brutal Strike is chosen for an attack roll before it is rolled and acts
  // if that roll hits, so the choice is offered for an attack its trigger's
  // filter matches; admission pins the trigger's event to the hit.
  const facts = attackOutcomeFactsForAttack(
    state,
    attackerId,
    attack,
    CREATURE_ATTACK_TARGET,
    grantedBy,
  );
  for (const binding of attacker.origin.execution.procedureBindings) {
    const profile = brutalStrikeProfileOfBinding(binding);
    if (
      profile !== null &&
      attackOutcomeFilterMatches(profile.trigger.filter, facts)
    ) {
      return {
        attackerId,
        procedureRef: binding.procedureRef,
        profile,
        attack,
      };
    }
  }
  return null;
}

function brutalStrikeProfileOfBinding({
  procedure,
}: CharacterProcedureBinding): BrutalStrikeProfile | null {
  return (procedure.kind === "unitFeature" ||
    procedure.kind === "unitSupportProfile") &&
    typeof procedure.execution === "object" &&
    procedure.execution.kind === BRUTAL_STRIKE_SUPPORT_PROFILE
    ? procedure.execution.brutalStrike
    : null;
}

function isBrutalStrikeRollDecisionChoice(
  value: Extract<BattleFill, { readonly kind: "unitFeatureDecision" }>["value"],
): value is BrutalStrikeRollDecisionChoice {
  return BRUTAL_STRIKE_ROLL_DECISION_CHOICES.some((choice) => choice === value);
}

function brutalStrikePendingForSubject(
  state: BattleState,
  subject: BattleAttackHostSubject,
  targetId: CombatantId,
): BrutalStrikePending | null {
  const brutalStrike = state.currentTurnResources.brutalStrike;
  return brutalStrike.kind === "pending" &&
    brutalStrike.targetId === targetId &&
    sameBattleSubject(brutalStrike.subject, subject)
    ? brutalStrike
    : null;
}

export function battleStateAfterBrutalStrikeRollSelection(
  state: BattleState,
  pending: BrutalStrikePending | null,
): BattleState {
  return pending === null
    ? state
    : {
        ...state,
        currentTurnResources: {
          ...state.currentTurnResources,
          brutalStrike: pending,
        },
      };
}

export function battleStateAfterBrutalStrikeAttackCompletion(
  state: BattleState,
  pending: BrutalStrikePending | null,
): BattleState {
  return pending === null
    ? state
    : {
        ...state,
        currentTurnResources: {
          ...state.currentTurnResources,
          brutalStrike: { kind: "spent" },
        },
      };
}

export function brutalStrikeDamageRider(
  selection: BrutalStrikeSelection,
): AttackDamageRider {
  return {
    attackerId: selection.attackerId,
    procedureRef: selection.procedureRef,
    optional: false,
    damage: {
      dice: selection.profile.damage.dice,
      dieSize: selection.profile.damage.dieSize,
      damageType: attackDamageTypeForBrutalStrike(selection.attack),
    },
  };
}

function attackDamageTypeForBrutalStrike(attack: BrutalStrikeEligibleAttack) {
  return Match.value(attack).pipe(
    byKind("weapon", ({ weapon }) => weapon.damage.damageType),
    byKind("unarmedStrike", ({ effect }) => effect.damage.damageType),
    Match.exhaustive,
  );
}

export function attackRollHoleWithBrutalStrikeForfeiture(
  hole: BattleAttackRollHole,
  selected: boolean,
): BattleAttackRollHole {
  return selected ? { ...hole, forfeitsAdvantage: true } : hole;
}

function brutalStrikeAttackRollModeMatches(
  roll: Parameters<typeof attackRollModeMatches>[0],
  mechanicalMode: AttackRollMode | undefined,
): boolean {
  const preForfeitMode = combineD20TestRollMode(
    mechanicalD20TestRollModeSources(mechanicalMode),
    admittedTableSource(roll),
  );
  return (
    preForfeitMode === "advantage" &&
    d20TestRollMode(roll.d20TestRoll) === "normal"
  );
}

export function attackRollModeAfterBrutalStrike(
  mode:
    | import("@dnd/shared-algebras/runtime-hole-algebra").AttackRollMode
    | undefined,
  selected: boolean,
): typeof mode {
  return selected ? undefined : mode;
}
