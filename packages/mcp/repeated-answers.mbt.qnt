// An answer that a host sends twice, at a table where two attacks ask alike.
//
// The Ape's Multiattack makes two Fist attacks, each +5 to hit for 1d4 + 3
// Bludgeoning damage (SRD 5.2.1, animals.md:208-210). The Wizard concentrates,
// and may cast Shield when an attack roll hits it: "you have a +5 bonus to AC,
// including against the triggering attack" (spells.md:4914-4915). Damage asks
// for a Concentration save (rules-glossary.md:457).
//
// Both attacks ask the same questions, so an answer names the attack too. An
// answer that names a question which is over is refused and changes nothing. The
// SRD has no such rule: it is the contract between the tools and their host.
module repeatedAnswersMbt {
  type Question =
    | AttackTarget
    | AttackRoll
    | ShieldDecision
    | DamageDice
    | ConcentrationSave
    | NoQuestion

  type Asked = { question: Question, attack: int }

  // How the roll compares with the Wizard's Armor Class, without and with Shield.
  type Roll = Misses | HitsUnlessShielded | HitsThroughShield

  type Table = {
    open: Asked,
    // The answers that were taken, in the order in which the host sent them.
    given: List[Asked],
    roll: Roll,
    reactionAvailable: bool,
    shielded: bool,
    concentrating: bool,
    // Hit Points lost to the attacks that are over.
    damageTaken: int,
    rolledDamage: int,
    lastWasRefused: bool,
  }

  var table: Table

  pure val ATTACKS = 2
  pure val FIST_BONUS_DAMAGE = 3

  pure def asks(state: Table, question: Question): Table = {
    ...state,
    open: { question: question, attack: state.open.attack },
    given: state.given.append(state.open),
    lastWasRefused: false,
  }

  pure def attackEnds(state: Table): Table = {
    val following = state.open.attack + 1
    {
      ...state,
      open: {
        question: if (following > ATTACKS) NoQuestion else AttackTarget,
        attack: following,
      },
      given: state.given.append(state.open),
      damageTaken: state.damageTaken + state.rolledDamage,
      rolledDamage: 0,
      lastWasRefused: false,
    }
  }

  pure def hits(state: Table): bool = match state.roll {
    | Misses => false
    | HitsUnlessShielded => not(state.shielded)
    | HitsThroughShield => true
  }

  // The spell is Haste: "When the spell ends, the target is Incapacitated"
  // (spells.md:3083), and then it takes no Reaction (rules-glossary.md:927).
  pure def canReact(state: Table): bool =
    state.reactionAvailable and state.concentrating

  action init = table' = {
    open: { question: AttackTarget, attack: 1 },
    given: List(),
    roll: Misses,
    reactionAvailable: true,
    shielded: false,
    concentrating: true,
    damageTaken: 0,
    rolledDamage: 0,
    lastWasRefused: false,
  }

  action chooseTarget = all {
    table.open.question == AttackTarget,
    table' = asks(table, AttackRoll),
  }

  action rollAttack = {
    nondet roll = Set(Misses, HitsUnlessShielded, HitsThroughShield).oneOf()
    val rolled = { ...table, roll: roll }
    all {
      table.open.question == AttackRoll,
      table' =
        if (not(hits(rolled))) attackEnds(rolled)
        else if (canReact(rolled)) asks(rolled, ShieldDecision)
        else asks(rolled, DamageDice),
    }
  }

  action decideShield = {
    nondet casts = Set(true, false).oneOf()
    val decided = {
      ...table,
      shielded: table.shielded or casts,
      reactionAvailable: table.reactionAvailable and not(casts),
    }
    all {
      table.open.question == ShieldDecision,
      table' =
        if (hits(decided)) asks(decided, DamageDice) else attackEnds(decided),
    }
  }

  action rollDamage = {
    nondet die = 1.to(4).oneOf()
    val rolled = { ...table, rolledDamage: die + FIST_BONUS_DAMAGE }
    all {
      table.open.question == DamageDice,
      table' =
        if (rolled.concentrating) asks(rolled, ConcentrationSave)
        else attackEnds(rolled),
    }
  }

  action saveConcentration = {
    nondet succeeds = Set(true, false).oneOf()
    all {
      table.open.question == ConcentrationSave,
      table' = attackEnds({ ...table, concentrating: succeeds }),
    }
  }

  // The host sends one of its earlier answers again, unchanged.
  action sendAgain = all {
    table.given.length() > 0,
    nondet earlier = table.given.indices().oneOf()
    table' = { ...table, lastWasRefused: table.given[earlier] != table.open },
  }

  // The same for an answer to the first attack's question of the open kind.
  action sendAgainForTheSameKind = {
    val alike = table.given.indices().filter(i =>
      table.given[i].question == table.open.question)
    all {
      alike.size() > 0,
      nondet earlier = alike.oneOf()
      table' = { ...table, lastWasRefused: table.given[earlier] != table.open },
    }
  }

  action step = any {
    chooseTarget,
    rollAttack,
    decideShield,
    rollDamage,
    saveConcentration,
    sendAgain,
    sendAgainForTheSameKind,
  }

  // No question that was answered is ever open again.
  val answeredStaysOver = table.given.indices().forall(i =>
    table.given[i] != table.open)
}
