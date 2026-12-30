// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.SAVE_GATED_SHAPE_SHIFT
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-save-gated-shape-shift

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Polymorph": "The target must succeed on a
//   Wisdom saving throw or shape-shift into a Beast form for the duration. That
//   form can be any Beast you choose that has a Challenge Rating equal to or
//   less than the target's (or the target's level if it doesn't have a
//   Challenge Rating). The target's game statistics are replaced by the stat
//   block of the chosen Beast, but the target retains its alignment,
//   personality, creature type, Hit Points, and Hit Point Dice."
// - Same entry: "The target gains a number of Temporary Hit Points equal to the
//   Hit Points of the Beast form. These Temporary Hit Points vanish if any
//   remain when the spell ends. The spell ends early on the target if it has no
//   Temporary Hit Points left."
// - Same entry: "The target is limited in the actions it can perform by the
//   anatomy of its new form, and it can't speak or cast spells. The target's
//   gear melds into the new form."
// - .references/srd-5.2.1/playing-the-game.md, "Temporary Hit Points": "If you
//   have Temporary Hit Points and take damage, those points are lost first, and
//   any leftover damage carries over to your Hit Points." and "If you have
//   Temporary Hit Points and receive more of them, you decide whether to keep
//   the ones you have or to gain the new ones."
// - .references/srd-5.2.1/rules-glossary.md, "Shape-Shifting": "You revert to
//   your true form if you die."
//
// Scope: which Beasts a creature can become, its Hit Points while it is one,
// what it can still do, and what turns it back (ASSUMPTIONS.md A221).

module spellSaveGatedShapeShift {
  // Challenge Ratings go down to 1/8, so the model counts them in eighths.
  type Rating =
    | ChallengeRating(int)
    | Level(int)
    // A creature without either, such as one that another spell made.
    | NoRating

  type Beast = { name: str, challengeRating: int, hitPoints: int }

  type Form =
    | TrueForm
    // Whether its Temporary Hit Points are the ones that the form gave it.
    | BeastForm({ name: str, gaveTemporaryHitPoints: bool })

  type Creature = { hp: int, tempHp: int, form: Form }

  pure def challengeRatingLimit(rating: Rating): int =
    match rating {
      | ChallengeRating(eighths) => eighths
      | Level(level) => level * 8
      | NoRating => 0
    }

  pure def canBecome(rating: Rating, beast: Beast): bool =
    beast.challengeRating <= challengeRatingLimit(rating)

  pure def isBeast(creature: Creature): bool = creature.form != TrueForm

  pure def inTrueForm(creature: Creature): Creature =
    match creature.form {
      | TrueForm => creature
      | BeastForm(form) => {
          ...creature,
          tempHp: if (form.gaveTemporaryHitPoints) 0 else creature.tempHp,
          form: TrueForm,
        }
    }

  // A new form replaces the one the creature has. It keeps Temporary Hit Points
  // of its own when it has more than the Beast's Hit Points.
  pure def inBeastForm(creature: Creature, beast: Beast): Creature = {
    val own = inTrueForm(creature)
    val gave = own.tempHp <= beast.hitPoints
    {
      ...own,
      tempHp: if (gave) beast.hitPoints else own.tempHp,
      form: BeastForm({ name: beast.name, gaveTemporaryHitPoints: gave }),
    }
  }

  // Damage takes the Temporary Hit Points first. When it takes the last of
  // them the form ends, and what is left of it falls on the creature.
  pure def afterDamage(creature: Creature, damage: int): Creature =
    if (damage <= 0) creature
    else {
      val left = creature.tempHp - damage
      if (left > 0) { ...creature, tempHp: left }
      else
        val hp = creature.hp + (if (creature.tempHp > 0) left else -damage)
        { hp: if (hp > 0) hp else 0, tempHp: 0, form: TrueForm }
    }

  // Other Temporary Hit Points replace the form's and don't vanish with it.
  pure def withTemporaryHitPoints(creature: Creature, amount: int): Creature = {
    ...creature,
    tempHp: amount,
    form: match creature.form {
      | TrueForm => TrueForm
      | BeastForm(form) => BeastForm({ ...form, gaveTemporaryHitPoints: false })
    },
  }

  type FormEnd =
    // The duration, the caster's Concentration or Dispel Magic.
    | SpellEnds
    | CreatureDies

  pure def afterFormEnd(creature: Creature, end: FormEnd): Creature =
    match end {
      | SpellEnds => inTrueForm(creature)
      | CreatureDies => { ...inTrueForm(creature), hp: 0 }
    }

  type Activity =
    | CastSpell
    | UseOwnGear
    | UseOwnFeature
    | UseBeastAttack
    // A creature that has another form still concentrates on its own spells.
    | EndOwnConcentration
    | OtherActivity(str)

  pure def canDo(creature: Creature, activity: Activity): bool =
    match activity {
      | CastSpell => not(isBeast(creature))
      | UseOwnGear => not(isBeast(creature))
      | UseOwnFeature => not(isBeast(creature))
      | UseBeastAttack => isBeast(creature)
      | EndOwnConcentration => true
      | OtherActivity(_) => true
    }
}
