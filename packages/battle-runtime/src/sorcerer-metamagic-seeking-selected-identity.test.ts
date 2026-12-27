// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3MMETA-18-SEEKING-SPELL-ATTACK-REROLL-SLICE sorcerer_metamagic
// UNIT-IDENTITY-REPLAY: L3MMETA-18-SEEKING-SPELL-ATTACK-REROLL-SLICE sorcerer_metamagic doResolveSeekingSpellAttackReroll
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.metamagic-missed-spell-attack-reroll
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.METAMAGIC_SEEKING_SPELL_ATTACK_REROLL
// RAW trace:
// - .references/srd-5.2.1/classes.md#Level 2: Metamagic:
//   selected Metamagic options spend Sorcery Points from the shared pool.
// - .references/srd-5.2.1/classes.md#Seeking Spell:
//   after a missed spell attack, spend 1 Sorcery Point to reroll the d20 and
//   use the new roll, even when another different Metamagic option was used.
// - .references/srd-5.2.1/spells.md#Ray of Frost:
//   Ray of Frost is an action-cast ranged Spell Attack cantrip.
// - UBIQUITOUS_LANGUAGE.md: Magic Action, Spell Invocation, Attack Roll,
//   Damage Roll, Sorcery Points as a Pool, and Spend.

import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import {
  projectBattleState,
  resolveSeekingRayOfFrost,
  seekingSorcererMetamagicBattle,
} from "./sorcerer-metamagic-selected-identity.test-support.ts";

defineSelectedIdentityReplayWitness({
  describeLabel: "Sorcerer Metamagic Seeking Spell selected identity replay",
  taskId: "L3MMETA-18-SEEKING-SPELL-ATTACK-REROLL-SLICE",
  initialProjection: projectBattleState(
    seekingSorcererMetamagicBattle(),
    "init",
  ),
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
            targetHp: 3,
            targetActiveEffectCount: 1,
            lastResult: "seekingSpellAttackReroll",
          },
          actionName: "doResolveSeekingSpellAttackReroll",
          discover: () =>
            projectBattleState(
              resolveSeekingRayOfFrost(seekingSorcererMetamagicBattle()),
              "seekingSpellAttackReroll",
            ),
        },
      ],
    },
  ],
});
