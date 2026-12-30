// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE

module battleRuntimeCleaveTurnMbt {
  import battleRuntimeCleaveTurn.* from "./battle-runtime-cleave-turn"

  // RAW anchors: .references/srd-5.2.1/equipment.md, "Cleave";
  // .references/srd-5.2.1/rules-glossary.md, "Opportunity Attacks";
  // .references/srd-5.2.1/classes.md, "Retaliation".
  //
  // A Fighter with Cleave and Retaliation, a Goblin, and a second creature
  // beside the Goblin that only stands there. The Fighter attacks the Goblin on
  // its own turn, and with its Reaction on either's turn.

  pure val GOBLIN = "goblin"
  pure val FIGHTER = "fighter"
  pure val SECOND = "second"

  pure val HIT_POINTS = 200
  pure val WEAPON_DIE = 4
  pure val ABILITY_MODIFIER = 3
  // A 4 on its die.
  pure val SCIMITAR_DAMAGE = 6

  // What the Fighter answers when Cleave is offered, and how its roll goes.
  type CleaveAnswer = Declines | Misses | Hits

  type State = {
    qTurn: CleaveTurn,
    // Whether the Fighter's last attack offered Cleave.
    qOffered: bool,
    qAttacked: bool,
    qFightersReaction: bool,
    qGoblinsReaction: bool,
    qFighterHp: int,
    qGoblinHp: int,
    qSecondHp: int,
  }

  var qState: State

  action init = qState' = {
    qTurn: cleaveTurnOf(GOBLIN),
    qOffered: false,
    qAttacked: false,
    qFightersReaction: true,
    qGoblinsReaction: true,
    qFighterHp: HIT_POINTS,
    qGoblinHp: HIT_POINTS,
    qSecondHp: HIT_POINTS,
  }

  // The Fighter's attack on the Goblin, and Cleave's on the second creature.
  pure def fighterAttacks(state: State, hit: bool, cleave: CleaveAnswer): State = {
    val offered = cleaveIsOffered(state.qTurn, FIGHTER, hit)
    {
      ...state,
      qOffered: offered,
      qGoblinHp: state.qGoblinHp - (if (hit) WEAPON_DIE + ABILITY_MODIFIER else 0),
      qSecondHp: state.qSecondHp - (if (offered and cleave == Hits) WEAPON_DIE else 0),
      qTurn: if (offered and cleave != Declines) afterCleaveAttack(state.qTurn, FIGHTER) else state.qTurn,
    }
  }

  pure def withFightersReaction(state: State): State =
    { ...state, qFightersReaction: false }

  pure def goblinHits(state: State): State =
    { ...state, qFighterHp: state.qFighterHp - SCIMITAR_DAMAGE }

  action doAttack = all {
    qState.qTurn.turnOf == FIGHTER,
    not(qState.qAttacked),
    nondet hit = oneOf(Bool)
    nondet cleave = Set(Declines, Misses, Hits).oneOf()
    qState' = fighterAttacks({ ...qState, qAttacked: true }, hit, cleave),
  }

  // The Goblin leaves the Fighter's reach on its turn.
  action doOpportunityAttack = all {
    qState.qTurn.turnOf == GOBLIN,
    qState.qFightersReaction,
    nondet hit = oneOf(Bool)
    nondet cleave = Set(Declines, Misses, Hits).oneOf()
    qState' = fighterAttacks(withFightersReaction(qState), hit, cleave),
  }

  // The Goblin's Scimitar hits the Fighter on the Goblin's turn.
  action doRetaliation = all {
    qState.qTurn.turnOf == GOBLIN,
    not(qState.qAttacked),
    qState.qFightersReaction,
    nondet hit = oneOf(Bool)
    nondet cleave = Set(Declines, Misses, Hits).oneOf()
    qState' = fighterAttacks(withFightersReaction(goblinHits({ ...qState, qAttacked: true })), hit, cleave),
  }

  // The Fighter leaves the Goblin's reach on its own turn, and the Goblin's
  // Opportunity Attack hits it.
  action doRetaliationOnOwnTurn = all {
    qState.qTurn.turnOf == FIGHTER,
    qState.qFightersReaction,
    qState.qGoblinsReaction,
    nondet hit = oneOf(Bool)
    nondet cleave = Set(Declines, Misses, Hits).oneOf()
    qState' = fighterAttacks(withFightersReaction(goblinHits({ ...qState, qGoblinsReaction: false })), hit, cleave),
  }

  action doEndTurn = {
    val following =
      if (qState.qTurn.turnOf == GOBLIN) FIGHTER
      else if (qState.qTurn.turnOf == FIGHTER) SECOND
      else GOBLIN
    qState' = {
      ...qState,
      qTurn: cleaveTurnOf(following),
      qOffered: false,
      qAttacked: false,
      qFightersReaction: qState.qFightersReaction or following == FIGHTER,
      qGoblinsReaction: qState.qGoblinsReaction or following == GOBLIN,
    }
  }

  action step = any {
    doAttack,
    doOpportunityAttack,
    doRetaliation,
    doRetaliationOnOwnTurn,
    doEndTurn,
  }
}
