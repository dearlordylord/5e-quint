// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.STAT_BLOCK.DAMAGE_TYPE_CHOICE

// RAW anchors:
// - monsters-A-Z.md, Half-Dragon: "Resistances: Damage type chosen for the
//   Draconic Origin trait below". Draconic Origin: "The half-dragon is related
//   to a type of dragon associated with one of the following damage types (GM's
//   choice): Acid, Cold, Fire, Lightning, or Poison." Claw: "Slashing damage
//   plus 7 (2d6) damage of the type chosen for the Draconic Origin trait."
// - ASSUMPTIONS.md A149: the GM chooses once, before the battle.
module statBlockDamageTypeChoice {
  type DamageType = str

  type AuthoredResistances =
    | FixedResistances
    | ChooseOneFrom(Set[DamageType])

  type Selection =
    | NothingSelected
    | Selected(DamageType)

  type Resolution =
    | AsAuthored
    | ChosenType(DamageType)
    | NeedsAChoice
    | TypeNotOffered
    | NothingToChoose

  type HitDamageType =
    | PrintedType(DamageType)
    | TypeOfTheChoice

  type DealtDamageType =
    | Deals(DamageType)
    | NoTypeYet

  pure def resolveChoice(authored: AuthoredResistances, selection: Selection): Resolution =
    match authored {
      | FixedResistances =>
          match selection {
            | NothingSelected => AsAuthored
            | Selected(_) => NothingToChoose
          }
      | ChooseOneFrom(options) =>
          match selection {
            | NothingSelected => NeedsAChoice
            | Selected(damageType) =>
                if (options.contains(damageType)) ChosenType(damageType) else TypeNotOffered
          }
    }

  /// A Stat Block starts a battle once it leaves no choice open.
  pure def canStartBattle(resolution: Resolution): bool =
    match resolution {
      | AsAuthored => true
      | ChosenType(_) => true
      | NeedsAChoice => false
      | TypeNotOffered => false
      | NothingToChoose => false
    }

  /// One choice settles the Resistance and the damage of its attacks.
  pure def choiceGivesResistanceTo(resolution: Resolution, damageType: DamageType): bool =
    match resolution {
      | ChosenType(chosen) => chosen == damageType
      | AsAuthored => false
      | NeedsAChoice => false
      | TypeNotOffered => false
      | NothingToChoose => false
    }

  pure def dealtDamageType(resolution: Resolution, printed: HitDamageType): DealtDamageType =
    match printed {
      | PrintedType(damageType) => Deals(damageType)
      | TypeOfTheChoice =>
          match resolution {
            | ChosenType(chosen) => Deals(chosen)
            | AsAuthored => NoTypeYet
            | NeedsAChoice => NoTypeYet
            | TypeNotOffered => NoTypeYet
            | NothingToChoose => NoTypeYet
          }
    }
}
