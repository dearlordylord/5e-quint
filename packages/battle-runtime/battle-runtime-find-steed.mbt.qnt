// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.CREATURE_SUMMONING
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-creature-summoning
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-creature-summoning

module battleRuntimeFindSteedMbt {
  import battleRuntimeWitnessProtocol.* from "./battle-runtime-witness-protocol"
  import spellCreatureSummoning.* from "../shared-algebras/proofs/rule-core/spell-creature-summoning"

  // RAW anchor: .references/srd-5.2.1/spells.md, "Find Steed": range 30 feet, a
  // choice of Celestial, Fey or Fiend, "the steed is replaced by the new one",
  // and "The steed disappears if it drops to 0 Hit Points or if you die."

  type WitnessHole = | WitnessProtocolHole

  type FindSteedScenarioOutcome =
    | Init
    | SteedSummoned
    | SteedReplaced
    | SteedDropped
    | CasterKilled
    | PastRangeRejected

  type FindSteedWitnessState = {
    qCreatures: int,
    qSteedTurn: int,
    qScenarioOutcome: FindSteedScenarioOutcome,
    protocol: WitnessProtocol[WitnessHole],
  }

  var qState: FindSteedWitnessState

  pure val FIND_STEED: Summoning = {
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

  pure def joined(id: str, initiative: int): Creature =
    { id: id, initiative: initiative, dead: false, spellLasts: false, origin: JoinedByItself }

  pure val BATTLE: Battle = [joined("caster", 20), joined("target", 10)]

  pure def casting(creature: str): Casting =
    {
      summoner: "caster",
      spell: "find steed",
      creature: creature,
      form: 1,
      distanceFeet: 5,
      seen: false,
    }

  pure def castInto(battle: Battle, cast: Casting): Battle =
    if (castingIsLegal(battle, cast, FIND_STEED)) battleAfterCasting(battle, cast, FIND_STEED)
    else battle

  pure val WITH_STEED: Battle = castInto(BATTLE, casting("steed"))

  pure def afterDeathOf(battle: Battle, id: str): Battle =
    battleWithoutLeavingCreatures(
      battle.foldl([], (order, creature) =>
        order.append(if (creature.id == id) { ...creature, dead: true } else creature)
      )
    )

  // The steed's place in the Initiative order, or -1 when there is none.
  pure def turnOf(battle: Battle, id: str): int =
    battle.indices().fold(-1, (found, index) => if (battle[index].id == id) index else found)

  action recordProjection(
    battle: Battle,
    steed: str,
    lastResult: FindSteedScenarioOutcome,
  ): bool = all {
    qState' = {
      qCreatures: battle.length(),
      qSteedTurn: turnOf(battle, steed),
      qScenarioOutcome: lastResult,
      protocol:
        if (lastResult == Init) witnessInit(WitnessProtocolHole)
        else if (lastResult == PastRangeRejected) witnessInvalid(WitnessProtocolHole, WInvalidFill)
        else witnessResolved(WitnessProtocolHole),
    },
  }

  action init = recordProjection(BATTLE, "steed", Init)

  action doSummonSteed = all {
    qState.qScenarioOutcome == Init,
    recordProjection(WITH_STEED, "steed", SteedSummoned),
  }

  action doReplaceSteed = all {
    qState.qScenarioOutcome == Init,
    recordProjection(castInto(WITH_STEED, casting("second steed")), "second steed", SteedReplaced),
  }

  action doDropSteed = all {
    qState.qScenarioOutcome == Init,
    recordProjection(afterDeathOf(WITH_STEED, "steed"), "steed", SteedDropped),
  }

  action doKillCaster = all {
    qState.qScenarioOutcome == Init,
    recordProjection(afterDeathOf(WITH_STEED, "caster"), "steed", CasterKilled),
  }

  action doSummonPastRangeRejected = all {
    qState.qScenarioOutcome == Init,
    recordProjection(
      castInto(BATTLE, { ...casting("steed"), distanceFeet: 35 }),
      "steed",
      PastRangeRejected
    ),
  }

  action step = any {
    doSummonSteed,
    doReplaceSteed,
    doDropSteed,
    doKillCaster,
    doSummonPastRangeRejected,
  }
}
