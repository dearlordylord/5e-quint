// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.OUTCOME_TRIGGER
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
// Stunning Strike, a Monk triggered use at the attack's hit point.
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
import { difficultyClass } from "@dnd/shared/types";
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
  BattleAttackOutcomePoint,
  BattleCreatureState,
  BattleFill,
  BattleState,
  BattleUnitFeatureSavingThrowOutcomeHole,
  TriggeredUseFills,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import { SPEED_HALVED_RATIO } from "./domain-constants.ts";
import {
  offeredTriggeredUse,
  triggeredUseEntry,
  triggeredUseFollowUpHoleKeys,
  type TriggeredUseBodyResult,
  type TriggeredUseEntry,
} from "./triggered-use-stage.ts";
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

type StunningStrikeHit = {
  readonly actorId: CombatantId;
  readonly targetId: CombatantId;
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly execution: StunningStrikeExecution;
};

type StunningStrikeExecution = Extract<
  UnitFeatureProcedureExecution | UnitSupportProcedureExecution,
  { readonly kind: "stunningStrike" }
>;

const STUNNING_STRIKE_SAVE_STEP = "save";

/**
 * Stunning Strike as a triggered use at the attack's hit point (SRD 5.2.1
 * classes.md, Monk, Stunning Strike): "Once per turn when you hit a creature
 * with a Monk weapon or an Unarmed Strike, you can expend 1 Focus Point to
 * attempt a stunning strike." It is offered when its trigger fires, the
 * attacker has a Focus Point and has not used it this turn; a chosen use asks
 * for the target's Constitution save, then spends the Focus Point.
 */
export function stunningStrikeHitUseEntry(
  input: {
    readonly state: BattleState;
    readonly actorId: CombatantId;
    readonly targetId: CombatantId;
    readonly attack: SupportedAttackActionOption;
    readonly grantedBy: AttackGrant;
    readonly fills: TriggeredUseFills;
  },
  point: BattleAttackOutcomePoint,
): TriggeredUseEntry | null {
  const hit = stunningStrikeHit(input);
  if (hit === null) return null;
  const saveHole = triggeredUseFollowUpHoleKeys(
    point,
    hit.procedureRef,
    STUNNING_STRIKE_SAVE_STEP,
  );
  return triggeredUseEntry(
    offeredTriggeredUse({
      useRef: hit.procedureRef,
      actorId: hit.actorId,
      label: "Stunning Strike",
    }),
    () => ({
      followUps: [saveHole.holeId],
      run: (state) =>
        resolveStunningStrikeAttempt(
          state,
          input.fills.savingThrows.find(
            (fill) => fill.holeId === saveHole.holeId,
          ),
          hit,
          saveHole,
        ),
    }),
  );
}

function resolveStunningStrikeAttempt(
  state: BattleState,
  savingThrow:
    | Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>
    | undefined,
  hit: StunningStrikeHit,
  saveHole: StunningStrikeSaveHoleKeys,
): TriggeredUseBodyResult {
  const focus = monkFocusResourceForActor(state, hit.actorId);
  /* v8 ignore start -- @preserve -- Internal invariant: the use was offered with an unspent Focus Point, and no use at the same point spends Focus before it. */
  if (focus === null || !resourceHasUsesRemaining(focus.resource)) {
    return {
      tag: "invalid",
      message: "Stunning Strike requires an unspent Focus Point.",
    };
  }
  /* v8 ignore stop -- @preserve */
  if (savingThrow === undefined) {
    return {
      tag: "needsHoles",
      holes: [stunningStrikeSavingThrowHole(state, hit, focus, saveHole)],
    };
  }
  return applyStunningStrikeSavingThrow(state, savingThrow, hit, focus);
}

/** Spends the Focus Point and applies the save's outcome to the target. */
function applyStunningStrikeSavingThrow(
  state: BattleState,
  savingThrow: Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>,
  hit: StunningStrikeHit,
  focus: MonkFocusResourceFact,
): TriggeredUseBodyResult {
  const outcomes = savingThrowOutcomesThatStand(savingThrow.value).outcomes;
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (outcomes.length !== 1 || outcomes[0]?.targetId !== hit.targetId) {
    return {
      tag: "invalid",
      message:
        "Stunning Strike Saving Throw must target the attacked creature.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const stateAfterSpend = spendStunningStrikeFocus(state, hit, focus);
  const savingThrowState = stateWithUnitFeatureSavingThrowRelationships({
    relationshipRequestState: state,
    state: stateAfterSpend,
    actorId: hit.actorId,
    targetId: hit.targetId,
    savingThrow,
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
    shovePushes: [],
  };
}

type StunningStrikeSaveHoleKeys = ReturnType<
  typeof triggeredUseFollowUpHoleKeys
>;

function stunningStrikeSavingThrowHole(
  state: BattleState,
  hit: StunningStrikeHit,
  focus: MonkFocusResourceFact,
  saveHole: StunningStrikeSaveHoleKeys,
): BattleUnitFeatureSavingThrowOutcomeHole {
  const actor = focus.actor;
  const focusSaveDc = focus.execution.effectSaveDc;
  const abilityModifier = scoreModifier(
    actor.origin.d20Statistics.abilityScores[focusSaveDc.ability],
  );
  const ability = hit.execution.stunningStrike.savingThrow.ability;
  return {
    kind: "savingThrowOutcome",
    ...saveHole,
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
  focus: MonkFocusResourceFact,
): BattleState {
  const spentFocusState = stateWithMonkFocusResource(
    state,
    focus.actor,
    spendCharacterResourceUse(focus.resource),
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
  const target = stunningStrikeTarget(state, hit);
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
  const target = stunningStrikeTarget(state, hit);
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

/** The target as the uses before this one at the point left it. */
function stunningStrikeTarget(
  state: BattleState,
  hit: StunningStrikeHit,
): BattleCreatureState {
  const target = state.combatants.get(hit.targetId);
  /* v8 ignore start -- @preserve -- Internal invariant: the uses at the hit point keep the attacker and target in the battle. */
  if (target === undefined) {
    throw new Error("Stunning Strike's target must stay in the battle.");
  }
  /* v8 ignore stop -- @preserve */
  return target;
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
    actorId: input.actorId,
    targetId: input.targetId,
    procedureRef: selected.binding.procedureRef,
    execution: selected.execution,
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
