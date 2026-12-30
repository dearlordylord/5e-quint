// SRD 5.2.1: rules-glossary.md:1197-1206; playing-the-game.md:693-697,939,1100;
// spells.md:3129. docs/assumptions: A160, A190.
// B walks past C and D, or hits C with a Longsword. Each of these asks somebody
// for a Reaction. C and D may hold a readied step or attack, and B's walk or
// attack is its trigger, so the table can report it while the question is open.
// A creature has one Reaction: whichever way it spends it, no question asks it
// again. When nobody is left to ask, B's walk or attack goes on.
module battleRuntimeReadyInOpenWindowMbt {
  type Battle = {
    actor: str,
    // "acts", or the trigger of the open Reaction window.
    question: str,
    asked: Set[str],
    walkerHp: int,
    struckHp: int,
    // Feet of B's movement, while its turn lasts.
    feetSpent: int,
    reactions: Set[str],
    steps: Set[str],
    attacks: Set[str],
  }

  var battle: Battle
  // The question that waits under a reported Ready trigger.
  var waiting: { question: str, asked: Set[str] }
  var actionLeft: bool

  pure val watchers = Set("C", "D")
  pure val walk = 10
  pure val speed = 30
  pure val longswordDamage = 5 + 3
  pure val rebukeDamage = 5 + 5
  pure val nothingWaits: { question: str, asked: Set[str] } = { question: "acts", asked: Set() }

  action init = all {
    battle' = {
      actor: "", question: "", asked: Set(), walkerHp: 0, struckHp: 0, feetSpent: 0,
      reactions: Set(), steps: Set(), attacks: Set(),
    },
    waiting' = nothingWaits,
    actionLeft' = true,
  }

  action begin(hitPoints: int, cHolds: str, dHolds: str): bool = all {
    battle.actor == "",
    battle' = {
      actor: "B", question: "acts", asked: Set(), walkerHp: hitPoints, struckHp: 20, feetSpent: 0,
      reactions: watchers,
      steps: watchers.filter(who => (if (who == "C") cHolds else dHolds) == "step"),
      attacks: watchers.filter(who => (if (who == "C") cHolds else dHolds) == "attack"),
    },
    waiting' = nothingWaits,
    actionLeft' = actionLeft,
  }

  action prepare = {
    nondet saved = oneOf(Set(true, false))
    nondet hitPoints = oneOf(Set(8, 24))
    nondet cHolds = oneOf(Set("nothing", "step", "attack"))
    nondet dHolds = oneOf(Set("nothing", "step", "attack"))
    all { saved or not(saved), begin(hitPoints, cHolds, dHolds) }
  }
  action prepareHeld = {
    nondet saved = oneOf(Set(true, false))
    nondet hitPoints = oneOf(Set(8, 24))
    nondet cHolds = oneOf(Set("step", "attack"))
    nondet dHolds = oneOf(Set("step", "attack"))
    all { saved or not(saved), begin(hitPoints, cHolds, dHolds) }
  }

  // Asks everybody of the question who still has a Reaction. With nobody to
  // ask, what was interrupted goes on: a walk only if the walker is still up.
  pure def goesOn(now: Battle, question: str, asked: Set[str]): Battle = {
    val able = asked.intersect(now.reactions)
    if (now.walkerHp > 0 and able != Set())
      { ...now, question: question, asked: able }
    else {
      ...now, question: "acts", asked: Set(),
      feetSpent:
        if (question == "opportunityAttack" and now.walkerHp > 0) now.feetSpent + walk
        else now.feetSpent,
    }
  }
  pure def reacted(now: Battle, who: str, damage: int): Battle = {
    ...now,
    reactions: now.reactions.exclude(Set(who)),
    walkerHp: if (now.walkerHp > damage) now.walkerHp - damage else 0,
  }
  pure def released(now: Battle, who: str, damage: int): Battle = {
    ...reacted(now, who, damage),
    steps: now.steps.exclude(Set(who)),
    attacks: now.attacks.exclude(Set(who)),
  }

  action becomes(changed: Battle): bool = all {
    battle' = changed, waiting' = waiting, actionLeft' = actionLeft,
  }

  action walks = all {
    battle.question == "acts", battle.actor == "B", battle.walkerHp > 0,
    battle.feetSpent + walk <= speed,
    becomes(goesOn(battle, "opportunityAttack", watchers)),
  }
  action strikes = all {
    battle.question == "acts", battle.actor == "B", battle.walkerHp > longswordDamage, actionLeft,
    battle' = goesOn(
      battle.with("struckHp", battle.struckHp - longswordDamage), "afterDamage", Set("C")
    ),
    waiting' = waiting,
    actionLeft' = false,
  }

  action reports = {
    nondet who = oneOf(watchers)
    all {
      battle.question.in(Set("acts", "opportunityAttack", "afterDamage")),
      battle.actor == "B", battle.walkerHp > 0,
      battle.reactions.contains(who),
      battle.steps.union(battle.attacks).contains(who),
      battle' = { ...battle, question: "reportedReadyTrigger", asked: Set(who) },
      waiting' = { question: battle.question, asked: battle.asked },
      actionLeft' = actionLeft,
    }
  }
  action returnsTo(now: Battle): bool = all {
    battle.question == "reportedReadyTrigger",
    battle' = goesOn(now, waiting.question, waiting.asked),
    waiting' = nothingWaits,
    actionLeft' = actionLeft,
  }
  action ignoresTrigger = returnsTo(battle)
  action takesStep = {
    nondet who = oneOf(battle.asked)
    all { battle.steps.contains(who), returnsTo(released(battle, who, 0)) }
  }
  action releasesAttack = {
    nondet who = oneOf(battle.asked)
    nondet hits = oneOf(Set(true, false))
    all {
      battle.attacks.contains(who),
      returnsTo(released(battle, who, if (hits) longswordDamage else 0)),
    }
  }

  action passes = {
    nondet who = oneOf(battle.asked)
    all {
      battle.question.in(Set("opportunityAttack", "afterDamage")),
      becomes(goesOn(battle, battle.question, battle.asked.exclude(Set(who)))),
    }
  }
  action opportunityAttack = {
    nondet who = oneOf(battle.asked)
    nondet hits = oneOf(Set(true, false))
    all {
      battle.question == "opportunityAttack",
      becomes(goesOn(
        reacted(battle, who, if (hits) longswordDamage else 0), battle.question, battle.asked
      )),
    }
  }
  action rebukes = all {
    battle.question == "afterDamage",
    becomes(goesOn(reacted(battle, "C", rebukeDamage), battle.question, battle.asked)),
  }

  // C's next turn begins: its Reaction is back, and what it readied is over.
  action endsTurn = all {
    battle.question == "acts", battle.actor == "B",
    becomes({
      ...battle, actor: "C", feetSpent: 0,
      reactions: battle.reactions.union(Set("C")),
      steps: battle.steps.exclude(Set("C")),
      attacks: battle.attacks.exclude(Set("C")),
    }),
  }

  action step = any {
    prepare, walks, strikes, reports, ignoresTrigger, takesStep, releasesAttack,
    passes, opportunityAttack, rebukes, endsTurn,
  }
  // Everybody holds a response and nobody answers in another way, so every
  // question that opens is emptied by readied responses.
  action stepOnlyReleases = any {
    prepareHeld, walks, strikes, reports, takesStep, releasesAttack, endsTurn,
  }
}
