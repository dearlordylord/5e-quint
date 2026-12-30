// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.REACTION_CASTING_TIME BATTLE.REACTION.OFFER_DECLINE_RESUME BATTLE.PROTOCOL.ZERO_HIT_POINT_MID_RESOLUTION

// Scorching Ray at two Warlocks, who may answer the damage of each ray with
// Hellish Rebuke before the next ray is rolled.
//
// RAW anchors, in .references/srd-5.2.1:
// - playing-the-game.md:697: "a Reaction takes place immediately after its
//   trigger unless the Reaction's description says otherwise."
// - rules-glossary.md:1507: an Unconscious creature is Prone, and a Prone one has
//   Disadvantage on its attack rolls.
// ASSUMPTIONS.md A180: every ray is aimed before the first roll. A190: the rays
// that are left still strike, though a Reaction drops or kills their caster.
//
// Damage, death and Death Saving Throws come from their own cores. Left out: what
// the Rebuke costs, Critical Hits, and the caster's turn after the spell.

module battleRuntimeDamageReactionsBetweenRaysMbt {
  import battleRuntimeAfterDamageSaveReaction.* from "./battle-runtime-after-damage-save-reaction"
  import battleRuntimeZeroHitPointMidResolution.* from "./battle-runtime-zero-hit-point-mid-resolution"
  import zeroHitPointLifecycle.* from "../shared-algebras/proofs/rule-core/zero-hit-point-lifecycle"

  type Warlock = { hitPoints: int, reactionAvailable: bool }

  pure val RAY_DAMAGE: int = 6
  pure val REBUKE_DIE: int = 10
  pure val WARLOCK_HIT_POINTS: int = 60
  // Whom the first Rebuke kills, whom it drops, and whom it only hurts.
  pure val CASTERS: Set[(int, int)] = Set((10, 10), (20, 50), (30, 50), (90, 90))

  var qCaster: BeamCreature
  var qWarlocks: str -> Warlock
  // The rays still to roll.
  var qAimed: List[str]
  // "acts", "attackRoll", "rolledDice" or "afterDamage", and whom it is about.
  var qQuestion: { kind: str, target: str }
  var qHasCast: bool

  pure val nothing: { kind: str, target: str } = { kind: "acts", target: "" }

  pure def nextRay(aimed: List[str]): { kind: str, target: str } =
    if (aimed.length() == 0) nothing else { kind: "attackRoll", target: aimed[0] }

  action init = {
    nondet hitPoints = CASTERS.oneOf()
    all {
      qCaster' = standingBeamCreature(hitPoints._1, hitPoints._2),
      qWarlocks' = Set("B", "C").mapBy(_ => {
        hitPoints: WARLOCK_HIT_POINTS,
        reactionAvailable: true,
      }),
      qAimed' = [],
      qQuestion' = nothing,
      qHasCast' = false,
    }
  }

  action goesOn(
    caster: BeamCreature,
    warlocks: str -> Warlock,
    aimed: List[str],
    question: { kind: str, target: str },
  ): bool = all {
    qCaster' = caster,
    qWarlocks' = warlocks,
    qAimed' = aimed,
    qQuestion' = question,
    qHasCast' = true,
  }

  action aims = {
    nondet first = Set("B", "C").oneOf()
    nondet second = Set("B", "C").oneOf()
    nondet third = Set("B", "C").oneOf()
    val aimed = [first, second, third]
    all {
      not(qHasCast),
      goesOn(qCaster, qWarlocks, aimed, nextRay(aimed)),
    }
  }

  action rolls = {
    nondet hits = Set(true, false).oneOf()
    all {
      qQuestion.kind == "attackRoll",
      if (hits)
        goesOn(qCaster, qWarlocks, qAimed, { kind: "rolledDice", target: qAimed[0] })
      else
        goesOn(qCaster, qWarlocks, qAimed.tail(), nextRay(qAimed.tail())),
    }
  }

  // Whoever the ray hurt is asked now, and not after the last ray.
  action dealsDamage = {
    val target = qQuestion.target
    val warlocks = qWarlocks.setBy(target, warlock => {
      ...warlock,
      hitPoints: warlock.hitPoints - RAY_DAMAGE,
    })
    val asked = afterDamageSaveReactionEligible(
      true,
      not(qCaster.vitals.dead),
      true,
      warlocks.get(target).reactionAvailable,
      true,
    )
    all {
      qQuestion.kind == "rolledDice",
      goesOn(
        qCaster,
        warlocks,
        qAimed.tail(),
        if (asked) { kind: "afterDamage", target: target } else nextRay(qAimed.tail()),
      ),
    }
  }

  action rebukes = {
    nondet saveSucceeded = Set(true, false).oneOf()
    val full = REBUKE_DIE * afterDamageSaveReactionDamageDice(1, 2)
    val damage = if (saveSucceeded) full / 2 else full
    all {
      qQuestion.kind == "afterDamage",
      saveSucceeded implies not(qCaster.vitals.unconscious),
      goesOn(
        beamCreatureAfterDamage(qCaster, damage, false),
        qWarlocks.setBy(qQuestion.target, warlock => { ...warlock, reactionAvailable: false }),
        qAimed,
        nextRay(qAimed),
      ),
    }
  }

  action passes = all {
    qQuestion.kind == "afterDamage",
    goesOn(qCaster, qWarlocks, qAimed, nextRay(qAimed)),
  }

  // The next battle, so that a trace plays more than one.
  action another = all {
    qHasCast,
    qQuestion == nothing,
    init,
  }

  action step = any {
    aims,
    rolls,
    dealsDamage,
    rebukes,
    passes,
    another,
  }
}
