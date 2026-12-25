// Setups for later damage that the Resistance die lowers: a move through
// Spike Growth's thorns, and a Guardian of Faith.
import type { BattleFill, BattleState } from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import { testMovementPath } from "./battle-runtime.test-support.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import { POINT_IN_PLAIN_VIEW } from "./call-lightning.test-support.ts";
import { battleAreaId } from "./identity.ts";
import type { CombatantId } from "./identity.ts";
import { spikeGrowthAreaId } from "./unit-profile-admission-catalog.test-support.ts";
import {
  movementFill,
  requireCombatant,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  movementFeet,
  requireHole,
  resolveBattleSubject,
  spellAct,
} from "./unit-profile-admission.test-support.ts";

const guardianOfFaithUnitId = "guardian_of_faith";

/**
 * The answer to the move's movement question: the path goes `feet` through
 * the Spike Growth that the caster keeps.
 */
export function spikeGrowthMoveFill(input: {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly casterId: CombatantId;
  readonly feet: number;
}): BattleFill {
  const hazard = requireCombatant(
    input.state,
    input.casterId,
  ).activeEffects.find(
    (effect) => effect.kind === "areaMovementDistanceDamage",
  );
  if (hazard === undefined) throw new Error("Expected Spike Growth.");
  return movementFill(
    requireResultHole(
      resolveBattleSubject({
        state: input.state,
        subject: input.subject,
        fills: [],
      }),
      "movement",
    ),
    {
      path: testMovementPath({
        distanceFeet: input.feet,
        difficultTerrain: "areaDifficultTerrain",
      }),
      provokedOpportunityAttacks: [],
      areaDifficultTerrain: {
        kind: "areaDifficultTerrain",
        sources: [
          {
            kind: "areaMovementDistanceDamage",
            effectRef: hazard.effectRef,
            sourceCombatantId: input.casterId,
            sourceProcedureRef: hazard.sourceProcedureRef,
            areaId: spikeGrowthAreaId,
            damageDistanceFeet: movementFeet(input.feet),
          },
        ],
      },
    },
  );
}

/** The caster puts a Guardian of Faith in a space it sees. */
export function guardianOfFaithCast(session: BattleRuntimeSession) {
  const act = spellAct({
    session,
    spellId: guardianOfFaithUnitId,
    slotLevel: 4,
  });
  const { holeId } = requireHole(act.initialHoles, "spellAreaChoice");
  return resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [
      {
        kind: "spellAreaChoice",
        holeId,
        value: {
          kind: "unoccupiedSpaceOriginEmanationArea",
          areaId: battleAreaId("resistance-die-guardian-of-faith-area"),
          casterSightFacts: POINT_IN_PLAIN_VIEW,
        },
      },
    ],
  });
}

/** An enemy's save as it starts its turn by the caster's guardian. */
export function guardianOfFaithTurnStartSave(
  state: BattleState,
  actorId: CombatantId,
  casterId: CombatantId,
) {
  const guardian = requireCombatant(state, casterId).activeEffects.find(
    (effect) =>
      effect.kind === "persistentAreaSaveDamage" &&
      effect.lifecycle === "spatialManifestation",
  );
  if (guardian?.kind !== "persistentAreaSaveDamage") {
    throw new Error("Expected the guardian.");
  }
  return {
    tag: "runtimeCommand",
    actorId,
    command: "persistentAreaSaveDamageSave",
    areaMembershipTrigger: {
      kind: "enemyTurnStartInArea",
      areaId: guardian.areaId,
      effectRef: guardian.effectRef,
    },
  } as const satisfies BattleSubject;
}
