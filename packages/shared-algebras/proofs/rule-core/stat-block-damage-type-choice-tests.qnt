// -*- mode: Bluespec; -*-
module statBlockDamageTypeChoiceTests {
  import statBlockDamageTypeChoice.* from "./stat-block-damage-type-choice"

  pure val DRACONIC_ORIGIN: AuthoredResistances =
    ChooseOneFrom(Set("acid", "cold", "fire", "lightning", "poison"))
  pure val FIRE_ORIGIN: Resolution = resolveChoice(DRACONIC_ORIGIN, Selected("fire"))

  run theChoiceSettlesTheResistanceAndTheClaw = all {
    assert(FIRE_ORIGIN == ChosenType("fire")),
    assert(canStartBattle(FIRE_ORIGIN)),
    assert(choiceGivesResistanceTo(FIRE_ORIGIN, "fire")),
    assert(not(choiceGivesResistanceTo(FIRE_ORIGIN, "cold"))),
    assert(dealtDamageType(FIRE_ORIGIN, TypeOfTheChoice) == Deals("fire")),
  }

  run printedDamageKeepsItsType =
    assert(dealtDamageType(FIRE_ORIGIN, PrintedType("slashing")) == Deals("slashing"))

  run anOpenChoiceDoesNotStartABattle = {
    val open = resolveChoice(DRACONIC_ORIGIN, NothingSelected)
    all {
      assert(open == NeedsAChoice),
      assert(not(canStartBattle(open))),
      assert(dealtDamageType(open, TypeOfTheChoice) == NoTypeYet),
    }
  }

  run onlyAnOfferedTypeCanBeChosen = all {
    assert(resolveChoice(DRACONIC_ORIGIN, Selected("thunder")) == TypeNotOffered),
    assert(not(canStartBattle(TypeNotOffered))),
  }

  run fixedResistancesLeaveNothingToChoose = all {
    assert(resolveChoice(FixedResistances, NothingSelected) == AsAuthored),
    assert(canStartBattle(AsAuthored)),
    assert(resolveChoice(FixedResistances, Selected("fire")) == NothingToChoose),
    assert(not(canStartBattle(NothingToChoose))),
  }
}
