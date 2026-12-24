// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner BATTLE.ATTACK.ROLL_MODE_COLLECTOR

// RAW trace:
// - .references/srd-5.2.1/playing-the-game.md#Advantage/Disadvantage: like
//   sources don't stack, and any Advantage with any Disadvantage leaves a
//   normal roll. Every source below joins one combination.
// - .references/srd-5.2.1/rules-glossary.md#Grappled: "You have Disadvantage
//   on attack rolls against any target other than the grappler." An object is
//   never the grappler.
// - .references/srd-5.2.1/rules-glossary.md#Poisoned, #Prone, #Restrained:
//   the attacker's own Disadvantage, against any target.
// - .references/srd-5.2.1/rules-glossary.md#Frightened: "You have Disadvantage
//   on ability checks and attack rolls while the source of fear is within line
//   of sight." It is on every attack roll, whatever the target. The Frightened
//   core owns when the source is within line of sight.
// - .references/srd-5.2.1/playing-the-game.md#Unseen Attackers and Targets:
//   "When you make an attack roll against a target you can't see, you have
//   Disadvantage." It names any target. "When a creature can't see you, you
//   have Advantage on attack rolls against it" names a creature.
// - .references/srd-5.2.1/rules-glossary.md#Invisible: "Attack rolls against
//   you have Disadvantage, and your attack rolls have Advantage. If a creature
//   can somehow see you, you don't gain this benefit against that creature."
//   The attacker's Advantage is lost only to a creature that sees it, so it
//   reaches an object; the Disadvantage is on rolls against a creature.
//   #Hide [Action]: while hidden, you have the Invisible condition.
// - .references/srd-5.2.1/spells.md#See Invisibility: an observer sees a
//   creature with the Invisible condition as if it were visible. A hidden
//   creature can separately be undetected. Faerie Fire denies the Invisible
//   benefit to an affected creature.
// - .references/srd-5.2.1/classes.md#Level 18: Feral Senses grants 30-foot
//   Blindsight. The observer's effective ranges are supplied by the creature.
// - .references/srd-5.2.1/rules-glossary.md#Dodge [Action]: "Any attack roll
//   made against you has Disadvantage if you can see the attacker".
// - .references/srd-5.2.1/rules-glossary.md#Help [Action], "Assist an Attack
//   Roll.": Advantage on the ally's next attack roll against the chosen enemy.
// - .references/srd-5.2.1/rules-glossary.md#Paralyzed, #Petrified,
//   #Restrained, #Stunned, #Prone: sources from the target creature's own
//   conditions.
// - .references/srd-5.2.1/rules-glossary.md#Unconscious, "Attacks Affected.":
//   "Attack rolls against you have Advantage." Its implied Prone is the Prone
//   target source.
// - .references/srd-5.2.1/playing-the-game.md#Ranged Attacks: long range and
//   "Ranged Attacks in Close Combat" each impose Disadvantage on a ranged
//   attack roll, "with a weapon, a spell, or some other means".
//
// - .references/srd-5.2.1/equipment.md#Properties: Heavy imposes
//   Disadvantage below Strength 13 for a Melee weapon or Dexterity 13 for a
//   Ranged weapon. The weapon classification supplies the score to check.
// - .references/srd-5.2.1/animals.md#Boar, Bloodied Fury: "While Bloodied, the
//   boar has Advantage on attack rolls." #Giant Boar: "The boar has Advantage
//   on melee attack rolls while it is Bloodied." Neither names a target, so
//   both reach an object. rules-glossary.md#Bloodied: "half its Hit Points or
//   fewer remaining".
// - .references/srd-5.2.1/monsters-A-Z.md#Sahuagin Warrior, Blood Frenzy:
//   "Advantage on attack rolls against any creature that doesn't have all its
//   Hit Points." #Steam Mephit, Blurred Form: "Attack rolls against the mephit
//   are made with Disadvantage unless the mephit has the Incapacitated
//   condition."
// - .references/srd-5.2.1/monsters-A-Z.md#Kobold Warrior, Sunlight
//   Sensitivity: "While in sunlight, the kobold has Disadvantage on ability
//   checks and attack rolls." #Cloaker, Light Sensitivity: "While in Bright
//   Light, the cloaker has Disadvantage on attack rolls." Neither names a
//   target, so both reach an object. The table reports the light
//   (ASSUMPTIONS.md A148).
// - .references/srd-5.2.1/monsters-A-Z.md#Hobgoblin Captain, Aura of
//   Authority: "the hobgoblin and its allies have Advantage on attack rolls
//   and saving throws". The Emanation aura core owns who is in the aura.
//
// Scope: collect each source that reaches the attack by its target kind,
// weapon and circumstances. d20TestCircumstanceCore owns the condition,
// Prone and close-combat rules. d20TestRollMode owns cancellation.

