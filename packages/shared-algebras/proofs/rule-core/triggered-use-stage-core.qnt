// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
module triggeredUseStageCore {
  // A Triggered Use is a feature whose Attack Outcome Trigger fires at one
  // Outcome Point of one attack (UBIQUITOUS_LANGUAGE.md), and whose effect then
  // happens at that point.
  //
  // .references/srd-5.2.1/equipment.md "Mastery Properties": Push "If you hit
  // a creature with this weapon, you can push the creature"; Topple "If you hit
  // a creature with this weapon, you can force the creature to make a
  // Constitution saving throw"; Slow "If you hit a creature with this weapon
  // and deal damage to it, you can reduce its Speed"; Graze "If your attack
  // roll with this weapon misses a creature, you can deal damage". Each "you
  // can" is the owner's choice, so the use is offered with a decision. Sap "If
  // you hit a creature with this weapon, that creature has Disadvantage" just
  // happens, so it is not asked.
  //
  // .references/srd-5.2.1/classes.md "Level 5: Stunning Strike": "Once per
  // turn when you hit a creature with a Monk weapon or an Unarmed Strike, you
  // can expend 1 Focus Point to attempt a stunning strike. The target must make
  // a Constitution saving throw." "Level 3: Open Hand Technique": "Whenever you
  // hit a creature with an attack granted by your Flurry of Blows, you can
  // impose one of the following effects on that target": Addle (no save), Push
  // (a Strength save) or Topple (a Dexterity save). A use whose owner picks one
  // of its effects is offered with those effects as its choices, plus decline,
  // and each effect asks for its own follow-up steps.
  //
  // .references/srd-5.2.1/rules-glossary.md "Simultaneous Effects": "If two or
  // more things happen at the same time on a turn, the person at the game
  // table—player or GM—whose turn it is decides the order in which those
  // things happen." Two or more optional uses at one point are ordered by that
  // person, and each owner decides when their use's turn in that order comes
  // (ASSUMPTIONS.md A88).

  // One event of one attack at which features fire.
  type OutcomePoint = {
    attackRoll: str,
    outcome: str,
  }

  // The answer that leaves an offered use unused.
  pure val DECLINE = "decline"

  // The one effect of a use that just happens, which no decision chooses.
  pure val JUST_HAPPENS = "justHappens"

  // A follow-up step one choice of a use asks for (Topple's "save").
  type ChoiceStep = {
    choice: str,
    step: str,
  }

  // Independent effects are ordered separately. Attack damage modifiers
  // join one damage event and are decided together at its stage (A88).
  type UseTiming = IndependentEffect | AttackDamageModifier

  // A use whose trigger fired at a point. optional: its text says its owner
  // "can" use it. choices: the answers its decision offers, decline among
  // them ("use", or one of its effects). followUpSteps: the steps each
  // choice's effect asks for (JUST_HAPPENS's, for a use that just happens).
  // spendsBonusAction: whether using it takes the attacker's Bonus Action, as
  // casting a smite does (.references/srd-5.2.1/spells.md "Divine Smite":
  // "Bonus Action, which you take immediately after hitting a target").
  type OfferedUse = {
    point: OutcomePoint,
    useRef: str,
    optional: bool,
    timing: UseTiming,
    choices: Set[str],
    followUpSteps: Set[ChoiceStep],
    spendsBonusAction: bool,
  }

  // The owner's answer for one offered use: one of its choices.
  type UseDecision = {
    point: OutcomePoint,
    useRef: str,
    choice: str,
  }

  // A fill for a step a chosen use's effect asks for, such as Topple's
  // saving throw.
  type FollowUpFill = {
    point: OutcomePoint,
    useRef: str,
    step: str,
  }

  pure def decisionsAt(point: OutcomePoint, decisions: Set[UseDecision]): Set[UseDecision] =
    decisions.filter(d => d.point == point)

  pure def offeredAt(point: OutcomePoint, offered: Set[OfferedUse]): Set[OfferedUse] =
    offered.filter(u => u.point == point)

