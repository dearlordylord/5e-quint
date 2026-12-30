// SRD 5.2.1: classes.md:6045-6049 (Sacred Weapon); rules-glossary.md
// (Incapacitated: "You can't take any action, Bonus Action, or Reaction").
// A Paladin with a held Melee weapon uses Sacred Weapon as its Attack action
// starts, spending a Channel Divinity use. It can end the effect on its turn
// with no action, so also while it is Incapacitated, when it can't use it.
module battleRuntimePaladinSacredWeaponMbt {
  import battleRuntimePaladinSacredWeaponActivation.* from "./battle-runtime-paladin-sacred-weapon-activation"

  // `useOffered` and `endOffered` are what the battle offers on the turn.
  type Table = {
    useOffered: bool,
    endOffered: bool,
    active: bool,
    usesLeft: int,
    actionLeft: bool,
  }

  var table: Table
  var incapacitated: bool

  pure def seen(cannotAct: bool, now: Table): Table = {
    ...now,
    useOffered: sacredWeaponActivationOffered(before(cannotAct, now)),
    endOffered: sacredWeaponDismissalOffered(effect(now)),
  }
  pure def before(cannotAct: bool, now: Table): SacredWeaponActivationState = {
    attackActionAvailable: now.actionLeft and not(cannotAct),
    channelDivinityUsesRemaining: now.usesLeft,
    heldWeapon: HeldMeleeWeapon,
    activeWeaponBindings: if (now.active) Set(HeldMeleeWeapon) else Set(),
  }
  pure def effect(now: Table): SacredWeaponEffectState = {
    active: now.active, carryingBoundWeapon: true, charismaModifier: 0,
  }
  pure val fresh: Table = {
    useOffered: false, endOffered: false, active: false, usesLeft: 2, actionLeft: true,
  }

  action becomes(cannotAct: bool, now: Table): bool = all {
    incapacitated' = cannotAct,
    table' = seen(cannotAct, now),
  }

  action init = becomes(false, fresh)

  action uses = {
    val used = activateSacredWeapon(before(incapacitated, table))
    all {
      table.useOffered,
      becomes(incapacitated, {
        ...table,
        active: used.activeBindingCount == 1,
        usesLeft: used.channelDivinityUsesRemaining,
        actionLeft: false,
      }),
    }
  }
  action ends = all {
    table.endOffered,
    becomes(incapacitated, { ...table, active: sacredWeaponActiveAfterDismissal(effect(table)) }),
  }
  action isIncapacitated = all { not(incapacitated), becomes(true, table) }
  action recovers = all { incapacitated, becomes(false, table) }
  // Everybody's turn passes and the Paladin's next one begins.
  action roundPasses = becomes(incapacitated, { ...table, actionLeft: true })

  action step = any { uses, ends, isIncapacitated, recovers, roundPasses }

  // Violated by a run that shows the ending offered to an Incapacitated Paladin.
  val neverEndsWhileIncapacitated = not(incapacitated and table.endOffered)
}
