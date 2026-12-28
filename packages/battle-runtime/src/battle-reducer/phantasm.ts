// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.PHANTASM
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-phantasm
//
// A phantasm: an illusion that only the creature it is on perceives.
//
// RAW anchors:
//   - SRD 5.2.1, spells.md, Phantasmal Force: the target can see through the
//     phantasm with a Study action (study-phantasm.ts), and on each of the
//     caster's turns it can damage the target if it is a dangerous creature or
//     a hazard with the target in its area or near it. The battle has no
//     phantasm on a map and doesn't know what it looks like, so the table
//     answers both.
//   - SRD 5.2.1, spells.md, Combining Spell Effects: castings of one spell
//     don't combine. Phantasms aren't more or less potent than each other, so
//     the most recent applies.
//   - ASSUMPTIONS.md A207.
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";

import type { PhantasmActiveEffect } from "../active-effect/types.ts";
import type {
  BattleCreatureState,
  BattleFill,
  BattlePhantasmDamageRollHole,
  BattlePhantasmReachFactsHole,
  BattleResolutionResult,
  BattleState,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import { combatantIsAwayFromBattlefield } from "./away-from-battlefield.ts";
import { combinedSpellEffects } from "./combining-spell-effects.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import { damageTakenReactionRequestsField } from "./damage-taken-reaction-requests.ts";
import { laterSpellDamageRollHole } from "./later-spell-damage.ts";
import {
  type LaterSpellDamageRollOnCreature,
  resolveLaterSpellDamageRoll,
} from "./later-spell-damage-application.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "./magic-suppression-action-interdiction.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { reactionSpellTargetFactsForAfterDamage } from "./reaction-triggered-spells.ts";
import { invalidResult } from "./result-helpers.ts";
import { currentTurnAnchor } from "./spell-casting-turn.ts";
import { participantIsDead } from "./turn-order-advance.ts";

type DealPhantasmDamageSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "dealPhantasmDamage";
  }
>;
type DealPhantasmDamageInput = {
  readonly state: BattleState;
  readonly subject: DealPhantasmDamageSubject;
  readonly fills: readonly BattleFill[];
};
type PhantasmReachFact = Extract<
  BattleTargetSpatialFact,
  { readonly kind: "phantasmReach" }
>;

/**
 * The phantasms the creature perceives, one for each spell. A magic
 * suppression emanation it is in keeps it from perceiving any.
 */
export function perceivedPhantasms(
  state: BattleState,
  creature: BattleCreatureState | undefined,
): readonly PhantasmActiveEffect[] {
  return creature === undefined ||
    combatantInsideActiveMagicSuppressionEmanation(state, creature.combatantId)
    ? []
    : combinedSpellEffects(
        creature.activeEffects.filter((effect) => effect.kind === "phantasm"),
        () => 0,
      );
}

/** A creature that a caster's phantasm can damage on the current turn. */
type DamagingPhantasm = {
  readonly targetId: CombatantId;
  readonly phantasm: PhantasmActiveEffect;
};

/** The phantasms of the caster's that haven't dealt damage this turn. */
export function phantasmsThatCanDamage(
  state: BattleState,
  casterId: CombatantId,
): readonly DamagingPhantasm[] {
  if (casterId !== currentActorId(state)) return [];
  return [...state.combatants.values()].flatMap((target) =>
    participantIsDead(state, target.combatantId) ||
    combatantIsAwayFromBattlefield(target)
      ? []
      : perceivedPhantasms(state, target).flatMap((phantasm) =>
          phantasm.sourceCombatantId === casterId &&
          !dealtDamageThisTurn(state, phantasm)
            ? [{ targetId: target.combatantId, phantasm }]
            : [],
        ),
  );
}

function dealtDamageThisTurn(
  state: BattleState,
  { lastDamagedOn }: PhantasmActiveEffect,
): boolean {
  const { actorId, round } = currentTurnAnchor(state);
  return lastDamagedOn?.actorId === actorId && lastDamagedOn.round === round;
}

/** What the table answers before a phantasm deals damage. */
export function phantasmReachFactsHole(
  state: BattleState,
  { targetId, phantasm }: DamagingPhantasm,
): BattlePhantasmReachFactsHole {
  const casterId = phantasm.sourceCombatantId;
  const key = phantasmHoleKey(phantasm, "reach");
  return {
    kind: "targetSpatialFacts",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: "Whether the phantasm is dangerous, and its distance to its target",
    requiresTableSpatialFact: true,
    phantasmReachRequest: {
      kind: "phantasmReach",
      casterId,
      targetId,
      sourceProcedureRef: phantasm.sourceProcedureRef,
    },
    ...damageTakenReactionRequestsField(state, {
      damageSourceId: casterId,
      damagedIds: [targetId],
      distanceIsAsked: false,
    }),
  };
}