module attackRollModeCollectorCore {
  import d20TestCircumstanceCore.* from "./d20-test-circumstance-core"
  import d20TestRollMode.* from "./d20-test-roll-mode"
  import coverDefenseCore as Cover from "./cover-defense-core"

  // SRD 5.2.1 rules-glossary.md, Blindsight: range is inclusive and Total
  // Cover blocks perception. Cover is directional; no witness grants no sight.
  type ObserverBlindsight =
    | NoBlindsightGeometry
    | BlindsightThroughCover({ rangesFeet: Set[int], cover: Cover::CoverDegree })

  type StatedAttackCover = CoverUnstated | CoverStated(Cover::CoverDegree)
  type MatchedAttackDistance = {
    distanceFeet: int, targetCover: StatedAttackCover, attackerCover: StatedAttackCover,
  }
  type QualifiedAttackSight = {
    distanceFeet: int, attacker: ObserverBlindsight, defender: ObserverBlindsight,
  }
  type AttackSightAdmission = SightNotAdmitted | SightAdmitted(QualifiedAttackSight)

  // The input rows already match this attacker, target and attack selection.
  // Direct attack cover defaults to none; cover in the other direction must be stated.
  pure def admitAttackSight(rows: List[MatchedAttackDistance], attackerRanges: Set[int], defenderRanges: Set[int]): AttackSightAdmission =
    if (rows.length() == 0) SightNotAdmitted
    else {
      val row = rows.head()
      val forward = match row.targetCover {
        | CoverUnstated => Cover::NoCover
        | CoverStated(cover) => cover
      }
      if (row.distanceFeet < 0 or not(Cover::coverAllowsDirectTargeting(forward))
        or not(rows.indices().forall(i => rows.nth(i) == row))) SightNotAdmitted
      else SightAdmitted({
        distanceFeet: row.distanceFeet,
        attacker: BlindsightThroughCover({ rangesFeet: attackerRanges, cover: forward }),
        defender: match row.attackerCover {
          | CoverUnstated => NoBlindsightGeometry
          | CoverStated(cover) => BlindsightThroughCover({ rangesFeet: defenderRanges, cover: cover })
        },
      })
    }

  pure def seesWithBlindsight(observer: ObserverBlindsight, distanceFeet: int): bool =
    match observer {
      | NoBlindsightGeometry => false
      | BlindsightThroughCover(facts) => all {
        distanceFeet >= 0,
        facts.cover != Cover::TotalCover,
        facts.rangesFeet.exists(rangeFeet => distanceFeet <= rangeFeet),
      }
    }

  type AttackObserver = {
    cannotSee: bool,
    seesInvisible: bool,
    blindsight: ObserverBlindsight,
  }

  type AttackConcealment = {
    hidden: bool,
    invisible: bool,
    invisibleBenefitDenied: bool,
  }

  pure def invisibleAttackBenefit(
    creature: AttackConcealment,
    observerSeesInvisible: bool,
    observedWithBlindsight: bool,
  ): bool = all {
    not(creature.invisibleBenefitDenied),
    not(observedWithBlindsight),
    creature.hidden or (creature.invisible and not(observerSeesInvisible)),
  }

  type AttackRollTargetKind =
    | CreatureAttackRollTarget
    | ObjectAttackRollTarget

  type HeavyWeaponAttack =
    | NoHeavyWeapon
    | MeleeHeavyWeapon(int)
    | RangedHeavyWeapon(int)

  // The sources this core owns, each named for what it is.
  type AttackRollModeSource =
    | AttackerConditionSource
    | FrightenedAttackerSource
    | GrappledAttackerSource
    | AttackerCannotSeeTargetSource
    | TargetCannotSeeAttackerSource
    | InvisibleAttackerSource
    | InvisibleTargetSource
    | DodgingTargetSource
    | HelpedAttackSource
    | TargetConditionSource
    | ProneTargetSource
    | UnconsciousTargetSource
    | LongRangeSource
    | RangedCloseCombatSource
    | HeavyWeaponSource

  pure val attackRollModeSources: Set[AttackRollModeSource] = Set(
    AttackerConditionSource,
    FrightenedAttackerSource,
    GrappledAttackerSource,
    AttackerCannotSeeTargetSource,
    TargetCannotSeeAttackerSource,
    InvisibleAttackerSource,
    InvisibleTargetSource,
    DodgingTargetSource,
    HelpedAttackSource,
    TargetConditionSource,
    ProneTargetSource,
    UnconsciousTargetSource,
    LongRangeSource,
    RangedCloseCombatSource,
    HeavyWeaponSource,
  )

