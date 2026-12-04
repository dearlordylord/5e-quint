// KERNEL-COVERAGE: qnt-owner BATTLE.DAMAGE.HEROIC_INSPIRATION_WEAPON_DAMAGE_DIE
// RAW: .references/srd-5.2.1/rules-glossary.md:865-869 (Heroic Inspiration).
// RAW: .references/srd-5.2.1/playing-the-game.md:1154-1164 (Damage Rolls).
module heroicInspirationWeaponDamageCore {
  import heroicInspirationRerollCore as Inspiration from "./heroic-inspiration-reroll-core"
  import damageComponentAdjustments as Damage from "./damage-component-adjustments"

  type DamageGroup = { damageType: Damage::RuleDamageType, count: int, sides: int }
  type DamageRollFacts = {
    playerCharacter: bool,
    inspiration: Inspiration::HeroicInspiration,
    groups: List[DamageGroup],
  }
  type RolledDamage = { groups: List[DamageGroup], faces: List[List[int]] }
  type DamageDiePosition = { groupIndex: int, dieIndex: int }
  type EffectiveDamageRoll = {
    roll: RolledDamage,
    inspiration: Inspiration::HeroicInspiration,
  }
  type DamageRollPhase =
    | AwaitDamageRoll(DamageRollFacts)
    | AwaitDamageDieChoice(RolledDamage)
    | AwaitReplacementDamageDie({ original: RolledDamage, position: DamageDiePosition })
    | ReadyDamageRoll(EffectiveDamageRoll)
    | SettledDamageRoll(EffectiveDamageRoll)

  type DamageRollInput =
    | RollDamage(List[List[int]])
    | KeepDamageRoll
    | ChooseDamageDie(DamageDiePosition)
    | RollReplacementDamageDie(int)
    | SettleDamageRoll

  type DamageRollTransition = { phase: DamageRollPhase, settled: bool }

  pure def legalDamageFace(face: int, sides: int): bool =
    face >= 1 and face <= sides

  pure def matchesDamagePlan(roll: RolledDamage): bool =
    if (roll.faces.length() != roll.groups.length()) false
    else roll.groups.indices().forall(groupIndex => {
      val group = roll.groups.nth(groupIndex)
      val faces = roll.faces.nth(groupIndex)
      group.count > 0 and group.sides > 0 and faces.length() == group.count
        and faces.indices().forall(dieIndex => legalDamageFace(faces.nth(dieIndex), group.sides))
    })

  pure def damageDiePositionExists(roll: RolledDamage, position: DamageDiePosition): bool =
    if (not(roll.groups.indices().contains(position.groupIndex))) false
    else if (not(roll.faces.indices().contains(position.groupIndex))) false
    else roll.faces.nth(position.groupIndex).indices().contains(position.dieIndex)

  pure def damageAfterReplacingFace(
    original: RolledDamage, position: DamageDiePosition, replacement: int
  ): RolledDamage = {
    val faces = original.faces.foldl(List(), (groups, group) =>
      groups.append(
        if (groups.length() != position.groupIndex) group
        else group.foldl(List(), (dice, face) =>
          dice.append(if (dice.length() == position.dieIndex) replacement else face)
        )
      )
    )
    original.with("faces", faces)
  }

  // This is the existing typed damage map at the output of the dice roll.
  // Static modifiers and target adjustments belong to downstream composition.
  type DamageDiceComposition = InvalidDamageDice | DamageDiceByType(Damage::DamageByType)

  pure def damageDiceByType(roll: RolledDamage): DamageDiceComposition =
    if (not(matchesDamagePlan(roll))) InvalidDamageDice
    else DamageDiceByType(roll.groups.indices().fold(Damage::emptyDamageByType, (damage, groupIndex) =>
      Damage::addDamageAmountForType(
        damage,
        roll.groups.nth(groupIndex).damageType,
        roll.faces.nth(groupIndex).foldl(0, (total, face) => total + face)
      )
    ))

  pure def noDamageSettlement(phase: DamageRollPhase): DamageRollTransition =
    { phase: phase, settled: false }

  pure def stepDamageRoll(phase: DamageRollPhase, input: DamageRollInput): DamageRollTransition =
    match input {
      | RollDamage(faces) =>
          match phase {
            | AwaitDamageRoll(facts) => {
                val original = { groups: facts.groups, faces: faces }
                if (not(matchesDamagePlan(original))) noDamageSettlement(phase)
                else if (facts.playerCharacter and facts.inspiration == Inspiration::HeroicInspirationAvailable
                    and facts.groups.length() > 0) noDamageSettlement(AwaitDamageDieChoice(original))
                else noDamageSettlement(ReadyDamageRoll({ roll: original, inspiration: facts.inspiration }))
              }
            | _ => noDamageSettlement(phase)
          }
      | KeepDamageRoll =>
          match phase {
            | AwaitDamageDieChoice(original) =>
                if (matchesDamagePlan(original))
                  noDamageSettlement(ReadyDamageRoll({ roll: original, inspiration: Inspiration::HeroicInspirationAvailable }))
                else noDamageSettlement(phase)
            | _ => noDamageSettlement(phase)
          }
      | ChooseDamageDie(position) =>
          match phase {
            | AwaitDamageDieChoice(original) =>
                if (matchesDamagePlan(original) and damageDiePositionExists(original, position))
                  noDamageSettlement(AwaitReplacementDamageDie({ original: original, position: position }))
                else noDamageSettlement(phase)
            | _ => noDamageSettlement(phase)
          }
      | RollReplacementDamageDie(face) =>
          match phase {
            | AwaitReplacementDamageDie(pending) =>
                if (not(matchesDamagePlan(pending.original))) noDamageSettlement(phase)
                else if (not(damageDiePositionExists(pending.original, pending.position))) noDamageSettlement(phase)
                else if (not(legalDamageFace(face, pending.original.groups.nth(pending.position.groupIndex).sides)))
                  noDamageSettlement(phase)
                else noDamageSettlement(ReadyDamageRoll({
                  roll: damageAfterReplacingFace(pending.original, pending.position, face),
                  inspiration: Inspiration::NoHeroicInspiration,
                }))
            | _ => noDamageSettlement(phase)
          }
      | SettleDamageRoll =>
          match phase {
            | ReadyDamageRoll(roll) =>
                if (matchesDamagePlan(roll.roll)) { phase: SettledDamageRoll(roll), settled: true }
                else noDamageSettlement(phase)
            | _ => noDamageSettlement(phase)
          }
    }
}
