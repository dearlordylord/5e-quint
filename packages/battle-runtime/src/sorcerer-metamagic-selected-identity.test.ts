// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3META-01-SORCERER-METAMAGIC-QUICKENED-SAVE-DAMAGE sorcerer_metamagic
// UNIT-IDENTITY-REPLAY: L3META-01-SORCERER-METAMAGIC-QUICKENED-SAVE-DAMAGE sorcerer_metamagic doResolveQuickenedSaveGatedDamage
// RAW trace:
// - .references/srd-5.2.1/classes.md#Level 2: Metamagic:
//   selected Metamagic options spend Sorcery Points from the shared pool.
// - .references/srd-5.2.1/classes.md#Quickened Spell:
//   Quickened Spell costs 2 Sorcery Points and changes an action casting time
//   to a Bonus Action for that casting.
// - .references/srd-5.2.1/spells.md#Burning Hands:
//   Burning Hands is an action-cast Dexterity Saving Throw damage spell.
// - UBIQUITOUS_LANGUAGE.md: Magic Action, Bonus Action, Spell Invocation,
//   Saving Throw, Sorcery Points as a Pool, and Spend.

import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import {
  projectBattleState,
  resolveQuickenedBurningHands,
  sorcererMetamagicBattle,
} from "./sorcerer-metamagic-selected-identity.test-support.ts";

defineSelectedIdentityReplayWitness({
  describeLabel: "Sorcerer Metamagic selected identity replay",
  taskId: "L3META-01-SORCERER-METAMAGIC-QUICKENED-SAVE-DAMAGE",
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
            targetHp: 1,
            targetActiveEffectCount: 0,
            lastResult: "quickenedSaveGatedDamage",
          },
          actionName: "doResolveQuickenedSaveGatedDamage",
          discover: () =>
            projectBattleState(
              resolveQuickenedBurningHands(sorcererMetamagicBattle()),
              "quickenedSaveGatedDamage",
            ),
        },
      ],
    },
  ],
});