  // The uses taken at the point that spend the attacker's Bonus Action.
  pure def bonusActionUsesTaken(
    point: OutcomePoint,
    offered: Set[OfferedUse],
    decisions: Set[UseDecision],
  ): Set[OfferedUse] =
    offeredAt(point, offered)
      .filter(u => u.spendsBonusAction)
      .filter(u => decisionsAt(point, decisions).exists(d =>
        d.useRef == u.useRef and d.choice != DECLINE
      ))

  // A decision is valid only for an optional use its trigger offered at that
  // point, with one of the choices that use offers, and each such use has at
  // most one decision. A decision for a use the point did not offer would run a
  // use where its trigger did not fire. "You can take only one Bonus Action on
  // your turn" (.references/srd-5.2.1/playing-the-game.md "Bonus Actions"), so
  // at most one use that spends it is taken.
  pure def decisionsValid(
    point: OutcomePoint,
    offered: Set[OfferedUse],
    decisions: Set[UseDecision],
  ): bool = and {
    decisionsAt(point, decisions).forall(d =>
      offeredAt(point, offered).exists(u =>
        u.useRef == d.useRef and u.optional and u.choices.contains(d.choice)
      )
    ),
    decisionsAt(point, decisions).forall(d1 =>
      decisionsAt(point, decisions).forall(d2 =>
        d1.useRef == d2.useRef implies d1 == d2
      )
    ),
    bonusActionUsesTaken(point, offered, decisions).size() <= 1,
  }

  // The optional uses still waiting for their owner's decision. Once a use took
  // the Bonus Action, the other uses that need it have nothing left to decide.
  pure def awaitingDecision(
    point: OutcomePoint,
    offered: Set[OfferedUse],
    decisions: Set[UseDecision],
  ): Set[str] =
    offeredAt(point, offered)
      .filter(u => u.optional)
      .filter(u => not(decisionsAt(point, decisions).exists(d => d.useRef == u.useRef)))
      .filter(u => not(
        u.spendsBonusAction and bonusActionUsesTaken(point, offered, decisions) != Set()
      ))
      .map(u => u.useRef)

  // The uses whose effects happen at the point: every use that just happens,
  // and every optional use its owner answered with anything but decline.
  pure def usesThatRun(
    point: OutcomePoint,
    offered: Set[OfferedUse],
    decisions: Set[UseDecision],
  ): Set[str] =
    offeredAt(point, offered)
      .filter(u =>
        not(u.optional)
          or decisionsAt(point, decisions).exists(d =>
            d.useRef == u.useRef and d.choice != DECLINE
          )
      )
      .map(u => u.useRef)

  // The effect a use that runs at the point causes: the choice its owner
  // made, or, for a use that just happens, its one effect.
  pure def effectsThatRun(
    point: OutcomePoint,
    offered: Set[OfferedUse],
    decisions: Set[UseDecision],
  ): Set[(str, str)] =
    offeredAt(point, offered)
      .filter(u => not(u.optional))
      .map(u => (u.useRef, JUST_HAPPENS))
      .union(
        decisionsAt(point, decisions)
          .filter(d => d.choice != DECLINE)
          .map(d => (d.useRef, d.choice))
      )

  // A follow-up fill is valid only for a step that the effect of a use that
  // runs at its point asks for: Open Hand's Addle asks for no save.
  pure def followUpsValid(
    point: OutcomePoint,
    offered: Set[OfferedUse],
    decisions: Set[UseDecision],
    followUps: Set[FollowUpFill],
  ): bool =
    followUps
      .filter(f => f.point == point)
      .forall(f =>
        offeredAt(point, offered).exists(u =>
          u.useRef == f.useRef
            and effectsThatRun(point, offered, decisions).exists(e =>
              e._1 == f.useRef
                and u.followUpSteps.contains({ choice: e._2, step: f.step })
            )
        )
      )

  // The things that happen at the same time at a point: each optional use
  // offered there as an independent effect and, at a weapon attack's hit,
  // the attack's damage. Damage modifiers join that one damage event. Anentropic
  // ruled the hit's effects and the damage one ordered set, with the uses
  // ordered after the damage decided once it is dealt (ASSUMPTIONS.md A88).
  type SimultaneousEffect =
    | TriggeredUse(str)
    | AttackDamage

