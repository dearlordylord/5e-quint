// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-melee-hit-retaliatory-damage
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MELEE_HIT_RETALIATORY_DAMAGE
import { rolledDiceTotal } from "@dnd/shared-algebras/runtime-dice-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  damageAmount as toDamageAmount,
  type MovementFeet,
} from "@dnd/shared/types";
import type {
  BattleAttackDamageDispositionHole,
  BattleCreatureState,
  BattleFill,
  BattleHoleId,
  BattleInterruptFrame,
  BattleMeleeAttackerDistanceFactsHole,
  BattleMeleeHitRetaliatoryDamageFrame,
  BattleMeleeHitRetaliatoryDamageRollHole,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import {
  damageDispositionFillsValidation,
  zeroHitPointReplacementDispositionHole,
} from "./attack-damage-apply.ts";
import {
  isTableFallResolutionFrame,
  snapshotBattle,
} from "./battle-snapshot.ts";
import {
  concentrationSavingThrowHole,
  damageLifecycleConcentrationSavingThrowFillCheck,
  resolveSaveGatedConditionDamageRepeatSave,
} from "./damage-apply.ts";
import {
  applyAvailableSourceDamageRollPenalty,
  applyAvailableSpellDamageReduction,
  damageAmountByTypeAfterTargetAdjustments,
  damageAmountByTypeEntriesToMap,
  sourceDamageRollPenaltyRollForDamageRoll,
  spellDamageReductionRollForTarget,
} from "./damage-helpers.ts";
import { resolveDamageRelationshipApplication } from "./damage-relationship-decisions.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import { openAfterDamageSequenceInterruptWindow } from "./interrupt-execution.ts";
import type { MeleeHitOnCreature } from "./melee-hit-on-creature.ts";
import { fillsBelongToDeclaredHoles } from "./fill-hole-protocol.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { reactionSpellTargetFactsForAfterDamage } from "./reaction-triggered-spells.ts";
import { invalidResult } from "./result-helpers.ts";
import { withSpellDamageRollAbilityModifierOptions } from "./spell-damage-roll-ability-modifier.ts";
import {
  laterSpellDamageRollAbilityModifierAmount,
  laterSpellDamageRollAbilityModifierOptions,
  stateWithLaterSpellDamageRollAbilityModifierUses,
  validateLaterSpellDamageRollFill,
} from "./spell-damage-roll-ability-modifier-uses.ts";
import { saveGatedConditionDamageOccurrenceKeyForHole } from "./staged-condition-repeat-save.ts";
import { participantIsDead } from "./turn-order-advance.ts";

/**
 * The state after a melee attack roll's hit, with the damage the target's
 * spell deals back noted. It is dealt once the attack is over (see
 * {@link stateWithDueMeleeHitRetaliatoryDamage}). An attack that a Reaction
 * window interrupted settles its hit again from the state it left, so one
 * attack roll's hit is noted once.
 */
export function stateWithMeleeHitRetaliatoryDamageNoted(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly attackRollHoleId: BattleHoleId;
  readonly meleeHit: MeleeHitOnCreature | null;
}): BattleState {
  const { state, attackerId, attackRollHoleId, meleeHit } = input;
  if (meleeHit === null) return state;
  const target = state.combatants.get(meleeHit.targetId);
  const noted = state.pendingMeleeHitRetaliatoryDamage.some(
    (pending) =>
      pending.attackerId === attackerId &&
      pending.sourceCombatantId === meleeHit.targetId &&
      pending.attackRollHoleId === attackRollHoleId,
  );
  if (target === undefined || noted) return state;
  const frames = target.activeEffects.flatMap(
    (effect): readonly BattleMeleeHitRetaliatoryDamageFrame[] => {
      if (effect.kind !== "meleeHitRetaliatoryDamage") return [];
      const within = attackerWithin(meleeHit, effect.attackerWithinFeet);
      return within === false
        ? []
        : [
            {
              kind: "meleeHitRetaliatoryDamage",
              attackerId,
              attackRollHoleId,
              sourceCombatantId: effect.sourceCombatantId,
              sourceProcedureRef: effect.sourceProcedureRef,
              castOn: effect.castOn,
              damage: effect.damage,
              unreportedAttackerWithinFeet:
                within === null ? effect.attackerWithinFeet : null,
              reactionSpellTargetFacts: reactionSpellTargetFactsForAfterDamage({
                facts: meleeHit.targetSpatialFacts,
                damagedId: attackerId,
                damageSourceId: meleeHit.targetId,
              }),
            },
          ];
    },
  );
  return frames.length === 0
    ? state
    : {
        ...state,
        pendingMeleeHitRetaliatoryDamage: [
          ...state.pendingMeleeHitRetaliatoryDamage,
          ...frames,
        ],
      };
}

