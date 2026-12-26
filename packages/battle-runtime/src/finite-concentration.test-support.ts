import { elapsedTimeTicksFromTimeSpanDuration } from "@dnd/shared-algebras/elapsed-time-algebra";
import type { DurationValue } from "@dnd/surface/surface/types";
import { Result } from "effect";
import type {
  CombatantId,
  BattleObjectId,
  BattleProcedureExecutionRef,
} from "./identity.ts";
import type { BattleState } from "./battle-state-execution.ts";
import { allocateBattleEffectOccurrenceForCreature } from "./effect-execution-ref.ts";

/** A fixture states its own maximum; this does not call spell admission. */
export function finiteConcentrationForTest(
  combatantId: CombatantId,
  maximum: DurationValue,
) {
  return {
    kind: "concentration" as const,
    combatantId,
    durationTicks: Result.getOrThrow(
      elapsedTimeTicksFromTimeSpanDuration(maximum),
    ),
  };
}

/** An outlined object's clock is a real occurrence on its Faerie Fire caster. */
export function withOutlinedObjectForTest(
  state: BattleState,
  casterId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  objectId: BattleObjectId,
): BattleState {
  const caster = state.combatants.get(casterId);
  if (caster === undefined) throw new Error("Expected the outline's caster.");
  // SRD Faerie Fire: Concentration, up to 1 minute.
  const expiresAt = finiteConcentrationForTest(casterId, {
    unit: "minute",
    amount: 1,
  });
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: caster,
    effect: {
      kind: "spellConcentrationDuration",
      sourceProcedureRef,
      sourceCombatantId: casterId,
      expiresAt,
    },
  });
  return {
    ...state,
    combatants: new Map(state.combatants).set(casterId, {
      ...allocation.owner,
      activeEffects: [...allocation.owner.activeEffects, allocation.effect],
    }),
    objectOutlines: [
      ...state.objectOutlines,
      {
        kind: "saveGatedTargetProjectionObject",
        objectId,
        sourceCombatantId: casterId,
        sourceProcedureRef,
        concentrationEffectRef: allocation.effect.effectRef,
        expiresAt,
      },
    ],
  };
}