  // A source whose RAW text names a creature on the other side reaches only a
  // creature target. The attacker's own conditions, Grappled, not seeing the
  // target, the hidden or Invisible attacker, and the Ranged Attacks rules name
  // "any target", the attacker's own rolls, or the attack.
  pure def sourceReachesTarget(
    source: AttackRollModeSource,
    targetKind: AttackRollTargetKind,
  ): bool =
    match targetKind {
      | CreatureAttackRollTarget => true
      | ObjectAttackRollTarget =>
        match source {
          | AttackerConditionSource => true
          | FrightenedAttackerSource => true
          | GrappledAttackerSource => true
          | AttackerCannotSeeTargetSource => true
          | InvisibleAttackerSource => true
          | LongRangeSource => true
          | RangedCloseCombatSource => true
          | HeavyWeaponSource => true
          | TargetCannotSeeAttackerSource => false
          | InvisibleTargetSource => false
          | DodgingTargetSource => false
          | HelpedAttackSource => false
          | TargetConditionSource => false
          | ProneTargetSource => false
          | UnconsciousTargetSource => false
        }
    }

  // The table's and the battle's facts about one attack roll. A fact about the
  // target creature means nothing for an object target.
  type AttackRollCircumstances = {
    targetKind: AttackRollTargetKind,
    heavyWeapon: HeavyWeaponAttack,
    attacker: AttackerAttackRollConditions,
    target: TargetAttackRollConditions,
    targetUnconscious: bool,
    targetDistanceFeet: AttackRollTargetDistance,
    attackerFrightenedSourceWithinLineOfSight: bool,
    attackerGrappledByOtherThanTarget: bool,
    attackerObserver: AttackObserver,
    targetObserver: AttackObserver,
    attackerConcealment: AttackConcealment,
    targetConcealment: AttackConcealment,
    targetDodging: bool,
    attackerHelpedAgainstTarget: bool,
    ranged: bool,
    longRange: bool,
    enemies: List[{ isSelectedTarget: bool, proximity: RangedAttackProximityEnemy }],
  }

  pure def advantageIf(condition: bool): D20TestRollModeSources = {
    advantage: condition,
    disadvantage: false,
  }

  pure def disadvantageIf(condition: bool): D20TestRollModeSources = {
    advantage: false,
    disadvantage: condition,
  }

  pure val noSources: D20TestRollModeSources = {
    advantage: false,
    disadvantage: false,
  }

  pure def proneTargetSources(c: AttackRollCircumstances): D20TestRollModeSources =
    if (not(c.target.prone)) noSources
    else
      match proneAttackRollSource(c.targetDistanceFeet) {
        | ProneAttackRollSourceInvalidDistance => noSources
        | ProneAttackRollSourceResolved(data) => data.sources
      }

  pure def creatureObservedWithBlindsight(c: AttackRollCircumstances, observer: AttackObserver): bool =
    c.targetKind == CreatureAttackRollTarget and seesWithBlindsight(observer.blindsight, c.targetDistanceFeet)

  pure def closeCombatImposesDisadvantage(c: AttackRollCircumstances): bool =
    c.ranged and c.enemies.foldl(false, (found, enemy) =>
      found or rangedAttackEnemyImposesDisadvantage({
        ...enemy.proximity,
        canSeeAttacker: enemy.proximity.canSeeAttacker or
          (enemy.isSelectedTarget and creatureObservedWithBlindsight(c, c.targetObserver)),
      })
    )

  pure def heavyWeaponImposesDisadvantage(weapon: HeavyWeaponAttack): bool =
    match weapon {
      | NoHeavyWeapon => false
      | MeleeHeavyWeapon(strengthScore) => strengthScore < 13
      | RangedHeavyWeapon(dexterityScore) => dexterityScore < 13
    }

