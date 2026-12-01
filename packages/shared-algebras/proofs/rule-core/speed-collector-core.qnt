// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner BATTLE.MOVEMENT.SPEED_COLLECTOR

// RAW trace:
// - .references/srd-5.2.1/rules-glossary.md#Speed, "Changes to Your Speeds":
//   "If an effect increases or decreases your Speed for a time, any special
//   speed you have increases or decreases by an equal amount for the same
//   duration." "if your Speed is reduced to 0 and you have a Climb Speed, your
//   Climb Speed is also reduced to 0."
// - .references/srd-5.2.1/rules-glossary.md#Grappled, #Paralyzed, #Petrified,
//   #Restrained, #Unconscious: "Speed 0. Your Speed is 0 and can't increase."
// - .references/srd-5.2.1/equipment.md#Strength: "that armor reduces the
//   wearer's speed by 10 feet unless the wearer has a Strength score equal to
//   or higher than the listed score."
// - .references/srd-5.2.1/equipment.md#Slow: "you can reduce its Speed by 10
//   feet ... If the creature is hit more than once by weapons that have this
//   property, the Speed reduction doesn't exceed 10 feet."
// - .references/srd-5.2.1/spells.md#Haste ("doubled"), #Slow ("halved") and
//   .references/srd-5.2.1/classes.md#Stunning Strike ("Speed is halved"):
//   ratios of the Speed.
// - .references/srd-5.2.1/rules-glossary.md#Exhaustion [Condition]: "Your
//   Speed is reduced by a number of feet equal to 5 times your Exhaustion
//   level."
// - .references/srd-5.2.1/classes.md#Hamstring Blow: "A target can be
//   affected by only one Hamstring Blow at a time—the most recent one."
// - .references/srd-5.2.1/spells.md#Combining Spell Effects: castings of one
//   spell don't combine; the most potent applies, or the most recent of
//   equally potent castings (combining-spell-effects-core).
// - .references/srd-5.2.1/classes.md#Stunning Strike: "On a successful save,
//   the target's Speed is halved". The SRD has no rule for two uses of one
//   feature on the same creature, so each halving applies (ASSUMPTIONS A82).
//
// Scope: how the sources that change one creature's Speed combine. Which
// effects a creature has is owned by the runtime; this core takes each
// source as a number, and each Speed modifier effect as its change and how
// it overlaps the others of its spell or feature.

module speedCollectorCore {
  import combiningSpellEffectsCore.* from "./combining-spell-effects-core"

  // equipment.md#Strength and #Slow: both reduce Speed by 10 feet.
  pure val HeavyArmorStrengthReduction = 10
  pure val WeaponMasterySlowReduction = 10
  // rules-glossary.md#Exhaustion [Condition]: 5 feet per level.
  pure val ExhaustionSpeedReductionPerLevel = 5

  type Ratio = { numerator: int, denominator: int }

  // What a Speed modifier effect does to Speed.
  type SpeedChange = Delta(int) | RatioChange(Ratio) | Zero

  // How a Speed modifier overlaps the others of its spell or feature: castings
  // of one spell follow Combining Spell Effects; a feature's own text says
  // only its most recent applies, or that together they reduce Speed by no
  // more than a cap; a feature whose text says neither applies each one.
  type SpeedOverlap =
    | SameSpell(str)
    | MostRecentOnly(str)
    | ReductionCap({ feature: str, capFeet: int })
    | EachApplies(str)

  type SpeedModifier = { change: SpeedChange, overlap: SpeedOverlap }

  type SpeedCircumstances = {
    ordinarySpeed: int,
    // Passive and ongoing features: each adds.
    deltas: List[int],
    // The creature's Speed modifier effects, in the order they began.
    modifiers: List[SpeedModifier],
    wearingArmor: bool,
    strengthScore: int,
    // 0 when the armor lists no Strength.
    armorStrengthRequirement: int,
    // A save-gated turn constraint's ratio.
    ratios: List[Ratio],
    // A condition, grapple link or area that holds Speed at 0.
    speedZero: bool,
    // 0 is no Exhaustion.
    exhaustionLevel: int,
  }

  pure def sumOf(values: List[int]): int =
    foldl(values, 0, (total, value) => total + value)

