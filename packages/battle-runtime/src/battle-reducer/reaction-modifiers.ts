// Reaction modifier choice, roll, and resource helpers extracted from dispatcher.ts.
// Owns reaction roll/damage reduction offers and spending mechanics.

// RAW-COVERAGE: runtime-owner RAW-QCORE7-MOVEMENT-GRAPPLE-001 RAW-PTG-REACTIONS-002 RAW-PTG-REACTIONS-004 RAW-PTG-REACTIONS-005 RAW-PTG-REACTIONS-006 RAW-QCORE9-UNIT-FEATURE-PROFILES-001 RAW-QCORE10-SPELL-PROCEDURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.action-surge-resource unit-feature.attack-action-attack-count-scaling unit-feature.attack-damage-reduction-zero-damage-redirect unit-feature.attack-damage-rider unit-feature.attack-roll-miss-to-hit-replacement unit-feature.bonus-action-dash-temporary-hit-points unit-feature.bonus-action-ongoing-rage unit-feature.d20-test-feature-die unit-feature.first-attack-roll-reckless-advantage unit-feature.passive-ranged-attack-roll-bonus unit-feature.passive-speed-bonus unit-feature.passive-speed-kind-grants unit-feature.reaction-roll-or-damage-reduction unit-feature.save-damage-replacement unit-feature.self-bonus-action-healing unit-feature.weapon-damage-dice-roll-choice unit-feature.zero-hit-point-replacement spell.creature-type-protection-and-charm spell.invocation-attack-roll-advantage-save spell.invocation-chained-attack-damage spell.invocation-damage-reduction spell.invocation-damage-save-or-attack spell.invocation-condition-save spell.hit-point-restoration spell.invocation-marked-damage-rider spell.invocation-roll-modifier spell.invocation-weapon-damage-rider spell.reaction-shield spell.readied-action-time-spell spell.scalar-buff

import {
  AbilityModifier,
  DifficultyClass,
  damageAmount as toDamageAmount,
  difficultyClass,
  type DamageDieSize,
} from "@dnd/shared/types";

import { rolledDiceTotal } from "@dnd/shared-algebras/runtime-dice-algebra";

import {
  resourceHasUsesRemaining,
  spendCharacterResourceUse,
} from "../character-battle-resource-execution.ts";

import { CombatantId } from "../identity.ts";

import type { BattleObserverSenses } from "./observer-sight.ts";
import {
  attackSightFacts,
  reactionReductionSight,
  type AttackSightFact,
  type ReactionReductionSight,
} from "./reaction-reduction-sight.ts";

import {
  combatantCanTakeReactions,
  isCharacterBattleCreatureState,
} from "./creature-state-execution.ts";

import { combatantProficiencyBonus } from "./movement-speed.ts";
import { battleAttackHostParticipantId } from "./attack-damage-events.ts";
import {
  CHARACTER_UNIT_FEATURE_PROCEDURE_QUERY,
  characterUnitProcedure,
} from "../character-execution-queries.ts";
import type {
  CharacterUnitProcedureSource,
  UnitFeatureProcedureExecution,
} from "../character-execution-vocabulary.ts";
import type { BattleProcedureExecutionRef } from "../identity.ts";
import { optionalProperty } from "../optional-property.ts";

import { signedModifier } from "./statblock-attacks.ts";
import { stonesEnduranceChoices } from "./stones-endurance.ts";

import type {
  BattleCreatureState,
  BattleFill,
  BattleHole,
  BattleInterruptCheckpointInput,
  BattleReactionModifierChoice,
  BattleInterruptProcedureChoice,
  BattleReactionReductionRangeFactRequest,
  BattleRolledDiceFill,
  BattleState,
} from "../battle-state-execution.ts";
import { validateRolledDiceFillForDiceExpr } from "../battle-state-execution.ts";
import {
  REACTION_MODIFIER_ROLL_HOLE_ID,
  REACTION_MODIFIER_ROLL_HOLE_INSTANCE,
} from "./battle-runtime-protocol.ts";
import { barrierSeparates } from "./enclosing-barrier.ts";

type ReactionRollOrDamageReductionExecution = Extract<
  UnitFeatureProcedureExecution,
  { readonly kind: "reactionRollOrDamageReduction" }
>;
type ReactionRollOrDamageReductionModifier =
  ReactionRollOrDamageReductionExecution["modifiers"][number];
