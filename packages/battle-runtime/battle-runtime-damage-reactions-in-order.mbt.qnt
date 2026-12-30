// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.REACTION_CASTING_TIME BATTLE.REACTION.OFFER_DECLINE_RESUME

// One Burning Hands hurts several Warlocks, and each may answer it with Hellish
// Rebuke, one after another. What a Rebuke does to the caster decides whether the
// next Warlock still has somebody to answer.
//
// RAW anchors, in .references/srd-5.2.1:
// - spells.md:3134: "The creature that damaged you is momentarily surrounded by
//   green flames. It makes a Dexterity saving throw".
// - playing-the-game.md:697: a Reaction comes "immediately after its trigger".
// - rules-glossary.md:1513: an Unconscious creature fails Dexterity saves.
// ASSUMPTIONS.md A73 and A88: a dead creature makes no saves and is no target; a
// dying one is still alive.
//
// Damage, death and Death Saving Throws come from their own cores. Left out: what
// the Rebuke costs (battle-runtime-hellish-rebuke.mbt.qnt), and the caster's turn
// after the spell.

module battleRuntimeDamageReactionsInOrderMbt {
  import battleRuntimeAfterDamageSaveReaction.* from "./battle-runtime-after-damage-save-reaction"
  import battleRuntimeZeroHitPointMidResolution.* from "./battle-runtime-zero-hit-point-mid-resolution"
  import zeroHitPointLifecycle.* from "../shared-algebras/proofs/rule-core/zero-hit-point-lifecycle"

  type Warlock = {
    hitPoints: int,
    reactionAvailable: bool,
    slotsLeft: int,
  }

  // Each die shows 2 or, for the Rebuke, 10.
  pure val BURNING_HANDS_DAMAGE: int = 6
  pure val REBUKE_DIE: int = 10
  pure val WARLOCK_HIT_POINTS: int = 40
  pure val WARLOCK_SLOTS: int = 2
  pure val WARLOCKS: List[str] = ["B", "C", "D"]
  // Whom the first Rebuke kills, whom it drops, and whom it only hurts.
  pure val CASTERS: Set[(int, int)] = Set((4, 4), (10, 10), (20, 20), (20, 50), (45, 50), (90, 90))

  var qCaster: BeamCreature
  var qWarlocks: str -> Warlock
  // Hurt, and not asked yet. The first of them is the one that the battle asks.
  var qHurt: List[str]
  var qHasCast: bool

  pure def mayRebuke(caster: BeamCreature, warlock: Warlock): bool =
    afterDamageSaveReactionEligible(
      true,
      not(caster.vitals.dead),
      true,
      warlock.reactionAvailable,
      warlock.slotsLeft > 0,
    )

  // Passes over everybody who has nothing to answer with, or nobody to answer.
  pure def stillAsked(
    caster: BeamCreature,
    warlocks: str -> Warlock,
    hurt: List[str],
  ): List[str] =
    hurt.select(id => mayRebuke(caster, warlocks.get(id)))

  action init = {
    nondet hitPoints = CASTERS.oneOf()
    all {
      qCaster' = standingBeamCreature(hitPoints._1, hitPoints._2),
      qWarlocks' = Set("B", "C", "D").mapBy(_ => {
        hitPoints: WARLOCK_HIT_POINTS,
        reactionAvailable: true,
        slotsLeft: WARLOCK_SLOTS,
      }),
      qHurt' = [],
      qHasCast' = false,
    }
  }

  // The creator of a Cone may stand in it, and is hurt with the others.
  action casts = {
    nondet count = Set(1, 2, 3).oneOf()
    nondet casterToo = Set(true, false).oneOf()
    val burned = WARLOCKS.slice(0, count)
    val caster =
      if (casterToo) beamCreatureAfterDamage(qCaster, BURNING_HANDS_DAMAGE, false)
      else qCaster
    val warlocks = qWarlocks.keys().mapBy(id => {
      val warlock = qWarlocks.get(id)
      if (burned.select(name => name == id).length() == 0) warlock
      else { ...warlock, hitPoints: warlock.hitPoints - BURNING_HANDS_DAMAGE }
    })
    all {
      not(qHasCast),
      qHasCast' = true,
      qCaster' = caster,
      qWarlocks' = warlocks,
      qHurt' = stillAsked(caster, warlocks, burned),
    }
  }

  action rebukes = {
    nondet saveSucceeded = Set(true, false).oneOf()
    val id = qHurt[0]
    val full = REBUKE_DIE * afterDamageSaveReactionDamageDice(1, 2)
    val damage = if (saveSucceeded) full / 2 else full
    val caster = beamCreatureAfterDamage(qCaster, damage, false)
    val warlocks = qWarlocks.setBy(id, warlock => {
      ...warlock,
      reactionAvailable: false,
      slotsLeft: warlock.slotsLeft - 1,
    })
    all {
      qHurt.length() > 0,
      saveSucceeded implies not(qCaster.vitals.unconscious),
      qCaster' = caster,
      qWarlocks' = warlocks,
      qHurt' = stillAsked(caster, warlocks, qHurt.slice(1, qHurt.length())),
      qHasCast' = qHasCast,
    }
  }

  action passes = all {
    qHurt.length() > 0,
    qHurt' = qHurt.slice(1, qHurt.length()),
    qCaster' = qCaster,
    qWarlocks' = qWarlocks,
    qHasCast' = qHasCast,
  }

  // The next battle, so that a trace plays more than one.
  action another = all {
    qHasCast,
    qHurt.length() == 0,
    init,
  }

  action step = any {
    casts,
    rebukes,
    passes,
    another,
  }

  // Nobody is asked to answer the dead, and the dead take no more damage.
  val deadAreNotAnswered: bool = qCaster.vitals.dead implies qHurt.length() == 0
}