/** Whether the attacker is within the distance, or null when the hit leaves it open. */
function attackerWithin(
  hit: MeleeHitOnCreature,
  withinFeet: MovementFeet,
): boolean | null {
  if (hit.statedDistanceFeet !== null)
    return hit.statedDistanceFeet <= withinFeet;
  return hit.reachFeet !== null && hit.reachFeet <= withinFeet ? true : null;
}

/** An interrupt stack frame that resolves on its own, resuming no procedure. */
export function isStandaloneInterruptFrame(
  frame: BattleInterruptFrame,
): boolean {
  return (
    isTableFallResolutionFrame(frame) ||
    frame.kind === "meleeHitRetaliatoryDamage"
  );
}

/**
 * The state after a subject resolved, with the damage its hits noted next to
 * be dealt, the first hit's first. While a procedure is still open the damage
 * waits for it. A creature that died in the meantime takes no damage.
 */
export function stateWithDueMeleeHitRetaliatoryDamage(
  state: BattleState,
): BattleState {
  if (
    state.subjectResolutionPhase.kind !== "subjectSelection" ||
    !state.interruptStack.every(isStandaloneInterruptFrame)
  ) {
    return state;
  }
  const due = [
    ...state.interruptStack,
    ...[...state.pendingMeleeHitRetaliatoryDamage].reverse(),
  ];
  const interruptStack = due.filter(
    (frame) =>
      frame.kind !== "meleeHitRetaliatoryDamage" ||
      !participantIsDead(state, frame.attackerId),
  );
  return interruptStack.length === state.interruptStack.length &&
    state.pendingMeleeHitRetaliatoryDamage.length === 0
    ? state
    : { ...state, interruptStack, pendingMeleeHitRetaliatoryDamage: [] };
}

export type ResolveMeleeHitRetaliatoryDamageSubject = Extract<
  BattleSubject,
  { readonly command: "resolveMeleeHitRetaliatoryDamage" }
>;

export function meleeHitRetaliatoryDamageSubject(
  state: BattleState,
  frame: BattleMeleeHitRetaliatoryDamageFrame,
): ResolveMeleeHitRetaliatoryDamageSubject {
  return {
    tag: "runtimeCommand",
    actorId: currentActorId(state),
    command: "resolveMeleeHitRetaliatoryDamage",
    targetId: frame.attackerId,
    retaliatorId: frame.sourceCombatantId,
  };
}

/** The first thing the damage dealt back asks: the open distance, or the roll. */
export function meleeHitRetaliatoryDamageInitialHole(
  state: BattleState,
  frame: BattleMeleeHitRetaliatoryDamageFrame,
):
  | BattleMeleeAttackerDistanceFactsHole
  | BattleMeleeHitRetaliatoryDamageRollHole {
  return frame.unreportedAttackerWithinFeet === null
    ? meleeHitRetaliatoryDamageRollHole(state, frame)
    : meleeAttackerDistanceHole(frame);
}

function frameHoleKey(
  frame: BattleMeleeHitRetaliatoryDamageFrame,
  part: string,
): string {
  return `melee-hit-retaliatory-damage:${part}:${JSON.stringify([
    frame.sourceCombatantId,
    frame.sourceProcedureRef,
    frame.attackerId,
  ])}`;
}