function phantasmHoleKey(
  { effectRef }: PhantasmActiveEffect,
  question: "reach" | "damage-result",
): string {
  return `battle:phantasm:${effectRef}:${question}`;
}

function phantasmDamageRoll({
  targetId,
  phantasm,
}: DamagingPhantasm): LaterSpellDamageRollOnCreature {
  return { source: phantasm, damage: phantasm.damage, targetIds: [targetId] };
}

function phantasmDamageRollHole(
  state: BattleState,
  damaging: DamagingPhantasm,
): BattlePhantasmDamageRollHole {
  const { targetId, phantasm } = damaging;
  const { damage, sourceCombatantId, sourceProcedureRef } = phantasm;
  const key = phantasmHoleKey(phantasm, "damage-result");
  return laterSpellDamageRollHole<BattlePhantasmDamageRollHole>(
    state,
    phantasmDamageRoll(damaging),
    {
      kind: "rolledDice",
      holeId: holeId(key),
      holeInstanceKey: holeInstanceKey(key),
      label: `Phantasm damage (${damage.expr.dice}d${damage.expr.dieSize})`,
      phantasmDamage: {
        targetId,
        sourceCombatantId,
        sourceProcedureRef,
        damage,
      },
    },
  );
}

/** The damage a caster's phantasm deals to its target on the caster's turn. */
export function resolveDealPhantasmDamage(
  input: DealPhantasmDamageInput,
): BattleResolutionResult {
  const { state, subject, fills } = input;
  const { actorId, targetId } = subject;
  const damaging = phantasmsThatCanDamage(state, actorId).find(
    (candidate) => candidate.targetId === targetId,
  );
  if (damaging === undefined) {
    return invalidResult(
      state,
      "staleSubject",
      "The caster has no phantasm that can damage the creature on this turn.",
    );
  }
  const hole = phantasmReachFactsHole(state, damaging);
  const answer = fills.find((fill) => fill.holeId === hole.holeId);
  if (answer === undefined) return needsHolesResult(state, subject, [hole]);
  const facts = answer.kind === "targetSpatialFacts" ? answer.spatialFacts : [];
  const issue = phantasmReachIssue(hole, facts, damaging.phantasm);
  if (issue !== null) return invalidResult(state, "invalidFill", issue);
  return resolveLaterSpellDamageRoll({
    state,
    subject,
    fills,
    damageRoll: phantasmDamageRoll(damaging),
    rollHole: phantasmDamageRollHole(state, damaging),
    stateToDamage: stateAfterPhantasmDamage(state, damaging),
    answeredHoleIds: [hole.holeId],
    reactionSpellTargetFacts: reactionSpellTargetFactsForAfterDamage({
      facts,
      damagedId: targetId,
      damageSourceId: actorId,
    }),
    unexpectedFillMessage:
      "Fills must answer the questions of the phantasm's damage.",
  });
}

function phantasmReachIssue(
  { phantasmReachRequest: request }: BattlePhantasmReachFactsHole,
  facts: readonly BattleTargetSpatialFact[],
  { damageWithinFeet }: PhantasmActiveEffect,
): string | null {
  const [reach, ...others] = facts.filter(
    (fact): fact is PhantasmReachFact => fact.kind === "phantasmReach",
  );
  if (
    reach === undefined ||
    reach.casterId !== request.casterId ||
    reach.targetId !== request.targetId ||
    reach.sourceProcedureRef !== request.sourceProcedureRef ||
    others.length > 0
  ) {
    return "State once whether the phantasm is dangerous and how far its target is from it.";
  }
  return reach.dangerous && reach.distanceFeet <= damageWithinFeet
    ? null
    : `A phantasm deals damage only as a dangerous creature or a hazard, to a target in its area or within ${damageWithinFeet} feet of it.`;
}

/** The state in which the phantasm has dealt its damage for the turn. */
function stateAfterPhantasmDamage(
  state: BattleState,
  { targetId, phantasm }: DamagingPhantasm,
): BattleState {
  const target = state.combatants.get(targetId);
  /* v8 ignore next -- @preserve -- The phantasm was found on this creature. */
  if (target === undefined) return state;
  const lastDamagedOn = currentTurnAnchor(state);
  return {
    ...state,
    combatants: new Map(state.combatants).set(targetId, {
      ...target,
      activeEffects: target.activeEffects.map((effect) =>
        effect.kind === "phantasm" && effect.effectRef === phantasm.effectRef
          ? { ...effect, lastDamagedOn }
          : effect,
      ),
    }),
  };
}
