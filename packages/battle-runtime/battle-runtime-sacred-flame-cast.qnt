// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: bridge-owner BATTLE.PROTOCOL.HOLE_FRONTIER_ORDERING

module battleRuntimeSacredFlameCast {
  import battleRuntimeModel.* from "./battle-runtime-model"
  import battleRuntimeFighterRageFacts.* from "./battle-runtime-fighter-rage-facts"
  import battleRuntimeHitPoints.* from "./battle-runtime-hit-points"
  import battleRuntimeSpellCastResources.* from "./battle-runtime-spell-cast-resources"
  import savingThrowModifierCollectorCore as Saves from "../shared-algebras/proofs/rule-core/saving-throw-modifier-collector-core"
  import coverDefenseCore as Cover from "../shared-algebras/proofs/rule-core/cover-defense-core"
  import unitFeatureD20TestNaturalOneRerollCore as D20 from "../shared-algebras/proofs/rule-core/unit-feature-d20-test-natural-one-reroll-core"

  type SacredFlameSaveChoice =
    | NoSacredFlameSaveRoll
    | SacredFlameVoluntaryFailure
    | SacredFlameRolledSave({ naturalD20: int, nonCoverModifier: int })

  type SacredFlameDamageEvidence =
    | NoSacredFlameDamageRoll
    | SacredFlameDamageRoll(List[int])

  type SacredFlameTarget = { distanceFeet: int, visible: bool, cover: Cover::CoverDegree }

  type SacredFlameTargetChoice =
    | NoSacredFlameTargetChosen
    | SacredFlameTargetChosen(SacredFlameTarget)

  type SacredFlameCast = {
    hasSpellAccess: bool,
    canProvideVerbalAndSomaticComponents: bool,
    target: SacredFlameTargetChoice,
    characterLevel: int,
    saveDc: int,
    save: SacredFlameSaveChoice,
    damage: SacredFlameDamageEvidence,
  }

  type SacredFlameSaveOutcome =
    | SacredFlameSaveUnresolved
    | SacredFlameSaveInvalid
    | SacredFlameSaveFailed
    | SacredFlameSaveSucceeded

  pure def sacredFlameSaveOutcome(
    target: Combatant,
    cover: Cover::CoverDegree,
    saveDc: int,
    save: SacredFlameSaveChoice,
  ): SacredFlameSaveOutcome = {
    // SRD spells.md:4696 and rules-glossary.md:1513 fix the saving throw
    // ability, cover exception, and automatic failure while Unconscious.
    val requirement = Saves::savingThrowRequirement({
      ability: Saves::DexteritySave,
      dodgeBenefit: false,
      restrained: false,
      failsStrengthAndDexteritySaves: combatantVitals(target).unconscious,
      succeedsAutomatically: false,
      otherAdvantageSources: 0,
      otherDisadvantageSources: 0,
      bonuses: [Cover::coverSavingThrowBonus(Cover::DexteritySave, true, cover)],
    })
    match requirement {
      | AutomaticallyFailedSave => SacredFlameSaveFailed
      | AutomaticallySucceededSave => SacredFlameSaveSucceeded
      | RolledSave(roll) =>
          match save {
            | NoSacredFlameSaveRoll => SacredFlameSaveUnresolved
            | SacredFlameVoluntaryFailure => SacredFlameSaveFailed
            | SacredFlameRolledSave(choice) =>
                if (not(D20::legalD20(choice.naturalD20))) SacredFlameSaveInvalid
                else if (choice.naturalD20 + choice.nonCoverModifier + roll.bonus >= saveDc) SacredFlameSaveSucceeded
                else SacredFlameSaveFailed
          }
    }
  }

  // SRD spells.md:4698 and character-creation.md:935 scale by total character level.
  pure def sacredFlameDamageDice(characterLevel: int): int =
    if (characterLevel >= 17) 4
    else if (characterLevel >= 11) 3
    else if (characterLevel >= 5) 2
    else 1

  type SacredFlameCastProgress =
    | SacredFlameCastUnavailable
    | SacredFlameNeedsTarget
    | SacredFlameNeedsSave
    | SacredFlameNeedsDamage
    | SacredFlameTargetSaved
    | SacredFlameDamageReady(int)

  // The focused BattleState resolves the Fighter's cast at the Goblin.
  // Spell Access, V/S availability, and geometry are table facts supplied
  // by the caller. SRD spells.md:191–203,228,4692–4696 sets these requirements.
  pure def sacredFlameCastProgress(state: BattleState, cast: SacredFlameCast): SacredFlameCastProgress =
    if (not(all {
      cast.hasSpellAccess,
      cast.canProvideVerbalAndSomaticComponents,
      cast.characterLevel >= 1,
      canSpendFighterSpellActionCost(state, SpellMagicAction),
      not(fighterHasRage(state)),
    })) SacredFlameCastUnavailable
    else
      match cast.target {
        | NoSacredFlameTargetChosen =>
            if (cast.save == NoSacredFlameSaveRoll and cast.damage == NoSacredFlameDamageRoll) SacredFlameNeedsTarget
            else SacredFlameCastUnavailable
        | SacredFlameTargetChosen(target) =>
            if (not(all {
              target.visible,
              target.distanceFeet >= 0,
              target.distanceFeet <= 60,
              Cover::coverAllowsDirectTargeting(target.cover),
            })) SacredFlameCastUnavailable
            else sacredFlameProgressAfterTarget(state.goblin, target.cover, cast)
      }

  pure def sacredFlameProgressAfterTarget(
    target: Combatant,
    cover: Cover::CoverDegree,
    cast: SacredFlameCast,
  ): SacredFlameCastProgress =
    match sacredFlameSaveOutcome(target, cover, cast.saveDc, cast.save) {
      | SacredFlameSaveUnresolved =>
          if (cast.damage == NoSacredFlameDamageRoll) SacredFlameNeedsSave
          else SacredFlameCastUnavailable
      | SacredFlameSaveInvalid => SacredFlameCastUnavailable
      | SacredFlameSaveSucceeded =>
          if (cast.damage == NoSacredFlameDamageRoll) SacredFlameTargetSaved
          else SacredFlameCastUnavailable
      | SacredFlameSaveFailed =>
          match cast.damage {
            | NoSacredFlameDamageRoll => SacredFlameNeedsDamage
            | SacredFlameDamageRoll(faces) =>
                if (faces.length() == sacredFlameDamageDice(cast.characterLevel) and faces.foldl(true, (legal, face) => legal and face >= 1 and face <= 8))
                  SacredFlameDamageReady(faces.foldl(0, (sum, face) => sum + face))
                else SacredFlameCastUnavailable
          }
    }
}
