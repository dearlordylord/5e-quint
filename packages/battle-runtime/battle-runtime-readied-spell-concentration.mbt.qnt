// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: parity-witness BATTLE.PROTOCOL.CONCENTRATION_BREAK_TEARDOWN

// Releases of a readied spell, one after another, each in a new battle. A
// creature that failed its save against the spell opens a Reaction window, in
// which a second creature can hit the caster.
module battleRuntimeReadiedSpellConcentrationMbt {
  import battleRuntimeReadiedSpellConcentration.* from "./battle-runtime-readied-spell-concentration"

  // Sacred Flame has no Concentration of its own.
  type Spell = MindSpike | PhantasmalKiller | SacredFlame

  type Stage = Readied | InReactionWindow | Released

  type State = {
    qSpell: Spell,
    qStage: Stage,
    qConcentration: CasterConcentration,
    qCasterHp: int,
    qTargetHp: int,
  }

  var qState: State

  pure val HIT_POINTS: int = 40
  // Every damage die shows a 4. The Ray that sets the spell off, and the one
  // that hits the caster, roll 1d8.
  pure val RAY_DAMAGE: int = 4

  // spells.md:3863: 3d8. spells.md:4059: 4d10. Sacred Flame: 1d8, and no damage
  // on a successful save.
  pure def spellDamage(spell: Spell, saved: bool): int =
    match spell {
      | MindSpike => if (saved) 6 else 12
      | PhantasmalKiller => if (saved) 8 else 16
      | SacredFlame => if (saved) 0 else 4
    }

  pure def lowered(hitPoints: int, damage: int): int =
    if (hitPoints > damage) hitPoints - damage else 0

  pure def readied(spell: Spell, casterHp: int): State = {
    qSpell: spell,
    qStage: Readied,
    qConcentration: HoldsReadiedSpell,
    qCasterHp: casterHp,
    qTargetHp: HIT_POINTS,
  }

  pure def afterSpell(state: State, saved: bool): State = {
    ...state,
    qStage: Released,
    qConcentration: concentrationAfterRelease(
      state.qConcentration,
      not(saved) and state.qSpell != SacredFlame,
    ),
    qTargetHp: lowered(state.qTargetHp, spellDamage(state.qSpell, saved)),
  }

  action init = {
    nondet spell = Set(MindSpike, PhantasmalKiller, SacredFlame).oneOf()
    nondet casterHp = Set(3, HIT_POINTS).oneOf()
    qState' = readied(spell, casterHp)
  }

  action doRelease = all {
    qState.qStage == Readied,
    nondet saved = oneOf(Bool)
    val struck = { ...qState, qTargetHp: qState.qTargetHp - RAY_DAMAGE }
    qState' =
      if (saved) afterSpell(struck, true)
      else { ...struck, qStage: InReactionWindow },
  }

  action doDecline = all {
    qState.qStage == InReactionWindow,
    qState' = afterSpell(qState, false),
  }

  action doHitCaster = all {
    qState.qStage == InReactionWindow,
    nondet saves = oneOf(Bool)
    val hitPointsLeft = lowered(qState.qCasterHp, RAY_DAMAGE)
    qState' = afterSpell(
      {
        ...qState,
        qCasterHp: hitPointsLeft,
        qConcentration: concentrationAfterDamage(qState.qConcentration, hitPointsLeft, saves),
      },
      false,
    ),
  }

  action doNewBattle = all {
    qState.qStage == Released,
    nondet spell = Set(MindSpike, PhantasmalKiller, SacredFlame).oneOf()
    nondet casterHp = Set(3, HIT_POINTS).oneOf()
    qState' = readied(spell, casterHp),
  }

  // The hit is listed three times, to be drawn more often than the decline.
  action step = any {
    doRelease,
    doDecline,
    doHitCaster,
    doHitCaster,
    doHitCaster,
    doNewBattle,
  }
}