  // Heavy armor the wearer isn't strong enough for slows it by 10 feet.
  pure def heavyArmorDelta(c: SpeedCircumstances): int =
    if (c.wearingArmor and c.strengthScore < c.armorStrengthRequirement)
      -HeavyArmorStrengthReduction
    else 0

  pure def changeKind(change: SpeedChange): int =
    match change {
      | Delta(_) => 0
      | RatioChange(_) => 1
      | Zero => 2
    }

  // A spell's change is as potent as the feet it adds or removes, or the
  // factor it changes Speed by, up or down (ASSUMPTIONS A81).
  pure def changePotency(change: SpeedChange): Potency =
    match change {
      | Delta(feet) => wholePotency(if (feet < 0) -feet else feet)
      | RatioChange(r) =>
          if (r.numerator >= r.denominator)
            { numerator: r.numerator, denominator: r.denominator }
          else { numerator: r.denominator, denominator: r.numerator }
      | Zero => wholePotency(0)
    }

  pure def isSpellModifierOfKind(modifier: SpeedModifier, kind: int): bool =
    match modifier.overlap {
      | SameSpell(_) => changeKind(modifier.change) == kind
      | MostRecentOnly(_) => false
      | ReductionCap(_) => false
      | EachApplies(_) => false
    }

  pure def spellCasting(modifier: SpeedModifier): SpellCasting =
    match modifier.overlap {
      | SameSpell(key) => { spellCombiningKey: key, potency: changePotency(modifier.change) }
      | MostRecentOnly(feature) => { spellCombiningKey: feature, potency: changePotency(modifier.change) }
      | ReductionCap(cap) => { spellCombiningKey: cap.feature, potency: changePotency(modifier.change) }
      | EachApplies(feature) => { spellCombiningKey: feature, potency: changePotency(modifier.change) }
    }

  // Of each kind of change, the castings of one spell don't combine.
  pure def appliedSpellChanges(modifiers: List[SpeedModifier]): List[SpeedChange] =
    [0, 1, 2].foldl([], (applied, kind) => {
      val ofKind = modifiers.select(modifier => isSpellModifierOfKind(modifier, kind))
      val castings = ofKind.foldl([], (list, modifier) => list.append(spellCasting(modifier)))
      range(0, ofKind.length()).foldl(applied, (changes, index) =>
        if (appliesAmongCastings(castings, index)) changes.append(ofKind[index].change)
        else changes)
    })

  pure def isMostRecentOnlyOf(modifier: SpeedModifier, feature: str): bool =
    match modifier.overlap {
      | SameSpell(_) => false
      | MostRecentOnly(own) => own == feature
      | ReductionCap(_) => false
      | EachApplies(_) => false
    }

  // Of a feature's modifiers that apply only when most recent, the last to
  // begin applies.
  pure def mostRecentFeatureChanges(modifiers: List[SpeedModifier]): List[SpeedChange] =
    range(0, modifiers.length()).foldl([], (applied, index) =>
      match modifiers[index].overlap {
        | SameSpell(_) => applied
        | ReductionCap(_) => applied
        | EachApplies(_) => applied
        | MostRecentOnly(feature) =>
            if (range(index + 1, modifiers.length()).foldl(true, (latest, later) =>
                  latest and not(isMostRecentOnlyOf(modifiers[later], feature))))
              applied.append(modifiers[index].change)
            else applied
      })

  pure def reductionOf(modifier: SpeedModifier, feature: str): int =
    match modifier.overlap {
      | SameSpell(_) => 0
      | MostRecentOnly(_) => 0
      | EachApplies(_) => 0
      | ReductionCap(cap) =>
          if (cap.feature != feature) 0
          else match modifier.change {
            | Delta(feet) => -feet
            | RatioChange(_) => 0
            | Zero => 0
          }
    }

  pure def capOf(modifier: SpeedModifier, feature: str): int =
    match modifier.overlap {
      | SameSpell(_) => 0
      | MostRecentOnly(_) => 0
      | EachApplies(_) => 0
      | ReductionCap(cap) => if (cap.feature == feature) cap.capFeet else 0
    }