type ReactionReductionDiceFacts = {
  readonly dice: number;
  readonly dieSize: DamageDieSize;
  readonly flatModifier: number;
};
type RolledReactionReductionModifier = Extract<
  ReactionRollOrDamageReductionModifier,
  {
    readonly kind:
      | "attackRollReduction"
      | "abilityCheckReduction"
      | "attackDamageRollReduction";
  }
>;
type AbilityCheckReductionModifier = Extract<
  ReactionRollOrDamageReductionModifier,
  { readonly kind: "abilityCheckReduction" }
>;

/** The reduction of a roll, offered to a responder that could see the roller. */
function rolledReactionReductionChoice(input: {
  readonly state: BattleState;
  readonly reactorId: CombatantId;
  readonly rollerId: CombatantId;
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly kind:
    | "attackRollReduction"
    | "abilityCheckReduction"
    | "damageRollReduction";
  readonly modifier: RolledReactionReductionModifier;
  readonly attackFacts: readonly AttackSightFact[];
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): readonly BattleInterruptProcedureChoice[] {
  const { state, reactorId, rollerId, procedureRef, kind, modifier } = input;
  if (barrierSeparates(state, reactorId, rollerId)) return [];
  const sight = rollerSight(input);
  if (sight.tag === "cannotSee") return [];
  return [
    {
      kind: "reactionModifier",
      responderId: reactorId,
      modifier: {
        kind,
        procedureRef,
        reduction: {
          kind: "rolled",
          dice: modifier.reduction.dice,
          flatModifier: modifier.reduction.flatModifier,
          dieSize: modifier.reduction.dieSize,
          spends: modifier.reduction.spends,
        },
      },
      ...optionalProperty("sightRequirement", sight.sightRequirement),
      initialHoles: [reactionModifierRollHole()],
    },
  ];
}

/** Whether a reactor could see the creature whose roll the reduction lowers. */
function rollerSight(input: {
  readonly state: BattleState;
  readonly reactorId: CombatantId;
  readonly rollerId: CombatantId;
  readonly modifier: RolledReactionReductionModifier;
  readonly attackFacts: readonly AttackSightFact[];
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): ReactionReductionSight {
  return reactionReductionSight({
    state: input.state,
    responderId: input.reactorId,
    targetId: input.rollerId,
    withinFeet: input.modifier.rangeFeet,
    attackFacts: input.attackFacts,
    battleObserverSenses: input.battleObserverSenses,
  });
}

export function spendReactionModifierResource(
  state: BattleState,
  reactorId: CombatantId,
  source: CharacterUnitProcedureSource,
  choice: BattleReactionModifierChoice,
): BattleState {
  const reactor = state.combatants.get(reactorId);
  if (reactor?.origin.kind !== "character") return state;
  if (
    choice.kind === "attackDamageReduction" &&
    choice.reduction.kind === "rolled"
  ) {
    return state;
  }
  return {
    ...state,
    combatants: new Map(state.combatants).set(reactorId, {
      ...reactor,
      origin: {
        ...reactor.origin,
        resources: reactor.origin.resources.map((resource) =>
          (choice.reduction.kind === "rolled" && "spends" in choice.reduction
            ? resource.resourcePoolRef ===
              choice.reduction.spends.resourcePoolRef
            : source.kind === "resourcePool" &&
              resource.resourcePoolRef === source.resourcePoolRef) &&
          resourceHasUsesRemaining(resource)
            ? spendCharacterResourceUse(resource)
            : resource,
        ),
      },
    }),
  };
}

export function reactionModifierProcedureSource(
  state: BattleState,
  reactorId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
):
  | {
      readonly source: CharacterUnitProcedureSource;
      readonly execution: ReactionRollOrDamageReductionExecution;
    }
  | undefined {
  const reactor = state.combatants.get(reactorId);
  if (!isCharacterBattleCreatureState(reactor)) return undefined;
  const procedure = characterUnitProcedure(
    reactor.origin.execution,
    procedureRef,
    CHARACTER_UNIT_FEATURE_PROCEDURE_QUERY,
  );
  return procedure?.kind === "unitFeature" &&
    procedure.execution.kind === "reactionRollOrDamageReduction"
    ? { source: procedure.source, execution: procedure.execution }
    : undefined;
}

export function rolledDiceFillTotal(
  fill: BattleRolledDiceFill,
  expr: { readonly dice: number; readonly dieSize: DamageDieSize },
): number | null {
  const validation = validateRolledDiceFillForDiceExpr(fill, expr);
  if (validation !== null) {
    return null;
  }
  return rolledDiceTotal(fill.value);
}

export function reactionModifierReductionRoll(
  choice: BattleReactionModifierChoice,
  fills: readonly BattleFill[],
):
  | { readonly tag: "ok"; readonly value: number }
  | {
      readonly tag: "invalid";
      readonly message: string;
    } {
  if (
    choice.reduction.kind === "halfDamage" ||
    choice.reduction.kind === "flat"
  ) {
    const unexpectedRollFill = fills.find((fill) => fill.kind === "rolledDice");
    return unexpectedRollFill === undefined
      ? {
          tag: "ok",
          value:
            choice.reduction.kind === "flat"
              ? Number(choice.reduction.amount)
              : 0,
        }
      : {
          tag: "invalid",
          message: "This Reaction modifier does not accept a roll fill.",
        };
  }
  const fill = fills.find(
    (candidate): candidate is BattleRolledDiceFill =>
      isBattleRolledDiceFill(candidate) &&
      candidate.holeId === REACTION_MODIFIER_ROLL_HOLE_ID,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (fill === undefined) {
    return {
      tag: "invalid",
      message: "This Reaction modifier requires one reduction roll fill.",
    };
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    fills.some(
      (candidate) =>
        isBattleRolledDiceFill(candidate) &&
        candidate.holeId === REACTION_MODIFIER_ROLL_HOLE_ID &&
        candidate !== fill,
    )
  ) {
    return {
      tag: "invalid",
      message: "Reaction modifier reduction roll was filled twice.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const expectedDieResults =
    "dice" in choice.reduction ? choice.reduction.dice : 1;
  const value = rolledDiceFillTotal(fill, {
    dice: expectedDieResults,
    dieSize: choice.reduction.dieSize,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (value === null) {
    return {
      tag: "invalid",
      message:
        "Reaction modifier roll must provide one valid reduction die result.",
    };
  }
  /* v8 ignore stop -- @preserve */
  if ("dice" in choice.reduction) {
    return reactionReductionResourceDieRollTotal({
      reduction: choice.reduction,
      rollTotal: value,
    });
  }
  return {
    tag: "ok",
    value: reactionModifierReductionTotal(choice.reduction, value),
  };
}

export function reactionModifierReductionTotal(
  reduction: Extract<
    BattleReactionModifierChoice["reduction"],
    { readonly kind: "rolled" }
  >,
  rollTotal: number,
): number {
  return rollTotal + reduction.flatModifier;
}

export function reactionReductionResourceDieRollTotal(input: {
  readonly reduction: ReactionReductionDiceFacts;
  readonly rollTotal: number;
}):
  | { readonly tag: "ok"; readonly value: number }
  | { readonly tag: "invalid"; readonly message: string } {
  const minimumRollTotal = input.reduction.dice;
  const maximumRollTotal = input.reduction.dice * input.reduction.dieSize;
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.rollTotal < minimumRollTotal ||
    input.rollTotal > maximumRollTotal ||
    !Number.isInteger(input.rollTotal)
  ) {
    return {
      tag: "invalid",
      message: `reduction roll must be a ${reactionReductionResourceDieLabel(input.reduction)} result.`,
    };
  }
  /* v8 ignore stop -- @preserve */
  return {
    tag: "ok",
    value: input.rollTotal + input.reduction.flatModifier,
  };
}

export function reactionReductionResourceDieLabel(
  reduction: ReactionReductionDiceFacts,
): string {
  return `${reduction.dice}d${reduction.dieSize}${signedModifier(reduction.flatModifier)}`;
}

export function isBattleRolledDiceFill(
  fill: BattleFill,
): fill is BattleRolledDiceFill {
  return fill.kind === "rolledDice";
}

/** An ability check's reduction that the reactor holds a use of. */
function abilityCheckReductionAvailable(
  state: BattleState,
  reactorId: CombatantId,
  source: CharacterUnitProcedureSource,
  modifier: ReactionRollOrDamageReductionModifier,
): modifier is AbilityCheckReductionModifier {
  return (
    modifier.kind === "abilityCheckReduction" &&
    reactionModifierResourceAvailable(state, reactorId, source, modifier)
  );
}

/** The Reaction roll or damage reductions bound to each character who can take a Reaction. */
function reactionRollOrDamageReductionBindings(state: BattleState): readonly {
  readonly reactorId: CombatantId;
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly source: CharacterUnitProcedureSource;
  readonly execution: ReactionRollOrDamageReductionExecution;
}[] {
  return [...state.combatants].flatMap(([reactorId, reactor]) => {
    if (
      !isCharacterBattleCreatureState(reactor) ||
      !combatantCanTakeReactions(state, reactor)
    ) {
      return [];
    }
    return reactor.origin.execution.procedureBindings.flatMap((binding) => {
      const procedure = binding.procedure;
      return procedure.kind === "unitFeature" &&
        procedure.execution.kind === "reactionRollOrDamageReduction"
        ? [
            {
              reactorId,
              procedureRef: binding.procedureRef,
              source: procedure.source,
              execution: procedure.execution,
            },
          ]
        : [];
    });
  });
}

function attackHitDamageIsEligible(
  frame: Extract<
    BattleInterruptCheckpointInput,
    { readonly trigger: "attackHit" }
  >,
  modifier: Extract<
    ReactionRollOrDamageReductionModifier,
    { readonly kind: "attackDamageReduction" }
  >,
): boolean {
  return (
    modifier.damageIncludes === undefined ||
    modifier.damageIncludes.some((type) => frame.damageTypes.includes(type)) ||
    (modifier.acceptsAnyDamageType === true && frame.damageTypes.length > 0)
  );
}

/**
 * The reactors who could lower the successful check and their ranges, before
 * the table places them: each can take a Reaction, holds a use, and could see
 * the roller from some place, with no barrier between the two.
 */
export function abilityCheckReductionCandidates(
  state: BattleState,
  rollerId: CombatantId,
  battleObserverSenses: BattleObserverSenses | undefined,
): readonly BattleReactionReductionRangeFactRequest[] {
  return reactionRollOrDamageReductionBindings(state).flatMap((binding) =>
    binding.execution.modifiers.flatMap((modifier) =>
      abilityCheckReductionAvailable(
        state,
        binding.reactorId,
        binding.source,
        modifier,
      ) &&
      !barrierSeparates(state, binding.reactorId, rollerId) &&
      rollerSight({
        state,
        reactorId: binding.reactorId,
        rollerId,
        modifier,
        attackFacts: [],
        battleObserverSenses,
      }).tag === "maySee"
        ? [
            {
              reactorId: binding.reactorId,
              sourceProcedureRef: binding.procedureRef,
              rangeFeet: modifier.rangeFeet,
            },
          ]
        : [],
    ),
  );
}

export function reactionRollOrDamageReductionChoices(
  state: BattleState,
  frame: BattleInterruptCheckpointInput,
  battleObserverSenses: BattleObserverSenses | undefined,
): readonly BattleInterruptProcedureChoice[] {
  if (
    frame.trigger !== "attackHit" &&
    frame.trigger !== "attackDamage" &&
    frame.trigger !== "abilityCheckSucceeded" &&
    frame.trigger !== "creatureFalls"
  ) {
    return [];
  }
  return [
    ...reactionRollOrDamageReductionBindings(state).flatMap((binding) =>
      binding.execution.modifiers.flatMap((modifier) =>
        reactionRollOrDamageReductionChoiceForProfile(
          state,
          frame,
          binding.reactorId,
          binding.procedureRef,
          binding.source,
          binding.execution,
          modifier,
          battleObserverSenses,
        ),
      ),
    ),
    ...stonesEnduranceChoices(state, frame, reactionModifierRollHole()),
  ];
}

export function reactionRollOrDamageReductionChoiceForProfile(
  state: BattleState,
  frame: BattleInterruptCheckpointInput,
  reactorId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
  source: CharacterUnitProcedureSource,
  execution: ReactionRollOrDamageReductionExecution,
  modifier: ReactionRollOrDamageReductionModifier,
  battleObserverSenses: BattleObserverSenses | undefined,
): readonly BattleInterruptProcedureChoice[] {
  if (!reactionModifierResourceAvailable(state, reactorId, source, modifier)) {
    return [];
  }
  const reactorChoice = {
    state,
    reactorId,
    procedureRef,
    battleObserverSenses,
  } as const;
  if (frame.trigger === "abilityCheckSucceeded") {
    return abilityCheckReductionChoice({
      ...reactorChoice,
      frame,
      source,
      modifier,
    });
  }
  if (frame.trigger === "attackHit") {
    if (modifier.kind === "attackRollReduction") {
      return rolledReactionReductionChoice({
        ...reactorChoice,
        rollerId: frame.attackerId,
        kind: "attackRollReduction",
        modifier,
        attackFacts: attackSightFacts(frame),
      });
    }
    return modifier.kind === "attackDamageReduction" &&
      reactorId === frame.targetId &&
      attackHitDamageIsEligible(frame, modifier)
      ? attackDamageReductionChoice({
          ...reactorChoice,
          frame,
          execution,
          modifier,
        })
      : [];
  }
  if (frame.trigger === "creatureFalls") {
    return reactionRollOrDamageReductionFallChoiceForProfile(
      frame,
      reactorId,
      source,
      execution,
      procedureRef,
      modifier,
    );
  }
  return frame.trigger === "attackDamage" &&
    modifier.kind === "attackDamageRollReduction" &&
    frame.continuation.damageInput.kind === "rolledDamage"
    ? rolledReactionReductionChoice({
        ...reactorChoice,
        rollerId: battleAttackHostParticipantId(frame.continuation.participant),
        kind: "damageRollReduction",
        modifier,
        attackFacts: attackSightFacts(frame),
      })
    : [];
}

/** A reduction of an attack's damage, offered to the character the attack hits. */
function attackDamageReductionChoice(input: {
  readonly state: BattleState;
  readonly frame: Extract<
    BattleInterruptCheckpointInput,
    { readonly trigger: "attackHit" }
  >;
  readonly reactorId: CombatantId;
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly execution: ReactionRollOrDamageReductionExecution;
  readonly modifier: Extract<
    ReactionRollOrDamageReductionModifier,
    { readonly kind: "attackDamageReduction" }
  >;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): readonly BattleInterruptProcedureChoice[] {
  const { state, frame, reactorId, procedureRef, execution, modifier } = input;
  const reactor = state.combatants.get(reactorId);
  if (!isCharacterBattleCreatureState(reactor)) {
    return [];
  }
  const sight = attackerSight(input);
  if (sight.tag === "cannotSee") return [];
  const zeroDamageRedirect =
    "zeroDamageRedirect" in modifier ? modifier.zeroDamageRedirect : undefined;
  return [
    {
      kind: "reactionModifier",
      responderId: reactorId,
      modifier: {
        kind: "attackDamageReduction",
        procedureRef,
        reduction:
          modifier.reduction.kind === "halfDamage"
            ? { kind: "halfDamage" }
            : {
                kind: "rolled",
                flatModifier:
                  Number(characterAbilityModifier(reactor, "dex")) +
                  Number(execution.classLevel),
                dieSize: modifier.reduction.dieSize,
              },
        ...(zeroDamageRedirect === undefined
          ? {}
          : {
              zeroDamageRedirect: {
                spends: zeroDamageRedirect.spends,
                saveAbility: zeroDamageRedirect.save.ability,
                saveDc: abilityProficiencyDifficultyClass(
                  reactor,
                  zeroDamageRedirect.save.dc,
                ),
                damageDice: zeroDamageRedirect.damage.dice,
                damageAbilityModifier: characterAbilityModifier(
                  reactor,
                  zeroDamageRedirect.damage.ability,
                ),
                attackKind: frame.attackKind,
                targetGate: zeroDamageRedirect.targetGate,
              },
            }),
      },
      ...optionalProperty("sightRequirement", sight.sightRequirement),
      initialHoles:
        modifier.reduction.kind === "halfDamage"
          ? []
          : [reactionModifierRollHole()],
    },
  ];
}

/** Whether the character hit could see the attacker, where the reduction needs that. */
function attackerSight(
  input: Parameters<typeof attackDamageReductionChoice>[0],
): ReactionReductionSight {
  if (input.modifier.requiresVisibleAttacker !== true) return { tag: "maySee" };
  return reactionReductionSight({
    state: input.state,
    responderId: input.reactorId,
    targetId: input.frame.attackerId,
    attackFacts: attackSightFacts(input.frame),
    battleObserverSenses: input.battleObserverSenses,
  });
}

/**
 * Cutting Words offered on a successful ability check: to a creature that
 * could lower it and is within range.
 */
function abilityCheckReductionChoice(input: {
  readonly state: BattleState;
  readonly frame: Extract<
    BattleInterruptCheckpointInput,
    { readonly trigger: "abilityCheckSucceeded" }
  >;
  readonly reactorId: CombatantId;
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly source: CharacterUnitProcedureSource;
  readonly modifier: ReactionRollOrDamageReductionModifier;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): readonly BattleInterruptProcedureChoice[] {
  const { state, frame, reactorId, procedureRef, source, modifier } = input;
  const check = frame.abilityCheck;
  return abilityCheckReductionAvailable(state, reactorId, source, modifier) &&
    check.total >= check.dc &&
    (reactorId === check.rollerId ||
      frame.reactionReductionRangeFacts.some(
        (fact) =>
          fact.reactorId === reactorId &&
          fact.targetId === check.rollerId &&
          fact.sourceProcedureRef === procedureRef &&
          fact.rangeFeet === modifier.rangeFeet,
      ))
    ? rolledReactionReductionChoice({
        state,
        reactorId,
        rollerId: check.rollerId,
        procedureRef,
        kind: "abilityCheckReduction",
        modifier,
        attackFacts: [],
        battleObserverSenses: input.battleObserverSenses,
      })
    : [];
}

function reactionRollOrDamageReductionFallChoiceForProfile(
  frame: Extract<
    BattleInterruptCheckpointInput,
    { readonly trigger: "creatureFalls" }
  >,
  reactorId: CombatantId,
  _source: CharacterUnitProcedureSource,
  execution: ReactionRollOrDamageReductionExecution,
  procedureRef: BattleProcedureExecutionRef,
  modifier: ReactionRollOrDamageReductionModifier,
): readonly BattleInterruptProcedureChoice[] {
  if (
    modifier.kind !== "fallDamageReduction" ||
    reactorId !== frame.fallingCreatureId
  ) {
    return [];
  }
  return [
    {
      kind: "reactionModifier",
      responderId: reactorId,
      modifier: {
        kind: "fallDamageReduction",
        procedureRef,
        reduction: {
          kind: "flat",
          amount: toDamageAmount(
            Number(execution.classLevel) * modifier.reduction.multiplier,
          ),
        },
      },
      initialHoles: [],
    },
  ];
}

export function reactionModifierRollHole(): BattleHole {
  return {
    kind: "rolledDice",
    holeId: REACTION_MODIFIER_ROLL_HOLE_ID,
    holeInstanceKey: REACTION_MODIFIER_ROLL_HOLE_INSTANCE,
    label: "Reaction modifier reduction roll",
  };
}

export function characterAbilityModifier(
  combatant: BattleCreatureState & {
    readonly origin: Extract<
      BattleCreatureState["origin"],
      { readonly kind: "character" }
    >;
  },
  ability: "dex" | "wis",
): AbilityModifier {
  return combatant.armorClass.abilityModifiers[ability];
}

export function abilityProficiencyDifficultyClass(
  combatant: BattleCreatureState & {
    readonly origin: Extract<
      BattleCreatureState["origin"],
      { readonly kind: "character" }
    >;
  },
  dc: {
    readonly base: 8;
    readonly ability: "wis";
  },
): DifficultyClass {
  return difficultyClass(
    dc.base +
      Number(characterAbilityModifier(combatant, dc.ability)) +
      combatantProficiencyBonus(combatant),
  );
}

export function reactionModifierResourceAvailable(
  state: BattleState,
  reactorId: CombatantId,
  source: CharacterUnitProcedureSource,
  modifier: ReactionRollOrDamageReductionModifier,
): boolean {
  if (
    modifier.kind === "attackDamageReduction" &&
    "zeroDamageRedirect" in modifier &&
    modifier.zeroDamageRedirect !== undefined
  ) {
    return true;
  }
  const reactor = state.combatants.get(reactorId);
  if (reactor?.origin.kind !== "character") return false;
  const resourceSpend = reactionModifierResourceSpend(modifier);
  if (resourceSpend !== null) {
    const resource = reactor.origin.resources.find(
      (candidate) =>
        candidate.resourcePoolRef === resourceSpend.resourcePoolRef,
    );
    return resource !== undefined && resourceHasUsesRemaining(resource);
  }
  const resource =
    source.kind === "resourcePool"
      ? reactor.origin.resources.find(
          (candidate) => candidate.resourcePoolRef === source.resourcePoolRef,
        )
      : undefined;
  return resource === undefined || resourceHasUsesRemaining(resource);
}

export function reactionModifierResourceSpend(
  modifier: ReactionRollOrDamageReductionModifier,
):
  | Extract<
      ReactionRollOrDamageReductionModifier["reduction"],
      { readonly spends: unknown }
    >["spends"]
  | null {
  return "spends" in modifier.reduction ? modifier.reduction.spends : null;
}
