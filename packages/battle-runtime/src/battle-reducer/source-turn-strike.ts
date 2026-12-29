// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-source-turn-strike-save-damage
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SOURCE_TURN_STRIKE_SAVE_DAMAGE
//
// Something a spell put in a space, which strikes one enemy of its caster near
// it at the start of each of the caster's turns: which creature it can strike,
// what the table answers, how it ends and how its caster moves it.
// RAW: .references/srd-5.2.1/spells.md, "Faithful Hound": "The hound remains for
// the duration or until the two of you are more than 300 feet apart from each
// other." "At the start of each of your turns, the hound attempts to bite one
// enemy within 5 feet of it. That enemy must succeed on a Dexterity saving
// throw or take 4d8 Force damage." "On your later turns, you can take a Magic
// action to move the hound up to 30 feet."
//
// The table owns positions and who is an enemy: at the start of the turn it
// names the creature, or says there is none, or says that the caster is too far
// away (ASSUMPTIONS A218).
import { spendAction } from "@dnd/shared-algebras/action-economy-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { Match, Result } from "effect";

import type {
  BattleActDiscoveryCandidate,
  BattleMovableZoneRepositionMovementHole,
  BattlePersistentAreaSourceTurnStrikeFill,
  BattlePersistentAreaSourceTurnStrikeHole,
  BattleResolutionInputForSubject,
  BattleResolutionResult,
  BattleStartTurnOccurrenceSequenceCheckpoint,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { BattleEffectExecutionRef, CombatantId } from "../identity.ts";
import { sameSpellCombiningKey } from "../procedure-execution/spell-combining-key.ts";
import { combatantsOnBattlefield } from "./away-from-battlefield.ts";
import {
  combatantCanTakeActions,
  currentActorId,
} from "./creature-state-leaves.ts";
import { creatureIsEnclosed } from "./enclosing-barrier.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "./magic-suppression-membership.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import {
  boundPersistentAreaSaveDamageEffect,
  type BoundPersistentAreaSaveDamageEffect,
} from "./persistent-area-save-damage-binding.ts";
import { repositionMovementFillIssue } from "./reposition-movement-fill.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";
import { participantIsDead } from "./turn-order-advance.ts";

type SourceTurn = BattleStartTurnOccurrenceSequenceCheckpoint["sourceTurn"];

/** Something that strikes at the start of its caster's turns, with the facts of its casting. */
export type SourceTurnStriker = Extract<
  BoundPersistentAreaSaveDamageEffect,
  { readonly kind: "sourceTurnStrike" }
>;

/** What the creature's spells put in a space that strikes at the start of its turns. */
export function sourceTurnStrikers(
  state: BattleState,
  casterId: CombatantId,
): readonly SourceTurnStriker[] {
  const caster = state.combatants.get(casterId);
  if (caster === undefined) return [];
  return caster.activeEffects.flatMap((effect) => {
    if (effect.kind !== "persistentAreaSaveDamage") return [];
    const bound = boundPersistentAreaSaveDamageEffect(caster, effect);
    return bound?.kind === "sourceTurnStrike" ? [bound] : [];
  });
}

/**
 * The creatures it can strike, wherever they are. Its caster is never its own
 * enemy, and Antimagic Field's aura keeps it from a creature. Two castings of
 * the spell don't combine on one creature, so a creature that another one struck
 * this turn is left out ("Combining Spell Effects", ASSUMPTIONS A107).
 */
function strikeCandidateIds(
  state: BattleState,
  { effect, facts }: SourceTurnStriker,
): readonly CombatantId[] {
  const struckByAnotherCasting = new Set(
    sourceTurnStrikers(state, effect.sourceCombatantId)
      .filter(
        (other) =>
          other.effect.effectRef !== effect.effectRef &&
          sameSpellCombiningKey(
            other.facts.spellCombiningKey,
            facts.spellCombiningKey,
          ),
      )
      .flatMap((other) => other.effect.savedThisTurn),
  );
  return combatantsOnBattlefield(state)
    .filter(
      (creature) =>
        creature.combatantId !== effect.sourceCombatantId &&
        !creatureIsEnclosed(creature) &&
        !combatantInsideActiveMagicSuppressionEmanation(
          state,
          creature.combatantId,
        ) &&
        !participantIsDead(state, creature.combatantId) &&
        !struckByAnotherCasting.has(creature.combatantId),
    )
    .map(({ combatantId }) => combatantId);
}

/** The key of the question for the striker with this ref at the start of this turn. */
export function sourceTurnStrikeHoleKey(
  sourceTurn: SourceTurn,
  effectRef: BattleEffectExecutionRef,
): string {
  return `battle:source-turn-strike:${effectRef}:${Number(sourceTurn.round)}`;
}

/** Asks the table which enemy it strikes at the start of its caster's turn. */
export function sourceTurnStrikeHole(
  state: BattleState,
  sourceTurn: SourceTurn,
  striker: SourceTurnStriker,
): BattlePersistentAreaSourceTurnStrikeHole {
  const { effect, facts } = striker;
  const key = sourceTurnStrikeHoleKey(sourceTurn, effect.effectRef);
  return {
    kind: "persistentAreaSourceTurnStrike",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: "Start-of-turn strike target",
    sourceCombatantId: effect.sourceCombatantId,
    sourceProcedureRef: effect.sourceProcedureRef,
    effectRef: effect.effectRef,
    areaId: effect.areaId,
    reachFeet: facts.targeting.radiusFeet,
    endsBeyondCasterFeet: facts.lifecycle.endsBeyondCasterFeet,
    candidateTargetIds: strikeCandidateIds(state, striker),
    requiresTableSpatialFact: true,
  };
}

/** Why the answer can't be this striker's, or null. */
export function sourceTurnStrikeFillIssue(
  fill: BattlePersistentAreaSourceTurnStrikeFill,
  hole: BattlePersistentAreaSourceTurnStrikeHole,
): string | null {
  return Match.value(fill.value).pipe(
    Match.when({ kind: "strikesEnemyWithinReach" }, ({ targetId }) =>
      hole.candidateTargetIds.includes(targetId)
        ? null
        : "A start-of-turn strike hits one of the creatures its question names.",
    ),
    Match.when({ kind: "noEnemyWithinReach" }, () => null),
    Match.when({ kind: "casterTooFarAway" }, () => null),
    Match.exhaustive,
  );
}

/** The battle once the caster is too far from what the spell put in a space. */
export function battleWithoutSourceTurnStriker(
  state: BattleState,
  { effect }: SourceTurnStriker,
): BattleState {
  const caster = state.combatants.get(effect.sourceCombatantId);
  return caster === undefined
    ? state
    : {
        ...state,
        combatants: new Map(state.combatants).set(caster.combatantId, {
          ...caster,
          activeEffects: caster.activeEffects.filter(
            ({ effectRef }) => effectRef !== effect.effectRef,
          ),
        }),
      };
}

type RepositionSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "movableZoneReposition";
  }
