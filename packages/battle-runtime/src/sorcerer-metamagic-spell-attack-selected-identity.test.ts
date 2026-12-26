// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3META-02-SORCERER-METAMAGIC-QUICKENED-SPELL-ATTACKS sorcerer_metamagic
// UNIT-IDENTITY-REPLAY: L3META-02-SORCERER-METAMAGIC-QUICKENED-SPELL-ATTACKS sorcerer_metamagic doResolveQuickenedSpellAttack
// RAW trace:
// - .references/srd-5.2.1/classes.md#Level 2: Metamagic:
//   selected Metamagic options spend Sorcery Points from the shared pool.
// - .references/srd-5.2.1/classes.md#Quickened Spell:
//   Quickened Spell costs 2 Sorcery Points and changes an action casting time
//   to a Bonus Action for that casting.
// - .references/srd-5.2.1/spells.md#Ray of Frost:
//   Ray of Frost is an action-cast ranged Spell Attack that deals Cold damage
//   on a hit and creates a Speed-reduction Spell Effect.
// - UBIQUITOUS_LANGUAGE.md: Magic Action, Bonus Action, Spell Invocation,
//   Spell Effect, Attack Roll, Pool, and Spend.

import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import {
  projectBattleState,
  resolveQuickenedRayOfFrost,
  sorcererMetamagicBattle,
} from "./sorcerer-metamagic-selected-identity.test-support.ts";

defineSelectedIdentityReplayWitness({
  describeLabel: "Sorcerer Metamagic spell-attack selected identity replay",
  taskId: "L3META-02-SORCERER-METAMAGIC-QUICKENED-SPELL-ATTACKS",
  initialProjection: projectBattleState(sorcererMetamagicBattle(), "init"),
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
            magicActionAvailable: true,
            bonusActionAvailable: false,
            sorceryPointsRemaining: 2,
            targetHp: 3,
            targetActiveEffectCount: 1,
            lastResult: "quickenedSpellAttack",
          },
          actionName: "doResolveQuickenedSpellAttack",
          discover: () =>
            projectBattleState(
              resolveQuickenedRayOfFrost(sorcererMetamagicBattle()),
              "quickenedSpellAttack",
            ),
        },
      ],
    },
  ],
});