  // One source's own rule, before asking whether it reaches the target.
  pure def sourceRule(
    source: AttackRollModeSource,
    c: AttackRollCircumstances,
  ): D20TestRollModeSources =
    match source {
      | AttackerConditionSource => attackerConditionAttackRollSources(c.attacker)
      | FrightenedAttackerSource => disadvantageIf(c.attackerFrightenedSourceWithinLineOfSight)
      | GrappledAttackerSource => disadvantageIf(c.attackerGrappledByOtherThanTarget)
      | AttackerCannotSeeTargetSource => disadvantageIf(c.attackerObserver.cannotSee and not(creatureObservedWithBlindsight(c, c.attackerObserver)))
      | TargetCannotSeeAttackerSource => advantageIf(c.targetObserver.cannotSee and not(creatureObservedWithBlindsight(c, c.targetObserver)))
      | InvisibleAttackerSource => advantageIf(invisibleAttackBenefit(
        c.attackerConcealment,
        c.targetKind == CreatureAttackRollTarget and c.targetObserver.seesInvisible,
        creatureObservedWithBlindsight(c, c.targetObserver),
      ))
      | InvisibleTargetSource => disadvantageIf(invisibleAttackBenefit(
        c.targetConcealment, c.attackerObserver.seesInvisible,
        creatureObservedWithBlindsight(c, c.attackerObserver),
      ))
      | DodgingTargetSource => disadvantageIf(c.targetDodging)
      | HelpedAttackSource => advantageIf(c.attackerHelpedAgainstTarget)
      | TargetConditionSource => targetConditionAttackRollSources(c.target)
      | ProneTargetSource => proneTargetSources(c)
      | UnconsciousTargetSource => advantageIf(c.targetUnconscious)
      | LongRangeSource => disadvantageIf(c.ranged and c.longRange)
      | RangedCloseCombatSource => disadvantageIf(closeCombatImposesDisadvantage(c))
      | HeavyWeaponSource => disadvantageIf(heavyWeaponImposesDisadvantage(c.heavyWeapon))
    }

  pure def sourceContribution(
    source: AttackRollModeSource,
    c: AttackRollCircumstances,
  ): D20TestRollModeSources =
    if (sourceReachesTarget(source, c.targetKind)) sourceRule(source, c)
    else noSources

  // Every source's contribution, combined before cancellation.
  pure def collectedAttackRollSources(
    c: AttackRollCircumstances,
  ): D20TestRollModeSources =
    attackRollModeSources.fold(noSources, (combined, source) => {
      val contribution = sourceContribution(source, c)
      {
        advantage: combined.advantage or contribution.advantage,
        disadvantage: combined.disadvantage or contribution.disadvantage,
      }
    })

  pure def collectedAttackRollMode(c: AttackRollCircumstances): D20TestRollMode =
    d20TestRollModeFromSources(collectedAttackRollSources(c))

  // Stat Block traits whose Advantage or Disadvantage a creature's own state
  // or the light it is in decides. All but the last are the attacker's.
  type StateRollModeTrait =
    | AdvantageWhileBloodied({ meleeOnly: bool })
    | AdvantageAgainstCreatureMissingHitPoints
    | DisadvantageWhileInLight(TraitLight)
    | DisadvantageAgainstSelfUnlessIncapacitated

  // The table reports each light on its own: neither is derived from the other.
  type TraitLight = Sunlight | BrightLight

  type StateRollModeCreature = {
    traits: Set[StateRollModeTrait],
    hitPoints: int,
    hitPointMaximum: int,
    incapacitated: bool,
    // The lights the table reports the creature in: none until it reports.
    inLights: Set[TraitLight],
    // It is in an active aura that gives its members Advantage on attack rolls.
    inAttackRollAdvantageAura: bool,
  }

  pure def isBloodied(creature: StateRollModeCreature): bool =
    2 * creature.hitPoints <= creature.hitPointMaximum

  // The creature-side facts say nothing when the target is an object.
  pure def stateTraitAttackRollSources(
    attacker: StateRollModeCreature,
    target: StateRollModeCreature,
    c: AttackRollCircumstances,
  ): D20TestRollModeSources = {
    advantage: attacker.inAttackRollAdvantageAura or attacker.traits.exists(trait => match trait {
      | AdvantageWhileBloodied(rolls) =>
        isBloodied(attacker) and not(rolls.meleeOnly and c.ranged)
      | AdvantageAgainstCreatureMissingHitPoints =>
        c.targetKind == CreatureAttackRollTarget and target.hitPoints < target.hitPointMaximum
      | DisadvantageWhileInLight(light) => false
      | DisadvantageAgainstSelfUnlessIncapacitated => false
    }),
    disadvantage: attacker.inLights.exists(light => attacker.traits.contains(DisadvantageWhileInLight(light)))
      or (c.targetKind == CreatureAttackRollTarget
        and target.traits.contains(DisadvantageAgainstSelfUnlessIncapacitated)
        and not(target.incapacitated)),
  }

  // The roll when the creatures' traits join every other source.
  pure def attackRollModeWithStateTraits(
    attacker: StateRollModeCreature,
    target: StateRollModeCreature,
    c: AttackRollCircumstances,
  ): D20TestRollMode = {
    val traits = stateTraitAttackRollSources(attacker, target, c)
    val others = collectedAttackRollSources(c)
    d20TestRollModeFromSources({
      advantage: traits.advantage or others.advantage,
      disadvantage: traits.disadvantage or others.disadvantage,
    })
  }
}
