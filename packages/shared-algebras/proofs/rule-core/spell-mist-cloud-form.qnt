// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.MIST_CLOUD_FORM
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-mist-cloud-form

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Gaseous Form": "The spell ends on the
//   target if it drops to 0 Hit Points or if it takes a Magic action to end
//   the spell on itself. While in this form, the target's only method of
//   movement is a Fly Speed of 10 feet, and it can hover. The target can enter
//   and occupy the space of another creature."
// - Same entry: "The target can't talk or manipulate objects, and any objects
//   it was carrying or holding can't be dropped, used, or otherwise interacted
//   with. Finally, the target can't attack or cast spells."
// - .references/srd-5.2.1/rules-glossary.md#Speed, "Changes to Your Speeds":
//   "If an effect increases or decreases your Speed for a time, any special
//   speed you have increases or decreases by an equal amount for the same
//   duration."
// - .references/srd-5.2.1/rules-glossary.md#Shape-Shifting: "You revert to your
//   true form if you die."
// - .references/srd-5.2.1/spells.md, "Dispel Magic": "Any ongoing spell of
//   level 3 or lower on the target ends. For each ongoing spell of level 4 or
//   higher on the target, make an ability check using your spellcasting ability
//   (DC 10 plus that spell's level). On a successful check, the spell ends."
//
// Scope: how fast a misty creature moves, what it can do, and what ends the
// form on which of a casting's targets (ASSUMPTIONS.md A174). How the Speed
// changes that apply combine is speed-collector-core's.

module spellMistCloudForm {
  import speedCollectorCore.* from "./speed-collector-core"

  pure val MIST_FLY_SPEED = 10

  // The Fly Speed is the creature's Speed. What its own features and its armor
  // do to its Speed all the time isn't "for a time", so it stays behind.
  pure def mistSpeedCircumstances(
    c: SpeedCircumstances,
    deltasForATime: List[int],
  ): SpeedCircumstances =
    {
      ...c,
      ordinarySpeed: MIST_FLY_SPEED,
      deltas: deltasForATime,
      wearingArmor: false,
    }

  type Activity =
    | Attack
    | CastSpell
    // Releasing a spell that was cast before the change, or repeating the
    // effect of an earlier casting.
    | ContinueSpell({ makesAttack: bool, handlesObject: bool })
    | HandleObject
    | Fly
    | MoveOtherwise
    | EndOwnForm
    | OtherActivity(str)

  pure def canDo(misty: bool, activity: Activity): bool =
    match activity {
      | Attack => not(misty)
      | CastSpell => not(misty)
      | ContinueSpell(spell) =>
          not(misty and (spell.makesAttack or spell.handlesObject))
      | HandleObject => not(misty)
      | Fly => true
      | MoveOtherwise => not(misty)
      | EndOwnForm => misty
      | OtherActivity(_) => true
    }

  // One casting: the creatures it still holds in misty form, and whether its
  // caster still concentrates on it.
  type Casting = {
    misty: Set[str],
    concentrating: bool,
  }

  type FormEnd =
    | DropsToZeroHitPoints(str)
    // A creature that took the form at 0 Hit Points can die without dropping.
    | Dies(str)
    | EndsOwnForm(str)
    // An effect that returns a shape-shifter to its true form (Moonbeam).
    | ReturnsToTrueForm(str)
    // Dispel Magic, with this creature as its target.
    | Dispelled(str)
    | SpellEnds

  // The form ends on one creature alone, and the spell with its last one.
  pure def endedOn(casting: Casting, creature: str): Casting = {
    val left = casting.misty.exclude(Set(creature))
    { misty: left, concentrating: casting.concentrating and left != Set() }
  }

  pure def afterFormEnd(casting: Casting, end: FormEnd): Casting =
    match end {
      | DropsToZeroHitPoints(creature) => endedOn(casting, creature)
      | Dies(creature) => endedOn(casting, creature)
      | EndsOwnForm(creature) => endedOn(casting, creature)
      | ReturnsToTrueForm(creature) => endedOn(casting, creature)
      | Dispelled(creature) => endedOn(casting, creature)
      | SpellEnds => { misty: Set(), concentrating: false }
    }

  pure def castingOn(targets: Set[str]): Casting =
    { misty: targets, concentrating: targets != Set() }

  // Willing creatures, one more for each Spell Slot level above 3. Nobody
  // whom an effect keeps from shape-shifting takes the form.
  pure def canCastOn(
    targets: Set[str],
    slotLevel: int,
    willing: Set[str],
    heldInTrueForm: Set[str],
  ): bool = and {
    targets != Set(),
    targets.size() <= slotLevel - 2,
    targets.subseteq(willing),
    targets.intersect(heldInTrueForm) == Set(),
  }
}