  // The order the person whose turn it is gives the things at a point.
  type SimultaneousEffectOrder = {
    point: OutcomePoint,
    effects: List[SimultaneousEffect],
  }

  pure def independentlyOrderedUseRefsAt(point: OutcomePoint, offered: Set[OfferedUse]): Set[str] =
    offeredAt(point, offered)
      .filter(u => u.optional and u.timing == IndependentEffect)
      .map(u => u.useRef)

  // damagePoints: the points whose attack's damage happens there, beside the
  // uses (a weapon attack's hit).
  pure def simultaneousEffectsAt(
    point: OutcomePoint,
    offered: Set[OfferedUse],
    damagePoints: Set[OutcomePoint],
  ): Set[SimultaneousEffect] =
    independentlyOrderedUseRefsAt(point, offered)
      .map(useRef => TriggeredUse(useRef))
      .union(if (damagePoints.contains(point)) Set(AttackDamage) else Set())

  pure def ordersAt(
    point: OutcomePoint,
    orders: Set[SimultaneousEffectOrder],
  ): Set[SimultaneousEffectOrder] =
    orders.filter(o => o.point == point)

  // A point asks for an order only when two or more things happen at it: two
  // optional uses, or one and the attack's damage. One thing happens alone.
  pure def orderAsked(
    point: OutcomePoint,
    offered: Set[OfferedUse],
    damagePoints: Set[OutcomePoint],
  ): bool =
    simultaneousEffectsAt(point, offered, damagePoints).size() >= 2

  pure def listsEachOnce(
    effects: List[SimultaneousEffect],
    expected: Set[SimultaneousEffect],
  ): bool = and {
    effects.length() == expected.size(),
    effects.foldl(Set(), (listed, effect) => listed.union(Set(effect))) == expected,
  }

  // An order is valid only where the point asks for one, lists each thing
  // that happens there once, and is given once.
  pure def orderValid(
    point: OutcomePoint,
    offered: Set[OfferedUse],
    damagePoints: Set[OutcomePoint],
    orders: Set[SimultaneousEffectOrder],
  ): bool = and {
    ordersAt(point, orders).forall(o =>
      orderAsked(point, offered, damagePoints)
        and listsEachOnce(o.effects, simultaneousEffectsAt(point, offered, damagePoints))
    ),
    ordersAt(point, orders).size() <= 1,
  }

  // The optional uses whose decisions are asked next: damage modifiers are
  // asked together at the damage stage, before damage is dealt. An
  // independent use is the first in the order that its owner has not
  // answered, or the one independently ordered use when no order is
  // asked. Nothing is asked while the order itself is awaited, and a use
  // ordered after the attack's damage is not asked until the damage is dealt.
  pure def nextAwaitedDecision(
    point: OutcomePoint,
    offered: Set[OfferedUse],
    damagePoints: Set[OutcomePoint],
    orders: Set[SimultaneousEffectOrder],
    decisions: Set[UseDecision],
    damageDealt: bool,
  ): Set[str] =
    val undecided = awaitingDecision(point, offered, decisions)
    val damageUses = offeredAt(point, offered)
      .filter(u => u.timing == AttackDamageModifier)
      .map(u => u.useRef)
      .intersect(undecided)
    val independentUses = undecided.exclude(damageUses)
    if (not(orderAsked(point, offered, damagePoints)))
      if (independentUses != Set()) independentUses
      else if (not(damageDealt)) damageUses
      else Set()
    else
      ordersAt(point, orders).fold(Set(), (asked, o) => {
        val search = o.effects.foldl((asked, false), (search, effect) =>
          if (search._1 != Set() or search._2)
            search
          else
            match effect {
              | AttackDamage =>
                  if (not(damageDealt)) (damageUses, true) else search
              | TriggeredUse(useRef) =>
                  if (independentUses.contains(useRef)) (Set(useRef), false) else search
            }
        )
        if (search._1 != Set() or search._2 or damagePoints.contains(point) or damageDealt)
          search._1
        else damageUses
      })
}