>;

// What the creature can move now: its own, with a Magic action, on a turn after
// the one it cast the spell on.
function movableStrikers(
  state: BattleState,
  actorId: CombatantId,
): readonly SourceTurnStriker[] {
  if (
    actorId !== currentActorId(state) ||
    !combatantCanTakeActions(state, state.combatants.get(actorId)) ||
    combatantInsideActiveMagicSuppressionEmanation(state, actorId)
  ) {
    return [];
  }
  return sourceTurnStrikers(state, actorId).filter(
    ({ effect: { castOn } }) =>
      castOn.actorId !== actorId || castOn.round !== state.initiative.round,
  );
}

function strikerRepositionMovementHole({
  effect,
  facts,
}: SourceTurnStriker): BattleMovableZoneRepositionMovementHole {
  const key = `battle:source-turn-strike-reposition-movement:${effect.effectRef}`;
  return {
    kind: "movableZoneRepositionMovement",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: "Reposition movement",
    movableZone: {
      effectRef: effect.effectRef,
      sourceProcedureRef: effect.sourceProcedureRef,
      sourceCombatantId: effect.sourceCombatantId,
      areaId: effect.areaId,
      maxMoveFeet: facts.lifecycle.maxMoveFeet,
    },
    requiresTableSpatialFact: true,
  };
}

/** The Magic actions with which the creature can move what its spells put in a space. */
export function sourceTurnStrikerRepositionActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  if (Result.isFailure(spendAction(state.currentTurnResources, "magic"))) {
    return [];
  }
  return movableStrikers(state, actorId).map((striker) => ({
    subject: {
      tag: "runtimeCommand" as const,
      actorId,
      command: "movableZoneReposition" as const,
      areaId: striker.effect.areaId,
      effectRef: striker.effect.effectRef,
    },
    initialHoles: [strikerRepositionMovementHole(striker)],
  }));
}

/** Moves it with a Magic action. Where it stands is the table's. */
export function resolveSourceTurnStrikerReposition(
  input: BattleResolutionInputForSubject<RepositionSubject>,
): BattleResolutionResult {
  const { state, subject } = input;
  const striker = movableStrikers(state, subject.actorId).find(
    ({ effect }) =>
      effect.effectRef === subject.effectRef &&
      effect.areaId === subject.areaId,
  );
  const spent = spendAction(state.currentTurnResources, "magic");
  if (striker === undefined || Result.isFailure(spent)) {
    return invalidResult(
      state,
      "staleSubject",
      "Its caster can move it only with a Magic action, on a turn after the one the spell was cast on.",
    );
  }
  const hole = strikerRepositionMovementHole(striker);
  const [fill, ...otherFills] = input.fills;
  if (fill === undefined) return needsHolesResult(state, subject, [hole]);
  if (fill.kind !== "movableZoneRepositionMovement" || otherFills.length > 0) {
    return invalidResult(
      state,
      "invalidFill",
      "Moving it takes one movement fill.",
    );
  }
  const issue = repositionMovementFillIssue(fill, hole);
  return issue === null
    ? resolvedResult({ ...state, currentTurnResources: spent.success })
    : invalidResult(state, "invalidFill", issue);
}
