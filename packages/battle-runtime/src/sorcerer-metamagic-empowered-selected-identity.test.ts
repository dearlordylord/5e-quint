// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3MMETA-19-EMPOWERED-SPELL-DAMAGE-REROLL-SLICE sorcerer_metamagic
// UNIT-IDENTITY-REPLAY: L3MMETA-19-EMPOWERED-SPELL-DAMAGE-REROLL-SLICE sorcerer_metamagic doResolveEmpoweredSpellDamageReroll
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.metamagic-damage-dice-reroll
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.METAMAGIC_EMPOWERED_DAMAGE_DICE_REROLL
// RAW trace:
// - .references/srd-5.2.1/classes.md#Level 2: Metamagic:
//   selected Metamagic options spend Sorcery Points from the shared pool.
// - .references/srd-5.2.1/classes.md#Empowered Spell:
//   when rolling spell damage, spend 1 Sorcery Point to reroll damage dice up
//   to the Charisma modifier minimum-one limit, use the new rolls, and combine
//   with a different Metamagic option.
// - .references/srd-5.2.1/spells.md#Ray of Frost:
//   Ray of Frost is an action-cast ranged Spell Attack cantrip that deals
//   2d8 Cold damage at level 5.
// - UBIQUITOUS_LANGUAGE.md: Magic Action, Spell Invocation, Damage Roll,
//   Sorcery Points as a Pool, and Spend.

import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import {
  empoweredSorcererMetamagicBattle,
  projectBattleState,
  resolveEmpoweredRayOfFrost,
} from "./sorcerer-metamagic-selected-identity.test-support.ts";

defineSelectedIdentityReplayWitness({
  describeLabel: "Sorcerer Metamagic Empowered Spell selected identity replay",
  taskId: "L3MMETA-19-EMPOWERED-SPELL-DAMAGE-REROLL-SLICE",
  initialProjection: projectEmpoweredRayOfFrostInitialState(),
  expectedInitialProjection: {
    magicActionAvailable: true,
    bonusActionAvailable: true,
    sorceryPointsRemaining: 4,
    targetHp: 10,
    targetActiveEffectCount: 0,
    lastResult: "init",
  },
  units: [
    {
      unitId: "sorcerer_metamagic",
      procedures: [
        {
          projectionAfter: {
            magicActionAvailable: false,
            bonusActionAvailable: true,
            sorceryPointsRemaining: 3,
            targetHp: 1,
            targetActiveEffectCount: 1,
            lastResult: "empoweredSpellDamageReroll",
          },
          actionName: "doResolveEmpoweredSpellDamageReroll",
          discover: projectEmpoweredRayOfFrostResolvedState,
        },
      ],
    },
  ],
});

function projectEmpoweredRayOfFrostInitialState() {
  return projectBattleState(empoweredSorcererMetamagicBattle(), "init");
}

function projectEmpoweredRayOfFrostResolvedState() {
  return projectBattleState(
    resolveEmpoweredRayOfFrost(empoweredSorcererMetamagicBattle()),
    "empoweredSpellDamageReroll",
  );
}
