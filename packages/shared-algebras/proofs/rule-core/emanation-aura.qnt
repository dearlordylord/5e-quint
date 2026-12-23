// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.EMANATION_AURA_SAVING_THROW_BONUS BATTLE.FEATURE.EMANATION_AURA_CONDITION_IMMUNITY BATTLE.STAT_BLOCK.EMANATION_AURA_ROLL_ADVANTAGE
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.emanation-aura unit-feature.emanation-aura-radius unit-feature.emanation-aura-member-grant

// RAW trace:
// - .references/srd-5.2.1/classes.md, Paladin, Level 6: Aura of Protection:
//   "You radiate a protective, unseeable aura in a 10-foot Emanation that
//   originates from you. The aura is inactive while you have the
//   Incapacitated condition." "You and your allies in the aura gain a bonus to
//   saving throws equal to your Charisma modifier (minimum bonus of +1)." "If
//   another Paladin is present, a creature can benefit from only one Aura of
//   Protection at a time; the creature chooses which aura while in them."
// - .references/srd-5.2.1/classes.md, Paladin, Level 18: Aura Expansion:
//   "Your Aura of Protection is now a 30-foot Emanation."
// - .references/srd-5.2.1/classes.md, Paladin, Level 10: Aura of Courage:
//   "You and your allies have Immunity to the Frightened condition while in
//   your Aura of Protection. If a Frightened ally enters the aura, that
//   condition has no effect on that ally while there." Oath of Devotion,
//   Level 7: Aura of Devotion gives the same for the Charmed condition.
// - .references/srd-5.2.1/monsters-A-Z.md, Hobgoblin Captain, Aura of
//   Authority: "While in a 10-foot Emanation originating from the hobgoblin,
//   the hobgoblin and its allies have Advantage on attack rolls and saving
//   throws, provided the hobgoblin doesn't have the Incapacitated condition."
//   Nothing limits a creature to one such aura.
// - .references/srd-5.2.1/rules-glossary.md, "Emanation [Area of Effect]";
//   "Immunity": "If you have Immunity to a damage type or a condition, it
//   doesn't affect you in any way."
//
// Scope: which auras a creature benefits from, the bonus each adds to its
// saving throws and the rolls they give Advantage on. Whether a creature is in an aura is reported by the table:
// each aura holds the creatures the table reports benefit from it, and a
// creature reported in one aura of a feature leaves every other aura of that
// feature (ASSUMPTIONS.md A97), unless the feature lets every aura apply. The aura's origin benefits from its own aura
// unless it is reported in another aura of that feature. Whether an aura is
// active reads its origin's conditions apart from auras (ASSUMPTIONS.md A98):
// an aura's Immunity never switches the aura itself on.

module emanationAura {
  import savingThrowModifierCollectorCore as save from "./saving-throw-modifier-collector-core"

  type AuraCreatureId = int
  type AuraId = int
  // Auras of one feature share this: a creature benefits from only one aura
  // of a feature at a time.
  type AuraFeatureId = int

  type AuraCondition = AuraCharmed | AuraFrightened | AuraOtherCondition

  type AuraRoll = AuraAttackRoll | AuraSavingThrow

  type EmanationAura = {
    originId: AuraCreatureId,
    feature: AuraFeatureId,
    // Whether a creature benefits from every aura of the feature it is in.
    everyAuraApplies: bool,
    baseRadiusFeet: int,
    // The sizes the origin's other features give this aura.
    expandedRadiiFeet: Set[int],
    // The origin's modifier in the aura's ability, and the least bonus: both 0
    // for an aura that adds none.
    originModifier: int,
    minimumBonus: int,
    // The conditions the aura's features give its members Immunity to.
    conditionImmunities: Set[AuraCondition],
    // The rolls the aura gives its members Advantage on.
    advantageRolls: Set[AuraRoll],
  }

  type AuraBattle = {
    auras: AuraId -> EmanationAura,
    // The creatures the table reports benefit from each aura; an aura with no
    // entry has none reported.
    members: AuraId -> Set[AuraCreatureId],
    incapacitated: Set[AuraCreatureId],
    dead: Set[AuraCreatureId],
  }

  type AuraMembersReport = { auraId: AuraId, memberIds: Set[AuraCreatureId] }

  type AuraMembersReportResult =
    | AuraMembersReportRejected
    | AuraMembersReportSettled(AuraBattle)

  pure def larger(a: int, b: int): int = if (a > b) a else b

  // Aura Expansion's 30 feet over Aura of Protection's 10.
  pure def auraRadiusFeet(aura: EmanationAura): int =
    aura.expandedRadiiFeet.fold(aura.baseRadiusFeet, larger)

  pure def reportedMembers(battle: AuraBattle, auraId: AuraId): Set[AuraCreatureId] =
    if (battle.members.keys().contains(auraId)) battle.members.get(auraId) else Set()

