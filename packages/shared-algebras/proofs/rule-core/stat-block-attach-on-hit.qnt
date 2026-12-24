// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.STAT_BLOCK.ATTACH_ON_HIT

// RAW anchors:
// - monsters-A-Z.md, Stirge, Proboscis: "While attached, the stirge can't make
//   Proboscis attacks [...] The stirge can detach itself by spending 5 feet of
//   its movement. The target or a creature within 5 feet of it can detach the
//   stirge as an action."
// - Cloaker, Attach: "[...] the cloaker can't make Attach attacks against other
//   targets. In addition, the cloaker halves the damage it takes (round down),
//   and the target takes the same amount of damage."
// - Darkmantle, Crush: "If the target is a Medium or smaller creature and the
//   darkmantle had Advantage on the attack roll, it covers the target [...]
//   While attached to a target, the darkmantle can attack only the target but
//   has Advantage on its attack rolls. Its Speed becomes 0 [...]"
// - rules-glossary.md, "Suffocation [Hazard]": "[...] gains 1 Exhaustion level at
//   the end of each of its turns. When a creature can breathe again, it removes
//   all levels of Exhaustion it gained from suffocating."
// - spells.md, "Death Ward": "If the spell is still in effect when the target is
//   subjected to an effect that would kill it instantly without dealing damage,
//   that effect is negated against the target, and the spell ends."
// - ASSUMPTIONS.md A154: the attached monster must detach before it moves, a
//   later hit with Advantage covers, several monsters that cover a creature
//   suffocate it once, the Cloaker's target takes the halved amount, and Death
//   Ward negates the sixth level of Exhaustion.
module statBlockAttachOnHit {
  type AttackLimit =
    | CannotRepeatThisAttack
    | RepeatsThisAttackOnlyAgainstTarget
    | AttacksOnlyTarget

  type Attack = { isAttachingAttack: bool, isAgainstTarget: bool }

  type Hit = { fits: bool, coversFittingTarget: bool, hadAdvantage: bool }

  type Attachment =
    | Unattached
    | Attached({ covering: bool })

  type DetachAttempt =
    | OwnMovement({ remainingFeetOnceOff: int })
    | TargetsAction({ checkSucceeds: bool })
    | OthersAction({ allowed: bool, within5Feet: bool, checkSucceeds: bool })
    | TableMovesThemApart

  type Host = {
    exhaustion: int,
    fromSuffocating: int,
    covers: int,
    immune: bool,
    deathWarded: bool,
  }

  pure val DETACH_MOVEMENT_FEET: int = 5
  pure val LETHAL_EXHAUSTION: int = 6

  pure def attachmentAfterHit(attachment: Attachment, hit: Hit): Attachment = {
    pure val hitCovers = hit.coversFittingTarget and hit.hadAdvantage
    match attachment {
      | Unattached => if (hit.fits) Attached({ covering: hitCovers }) else Unattached
      | Attached(state) => Attached({ covering: state.covering or hitCovers })
    }
  }

  pure def canMakeAttack(limit: AttackLimit, attack: Attack): bool =
    match limit {
      | CannotRepeatThisAttack => not(attack.isAttachingAttack)
      | RepeatsThisAttackOnlyAgainstTarget =>
          not(attack.isAttachingAttack) or attack.isAgainstTarget
      | AttacksOnlyTarget => attack.isAgainstTarget
    }

  /// What the attached Cloaker takes, and its target takes too.
  pure def sharedDamage(damageAfterDefenses: int): int = damageAfterDefenses / 2

  pure def detaches(attempt: DetachAttempt): bool =
    match attempt {
      | OwnMovement(monster) => monster.remainingFeetOnceOff >= DETACH_MOVEMENT_FEET
      | TargetsAction(taken) => taken.checkSucceeds
      | OthersAction(taken) => taken.allowed and taken.within5Feet and taken.checkSucceeds
      | TableMovesThemApart => true
    }

  pure def attachmentAfterAttempt(attachment: Attachment, attempt: DetachAttempt): Attachment =
    if (detaches(attempt)) Unattached else attachment

  pure def hostAfterItsTurn(host: Host): Host =
    if (host.covers == 0 or host.immune or host.exhaustion >= LETHAL_EXHAUSTION) host
    else if (host.deathWarded and host.exhaustion + 1 == LETHAL_EXHAUSTION)
      { ...host, deathWarded: false }
    else {
      ...host,
      exhaustion: host.exhaustion + 1,
      fromSuffocating: host.fromSuffocating + 1,
    }

  pure def hostIsDead(host: Host): bool = host.exhaustion >= LETHAL_EXHAUSTION

  /// It breathes again only when the last monster that covers it is off.
  pure def hostAfterUncovering(host: Host): Host =
    if (host.covers > 1) { ...host, covers: host.covers - 1 }
    else {
      ...host,
      covers: 0,
      exhaustion: host.exhaustion - host.fromSuffocating,
      fromSuffocating: 0,
    }
}
