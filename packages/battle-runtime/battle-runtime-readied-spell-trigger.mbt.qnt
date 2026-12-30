// SRD 5.2.1: rules-glossary.md:1194 (Reaction), 1198-1208 (Ready).
// A readies a cantrip for an attack that hits, or for damage, and ends its
// turn. B and C then attack each other. A is asked at the trigger it chose and
// never between: at any other moment nobody is offered the release. Asked, A
// lets the spell go with its Reaction or ignores the trigger and holds on. What
// it still holds when its next turn begins is over.
module battleRuntimeReadiedSpellTriggerMbt {
  import actionTurnProcedures.* from "../shared-algebras/proofs/rule-core/action-turn-procedures"
  import reactionsContinuationsConcentration.* from "../shared-algebras/proofs/rule-core/reactions-continuations-concentration"

  // What the table sees: whose turn it is, what is asked, and whether the
  // battle offers to let the spell go now.
  type Table = {
    actor: str,
    question: str,
    releaseOffered: bool,
    held: bool,
    reaction: bool,
    concentrates: bool,
    bHitPoints: int,
    cHitPoints: int,
  }
  type Caster = { held: bool, reaction: ReactionProtocolState }

  var table: Table
  var caster: Caster
  var trigger: str
  var attacked: bool

  pure val fighters = Set("B", "C")
  pure val longswordDamage = 5 + 3
  pure val rayDamage = 4
  pure def other(who: str): str = if (who == "B") "C" else "B"

  // The rule core takes the Reaction only in the window of a readied spell.
  pure def taken(now: Caster): { turn: TurnProcedureState, reactionWindow: ReactionWindowState } =
    resolveReactionChoice(
      now.reaction.reactor.turn, now.reaction.reactionWindow, TakeReadiedSpellReaction
    )
  pure def canRelease(now: Caster): bool = all {
    now.held,
    now.reaction.concentration.reactor == Concentrating,
    taken(now).reactionWindow != now.reaction.reactionWindow,
  }
  pure def released(now: Caster): Caster = {
    held: false,
    reaction: {
      ...now.reaction,
      reactor: now.reaction.reactor.with("turn", taken(now).turn),
      reactionWindow: taken(now).reactionWindow,
      concentration: endConcentration(now.reaction.concentration, Reactor),
    },
  }

  pure def seen(now: Caster, before: Table): Table = {
    ...before,
    releaseOffered: canRelease(now),
    held: now.held,
    reaction: now.reaction.reactor.turn.reactionAvailable,
    concentrates: now.reaction.concentration.reactor == Concentrating,
  }

  pure val nobody: Table = {
    actor: "", question: "", releaseOffered: false, held: false, reaction: true,
    concentrates: false, bHitPoints: 60, cHitPoints: 60,
  }
  pure val rested: Caster = { held: false, reaction: initialReactionProtocolState }
  pure val holding: Caster = {
    held: true,
    reaction: initialReactionProtocolState.with(
      "concentration", startConcentration(initialReactionProtocolState.concentration, Reactor, true)
    ),
  }

  action init = all {
    table' = nobody,
    caster' = rested,
    trigger' = "",
    attacked' = false,
  }

  action becomes(now: Table, casterNow: Caster): bool = all {
    table' = seen(casterNow, now),
    caster' = casterNow,
    trigger' = trigger,
  }

  action readies = {
    nondet saved = oneOf(Set(true, false))
    nondet waitsFor = oneOf(Set("attackHit", "afterDamage"))
    all {
      table.actor == "",
      saved or not(saved),
      table' = seen(holding, { ...table, actor: "A", question: "acts" }),
      caster' = holding,
      trigger' = waitsFor,
      attacked' = false,
    }
  }

  // The window that `event` opens, if A waits for it and can still answer.
  def windowAt(event: str, now: Caster): Caster =
    if (event == trigger and now.held)
      { ...now, reaction: now.reaction.with(
          "reactionWindow",
          offerReactionWindow(now.reaction.reactionWindow, ReadiedSpellReactionWindow)) }
    else now
  pure def hurt(now: Table, who: str, amount: int): Table =
    if (who == "B") now.with("bHitPoints", now.bHitPoints - amount)
    else now.with("cHitPoints", now.cHitPoints - amount)

  // The attack up to what its hit asks: A about its spell, or the damage.
  action attacks = {
    nondet hits = oneOf(Set(true, false))
    val atHit = if (hits) windowAt("attackHit", caster) else caster
    all {
      table.question == "acts", fighters.contains(table.actor), not(attacked),
      becomes(
        { ...table, question:
            if (not(hits)) "acts" else if (canRelease(atHit)) "attackHit" else "rolledDice" },
        atHit
      ),
      attacked' = true,
    }
  }
  action rollsDamage = {
    val after = windowAt("afterDamage", caster)
    all {
      table.question == "rolledDice",
      becomes(
        hurt({ ...table, question: if (canRelease(after)) "afterDamage" else "acts" },
          other(table.actor), longswordDamage),
        after
      ),
      attacked' = attacked,
    }
  }

  // After the hit's window comes its damage; after the damage's, the turn.
  pure def afterWindow(question: str): str =
    if (question == "attackHit") "rolledDice" else "acts"

  action releases = {
    nondet target = oneOf(fighters)
    nondet hits = oneOf(Set(true, false))
    all {
      table.releaseOffered,
      becomes(
        hurt({ ...table, question: afterWindow(table.question) }, target,
          if (hits) rayDamage else 0),
        released(caster)
      ),
      attacked' = attacked,
    }
  }
  action ignores = all {
    table.releaseOffered,
    becomes(
      { ...table, question: afterWindow(table.question) },
      { ...caster, reaction: caster.reaction.with(
          "reactionWindow", declineReactionWindow(caster.reaction.reactionWindow)) }
    ),
    attacked' = attacked,
  }

  // The round ends where A's next turn begins.
  action endsTurn = all {
    table.question == "acts", trigger != "over",
    if (table.actor == "C") all {
      table' = seen(rested, { ...table, actor: "A" }),
      caster' = rested,
      trigger' = "over",
    } else becomes({ ...table, actor: if (table.actor == "A") "B" else "C" }, caster),
    attacked' = false,
  }

  action step = any {
    readies, attacks, rollsDamage, releases, ignores, endsTurn,
  }

  val offeredOnlyAtItsTrigger = table.releaseOffered implies table.question == trigger
  // Violated by a run that shows the spell let go on C's turn, once B's hit was
  // ignored.
  val neverReleasedLater =
    not(table.actor == "C" and not(table.held) and trigger != "over" and attacked)
}
