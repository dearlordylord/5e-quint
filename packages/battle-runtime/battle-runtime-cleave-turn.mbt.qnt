// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE

module battleRuntimeCleaveTurnMbt {
  import battleRuntimeCleaveTurn.* from "./battle-runtime-cleave-turn"

  // RAW anchors: .references/srd-5.2.1/equipment.md, "Cleave";
  // .references/srd-5.2.1/rules-glossary.md, "Opportunity Attacks";
  // .references/srd-5.2.1/classes.md, "Retaliation";
  // .references/srd-5.2.1/spells.md, "Resistance": "When the creature takes
  // damage of the chosen type before the spell ends, the creature reduces the
  // total damage taken by 1d4. A creature can benefit from this spell only once
  // per turn." And "Ray of Enfeeblement": "it also subtracts 1d8 from all its
  // damage rolls."
  //
  // A Fighter with Cleave and Retaliation, a Goblin, and a second creature
  // beside the Goblin that only stands there. The Fighter attacks the Goblin on
  // its own turn, and with its Reaction on either's turn. The Goblin and the
  // second creature are under Resistance against the Fighter's Slashing damage,
  // and the Fighter is under Ray of Enfeeblement, each of whose hits rolls damage.

  pure val GOBLIN = "goblin"
  pure val FIGHTER = "fighter"
  pure val SECOND = "second"

  pure val HIT_POINTS = 200
  pure val WEAPON_DIE = 4
  pure val ABILITY_MODIFIER = 3
  pure val RESISTANCE_DIE = 1
  pure val RAY_DIE = 2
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
    // The creatures that benefited from Resistance in this turn.
    qResisted: Set[str],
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
    qResisted: Set(),
  }

  pure def afterResistance(state: State, creature: str, damage: int): int =
    if (state.qResisted.contains(creature)) damage else damage - RESISTANCE_DIE

  // The Fighter's attack on the Goblin, and Cleave's on the second creature.
  pure def fighterAttacks(state: State, hit: bool, cleave: CleaveAnswer): State = {
    val offered = cleaveIsOffered(state.qTurn, FIGHTER, hit)
    val cleaveHits = offered and cleave == Hits
    {
      ...state,
      qOffered: offered,
      qGoblinHp: state.qGoblinHp - (if (hit) afterResistance(state, GOBLIN, WEAPON_DIE + ABILITY_MODIFIER - RAY_DIE) else 0),
      qSecondHp: state.qSecondHp - (if (cleaveHits) afterResistance(state, SECOND, WEAPON_DIE - RAY_DIE) else 0),
      qResisted: state.qResisted
        .union(if (hit) Set(GOBLIN) else Set())
        .union(if (cleaveHits) Set(SECOND) else Set()),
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
      qResisted: Set(),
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
