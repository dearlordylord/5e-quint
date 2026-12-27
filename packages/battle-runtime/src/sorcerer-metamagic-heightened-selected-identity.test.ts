// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3META-05-HEIGHTENED-SPELL-SAVE-PROFILES sorcerer_metamagic
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3MMETA-22-HEIGHTENED-SAVE-GATED-CONDITION-MULTITARGET-REPEAT-SAVE-SLICE sorcerer_metamagic
// UNIT-IDENTITY-REPLAY: L3META-05-HEIGHTENED-SPELL-SAVE-PROFILES sorcerer_metamagic doResolveHeightenedSaveGatedDamage doResolveHeightenedStagedCondition doResolveHeightenedGreaseEntrySave doResolveHeightenedGustOfWindEndTurnSave doResolveHeightenedSaveGatedConditionEndTurnSave
// UNIT-IDENTITY-REPLAY: L3MMETA-22-HEIGHTENED-SAVE-GATED-CONDITION-MULTITARGET-REPEAT-SAVE-SLICE sorcerer_metamagic doResolveHeightenedSaveGatedConditionEndTurnSave
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.metamagic-heightened-save-disadvantage
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.METAMAGIC_HEIGHTENED_SAVE_DISADVANTAGE
// RAW trace:
// - .references/srd-5.2.1/classes.md#Level 2: Metamagic:
//   selected Metamagic options spend Sorcery Points from the shared pool.
// - .references/srd-5.2.1/classes.md#Heightened Spell:
//   Heightened Spell costs 2 Sorcery Points and gives one target of the spell
//   Disadvantage on saves against the spell.
// - .references/srd-5.2.1/spells.md#Burning Hands:
//   Burning Hands is an action-cast Dexterity Saving Throw spell with half
//   damage on a successful save.
// - .references/srd-5.2.1/spells.md#Hideous Laughter:
//   Hideous Laughter applies failed-save conditions and repeats Wisdom Saving
//   Throws against the spell.
// - .references/srd-5.2.1/spells.md#Grease:
//   Grease creates a ground hazard with entry and end-turn Dexterity Saving
//   Throws against the spell.
// - .references/srd-5.2.1/spells.md#Gust of Wind:
//   Gust of Wind creates a Line with end-turn Strength Saving Throws against
//   the spell.
// - .references/srd-5.2.1/spells.md#Blindness/Deafness:
//   Blindness/Deafness repeats the selected condition's Saving Throw at the
//   end of each target's turns.
// - UBIQUITOUS_LANGUAGE.md: Magic Action, Spell Invocation, Saving Throw,
//   Disadvantage, Sorcery Points as a Pool, and Spend.

import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import {
  heightenedSorcererMetamagicBattle,
  projectBattleState,
  resolveHeightenedBurningHands,
  resolveHeightenedGreaseEntrySave,
  resolveHeightenedGustOfWindEndTurnSave,
  resolveHeightenedStagedCondition,
  resolveHeightenedSaveGatedConditionEndTurnSave,
} from "./sorcerer-metamagic-selected-identity.test-support.ts";

defineSelectedIdentityReplayWitness({
  describeLabel: "Sorcerer Metamagic Heightened Spell selected identity replay",
  taskId: "L3META-05-HEIGHTENED-SPELL-SAVE-PROFILES",
  initialProjection: projectBattleState(
    heightenedSorcererMetamagicBattle(),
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
            sorceryPointsRemaining: 2,
            targetHp: 1,
            targetActiveEffectCount: 0,
            lastResult: "heightenedSaveGatedDamage",
          },
          actionName: "doResolveHeightenedSaveGatedDamage",
          discover: () =>
            projectBattleState(
              resolveHeightenedBurningHands(
                heightenedSorcererMetamagicBattle(),
              ),
              "heightenedSaveGatedDamage",
            ),
        },
        {
          projectionAfter: {
            magicActionAvailable: false,
            bonusActionAvailable: true,
            sorceryPointsRemaining: 2,
            targetHp: 10,
            targetActiveEffectCount: 1,
            lastResult: "heightenedStagedCondition",
          },
          actionName: "doResolveHeightenedStagedCondition",
          discover: () =>
            projectBattleState(
              resolveHeightenedStagedCondition(
                heightenedSorcererMetamagicBattle(),
              ),
              "heightenedStagedCondition",
            ),
        },
        {
          projectionAfter: {
            magicActionAvailable: true,
            bonusActionAvailable: true,
            sorceryPointsRemaining: 2,
            targetHp: 10,
            targetActiveEffectCount: 0,
            lastResult: "heightenedGreaseEntrySave",
          },
          actionName: "doResolveHeightenedGreaseEntrySave",
          discover: () =>
            projectBattleState(
              resolveHeightenedGreaseEntrySave(
                heightenedSorcererMetamagicBattle(),
              ),
              "heightenedGreaseEntrySave",
            ),
        },
        {
          projectionAfter: {
            magicActionAvailable: true,
            bonusActionAvailable: true,
            sorceryPointsRemaining: 2,
            targetHp: 10,
            targetActiveEffectCount: 0,
            lastResult: "heightenedGustOfWindEndTurnSave",
          },
          actionName: "doResolveHeightenedGustOfWindEndTurnSave",
          discover: () =>
            projectBattleState(
              resolveHeightenedGustOfWindEndTurnSave(
                heightenedSorcererMetamagicBattle(),
              ),
              "heightenedGustOfWindEndTurnSave",
            ),
        },
        {
          projectionAfter: {
            magicActionAvailable: true,
            bonusActionAvailable: true,
            sorceryPointsRemaining: 2,
            targetHp: 10,
            targetActiveEffectCount: 0,
            lastResult: "heightenedSaveGatedConditionEndTurnSave",
          },
          actionName: "doResolveHeightenedSaveGatedConditionEndTurnSave",
          discover: () =>
            projectBattleState(
              resolveHeightenedSaveGatedConditionEndTurnSave(
                heightenedSorcererMetamagicBattle(),
              ),
              "heightenedSaveGatedConditionEndTurnSave",
            ),
        },
      ],
    },
  ],
});
