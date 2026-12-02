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

  // A use whose trigger fired at a point. optional: its text says its owner
  // "can" use it. choices: the answers its decision offers, decline among
  // them ("use", or one of its effects). followUpSteps: the steps each
  // choice's effect asks for (JUST_HAPPENS's, for a use that just happens).
  type OfferedUse = {
    point: OutcomePoint,
    useRef: str,
    optional: bool,
    choices: Set[str],
    followUpSteps: Set[ChoiceStep],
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

  // A decision is valid only for an optional use its trigger offered at that
  // point, with one of the choices that use offers, and each such use has at
  // most one decision. A decision for a use the point did not offer would run a
  // use where its trigger did not fire.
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
  }

  // The optional uses still waiting for their owner's decision.
  pure def awaitingDecision(
    point: OutcomePoint,
    offered: Set[OfferedUse],
    decisions: Set[UseDecision],
  ): Set[str] =
    offeredAt(point, offered)
      .filter(u => u.optional)
      .filter(u => not(decisionsAt(point, decisions).exists(d => d.useRef == u.useRef)))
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

  // The order the person whose turn it is gives the optional uses at a point.
  type UseOrder = {
    point: OutcomePoint,
    useRefs: List[str],
  }

  pure def optionalUseRefsAt(point: OutcomePoint, offered: Set[OfferedUse]): Set[str] =
    offeredAt(point, offered).filter(u => u.optional).map(u => u.useRef)

  pure def ordersAt(point: OutcomePoint, orders: Set[UseOrder]): Set[UseOrder] =
    orders.filter(o => o.point == point)

  // A point asks for an order only when two or more optional uses happen at
  // it; one use happens alone.
  pure def orderAsked(point: OutcomePoint, offered: Set[OfferedUse]): bool =
    optionalUseRefsAt(point, offered).size() >= 2

  pure def listsEachOnce(useRefs: List[str], expected: Set[str]): bool = and {
    useRefs.length() == expected.size(),
    useRefs.foldl(Set(), (listed, useRef) => listed.union(Set(useRef))) == expected,
  }

  // An order is valid only where the point asks for one, lists each optional
  // use offered there once, and is given once.
  pure def orderValid(
    point: OutcomePoint,
    offered: Set[OfferedUse],
    orders: Set[UseOrder],
  ): bool = and {
    ordersAt(point, orders).forall(o =>
      orderAsked(point, offered) and listsEachOnce(o.useRefs, optionalUseRefsAt(point, offered))
    ),
    ordersAt(point, orders).size() <= 1,
  }

  // The optional use whose decision is asked next: the first in the order
  // that its owner has not answered, or the one optional use when no order is
  // asked. Nothing is asked while the order itself is awaited.
  pure def nextAwaitedDecision(
    point: OutcomePoint,
    offered: Set[OfferedUse],
    orders: Set[UseOrder],
    decisions: Set[UseDecision],
  ): Set[str] =
    val undecided = awaitingDecision(point, offered, decisions)
    if (not(orderAsked(point, offered)))
      undecided
    else
      ordersAt(point, orders).fold(Set(), (asked, o) =>
        o.useRefs.foldl(asked, (found, useRef) =>
          if (found == Set() and undecided.contains(useRef)) Set(useRef) else found
        )
      )
}