  // A feature's capped modifiers together reduce Speed by their total, but
  // no more than the cap: two Slows reduce it by 10 feet.
  pure def cappedFeatureDelta(modifiers: List[SpeedModifier]): int =
    range(0, modifiers.length()).foldl(0, (total, index) =>
      match modifiers[index].overlap {
        | SameSpell(_) => total
        | MostRecentOnly(_) => total
        | EachApplies(_) => total
        | ReductionCap(cap) =>
            // Counted once, at the feature's first modifier.
            if (range(0, index).foldl(false, (seen, earlier) =>
                  seen or capOf(modifiers[earlier], cap.feature) > 0))
              total
            else {
              val reduction = modifiers.foldl(0, (sum, m) => sum + reductionOf(m, cap.feature))
              val capFeet = modifiers.foldl(0, (most, m) =>
                if (capOf(m, cap.feature) > most) capOf(m, cap.feature) else most)
              total - (if (reduction > capFeet) capFeet else reduction)
            }
      })

  // Each modifier of a feature whose text gives no overlap applies: two
  // Stunning Strikes halve Speed twice.
  pure def eachAppliesChanges(modifiers: List[SpeedModifier]): List[SpeedChange] =
    modifiers.foldl([], (applied, modifier) =>
      match modifier.overlap {
        | SameSpell(_) => applied
        | MostRecentOnly(_) => applied
        | ReductionCap(_) => applied
        | EachApplies(_) => applied.append(modifier.change)
      })

  pure def appliedModifierChanges(c: SpeedCircumstances): List[SpeedChange] =
    appliedSpellChanges(c.modifiers)
      .concat(mostRecentFeatureChanges(c.modifiers))
      .concat(eachAppliesChanges(c.modifiers))

  pure def changeDelta(change: SpeedChange): int =
    match change {
      | Delta(feet) => feet
      | RatioChange(_) => 0
      | Zero => 0
    }

  pure def changeRatios(change: SpeedChange): List[Ratio] =
    match change {
      | Delta(_) => []
      | RatioChange(r) => [r]
      | Zero => []
    }

  pure def changeIsZero(change: SpeedChange): bool =
    match change {
      | Delta(_) => false
      | RatioChange(_) => false
      | Zero => true
    }

  pure def modifierDelta(c: SpeedCircumstances): int =
    appliedModifierChanges(c).foldl(0, (total, change) => total + changeDelta(change)) +
      cappedFeatureDelta(c.modifiers)

  pure def allRatios(c: SpeedCircumstances): List[Ratio] =
    appliedModifierChanges(c).foldl(c.ratios, (ratios, change) =>
      ratios.concat(changeRatios(change)))

  pure def speedIsZero(c: SpeedCircumstances): bool =
    c.speedZero or appliedModifierChanges(c).foldl(false, (zero, change) =>
      zero or changeIsZero(change))

  // Each Exhaustion level reduces Speed by 5 feet.
  pure def exhaustionDelta(c: SpeedCircumstances): int =
    -(ExhaustionSpeedReductionPerLevel * c.exhaustionLevel)

  pure def totalDelta(c: SpeedCircumstances): int =
    sumOf(c.deltas) + modifierDelta(c) + heavyArmorDelta(c) + exhaustionDelta(c)

  pure def numeratorOf(c: SpeedCircumstances): int =
    foldl(allRatios(c), 1, (product, ratio) => product * ratio.numerator)

  pure def denominatorOf(c: SpeedCircumstances): int =
    foldl(allRatios(c), 1, (product, ratio) => product * ratio.denominator)

  // A speed changed by every delta, then every ratio. A speed is a distance,
  // so a reduction never takes it below 0.
  pure def changedSpeed(c: SpeedCircumstances, speed: int): int =
    if (speedIsZero(c)) 0
    else {
      val changed = ((speed + totalDelta(c)) * numeratorOf(c)) / denominatorOf(c)
      if (changed < 0) 0 else changed
    }

  pure def creatureSpeed(c: SpeedCircumstances): int =
    changedSpeed(c, c.ordinarySpeed)

  // A special speed of its own changes by the same amount; one equal to the
  // creature's Speed is its changed Speed.
  pure def fixedSpecialSpeed(c: SpeedCircumstances, speed: int): int =
    changedSpeed(c, speed)
}
