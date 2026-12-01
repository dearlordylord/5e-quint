// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.OUTCOME_TRIGGER
// Stunning Strike Monk attack-hit rider.
// RAW-COVERAGE: runtime-owner RAW-QCORE9-UNIT-FEATURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.stunning-strike

import { battleCreatureWithActiveEffects } from "../active-effect/condition-ledger.ts";
import { savingThrowOutcomesThatStand } from "./d20-test-rolls-that-stand.ts";
import {
  attackOutcomeTriggerFires,
  type AttackGrant,
} from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import {
  attackOutcomeFactsForCharacterAttack,
  CREATURE_ATTACK_TARGET,
} from "./statblock-attacks.ts";
import { difficultyClass, type ReadonlyNonEmptyArray } from "@dnd/shared/types";
import { Match } from "effect";
import {
  allocateBattleEffectOccurrenceForCreature,
  allocateBattleEffectOccurrencesForCreature,
} from "../effect-execution-ref.ts";
import {
  type CharacterProcedureBinding,
  type UnitFeatureProcedureExecution,
  type UnitSupportProcedureExecution,
} from "../character-execution-vocabulary.ts";
import type {
  CharacterAttackActionOption,
  SupportedAttackActionOption,
} from "../battle-action-options.ts";
import type {
  BattleCreatureState,
  BattleFill,
  BattleOrdinaryHole,
  BattleState,
  BattleUnitFeatureDecisionHole,
  BattleUnitFeatureSavingThrowOutcomeHole,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import {
  SPEED_HALVED_RATIO,
  STUNNING_STRIKE_DECISION_HOLE_ID,
  STUNNING_STRIKE_DECISION_HOLE_INSTANCE,
  STUNNING_STRIKE_SAVE_HOLE_ID,
  STUNNING_STRIKE_SAVE_HOLE_INSTANCE,
} from "./domain-constants.ts";
import {
  resourceHasUsesRemaining,
  spendCharacterResourceUse,
} from "../character-battle-resource-execution.ts";
import { scoreModifier } from "./domain-helpers.ts";
import {
  monkFocusResourceForActor,
  stateWithMonkFocusResource,
  type MonkFocusResourceFact,
} from "./monk-focus.ts";
import { combatantProficiencyBonus } from "./movement-speed.ts";
import {
  stateWithUnitFeatureSavingThrowRelationships,
  unitFeatureSingleTargetSavingThrowProjection,
} from "./unit-feature-saving-throw.ts";

const STUNNING_STRIKE_CHOICES = ["attempt", "decline"] as const;
type StunningStrikeChoice = (typeof STUNNING_STRIKE_CHOICES)[number];

type StunningStrikeHit = {
  readonly target: BattleCreatureState;
  readonly actorId: CombatantId;
  readonly targetId: CombatantId;
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly execution: StunningStrikeExecution;
  readonly focus: MonkFocusResourceFact;
};

type StunningStrikeExecution = Extract<
  UnitFeatureProcedureExecution | UnitSupportProcedureExecution,
  { readonly kind: "stunningStrike" }
>;

export type StunningStrikeAfterHitResult =
  | { readonly tag: "ok"; readonly state: BattleState }
  | {
      readonly tag: "needsHoles";
      readonly holes: ReadonlyNonEmptyArray<BattleOrdinaryHole>;
    }
  | { readonly tag: "invalid"; readonly message: string };

export function resolveStunningStrikeAfterHit(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly targetId: CombatantId;
  readonly attack: SupportedAttackActionOption;
  readonly grantedBy: AttackGrant;
  readonly decision:
    | Extract<BattleFill, { readonly kind: "unitFeatureDecision" }>
    | undefined;
  readonly savingThrow:
    | Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>
    | undefined;
}): StunningStrikeAfterHitResult {
  const hit = stunningStrikeHit(input);
  if (hit === null) {
    return input.decision === undefined && input.savingThrow === undefined
      ? { tag: "ok", state: input.state }
      : {
          tag: "invalid",
          message:
            "Stunning Strike is only valid for an eligible Monk weapon or Unarmed Strike hit.",
        };
  }
  if (input.decision === undefined) {
    return {
      tag: "needsHoles",
      holes: [stunningStrikeDecisionHole(hit)],
    };
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (input.decision.holeId !== STUNNING_STRIKE_DECISION_HOLE_ID) {
    return {
      tag: "invalid",
      message: "Stunning Strike decision uses the wrong hole.",
    };
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!isStunningStrikeChoice(input.decision.value)) {
    return {
      tag: "invalid",
      message: "Stunning Strike decision must choose attempt or decline.",
    };
  }
  /* v8 ignore stop -- @preserve */
  return Match.value(input.decision.value).pipe(
    Match.when("decline", () => {
      if (input.savingThrow !== undefined) {
        return {
          tag: "invalid" as const,
          message:
            "Stunning Strike Saving Throw is not valid when the rider is declined.",
        };
      }
      return { tag: "ok" as const, state: input.state };
    }),
    Match.when("attempt", () => resolveStunningStrikeAttempt(input, hit)),
    Match.exhaustive,
  );
}

function resolveStunningStrikeAttempt(
  input: {
    readonly state: BattleState;
    readonly savingThrow:
      | Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>
      | undefined;
  },
  hit: StunningStrikeHit,
): StunningStrikeAfterHitResult {
  if (input.savingThrow === undefined) {
    return {
      tag: "needsHoles",
      holes: [stunningStrikeSavingThrowHole(input.state, hit)],
    };
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (input.savingThrow.holeId !== STUNNING_STRIKE_SAVE_HOLE_ID) {
    return {
      tag: "invalid",
      message: "Stunning Strike Saving Throw uses the wrong hole.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const outcomes = savingThrowOutcomesThatStand(
    input.savingThrow.value,
  ).outcomes;
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (outcomes.length !== 1 || outcomes[0]?.targetId !== hit.targetId) {
    return {
      tag: "invalid",
      message:
        "Stunning Strike Saving Throw must target the attacked creature.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const stateAfterSpend = spendStunningStrikeFocus(input.state, hit);
  const savingThrowState = stateWithUnitFeatureSavingThrowRelationships({
    relationshipRequestState: input.state,
    state: stateAfterSpend,
    actorId: hit.actorId,
    targetId: hit.targetId,
    savingThrow: input.savingThrow,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (savingThrowState === null) {
    return {
      tag: "invalid",
      message:
        "Stunning Strike relationship facts must answer the saving-throw hole request.",
    };
  }
  /* v8 ignore stop -- @preserve */
  return {
    tag: "ok",
    state: outcomes[0].succeeded
      ? applyStunningStrikeSuccess(savingThrowState, hit)
      : applyStunningStrikeFailure(savingThrowState, hit),
  };
}

function stunningStrikeDecisionHole(
  hit: StunningStrikeHit,
): BattleUnitFeatureDecisionHole {
  return {
    kind: "unitFeatureDecision",
    holeId: STUNNING_STRIKE_DECISION_HOLE_ID,
    holeInstanceKey: STUNNING_STRIKE_DECISION_HOLE_INSTANCE,
    label: "Stunning Strike",
    participants: { actorId: hit.actorId, targetIds: [hit.targetId] },
    choices: STUNNING_STRIKE_CHOICES,
  };
}

function stunningStrikeSavingThrowHole(
  state: BattleState,
  hit: StunningStrikeHit,
): BattleUnitFeatureSavingThrowOutcomeHole {
  const actor = hit.focus.actor;
  const focusSaveDc = hit.focus.execution.effectSaveDc;
  const abilityModifier = scoreModifier(
    actor.origin.d20Statistics.abilityScores[focusSaveDc.ability],
  );
  const ability = hit.execution.stunningStrike.savingThrow.ability;
  return {
    kind: "savingThrowOutcome",
    holeId: STUNNING_STRIKE_SAVE_HOLE_ID,
    holeInstanceKey: STUNNING_STRIKE_SAVE_HOLE_INSTANCE,
    label: "Stunning Strike Constitution Saving Throw",
    ...unitFeatureSingleTargetSavingThrowProjection({
      state,
      actorId: hit.actorId,
      targetId: hit.targetId,
      ability,
      dc: {
        kind: "fixed",
        dc: difficultyClass(
          focusSaveDc.base + abilityModifier + combatantProficiencyBonus(actor),
        ),
      },
    }),
  };
}

function spendStunningStrikeFocus(
  state: BattleState,
  hit: StunningStrikeHit,
): BattleState {
  const spentFocusState = stateWithMonkFocusResource(
    state,
    hit.focus.actor,
    spendCharacterResourceUse(hit.focus.resource),
  );
  return {
    ...spentFocusState,
    currentTurnResources: {
      ...spentFocusState.currentTurnResources,
      stunningStrikesUsedThisTurn: [
        ...spentFocusState.currentTurnResources.stunningStrikesUsedThisTurn,
        { attackerId: hit.actorId, procedureRef: hit.procedureRef },
      ],
    },
  };
}

function applyStunningStrikeFailure(
  state: BattleState,
  hit: StunningStrikeHit,
): BattleState {
  const target = hit.target;
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: target,
    effect: {
      kind: "condition",
      sourceProcedureRef: hit.procedureRef,
      sourceCombatantId: hit.actorId,
      conditions: [hit.execution.stunningStrike.onFail.condition],
      end: { kind: "expiry" },
      turnStartDamage: null,
      turnRestriction: null,
      speed: null,
      expiresAt: { kind: "startOfTurn", combatantId: hit.actorId },
    },
  });
  return {
    ...state,
    combatants: new Map(state.combatants).set(
      hit.targetId,
      battleCreatureWithActiveEffects(allocation.owner, [
        ...allocation.owner.activeEffects,
        allocation.effect,
      ]),
    ),
  };
}

function applyStunningStrikeSuccess(
  state: BattleState,
  hit: StunningStrikeHit,
): BattleState {
  const target = hit.target;
  const allocation = allocateBattleEffectOccurrencesForCreature({
    owner: target,
    effects: [
      {
        kind: "speedModifier",
        sourceProcedureRef: hit.procedureRef,
        sourceCombatantId: hit.actorId,
        change: { kind: "ratio", ...SPEED_HALVED_RATIO },
        overlap: { kind: "eachApplies", feature: "stunningStrike" },
        expiresAt: { kind: "startOfTurn", combatantId: hit.actorId },
      },
      {
        kind: "nextAttackRollAgainstSelf",
        sourceProcedureRef: hit.procedureRef,
        sourceCombatantId: hit.actorId,
        mode: hit.execution.stunningStrike.onSuccess.attackRoll.mode,
        expiresAt: { kind: "startOfTurn", combatantId: hit.actorId },
      },
    ],
  });
  return {
    ...state,
    combatants: new Map(state.combatants).set(hit.targetId, {
      ...allocation.owner,
      activeEffects: [...allocation.owner.activeEffects, ...allocation.effects],
    }),
  };
}

function stunningStrikeHit(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly targetId: CombatantId;
  readonly attack: SupportedAttackActionOption;
  readonly grantedBy: AttackGrant;
}): StunningStrikeHit | null {
  if (input.attack.kind === "statBlockAttack") return null;
  const actor = input.state.combatants.get(input.actorId);
  const target = input.state.combatants.get(input.targetId);
  if (actor?.origin.kind !== "character" || target === undefined) {
    return null;
  }
  const focus = monkFocusResourceForActor(input.state, input.actorId);
  if (focus === null) return null;
  const selected = actor.origin.execution.procedureBindings.flatMap(
    (binding) => {
      const execution = stunningStrikeExecution(binding);
      return execution !== undefined &&
        execution.stunningStrike.spends.resourcePoolRef ===
          focus.resource.resourcePoolRef
        ? [{ binding, execution }]
        : [];
    },
  )[0];
  if (selected === undefined || !resourceHasUsesRemaining(focus.resource)) {
    return null;
  }
  if (
    !stunningStrikeRiderOffered(
      {
        state: input.state,
        actorId: input.actorId,
        attack: input.attack,
        grantedBy: input.grantedBy,
      },
      selected,
    )
  ) {
    return null;
  }
  return {
    target,
    actorId: input.actorId,
    targetId: input.targetId,
    procedureRef: selected.binding.procedureRef,
    execution: selected.execution,
    focus,
  };
}

/**
 * Whether the selected Stunning Strike rider is offered for this hit: its
 * Attack Outcome Trigger fires for the attack, and the attacker has not used
 * this rider yet this turn.
 */
function stunningStrikeRiderOffered(
  input: {
    readonly state: BattleState;
    readonly actorId: CombatantId;
    readonly attack: CharacterAttackActionOption;
    readonly grantedBy: AttackGrant;
  },
  selected: {
    readonly binding: CharacterProcedureBinding;
    readonly execution: StunningStrikeExecution;
  },
): boolean {
  return (
    attackOutcomeTriggerFires(
      selected.execution.stunningStrike.trigger,
      "attackHit",
      attackOutcomeFactsForCharacterAttack(
        input.state,
        input.actorId,
        input.attack,
        CREATURE_ATTACK_TARGET,
        input.grantedBy,
      ),
    ) &&
    !input.state.currentTurnResources.stunningStrikesUsedThisTurn.some(
      (usage) =>
        usage.attackerId === input.actorId &&
        usage.procedureRef === selected.binding.procedureRef,
    )
  );
}

function stunningStrikeExecution(
  binding: CharacterProcedureBinding,
): StunningStrikeExecution | undefined {
  return Match.value(binding.procedure).pipe(
    Match.discriminatorsExhaustive("kind")({
      unitFeature: ({ execution }) =>
        execution.kind === "stunningStrike" ? execution : undefined,
      unitSupportProfile: ({ execution }) =>
        typeof execution === "object" && execution.kind === "stunningStrike"
          ? execution
          : undefined,
      spellInvocation: () => undefined,
      unavailableSpellInvocation: () => undefined,
      effectOccurrenceSource: () => undefined,
    }),
  );
}

function isStunningStrikeChoice(
  value: Extract<BattleFill, { readonly kind: "unitFeatureDecision" }>["value"],
): value is StunningStrikeChoice {
  return STUNNING_STRIKE_CHOICES.some((choice) => choice === value);
}