  pure def auraActive(battle: AuraBattle, auraId: AuraId): bool =
    not(battle.incapacitated.union(battle.dead).contains(battle.auras.get(auraId).originId))

  // Auras of one feature a creature benefits from only one of.
  pure def sameFeature(battle: AuraBattle, first: AuraId, second: AuraId): bool =
    battle.auras.get(first).feature == battle.auras.get(second).feature
      and not(battle.auras.get(first).everyAuraApplies)

  pure def aurasReportedIn(battle: AuraBattle, creature: AuraCreatureId): Set[AuraId] =
    battle.auras.keys().filter(auraId => reportedMembers(battle, auraId).contains(creature))

  // Each aura the table reports the creature in, and its own auras unless it
  // is reported in another aura of that feature.
  pure def aurasBenefiting(battle: AuraBattle, creature: AuraCreatureId): Set[AuraId] = {
    val reportedIn = aurasReportedIn(battle, creature)
    val own = battle.auras.keys().filter(auraId =>
      battle.auras.get(auraId).originId == creature
        and not(reportedIn.exists(chosen => sameFeature(battle, chosen, auraId)))
    )
    reportedIn.union(own)
  }

  pure def auraSavingThrowBonus(aura: EmanationAura): int =
    larger(aura.minimumBonus, aura.originModifier)

  // The bonus each active aura the creature benefits from adds to its saves.
  pure def auraSavingThrowBonuses(battle: AuraBattle, creature: AuraCreatureId): List[int] =
    aurasBenefiting(battle, creature)
      .filter(auraId => auraActive(battle, auraId))
      .fold(List(), (bonuses, auraId) => bonuses.append(auraSavingThrowBonus(battle.auras.get(auraId))))

  // Whether an active aura the creature benefits from gives it Advantage on
  // this kind of roll. More than one such aura gives no more than one does.
  pure def auraGrantsAdvantage(battle: AuraBattle, creature: AuraCreatureId, roll: AuraRoll): bool =
    aurasBenefiting(battle, creature).exists(auraId =>
      auraActive(battle, auraId) and battle.auras.get(auraId).advantageRolls.contains(roll)
    )

  // The save with what the auras add: their bonuses, and their Advantage.
  pure def withAuraSavingThrowBonuses(
    battle: AuraBattle,
    creature: AuraCreatureId,
    c: save::SavingThrowCircumstances,
  ): save::SavingThrowCircumstances = {
    ...c,
    bonuses: c.bonuses.concat(auraSavingThrowBonuses(battle, creature)),
    otherAdvantageSources: c.otherAdvantageSources
      + (if (auraGrantsAdvantage(battle, creature, AuraSavingThrow)) 1 else 0),
  }

  // The conditions the creature is immune to from the active auras it
  // benefits from.
  pure def auraConditionImmunities(battle: AuraBattle, creature: AuraCreatureId): Set[AuraCondition] =
    aurasBenefiting(battle, creature)
      .filter(auraId => auraActive(battle, auraId))
      .fold(Set(), (immunities, auraId) => immunities.union(battle.auras.get(auraId).conditionImmunities))

  // A condition the creature already has doesn't affect it while an aura
  // makes it immune; it is kept, and holds again once the creature leaves.
  pure def conditionsUnderAuras(
    battle: AuraBattle,
    creature: AuraCreatureId,
    stored: Set[AuraCondition],
  ): Set[AuraCondition] =
    stored.exclude(auraConditionImmunities(battle, creature))

  // A creature can't be given a condition an aura makes it immune to.
  pure def auraPreventsCondition(battle: AuraBattle, creature: AuraCreatureId, condition: AuraCondition): bool =
    auraConditionImmunities(battle, creature).contains(condition)

  // The table reports the creatures that benefit from an aura. Its origin
  // isn't a member of its own aura: it benefits from it unless reported in
  // another.
  pure def reportAuraMembers(battle: AuraBattle, report: AuraMembersReport): AuraMembersReportResult =
    if (not(battle.auras.keys().contains(report.auraId)))
      AuraMembersReportRejected
    else if (report.memberIds.contains(battle.auras.get(report.auraId).originId))
      AuraMembersReportRejected
    else
      AuraMembersReportSettled({
        ...battle,
        members: battle.auras.keys().mapBy(auraId =>
          if (auraId == report.auraId) report.memberIds
          else if (sameFeature(battle, auraId, report.auraId))
            reportedMembers(battle, auraId).exclude(report.memberIds)
          else reportedMembers(battle, auraId)
        ),
      })

  // A creature benefits from at most one aura of each feature.
  pure def benefitsFromOneAuraPerFeature(battle: AuraBattle, creature: AuraCreatureId): bool = {
    val benefiting = aurasBenefiting(battle, creature)
    benefiting.forall(first =>
      benefiting.forall(second => first == second or not(sameFeature(battle, first, second)))
    )
  }
}
