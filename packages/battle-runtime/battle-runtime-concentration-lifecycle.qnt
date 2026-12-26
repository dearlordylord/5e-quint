// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.PROTOCOL.CONCENTRATION_BREAK_TEARDOWN
//
// Three creatures and the spells that they concentrate on. A creature
// concentrates on one spell at most, and that spell alone says whom it affects.
// So when Concentration ends, every effect of the spell is gone, and the spells
// of the others stay as they are.
//
// RAW anchors, in .references/srd-5.2.1:
// - rules-glossary.md:453: the effect ends when its creator loses
//   Concentration. The creator can end it at any time, without an action.
// - rules-glossary.md:455: Concentration ends the moment that the creature
//   starts to cast another spell that requires it.
// - rules-glossary.md:457: damage calls for a Constitution save, and
//   concentrationSavingThrowDc gives its DC.
// - rules-glossary.md:459, 929: Concentration ends with the Incapacitated
//   condition and with death.
// - rules-glossary.md:1127, 1507: a Paralyzed creature and an Unconscious one
//   are Incapacitated.
// - spells.md:810: Bless adds 1d4 to the saves of up to three creatures.
// - spells.md:4926: Shield of Faith adds 2 to the AC of one creature.
// - spells.md:3216: Hold Person paralyzes a creature that fails its save. It
//   repeats the save at the end of its turns, and a success ends the spell on it.
// - spells.md:254: two castings of the same spell don't add up.
//
// Damage and Death Saving Throws come from their own cores.
//
// Not stated by the SRD: whether a caster still concentrates on a spell that
// affects no living creature, because the target resisted it, shook it off or
// died. concentrationOf says so and decides nothing.
module battleRuntimeConcentrationLifecycle {
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"
  import zeroHitPointLifecycle.* from "../shared-algebras/proofs/rule-core/zero-hit-point-lifecycle"

  type Creature =
    | FirstCaster
    | SecondCaster
    | Blaster

  type ConcentrationSpell =
    | Bless
    | ShieldOfFaith
    | HoldPerson

  type Concentration =
    | NoConcentration
    | ConcentratesOn({ spell: ConcentrationSpell, affected: Set[Creature] })

  type CreatureState = {
    vitals: CreatureVitals,
    deathSavingThrows: DeathSavingThrowLifecycle,
    concentration: Concentration,
  }

  type ConcentrationBattle = {
    first: CreatureState,
    second: CreatureState,
    blaster: CreatureState,
  }

  type SpellOnCreature = { caster: Creature, spell: ConcentrationSpell }

  type IsConcentrating =
    | Concentrates
    | DoesNotConcentrate
    | NotStatedBySrd

  pure val creatures: Set[Creature] = Set(FirstCaster, SecondCaster, Blaster)
  pure val shieldOfFaithBonus: int = 2

  pure def standingCreature(hitPoints: int, hitPointMaximum: int): CreatureState = {
    vitals: {
      kind: PlayerCharacter,
      hitPoints: hitPoints,
      hitPointMaximum: hitPointMaximum,
      temporaryHitPoints: 0,
      dead: false,
      unconscious: false,
    },
    deathSavingThrows: resetDeathSavingThrowLifecycle,
    concentration: NoConcentration,
  }

  pure def stateOf(battle: ConcentrationBattle, creature: Creature): CreatureState =
    match creature {
      | FirstCaster => battle.first
      | SecondCaster => battle.second
      | Blaster => battle.blaster
    }

  pure def withState(
    battle: ConcentrationBattle,
    creature: Creature,
    state: CreatureState,
  ): ConcentrationBattle =
    match creature {
      | FirstCaster => { ...battle, first: state }
      | SecondCaster => { ...battle, second: state }
      | Blaster => { ...battle, blaster: state }
    }

  pure def isDead(battle: ConcentrationBattle, creature: Creature): bool =
    stateOf(battle, creature).vitals.dead

  pure def spellsOn(battle: ConcentrationBattle, creature: Creature): Set[SpellOnCreature] =
    creatures
      .filter(caster => match stateOf(battle, caster).concentration {
        | NoConcentration => false
        | ConcentratesOn(held) => held.affected.contains(creature)
      })
      .map(caster => {
        caster: caster,
        spell: match stateOf(battle, caster).concentration {
          | ConcentratesOn(held) => held.spell
          | NoConcentration => Bless
        },
      })

  pure def isUnder(
    battle: ConcentrationBattle,
    creature: Creature,
    spell: ConcentrationSpell,
  ): bool =
    spellsOn(battle, creature).exists(effect => effect.spell == spell)

  pure def isParalyzed(battle: ConcentrationBattle, creature: Creature): bool =
    isUnder(battle, creature, HoldPerson)

