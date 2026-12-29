// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-creature-summoning

module spellCreatureSummoningExamples {
  import spellCreatureSummoning.* from "./spell-creature-summoning"

  // One of three creature types, within 30 feet.
  pure val STEED: Summoning = {
    rangeFeet: 30,
    needsSight: false,
    forms: 3,
    departure: {
      atZeroHitPoints: true,
      whenSummonerDies: true,
      whenSummonedAgain: true,
      whenSpellEnds: false,
    },
  }
  // A spell that says none of this about the creature it brings.
  pure val LASTING: Summoning = {
    ...STEED,
    departure: {
      atZeroHitPoints: false,
      whenSummonerDies: false,
      whenSummonedAgain: false,
      whenSpellEnds: false,
    },
  }
  // One of three creatures in a space that the caster sees within 60 feet, for
  // as long as the spell lasts.
  pure val INSECT: Summoning = {
    rangeFeet: 60,
    needsSight: true,
    forms: 3,
    departure: {
      atZeroHitPoints: true,
      whenSummonerDies: false,
      whenSummonedAgain: false,
      whenSpellEnds: true,
    },
  }

  pure def joined(id: str, initiative: int): Creature =
    { id: id, initiative: initiative, dead: false, spellLasts: false, origin: JoinedByItself }

  // An enemy on the caster's count acts after the caster.
  pure val BATTLE: Battle = [joined("ally", 20), joined("caster", 12), joined("enemy", 12)]

  pure val CASTING: Casting = {
    summoner: "caster",
    spell: "steed",
    creature: "first",
    form: 1,
    distanceFeet: 30,
    seen: true,
  }

  pure def ids(battle: Battle): List[str] =
    battle.foldl([], (order, creature) => order.append(creature.id))

  pure def killed(battle: Battle, id: str): Battle =
    battle.foldl([], (order, creature) =>
      order.append(if (creature.id == id) { ...creature, dead: true } else creature)
    )

  run test_creature_summoning_needs_a_form_a_space_in_range_and_a_free_name =
    all {
      assert(castingIsLegal(BATTLE, CASTING, STEED)),
      assert(not(castingIsLegal(BATTLE, { ...CASTING, form: 4 }, STEED))),
      assert(not(castingIsLegal(BATTLE, { ...CASTING, form: 0 }, STEED))),
      assert(not(castingIsLegal(BATTLE, { ...CASTING, distanceFeet: 31 }, STEED))),
      assert(not(castingIsLegal(BATTLE, { ...CASTING, creature: "enemy" }, STEED))),
    }

  run test_creature_summoning_needs_sight_only_where_the_spell_says_so =
    all {
      assert(castingIsLegal(BATTLE, { ...CASTING, seen: false }, STEED)),
      assert(castingIsLegal(BATTLE, CASTING, INSECT)),
      assert(not(castingIsLegal(BATTLE, { ...CASTING, seen: false }, INSECT))),
    }

  run test_creature_summoning_acts_directly_after_its_summoner = {
    val after = battleAfterCasting(BATTLE, CASTING, STEED)
    all {
      assert(ids(after) == ["ally", "caster", "first", "enemy"]),
      assert(after[2].initiative == 12),
    }
  }

  run test_creature_summoning_again_replaces_the_creature = {
    val once = battleAfterCasting(BATTLE, CASTING, STEED)
    val again = { ...CASTING, creature: "second" }
    all {
      assert(ids(battleAfterCasting(once, again, STEED)) == ["ally", "caster", "second", "enemy"]),
      assert(castingIsLegal(once, CASTING, STEED)),
      assert(ids(battleAfterCasting(once, CASTING, STEED)) == ids(once)),
    }
  }

  run test_creature_summoning_replaces_nothing_of_another_spell_or_caster = {
    val once = battleAfterCasting(BATTLE, CASTING, STEED)
    val anotherSpell = { ...CASTING, creature: "second", spell: "beast" }
    val anotherCaster = { ...CASTING, creature: "second", summoner: "ally" }
    all {
      assert(
        ids(battleAfterCasting(once, anotherSpell, STEED))
          == ["ally", "caster", "second", "first", "enemy"]
      ),
      assert(
        ids(battleAfterCasting(once, anotherCaster, STEED))
          == ["ally", "second", "caster", "first", "enemy"]
      ),
    }
  }

  run test_creature_summoning_ends_at_zero_hit_points_or_the_summoners_death = {
    val once = battleAfterCasting(BATTLE, CASTING, STEED)
    all {
      assert(battleWithoutLeavingCreatures(once) == once),
      assert(battleWithoutLeavingCreatures(killed(once, "enemy")) == killed(once, "enemy")),
      assert(ids(battleWithoutLeavingCreatures(killed(once, "first"))) == ids(BATTLE)),
      assert(ids(battleWithoutLeavingCreatures(killed(once, "caster"))) == ids(BATTLE)),
    }
  }

  run test_creature_summoning_that_says_nothing_of_leaving_stays = {
    val once = battleAfterCasting(BATTLE, CASTING, LASTING)
    val again = { ...CASTING, creature: "second" }
    all {
      assert(ids(battleWithoutLeavingCreatures(killed(once, "first"))) == ids(once)),
      assert(ids(battleWithoutLeavingCreatures(killed(once, "caster"))) == ids(once)),
      assert(
        ids(battleAfterCasting(once, again, LASTING))
          == ["ally", "caster", "second", "first", "enemy"]
      ),
      assert(not(castingIsLegal(once, CASTING, LASTING))),
    }
  }

  run test_creature_summoning_ends_with_its_spell = {
    val once = battleAfterCasting(BATTLE, CASTING, INSECT)
    all {
      assert(battleWithoutLeavingCreatures(once) == once),
      assert(
        ids(battleWithoutLeavingCreatures(battleAfterSpellEnds(once, "caster", "steed")))
          == ids(BATTLE)
      ),
      assert(battleAfterSpellEnds(once, "caster", "beast") == once),
      assert(battleAfterSpellEnds(once, "ally", "steed") == once),
      // Its summoner's death takes it away only by ending the spell.
      assert(ids(battleWithoutLeavingCreatures(killed(once, "caster"))) == ids(once)),
      assert(ids(battleWithoutLeavingCreatures(killed(once, "first"))) == ids(BATTLE)),
    }
  }

  run test_creature_summoning_by_an_instantaneous_spell_has_no_spell_to_end = {
    val once = battleAfterCasting(BATTLE, CASTING, STEED)
    assert(
      battleWithoutLeavingCreatures(battleAfterSpellEnds(once, "caster", "steed")) == once
    )
  }
}