function meleeAttackerDistanceHole(
  frame: BattleMeleeHitRetaliatoryDamageFrame,
): BattleMeleeAttackerDistanceFactsHole {
  const key = frameHoleKey(frame, "attacker-distance");
  return {
    kind: "targetSpatialFacts",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: "Distance of the creature that hit from the creature it hit",
    requiresTableSpatialFact: true,
    meleeAttackerDistanceRequest: {
      kind: "meleeAttackerDistance",
      attackerId: frame.attackerId,
      targetId: frame.sourceCombatantId,
    },
  };
}

function meleeHitRetaliatoryDamageRollHole(
  state: BattleState,
  frame: BattleMeleeHitRetaliatoryDamageFrame,
): BattleMeleeHitRetaliatoryDamageRollHole {
  const { expr, damageType } = frame.damage;
  const key = frameHoleKey(frame, "damage-result");
  return withSpellDamageRollAbilityModifierOptions<BattleMeleeHitRetaliatoryDamageRollHole>(
    {
      kind: "rolledDice",
      holeId: holeId(key),
      holeInstanceKey: holeInstanceKey(key),
      label: `Damage dealt back for a melee hit (${expr.dice}d${expr.dieSize})`,
      meleeHitRetaliatoryDamage: {
        targetId: frame.attackerId,
        sourceCombatantId: frame.sourceCombatantId,
        sourceProcedureRef: frame.sourceProcedureRef,
        damage: frame.damage,
      },
    },
    laterSpellDamageRollAbilityModifierOptions(state, frame, damageType),
  );
}

type RetaliatoryDamageInput = {
  readonly state: BattleState;
  readonly subject: ResolveMeleeHitRetaliatoryDamageSubject;
  readonly frame: BattleMeleeHitRetaliatoryDamageFrame;
  readonly fills: readonly BattleFill[];
};

type RolledDiceFill = Extract<BattleFill, { readonly kind: "rolledDice" }>;

/**
 * Deals the damage a spell deals back for a melee hit: a damage roll of the
 * spell, from its caster, to the creature that hit.
 */
