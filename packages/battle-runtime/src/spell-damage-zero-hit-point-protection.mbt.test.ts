// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-damage-zero-hit-point-protection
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
import { mbtSpecPath } from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { defineSelectedIdentityReplayAndQntReplay } from "./selected-identity-witness.test-support.ts";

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

defineSelectedIdentityReplayAndQntReplay({
  describeLabel: "Death Ward damage and occurrence agree with the Quint core",
  taskId: "GH-944",
  specFile: mbtSpecPath(
    import.meta.dirname,
    "spell-damage-zero-hit-point-protection.mbt.qnt",
  ),
  qntStepActions: [
    {
      stepAction: "replayAbsorbedDamage",
      observedAction: "doAbsorbedDamage",
    },
    {
      stepAction: "replayNonlethalDamage",
      observedAction: "doNonlethalDamage",
    },
    { stepAction: "replayExactZero", observedAction: "doExactZero" },
    { stepAction: "replayMassiveDamage", observedAction: "doMassiveDamage" },
    { stepAction: "replayKnockOut", observedAction: "doKnockOut" },
  ],
  quintStateFieldPrefix: "q",
  projectionSchema: {
    index: "int",
    hp: "int",
    tempHp: "int",
    wardConsumed: "bool",
    reducedToZero: "bool",
  },
  initialProjection: initial,
  units: [
    {
      unitId: "death_ward",
      procedures: [
        { actionName: "doAbsorbedDamage", discover: () => observeDamage(1, 2) },
        {
          actionName: "doNonlethalDamage",
          discover: () => observeDamage(2, 4),
        },
        { actionName: "doExactZero", discover: () => observeDamage(3, 5) },
        { actionName: "doMassiveDamage", discover: () => observeDamage(4, 25) },
        { actionName: "doKnockOut", discover: () => observeDamage(5, 5, true) },
      ],
    },
  ],
});