  pure def isIncapacitated(battle: ConcentrationBattle, creature: Creature): bool =
    isParalyzed(battle, creature) or stateOf(battle, creature).vitals.unconscious

  pure def armorClassOf(
    battle: ConcentrationBattle,
    creature: Creature,
    ownArmorClass: int,
  ): int =
    ownArmorClass + (if (isUnder(battle, creature, ShieldOfFaith)) shieldOfFaithBonus else 0)

  pure def concentrationOf(battle: ConcentrationBattle, caster: Creature): IsConcentrating =
    match stateOf(battle, caster).concentration {
      | NoConcentration => DoesNotConcentrate
      | ConcentratesOn(held) =>
          if (held.affected.exists(creature => not(isDead(battle, creature)))) Concentrates
          else NotStatedBySrd
    }

  pure def afterConcentrationEnds(
    battle: ConcentrationBattle,
    caster: Creature,
  ): ConcentrationBattle =
    withState(
      battle,
      caster,
      { ...stateOf(battle, caster), concentration: NoConcentration },
    )

  pure def withoutLostConcentration(battle: ConcentrationBattle): ConcentrationBattle =
    creatures.fold(battle, (left, creature) =>
      if (isIncapacitated(battle, creature) or isDead(battle, creature))
        afterConcentrationEnds(left, creature)
      else left
    )

  // The casting starts: whatever comes of the new spell, the old one is gone.
  pure def afterCastingStarts(
    battle: ConcentrationBattle,
    caster: Creature,
  ): ConcentrationBattle =
    afterConcentrationEnds(battle, caster)

  // Hold Person can affect its own caster, who then loses it at once.
  pure def afterSpellTakesHold(
    battle: ConcentrationBattle,
    caster: Creature,
    spell: ConcentrationSpell,
    affected: Set[Creature],
  ): ConcentrationBattle =
    withoutLostConcentration(withState(
      battle,
      caster,
      {
        ...stateOf(battle, caster),
        concentration: ConcentratesOn({ spell: spell, affected: affected }),
      },
    ))

  pure def afterHoldPersonShakenOff(
    battle: ConcentrationBattle,
    target: Creature,
  ): ConcentrationBattle =
    creatures.fold(battle, (left, caster) => {
      val state = stateOf(left, caster)
      match state.concentration {
        | NoConcentration => left
        | ConcentratesOn(held) =>
            if (held.spell == HoldPerson)
              withState(left, caster, {
                ...state,
                concentration: ConcentratesOn({
                  ...held,
                  affected: held.affected.exclude(Set(target)),
                }),
              })
            else left
      }
    })

  pure def needsConcentrationSave(battle: ConcentrationBattle, creature: Creature): bool =
    concentrationOf(battle, creature) == Concentrates

  // The result of the save matters only when needsConcentrationSave.
  pure def afterDamage(
    battle: ConcentrationBattle,
    creature: Creature,
    damage: int,
    saveSucceeded: bool,
  ): ConcentrationBattle = {
    val before = stateOf(battle, creature)
    val struck =
      if (before.vitals.hitPoints > 0) {
        val result = applyResolvedDamageToPositiveHitPoints(before.vitals, damage)
        {
          ...before,
          vitals: result.vitals,
          deathSavingThrows: deathSavingThrowLifecycleAfterPositiveHitPointDamage(
            before.deathSavingThrows,
            result,
          ),
        }
      } else {
        val result = applyDamageToZeroHitPointCreature(
          before.vitals,
          before.deathSavingThrows,
          damage,
          false,
        )
        {
          ...before,
          vitals: result.vitals,
          deathSavingThrows: result.deathSavingThrows,
        }
      }
    val after = withState(battle, creature, struck)
    withoutLostConcentration(
      if (saveSucceeded) after else afterConcentrationEnds(after, creature)
    )
  }

  pure def rollsDeathSavingThrow(battle: ConcentrationBattle, creature: Creature): bool = {
    val state = stateOf(battle, creature)
    state.vitals.hitPoints == 0 and
      deathSavingThrowLifecycleIsDying(state.deathSavingThrows)
  }

  pure def afterDeathSavingThrow(
    battle: ConcentrationBattle,
    creature: Creature,
    roll: DeathSavingThrowRoll,
  ): ConcentrationBattle = {
    val before = stateOf(battle, creature)
    val result = resolveStartTurnDeathSavingThrow(
      before.vitals,
      before.deathSavingThrows,
      roll,
    )
    withState(battle, creature, {
      ...before,
      vitals: result.vitals,
      deathSavingThrows: result.deathSavingThrows,
    })
  }
}