export function resolveMeleeHitRetaliatoryDamage(
  input: RetaliatoryDamageInput,
): BattleResolutionResult {
  const { state, subject, frame, fills } = input;
  if (
    subject.actorId !== currentActorId(state) ||
    subject.targetId !== frame.attackerId ||
    subject.retaliatorId !== frame.sourceCombatantId
  ) {
    return invalidResult(
      state,
      "staleSubject",
      "Resolve the damage dealt back for the current melee hit.",
    );
  }
  const attacker = state.combatants.get(frame.attackerId);
  /* v8 ignore start -- @preserve -- Malformed internal state: a creature stays in the battle once it is in it, so the creature that hit is still present. */
  if (attacker === undefined) {
    return invalidResult(
      state,
      "missingCombatant",
      "The creature that hit is no longer in the battle.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const distance = attackerDistanceAnswer(frame, fills);
  if (distance.tag === "invalid")
    return invalidResult(state, "invalidFill", distance.message);
  if (distance.tag === "needsHoles")
    return needsHolesResult(state, subject, [distance.hole]);
  if (!distance.within) return resolvedWithoutDamage(input, distance.holeIds);
  return resolveRolledRetaliatoryDamage(input, attacker, distance.holeIds);
}

type AttackerDistanceAnswer =
  | {
      readonly tag: "ok";
      readonly within: boolean;
      readonly holeIds: readonly BattleHoleId[];
    }
  | {
      readonly tag: "needsHoles";
      readonly hole: BattleMeleeAttackerDistanceFactsHole;
    }
  | { readonly tag: "invalid"; readonly message: string };

function attackerDistanceAnswer(
  frame: BattleMeleeHitRetaliatoryDamageFrame,
  fills: readonly BattleFill[],
): AttackerDistanceAnswer {
  const withinFeet = frame.unreportedAttackerWithinFeet;
  if (withinFeet === null) return { tag: "ok", within: true, holeIds: [] };
  const hole = meleeAttackerDistanceHole(frame);
  const fill = fills.find(
    (
      candidate,
    ): candidate is Extract<
      BattleFill,
      { readonly kind: "targetSpatialFacts" }
    > =>
      candidate.kind === "targetSpatialFacts" &&
      candidate.holeId === hole.holeId,
  );
  if (fill === undefined) return { tag: "needsHoles", hole };
  const [fact, ...others] = fill.spatialFacts;
  const request = hole.meleeAttackerDistanceRequest;
  return fact?.kind === request.kind &&
    fact.attackerId === request.attackerId &&
    fact.targetId === request.targetId &&
    others.length === 0
    ? {
        tag: "ok",
        within: fact.distanceFeet <= withinFeet,
        holeIds: [hole.holeId],
      }
    : {
        tag: "invalid",
        message:
          "State the distance between the creature that hit and the creature it hit.",
      };
}

function resolvedWithoutDamage(
  input: RetaliatoryDamageInput,
  expected: readonly BattleHoleId[],
): BattleResolutionResult {
  if (!fillsAreExpected(input.fills, expected))
    return unexpectedFill(input.state);
  const state = withoutCurrentFrame(input.state);
  return { tag: "resolved", state, snapshot: snapshotBattle(state) };
}

function resolveRolledRetaliatoryDamage(
  input: RetaliatoryDamageInput,
  attacker: BattleCreatureState,
  distanceHoleIds: readonly BattleHoleId[],
): BattleResolutionResult {
  const { state, subject, frame, fills } = input;
  const rolls = fills.filter(
    (fill): fill is RolledDiceFill => fill.kind === "rolledDice",
  );
  const damageHole = meleeHitRetaliatoryDamageRollHole(state, frame);
  const damageRoll = rolls.find((roll) => roll.holeId === damageHole.holeId);
  if (damageRoll === undefined)
    return needsHolesResult(state, subject, [damageHole]);
  const rollIssue = validateLaterSpellDamageRollFill(
    state,
    frame,
    frame.damage,
    damageRoll,
  );
  if (rollIssue !== null) return invalidResult(state, "invalidFill", rollIssue);
  const adjusted = adjustedDamage(input, attacker, rolls, damageRoll);
  if (adjusted.tag !== "ok") return adjusted.result;
  return applyRetaliatoryDamage(input, {
    ...adjusted,
    damageRoll,
    holeIds: [...distanceHoleIds, damageRoll.holeId, ...adjusted.holeIds],
  });
}

type AdjustedRetaliatoryDamage = {
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
  /** The holes of the rolls that changed the damage. */
  readonly holeIds: readonly BattleHoleId[];
};

/** The damage the attacker takes, after what changes the roll and what it resists. */
function adjustedDamage(
  input: RetaliatoryDamageInput,
  attacker: BattleCreatureState,
  rolls: readonly RolledDiceFill[],
  damageRoll: RolledDiceFill,
):
  | ({ readonly tag: "ok" } & AdjustedRetaliatoryDamage)
  | { readonly tag: "result"; readonly result: BattleResolutionResult } {
  const { state, frame } = input;
  const { damageType } = frame.damage;
  const source = state.combatants.get(frame.sourceCombatantId);
  const rolled = damageAmountByTypeEntriesToMap([
    {
      damageType,
      amount:
        rolledDiceTotal(damageRoll.value) +
        (frame.damage.expr.flat ?? 0) +
        laterSpellDamageRollAbilityModifierAmount(
          state,
          frame,
          damageType,
          damageRoll,
        ),
    },
  ]);
  const penaltyRoll = sourceDamageRollPenaltyRollForDamageRoll(
    rolls,
    source,
    rolled,
    damageRoll.holeId,
  );
  const penalized = applyAvailableSourceDamageRollPenalty(
    source,
    rolled,
    damageRoll.holeId,
    penaltyRoll,
  );
  if (penalized.tag !== "ok")
    return { tag: "result", result: damageChangeResult(input, penalized) };
  const reductionRoll = spellDamageReductionRollForTarget(
    rolls,
    attacker,
    penalized.damageByType,
  );
  const reduced = applyAvailableSpellDamageReduction(
    attacker,
    penalized.damageByType,
    reductionRoll,
  );
  if (reduced.tag !== "ok")
    return { tag: "result", result: damageChangeResult(input, reduced) };
  return {
    tag: "ok",
    target: reduced.target,
    damageAmount: damageAmountByTypeAfterTargetAdjustments(
      state,
      reduced.target,
      reduced.damageByType,
    ),
    holeIds: [penaltyRoll, reductionRoll].flatMap((roll) =>
      roll === undefined ? [] : [roll.holeId],
    ),
  };
}

/** The roll that changes the damage, asked, or a roll its die can't make, refused. */
function damageChangeResult(
  { state, subject }: RetaliatoryDamageInput,
  change: Exclude<
    ReturnType<
      | typeof applyAvailableSourceDamageRollPenalty
      | typeof applyAvailableSpellDamageReduction
    >,
    { readonly tag: "ok" }
  >,
): BattleResolutionResult {
  return change.tag === "needsHoles"
    ? needsHolesResult(state, subject, change.holes)
    : unexpectedFill(state);
}

function applyRetaliatoryDamage(
  input: RetaliatoryDamageInput,
  damage: AdjustedRetaliatoryDamage & { readonly damageRoll: RolledDiceFill },
): BattleResolutionResult {
  const { state, subject, frame, fills } = input;
  const { target, damageAmount, damageRoll } = damage;
  const lifecycle = damageLifecycleAnswers(input, damage);
  if (lifecycle.tag !== "ok") return lifecycle.result;
  const applied = resolveDamageRelationshipApplication({
    application: {
      state: stateWithLaterSpellDamageRollAbilityModifierUses(
        withoutCurrentFrame(state),
        frame,
        damageRoll,
      ),
      target,
      damageAmount,
      deathFailuresAtZeroHp: 1,
      damageSourceId: frame.sourceCombatantId,
      ...lifecycle.answers,
    },
    damageEventHoleId: damageRoll.holeId,
    fills,
  });
  if (applied.tag === "needsHoles")
    return needsHolesResult(state, subject, applied.holes);
  if (applied.tag === "invalid")
    return invalidResult(state, "invalidFill", applied.message);
  if (
    !fillsAreExpected(fills, [
      ...damage.holeIds,
      ...lifecycle.holeIds,
      ...applied.consumedFills.map((fill) => fill.holeId),
    ])
  ) {
    return unexpectedFill(state);
  }
  return openAfterDamageSequenceInterruptWindow({
    subject,
    state: applied.state,
    events: [
      {
        damageSourceId: frame.sourceCombatantId,
        damagedId: frame.attackerId,
        damageAmount: toDamageAmount(damageAmount),
        reactionSpellTargetFacts: frame.reactionSpellTargetFacts,
      },
    ],
    objectDamages: [],
    objectIgnitions: [],
    droppedObjects: [],
    handledInterruptTrigger: undefined,
  });
}

type DamageApplicationAnswers = Pick<
  Parameters<typeof resolveDamageRelationshipApplication>[0]["application"],
  | "concentrationSavingThrow"
  | "damageDisposition"
  | "linkedDefenseResistanceDamageShareConcentrationSavingThrows"
  | "saveGatedConditionDamageRepeatSave"
>;

/** What taking the damage asks: repeated saves, Concentration, and dropping to 0 Hit Points. */
function damageLifecycleAnswers(
  input: RetaliatoryDamageInput,
  damage: AdjustedRetaliatoryDamage & { readonly damageRoll: RolledDiceFill },
):
  | {
      readonly tag: "ok";
      readonly answers: DamageApplicationAnswers;
      readonly holeIds: readonly BattleHoleId[];
    }
  | { readonly tag: "result"; readonly result: BattleResolutionResult } {
  const { state, subject, fills } = input;
  const { target, damageAmount, damageRoll } = damage;
  const result = (value: BattleResolutionResult) =>
    ({ tag: "result", result: value }) as const;
  const repeatSave = resolveSaveGatedConditionDamageRepeatSave({
    state,
    target,
    damageAmount,
    fills: fillsOfKind(fills, "savingThrowOutcome"),
    damageOccurrenceKey: saveGatedConditionDamageOccurrenceKeyForHole(
      damageRoll.holeId,
    ),
  });
  if (repeatSave.tag === "invalid")
    return result(invalidResult(state, "invalidFill", repeatSave.message));
  if (repeatSave.tag === "needsHoles")
    return result(needsHolesResult(state, subject, repeatSave.missingHoles));
  const concentrationFills = fillsOfKind(fills, "concentrationSavingThrow");
  const concentration = damageLifecycleConcentrationSavingThrowFillCheck({
    state,
    target,
    damageAmount,
    fills: concentrationFills,
  });
  if (concentration.tag === "invalid")
    return result(invalidResult(state, "invalidFill", concentration.message));
  if (concentration.tag === "needsHoles")
    return result(needsHolesResult(state, subject, concentration.holes));
  const disposition = damageDispositionAnswer(input, damage);
  if (disposition.tag !== "ok") return disposition;
  const targetConcentrationHole = concentrationSavingThrowHole(
    state,
    target,
    damageAmount,
  );
  return {
    tag: "ok",
    answers: {
      concentrationSavingThrow: concentrationFills.find(
        (fill) => fill.holeId === targetConcentrationHole?.holeId,
      ),
      linkedDefenseResistanceDamageShareConcentrationSavingThrows:
        concentrationFills,
      damageDisposition: disposition.fill?.value,
      saveGatedConditionDamageRepeatSave: repeatSave.context,
    },
    holeIds: [
      ...repeatSave.holes,
      ...concentration.holes,
      ...disposition.holes,
    ].map((hole) => hole.holeId),
  };
}

/** Whether the damage that would drop the attacker to 0 Hit Points does. */
function damageDispositionAnswer(
  { state, subject, frame, fills }: RetaliatoryDamageInput,
  { target, damageAmount }: AdjustedRetaliatoryDamage,
):
  | {
      readonly tag: "ok";
      readonly holes: readonly BattleAttackDamageDispositionHole[];
      readonly fill:
        | Extract<BattleFill, { readonly kind: "attackDamageDisposition" }>
        | undefined;
    }
  | { readonly tag: "result"; readonly result: BattleResolutionResult } {
  const hole = zeroHitPointReplacementDispositionHole({
    state,
    damageSourceId: frame.sourceCombatantId,
    target,
    damageAmount,
  });
  const holes = hole === null ? [] : [hole];
  const dispositionFills = fillsOfKind(fills, "attackDamageDisposition");
  const issue = damageDispositionFillsValidation({
    holes,
    fills: dispositionFills,
  });
  if (issue !== null)
    return {
      tag: "result",
      result: invalidResult(state, "invalidFill", issue),
    };
  const [fill] = dispositionFills;
  return hole !== null && fill === undefined
    ? { tag: "result", result: needsHolesResult(state, subject, [hole]) }
    : { tag: "ok", holes, fill };
}

function fillsOfKind<Kind extends BattleFill["kind"]>(
  fills: readonly BattleFill[],
  kind: Kind,
): readonly Extract<BattleFill, { readonly kind: Kind }>[] {
  return fills.filter(
    (fill): fill is Extract<BattleFill, { readonly kind: Kind }> =>
      fill.kind === kind,
  );
}

function withoutCurrentFrame(state: BattleState): BattleState {
  return { ...state, interruptStack: state.interruptStack.slice(0, -1) };
}

/** Whether each fill answers a different one of the expected holes. */
function fillsAreExpected(
  fills: readonly BattleFill[],
  expected: readonly BattleHoleId[],
): boolean {
  const answered = new Set(fills.map((fill) => fill.holeId));
  return (
    answered.size === fills.length &&
    fillsBelongToDeclaredHoles(fills, expected)
  );
}

function unexpectedFill(state: BattleState): BattleResolutionResult {
  return invalidResult(
    state,
    "invalidFill",
    "Fills must answer the questions of the damage dealt back for the melee hit.",
  );
}
