// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-melee-hit-retaliatory-damage
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MELEE_HIT_RETALIATORY_DAMAGE
import { combatantOnBattlefield } from "./away-from-battlefield.ts";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import type { MovementFeet } from "@dnd/shared/types";
import type {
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
import { snapshotBattle } from "./battle-snapshot.ts";
import { isTableFallResolutionFrame } from "./falling-creature.ts";
import { fillsAnswerDistinctHoles } from "./damage-lifecycle-answers.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import type { MeleeHitOnCreature } from "./melee-hit-on-creature.ts";
import { laterSpellDamageRollHole } from "./later-spell-damage.ts";
import {
  type LaterSpellDamageRollOnCreature,
  resolveLaterSpellDamageRoll,
} from "./later-spell-damage-application.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { reactionSpellTargetFactsForAfterDamage } from "./reaction-triggered-spells.ts";
import { invalidResult } from "./result-helpers.ts";
import { participantIsDead } from "./turn-order-advance.ts";
import { withoutCurrentFrame } from "./without-current-frame.ts";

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
 * waits for it. A creature that died in the meantime, or that isn't on the
 * battlefield any more, takes no damage.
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
      (!participantIsDead(state, frame.attackerId) &&
        combatantOnBattlefield(state, frame.attackerId) !== undefined),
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

function retaliatoryDamageRoll(
  frame: BattleMeleeHitRetaliatoryDamageFrame,
): LaterSpellDamageRollOnCreature {
  return { source: frame, damage: frame.damage, targetIds: [frame.attackerId] };
}

function meleeHitRetaliatoryDamageRollHole(
  state: BattleState,
  frame: BattleMeleeHitRetaliatoryDamageFrame,
): BattleMeleeHitRetaliatoryDamageRollHole {
  const { expr } = frame.damage;
  const key = frameHoleKey(frame, "damage-result");
  return laterSpellDamageRollHole<BattleMeleeHitRetaliatoryDamageRollHole>(
    state,
    retaliatoryDamageRoll(frame),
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
  );
}

type RetaliatoryDamageInput = {
  readonly state: BattleState;
  readonly subject: ResolveMeleeHitRetaliatoryDamageSubject;
  readonly frame: BattleMeleeHitRetaliatoryDamageFrame;
  readonly fills: readonly BattleFill[];
};

const UNEXPECTED_FILL =
  "Fills must answer the questions of the damage dealt back for the melee hit.";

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
  const distance = attackerDistanceAnswer(frame, fills);
  if (distance.tag === "invalid")
    return invalidResult(state, "invalidFill", distance.message);
  if (distance.tag === "needsHoles")
    return needsHolesResult(state, subject, [distance.hole]);
  if (!distance.within) return resolvedWithoutDamage(input, distance.holeIds);
  return resolveRolledRetaliatoryDamage(input, distance.holeIds);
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
  if (!fillsAnswerDistinctHoles(input.fills, expected))
    return invalidResult(input.state, "invalidFill", UNEXPECTED_FILL);
  const state = withoutCurrentFrame(input.state);
  return { tag: "resolved", state, snapshot: snapshotBattle(state) };
}

function resolveRolledRetaliatoryDamage(
  input: RetaliatoryDamageInput,
  distanceHoleIds: readonly BattleHoleId[],
): BattleResolutionResult {
  const { state, subject, frame, fills } = input;
  return resolveLaterSpellDamageRoll({
    state,
    subject,
    fills,
    damageRoll: retaliatoryDamageRoll(frame),
    rollHole: meleeHitRetaliatoryDamageRollHole(state, frame),
    stateToDamage: withoutCurrentFrame(state),
    answeredHoleIds: distanceHoleIds,
    reactionSpellTargetFacts: frame.reactionSpellTargetFacts,
    unexpectedFillMessage: UNEXPECTED_FILL,
  });
}
