// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-damage-zero-hit-point-protection
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.DAMAGE_ZERO_HP_PROTECTION
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay GH-944 death_ward
// UNIT-IDENTITY-REPLAY: GH-944 death_ward doAbsorbedDamage doNonlethalDamage doExactZero doMassiveDamage doKnockOut

import { battleId, combatantId } from "./index.ts";
import {
  characterSeed,
  startBattleRight,
} from "./battle-runtime.test-support.ts";
import { prepareBattleHitPointDamage } from "./battle-reducer/damage-apply.ts";
import {
  castDeathWard,
  damageProtections,
  deathWardClericSeed,
} from "./death-ward.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";

const targetId = combatantId("ward-parity-target");
const initial = {
  index: 0,
  hp: 3,
  tempHp: 2,
  wardConsumed: false,
  reducedToZero: false,
};

function observeDamage(index: number, damageAmount: number, knockOut = false) {
  const state = startBattleRight({
    battleId: battleId("death-ward-quint-parity"),
    combatants: [
      deathWardClericSeed({
        combatantId: targetId,
        initiative: 20,
        currentHp: initial.hp,
        maxHp: 20,
        tempHp: initial.tempHp,
      }),
      characterSeed({ initiative: 10 }),
    ],
  });
  const warded = castDeathWard(state, targetId, targetId).state;
  const prepared = prepareBattleHitPointDamage({
    state: warded,
    target: requireCombatant(warded, targetId),
    damageAmount,
    damageTypes: ["slashing"],
    deathFailuresAtZeroHp: 1,
    damageDisposition: knockOut
      ? { kind: "knockOut" }
      : { kind: "ordinaryDamage" },
    saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
  });
  const target = requireCombatant(prepared.state, targetId);
  return {
    index,
    hp: Number(target.hp),
    tempHp: Number(target.tempHp),
    wardConsumed: damageProtections(prepared.state, targetId).length === 0,
    reducedToZero: prepared.targetReducedToZeroHitPoints,
  };
}

defineSelectedIdentityReplayWitness({
  describeLabel: "Death Ward damage and occurrence agree with the Quint core",
  taskId: "GH-944",
  initialProjection: initial,
  expectedInitialProjection: {
    index: 0,
    hp: 3,
    tempHp: 2,
    wardConsumed: false,
    reducedToZero: false,
  },
  units: [
    {
      unitId: "death_ward",
      procedures: [
        {
          projectionAfter: {
            index: 1,
            hp: 3,
            tempHp: 0,
            wardConsumed: false,
            reducedToZero: false,
          },
          actionName: "doAbsorbedDamage",
          discover: () => observeDamage(1, 2),
        },
        {
          projectionAfter: {
            index: 2,
            hp: 1,
            tempHp: 0,
            wardConsumed: false,
            reducedToZero: false,
          },
          actionName: "doNonlethalDamage",
          discover: () => observeDamage(2, 4),
        },
        {
          projectionAfter: {
            index: 3,
            hp: 1,
            tempHp: 0,
            wardConsumed: true,
            reducedToZero: false,
          },
          actionName: "doExactZero",
          discover: () => observeDamage(3, 5),
        },
        {
          projectionAfter: {
            index: 4,
            hp: 1,
            tempHp: 0,
            wardConsumed: true,
            reducedToZero: false,
          },
          actionName: "doMassiveDamage",
          discover: () => observeDamage(4, 25),
        },
        {
          projectionAfter: {
            index: 5,
            hp: 1,
            tempHp: 0,
            wardConsumed: false,
            reducedToZero: false,
          },
          actionName: "doKnockOut",
          discover: () => observeDamage(5, 5, true),
        },
      ],
    },
  ],
});
