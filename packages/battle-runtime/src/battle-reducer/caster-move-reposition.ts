// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-caster-move-reposition-save-damage
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CASTER_MOVE_REPOSITION_SAVE_DAMAGE
//
// Moving a pack a spell put in a space along with its caster.
// RAW: .references/srd-5.2.1/spells.md, "Conjure Animals": "when you move on
// your turn, you can also move the pack up to 30 feet to an unoccupied space
// you can see." It takes no action. The distance is one turn's, however many
// parts the caster moves it in, and the caster must have spent movement this
// turn (ASSUMPTIONS A150). The table owns positions: it reports how far the
// pack moved, the caster's view of the space it ends in, and which creatures it
// came near.
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { movementFeet, type MovementFeet } from "@dnd/shared/types";

import type {
  BattleActDiscoveryCandidate,
  BattleMovableZoneRepositionMovementHole,
  BattleResolutionInputForSubject,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import { casterSeesPoint } from "./caster-sight.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import {
  boundPersistentAreaSaveDamageEffect,
  type BoundPersistentAreaSaveDamageEffect,
} from "./persistent-area-save-damage-binding.ts";
import {
  repositionMovementFillIssue,
  type MovableZoneRepositionFill,
} from "./reposition-movement-fill.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";
import { stateAfterCasterMovesPersistentArea } from "./spells-active-effects.ts";

/** The command that moves an area its caster controls. */
type MovableZoneRepositionSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "movableZoneReposition";
  }
>;

/** A pack its caster moves, with the facts of the casting that put it there. */
type CasterMovedPack = Extract<
  BoundPersistentAreaSaveDamageEffect,
  { readonly kind: "casterMoveReposition" }
>;

function remainingMoveFeet({ effect, facts }: CasterMovedPack): MovementFeet {
  return movementFeet(
    Number(facts.lifecycle.maxMoveFeet) - Number(effect.movedFeetThisTurn),
  );
}

// The packs the creature can move now: its own, on its turn, once it has spent
// some movement (standing up counts, ASSUMPTIONS.md A150) and while the pack has
// some of the turn's distance left.
function movablePacks(
  state: BattleState,
  actorId: CombatantId,
): readonly CasterMovedPack[] {
  const actor = state.combatants.get(actorId);
  if (
    actor === undefined ||
    actorId !== currentActorId(state) ||
    Number(actor.movementSpentFeet) === 0
  ) {
    return [];
  }
  return actor.activeEffects.flatMap((effect) => {
    if (effect.kind !== "persistentAreaSaveDamage") return [];
    const bound = boundPersistentAreaSaveDamageEffect(actor, effect);
    return bound?.kind === "casterMoveReposition" &&
      Number(remainingMoveFeet(bound)) > 0
      ? [bound]
      : [];
  });
}

function packRepositionMovementHole(
  pack: CasterMovedPack,
): BattleMovableZoneRepositionMovementHole {
  const { effect } = pack;
  const key = `battle:caster-move-reposition-movement:${effect.effectRef}:${Number(effect.movedFeetThisTurn)}`;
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
      maxMoveFeet: remainingMoveFeet(pack),
      destination: "unoccupiedSpaceCasterSees",
    },
    requiresTableSpatialFact: true,
  };
}

/** The moves the creature can make with a pack it conjured. */
export function casterMovedPackRepositionActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return movablePacks(state, actorId).map((pack) => ({
    subject: {
      tag: "runtimeCommand" as const,
      actorId,
      command: "movableZoneReposition" as const,
      areaId: pack.effect.areaId,
      effectRef: pack.effect.effectRef,
    },
    initialHoles: [packRepositionMovementHole(pack)],
  }));
}

// Why the pack can't make this move, or null.
function packMoveIssue(
  input: BattleResolutionInputForSubject<MovableZoneRepositionSubject>,
  fill: MovableZoneRepositionFill,
  hole: BattleMovableZoneRepositionMovementHole,
): string | null {
  const issue = repositionMovementFillIssue(fill, hole);
  if (issue !== null) return issue;
  const { casterSightFacts } = fill.value;
  return casterSightFacts !== undefined &&
    casterSeesPoint({
      state: input.state,
      casterId: input.subject.actorId,
      battleObserverSenses: input.battleObserverSenses,
      sightFacts: casterSightFacts,
    })
    ? null
    : "The caster must see the unoccupied space the pack moves to.";
}

/** Moves a pack its caster conjured, as the caster moves on their turn. */
export function resolveCasterMovedPackReposition(
  input: BattleResolutionInputForSubject<MovableZoneRepositionSubject>,
): BattleResolutionResult {
  const { state, subject } = input;
  const pack = movablePacks(state, subject.actorId).find(
    ({ effect }) =>
      effect.effectRef === subject.effectRef &&
      effect.areaId === subject.areaId,
  );
  if (pack === undefined) {
    return invalidResult(
      state,
      "staleSubject",
      "The pack can move only on its caster's turn, once the caster has moved, and only so far each turn.",
    );
  }
  const hole = packRepositionMovementHole(pack);
  const [fill, ...otherFills] = input.fills;
  if (fill === undefined) return needsHolesResult(state, subject, [hole]);
  if (fill.kind !== "movableZoneRepositionMovement" || otherFills.length > 0) {
    return invalidResult(
      state,
      "invalidFill",
      "Moving the pack takes one movement fill.",
    );
  }
  const issue = packMoveIssue(input, fill, hole);
  return issue === null
    ? resolvedResult(
        stateAfterCasterMovesPersistentArea(
          state,
          pack.effect,
          fill.value.moveFeet,
        ),
      )
    : invalidResult(state, "invalidFill", issue);
}
