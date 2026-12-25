// UNIT-IDENTITY-EVIDENCE: selected-identity-replay weapon-mastery-vex mastery_vex
// UNIT-IDENTITY-REPLAY: weapon-mastery-vex mastery_vex doResolveVexMasteryAgainstMarkedCreature
// UNIT-IDENTITY-QNT-REPLAY: weapon-mastery-vex mastery_vex doResolveVexMasteryAgainstMarkedCreature
import { expect } from "vitest";
import {
  type BattleProcedureExecutionRef,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import {
  admittedWeaponMasteryUnitRef,
  attackRollFill,
  attackTargetFill,
  battleId,
  characterSeed,
  damageRollFillWithGroups,
  endTurn,
  fighterAttackSubject,
  fighterId,
  goblinId,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  skeletonId,
  startBattleSessionRight,
  statBlockCreatureInit,
  testVexShortswordAttack,
  unitLibrary,
  vexShortswordMasteries,
} from "./battle-runtime.test-support.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import { ATTACK_ACTION_ATTACK_COUNT_SCALING_SUPPORT_PROFILE } from "./unit-feature-support.ts";

defineSelectedIdentityReplayWitness({
  describeLabel: "Vex Shortsword selected identity",
  taskId: "weapon-mastery-vex",
  initialProjection: {
    damageDealt: 0,
    markedAfterHit: false,
    otherTargetAdvantage: false,
    markedAfterOtherRoll: false,
    markedTargetAdvantage: false,
    markedAfterMatchingMiss: false,
  },
  expectedInitialProjection: {
    damageDealt: 0,
    markedAfterHit: false,
    otherTargetAdvantage: false,
    markedAfterOtherRoll: false,
    markedTargetAdvantage: false,
    markedAfterMatchingMiss: false,
  },
  units: [
    {
      unitId: "mastery_vex",
      procedures: [
        {
          projectionAfter: {
            damageDealt: 4,
            markedAfterHit: true,
            otherTargetAdvantage: false,
            markedAfterOtherRoll: true,
            markedTargetAdvantage: true,
            markedAfterMatchingMiss: false,
          },
          actionName: "doResolveVexMasteryAgainstMarkedCreature",
          discover: resolveVexMasteryAgainstMarkedCreature,
        },
      ],
    },
  ],
});

function shortswordRoll(state: BattleState, targetId: CombatantId) {
  const subject = fighterAttackSubject(state, "Shortsword");
  const targetHole = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "targetChoice",
  );
  const target = attackTargetFill(targetHole, fighterId, targetId);
  const roll = requireHole(
    resolveBattleSubject({ state, subject, fills: [target] }),
    "attackRoll",
  );
  return { subject, target, roll };
}

function markedByFighter(
  state: BattleState,
  targetId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
): boolean {
  return (
    state.combatants
      .get(fighterId)
      ?.activeEffects.some(
        (effect) =>
          effect.kind === "vexNextAttackRoll" &&
          effect.sourceCombatantId === fighterId &&
          effect.sourceProcedureRef === sourceProcedureRef &&
          effect.targetId === targetId,
      ) ?? false
  );
}

function resolveVexMasteryAgainstMarkedCreature() {
  const vex = admittedWeaponMasteryUnitRef("mastery_vex");
  const { state, context } = startBattleSessionRight({
    battleId: battleId("vex-shortsword-deterministic-replay"),
    combatants: [
      characterSeed({
        initiative: 20,
        characterUnitRefs: [
          vex,
          {
            unit: unitLibrary.requireUnit("fighter_extra_attack"),
            supportProfiles: [
              {
                kind: ATTACK_ACTION_ATTACK_COUNT_SCALING_SUPPORT_PROFILE,
                additionalAttacks: 1,
              },
            ],
          },
        ],
        weaponMasteries: vexShortswordMasteries,
        attack: testVexShortswordAttack(),
      }),
      statBlockCreatureInit({ initiative: 10 }),
      statBlockCreatureInit({
        combatantId: skeletonId,
        statBlockName: "Second Target",
        initiative: 9,
      }),
    ],
  });
  const procedureRef = context.characters
    .get(fighterId)
    ?.unitProcedureOwnership.find(
      ({ unitId }) => unitId === vex.unit.id,
    )?.procedureRef;
  if (procedureRef === undefined) {
    throw new Error("Expected selected Vex mastery procedure.");
  }

  const initial = shortswordRoll(state, goblinId);
  const hitRoll = attackRollFill(initial.roll, { total: 15, naturalD20: 10 });
  const hitFills = [initial.target, hitRoll];
  const damage = requireHole(
    resolveBattleSubject({ state, subject: initial.subject, fills: hitFills }),
    "rolledDice",
  );
  const hit = requireResolved(
    resolveBattleSubject({
      state,
      subject: initial.subject,
      fills: [...hitFills, damageRollFillWithGroups(damage, [[1]])],
    }),
  ).state;
  const beforeHp = state.combatants.get(goblinId)?.hp;
  const afterHp = hit.combatants.get(goblinId)?.hp;
  if (beforeHp === undefined || afterHp === undefined) {
    throw new Error("Expected both Vex damage snapshots to retain the target.");
  }

  const other = shortswordRoll(hit, skeletonId);
  const afterOtherRoll = requireResolved(
    resolveBattleSubject({
      state: hit,
      subject: other.subject,
      fills: [
        other.target,
        attackRollFill(other.roll, { total: 7, naturalD20: 2 }),
      ],
    }),
  ).state;
  const goblinTurn = requireResolved(
    endTurn({ state: afterOtherRoll, actorId: fighterId }),
  ).state;
  const skeletonTurn = requireResolved(
    endTurn({ state: goblinTurn, actorId: goblinId }),
  ).state;
  const nextFighterTurn = requireResolved(
    endTurn({ state: skeletonTurn, actorId: skeletonId }),
  ).state;

  const matching = shortswordRoll(nextFighterTurn, goblinId);
  const afterMatchingMiss = requireResolved(
    resolveBattleSubject({
      state: nextFighterTurn,
      subject: matching.subject,
      fills: [
        matching.target,
        attackRollFill(matching.roll, {
          total: 7,
          naturalD20: 2,
          rollMode: "advantage",
          rolledD20s: { first: 1, second: 2 },
        }),
      ],
    }),
  ).state;
  expect(afterMatchingMiss.combatants.get(goblinId)?.hp).toBe(afterHp);
  return {
    damageDealt: beforeHp - afterHp,
    markedAfterHit: markedByFighter(hit, goblinId, procedureRef),
    otherTargetAdvantage: other.roll.rollMode === "advantage",
    markedAfterOtherRoll: markedByFighter(
      afterOtherRoll,
      goblinId,
      procedureRef,
    ),
    markedTargetAdvantage: matching.roll.rollMode === "advantage",
    markedAfterMatchingMiss: markedByFighter(
      afterMatchingMiss,
      goblinId,
      procedureRef,
    ),
  };
}
