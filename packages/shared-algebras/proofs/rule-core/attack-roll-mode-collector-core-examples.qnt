// -*- mode: Bluespec; -*-

module attackRollModeCollectorCoreExamples {
  import d20TestCircumstanceCore.* from "./d20-test-circumstance-core"
  import d20TestRollMode.* from "./d20-test-roll-mode"
  import attackRollModeCollectorCore.* from "./attack-roll-mode-collector-core"

  import coverDefenseCore as Cover from "./cover-defense-core"

  pure val observer: AttackObserver = {
    cannotSee: false, seesInvisible: false, blindsight: NoBlindsightGeometry,
  }
  pure val noConcealment: AttackConcealment = {
    hidden: false, invisible: false, invisibleBenefitDenied: false,
  }
  pure val unseen: AttackObserver = { ...observer, cannotSee: true }
  pure val hiddenCreature: AttackConcealment = { ...noConcealment, hidden: true }

  pure val plainCircumstances: AttackRollCircumstances = {
    targetKind: CreatureAttackRollTarget,
    heavyWeapon: NoHeavyWeapon,
    attacker: noAttackerAttackRollConditions,
    target: noTargetAttackRollConditions,
    targetUnconscious: false,
    targetDistanceFeet: 5,
    attackerFrightenedSourceWithinLineOfSight: false,
    attackerGrappledByOtherThanTarget: false,
    attackerObserver: observer,
    targetObserver: observer,
    attackerConcealment: noConcealment,
    targetConcealment: noConcealment,
    targetDodging: false,
    attackerHelpedAgainstTarget: false,
    ranged: false,
    longRange: false,
    enemies: [],
  }

  pure def againstObject(c: AttackRollCircumstances): AttackRollCircumstances =
    { ...c, targetKind: ObjectAttackRollTarget }

  pure val grappledAttacker: AttackRollCircumstances =
    { ...plainCircumstances, attackerGrappledByOtherThanTarget: true }

  // Every creature-side Advantage at once: none of it reaches an object.
  pure val everyCreatureSideAdvantage: AttackRollCircumstances = {
    ...plainCircumstances,
    target: {
      blinded: true,
      paralyzed: true,
      petrified: true,
      prone: true,
      restrained: true,
      stunned: true,
    },
    targetUnconscious: true,
    targetObserver: unseen,
    attackerHelpedAgainstTarget: true,
  }

  pure val everyCreatureSideSource: AttackRollCircumstances = {
    ...everyCreatureSideAdvantage,
    targetConcealment: hiddenCreature,
    targetDodging: true,
  }

  pure val adjacentWatchingEnemy: RangedAttackProximityEnemy = {
    distanceFeet: 5,
    canSeeAttacker: true,
    incapacitated: false,
  }

  run frightenedAttackerHasDisadvantageAgainstEveryTarget = {
    val frightened = { ...plainCircumstances, attackerFrightenedSourceWithinLineOfSight: true }
    all {
      assert(collectedAttackRollMode(frightened) == DisadvantageD20TestRoll),
      assert(collectedAttackRollMode(againstObject(frightened)) == DisadvantageD20TestRoll),
      assert(collectedAttackRollMode({ ...frightened, attackerHelpedAgainstTarget: true }) == NormalD20TestRoll),
    }
  }

  run heavyWeaponUsesItsClassificationAndReachesEveryTarget = {
    val belowMelee = { ...plainCircumstances, heavyWeapon: MeleeHeavyWeapon(12) }
    val belowRanged = { ...plainCircumstances, heavyWeapon: RangedHeavyWeapon(12), ranged: true }
    val thrownMelee = { ...belowMelee, ranged: true }
    val withAdvantage = { ...belowMelee, attackerHelpedAgainstTarget: true }
    all {
      assert(collectedAttackRollMode(belowMelee) == DisadvantageD20TestRoll),
      assert(collectedAttackRollMode(againstObject(belowMelee)) == DisadvantageD20TestRoll),
      assert(collectedAttackRollMode(belowRanged) == DisadvantageD20TestRoll),
      assert(collectedAttackRollMode(againstObject(belowRanged)) == DisadvantageD20TestRoll),
      assert(collectedAttackRollMode(thrownMelee) == DisadvantageD20TestRoll),
      assert(collectedAttackRollMode({ ...belowMelee, heavyWeapon: MeleeHeavyWeapon(13) }) == NormalD20TestRoll),
      assert(collectedAttackRollMode({ ...belowRanged, heavyWeapon: RangedHeavyWeapon(13) }) == NormalD20TestRoll),
      assert(collectedAttackRollMode(withAdvantage) == NormalD20TestRoll),
    }
  }

  run grappledAttackerReachesEveryTarget = all {
    assert(collectedAttackRollMode(grappledAttacker) == DisadvantageD20TestRoll),
    assert(collectedAttackRollMode(againstObject(grappledAttacker)) == DisadvantageD20TestRoll),
    assert(collectedAttackRollMode(plainCircumstances) == NormalD20TestRoll),
  }

  run unseenTargetReachesEveryTarget = all {
    val attack = { ...plainCircumstances, attackerObserver: unseen }
    all {
      assert(collectedAttackRollMode(attack) == DisadvantageD20TestRoll),
      assert(collectedAttackRollMode(againstObject(attack)) == DisadvantageD20TestRoll),
    }
  }

  run creatureSideSourcesDoNotReachAnObject = all {
    assert(collectedAttackRollMode(everyCreatureSideAdvantage) == AdvantageD20TestRoll),
    assert(collectedAttackRollMode(againstObject(everyCreatureSideAdvantage)) == NormalD20TestRoll),
    assert(collectedAttackRollSources(againstObject(everyCreatureSideSource)) == noSources),
    assert(attackRollModeSources.forall(source =>
      sourceContribution(source, againstObject(everyCreatureSideSource)) == noSources
    )),
  }

  // Invisible: the attacker's Advantage is lost only to a creature that sees
  // it, so it reaches an object; the hidden target's Disadvantage doesn't.
  run hiddenAttackerReachesEveryTarget = all {
    val hidden = { ...plainCircumstances, attackerConcealment: hiddenCreature }
    val hiddenTarget = { ...plainCircumstances, targetConcealment: hiddenCreature }
    all {
      assert(collectedAttackRollMode(hidden) == AdvantageD20TestRoll),
      assert(collectedAttackRollMode(againstObject(hidden)) == AdvantageD20TestRoll),
      assert(collectedAttackRollMode(hiddenTarget) == DisadvantageD20TestRoll),
      assert(collectedAttackRollMode(againstObject(hiddenTarget)) == NormalD20TestRoll),
    }
  }

  run unconsciousTargetGivesAdvantage = all {
    val unconscious = { ...plainCircumstances, targetUnconscious: true, targetDistanceFeet: 30 }
    all {
      assert(collectedAttackRollMode(unconscious) == AdvantageD20TestRoll),
      assert(collectedAttackRollMode(againstObject(unconscious)) == NormalD20TestRoll),
    }
  }

  run rangedSourcesReachEveryTarget = all {
    val closeCombat = { ...plainCircumstances, ranged: true, enemies: [{ isSelectedTarget: false, proximity: adjacentWatchingEnemy }] }
    val longRange = { ...plainCircumstances, ranged: true, longRange: true }
    all {
      assert(collectedAttackRollMode(closeCombat) == DisadvantageD20TestRoll),
      assert(collectedAttackRollMode(againstObject(closeCombat)) == DisadvantageD20TestRoll),
      assert(collectedAttackRollMode(againstObject(longRange)) == DisadvantageD20TestRoll),
      assert(collectedAttackRollMode({ ...closeCombat, ranged: false }) == NormalD20TestRoll),
    }
  }

  run sourcesCombineBeforeCancellation = all {
    val restrainedAgainstProne = {
      ...plainCircumstances,
      attacker: { ...noAttackerAttackRollConditions, restrained: true },
      target: { ...noTargetAttackRollConditions, prone: true },
    }
    val blindedAttacker = {
      ...plainCircumstances,
      attacker: { ...noAttackerAttackRollConditions, blinded: true },
    }
    val blindedTarget = {
      ...plainCircumstances,
      target: { ...noTargetAttackRollConditions, blinded: true },
    }
    all {
      assert(collectedAttackRollMode(blindedAttacker) == DisadvantageD20TestRoll),
      assert(collectedAttackRollMode({ ...blindedAttacker, attackerObserver: unseen }) == DisadvantageD20TestRoll),
      assert(collectedAttackRollMode(blindedTarget) == AdvantageD20TestRoll),
      assert(collectedAttackRollMode({ ...blindedTarget, targetObserver: unseen }) == AdvantageD20TestRoll),
      assert(collectedAttackRollMode({ ...blindedAttacker, target: blindedTarget.target }) == NormalD20TestRoll),
      assert(collectedAttackRollMode(restrainedAgainstProne) == NormalD20TestRoll),
      assert(collectedAttackRollMode(againstObject(restrainedAgainstProne)) == DisadvantageD20TestRoll),
      assert(collectedAttackRollMode({ ...restrainedAgainstProne, targetDistanceFeet: 10 }) == DisadvantageD20TestRoll),
    }
  }
  run reciprocalBlindsightUsesEachObserversCoverAndEffectiveRange = all {
    val ranger = { ...unseen, blindsight: BlindsightThroughCover({
      rangesFeet: Set(10, 30), cover: Cover::ThreeQuartersCover,
    }) }
    val blocked = { ...ranger, blindsight: BlindsightThroughCover({
      rangesFeet: Set(30), cover: Cover::TotalCover,
    }) }
    val invisible = { ...noConcealment, invisible: true }
    val encounter = {
      ...plainCircumstances, targetDistanceFeet: 30, attackerConcealment: invisible,
      targetConcealment: invisible, attackerObserver: ranger, targetObserver: unseen,
    }
    val reciprocal = { ...encounter, targetObserver: ranger }
    all {
      assert(collectedAttackRollMode(encounter) == AdvantageD20TestRoll),
      assert(collectedAttackRollMode({ ...encounter, targetObserver: blocked }) == AdvantageD20TestRoll),
      assert(collectedAttackRollMode(reciprocal) == NormalD20TestRoll),
      assert(not(sourceContribution(InvisibleTargetSource, { ...reciprocal, targetConcealment: hiddenCreature }).disadvantage)),
      assert(not(sourceContribution(InvisibleAttackerSource, { ...reciprocal, attackerConcealment: hiddenCreature }).advantage)),
      assert(not(seesWithBlindsight(BlindsightThroughCover({ rangesFeet: Set(), cover: Cover::NoCover }), 5))),
      assert(collectedAttackRollMode({ ...reciprocal, attackerObserver: blocked }) == DisadvantageD20TestRoll),
      assert(sourceContribution(InvisibleAttackerSource, { ...reciprocal, targetDistanceFeet: 31 }).advantage),
      assert(sourceContribution(InvisibleTargetSource, { ...reciprocal, targetDistanceFeet: 31 }).disadvantage),
      assert(collectedAttackRollMode({ ...reciprocal, attacker: { ...reciprocal.attacker, blinded: true } }) == DisadvantageD20TestRoll),
      assert(collectedAttackRollMode({ ...reciprocal, target: { ...reciprocal.target, blinded: true } }) == AdvantageD20TestRoll),
      assert(sourceContribution(InvisibleAttackerSource, againstObject(reciprocal)).advantage),
    }
  }

  run spellRevealsAnOtherwiseVisibleCreatureWithInvisibleCondition = all {
    val observerWithSpell = { ...observer, seesInvisible: true }
    val invisible = { ...noConcealment, invisible: true }
    val attack = { ...plainCircumstances, attackerConcealment: invisible, targetObserver: observerWithSpell }
    assert(collectedAttackRollMode(attack) == NormalD20TestRoll)
  }

  pure val omittedCover: MatchedAttackDistance = {
    distanceFeet: 5, targetCover: CoverUnstated, attackerCover: CoverUnstated,
  }
  pure val admittedRanges: Set[int] = Set(30)
  pure def withSight(c: AttackRollCircumstances, pair: QualifiedAttackSight): AttackRollCircumstances = {
    ...c, targetDistanceFeet: pair.distanceFeet,
    attackerObserver: { ...c.attackerObserver, blindsight: pair.attacker },
    targetObserver: { ...c.targetObserver, blindsight: pair.defender },
  }

  run consistentRowsAreRequiredForDirectionalAttackSight = all {
    val explicit = { ...omittedCover, attackerCover: CoverStated(Cover::NoCover) }
    val total = { ...explicit, attackerCover: CoverStated(Cover::TotalCover) }
    val conflicting = Set(total, omittedCover, { ...explicit, distanceFeet: 6 },
      { ...explicit, targetCover: CoverStated(Cover::NoCover) })
    all {
      assert(admitAttackSight([], admittedRanges, admittedRanges) == SightNotAdmitted),
      assert(admitAttackSight([explicit, explicit], admittedRanges, admittedRanges) == admitAttackSight([explicit], admittedRanges, admittedRanges)),
      assert(admitAttackSight([explicit], admittedRanges, admittedRanges) != SightNotAdmitted),
      assert(conflicting.forall(other => admitAttackSight([explicit, other], admittedRanges, admittedRanges) == SightNotAdmitted
        and admitAttackSight([other, explicit], admittedRanges, admittedRanges) == SightNotAdmitted)),
      assert(admitAttackSight([{ ...explicit, targetCover: CoverStated(Cover::TotalCover) }], admittedRanges, admittedRanges) == SightNotAdmitted),
    }
  }

  run onlySelectedProximityEnemyUsesReciprocalSight = all {
    val enemy = { ...adjacentWatchingEnemy, canSeeAttacker: false }
    val row = { ...omittedCover, attackerCover: CoverStated(Cover::NoCover) }
    assert(match admitAttackSight([row], admittedRanges, admittedRanges) {
      | SightNotAdmitted => false
      | SightAdmitted(pair) => {
        val ranged = { ...withSight(plainCircumstances, pair), ranged: true }
        val selected = { ...ranged, enemies: [{ isSelectedTarget: true, proximity: enemy }] }
        val other = { ...ranged, enemies: [{ isSelectedTarget: false, proximity: enemy }] }
        all {
          collectedAttackRollMode(selected) == DisadvantageD20TestRoll,
          collectedAttackRollMode(other) == NormalD20TestRoll,
          not(sourceContribution(RangedCloseCombatSource, againstObject(selected)).disadvantage),
        }
      }
    })
  }

  run isolatedDirectionalSourcesRespectCoverAndRange = all {
    val open = { ...omittedCover, attackerCover: CoverStated(Cover::NoCover) }
    val reverseBlocked = { ...open, attackerCover: CoverStated(Cover::TotalCover) }
    val far = { ...open, distanceFeet: 31 }
    assert(Set(omittedCover, open, reverseBlocked, far).forall(row =>
      match admitAttackSight([row], admittedRanges, admittedRanges) {
        | SightNotAdmitted => false
        | SightAdmitted(pair) => {
          val plain = withSight(plainCircumstances, pair)
          val forwardUnseen = { ...plain, attackerObserver: { ...plain.attackerObserver, cannotSee: true } }
          val reverseUnseen = { ...plain, targetObserver: { ...plain.targetObserver, cannotSee: true } }
          val forwardBlind = row == far
          val reverseBlind = row != open
          all {
            sourceContribution(AttackerCannotSeeTargetSource, forwardUnseen).disadvantage == forwardBlind,
            sourceContribution(TargetCannotSeeAttackerSource, reverseUnseen).advantage == reverseBlind,
            Set(hiddenCreature, { ...noConcealment, invisible: true }).forall(affected => all {
              sourceContribution(InvisibleTargetSource, { ...plain, targetConcealment: affected }).disadvantage == forwardBlind,
              sourceContribution(InvisibleAttackerSource, { ...plain, attackerConcealment: affected }).advantage == reverseBlind,
              not(sourceContribution(InvisibleTargetSource, { ...plain, targetConcealment: { ...affected, invisibleBenefitDenied: true } }).disadvantage),
              not(sourceContribution(InvisibleAttackerSource, { ...plain, attackerConcealment: { ...affected, invisibleBenefitDenied: true } }).advantage),
              collectedAttackRollMode({ ...plain, attackerConcealment: affected, targetConcealment: affected }) ==
                (if (row == omittedCover or row == reverseBlocked) AdvantageD20TestRoll else NormalD20TestRoll),
            }),
          }
        }
      }
    ))
  }

  pure val untraitedCreature: StateRollModeCreature = {
    traits: Set(), hitPoints: 13, hitPointMaximum: 13, incapacitated: false,
    inLights: Set(), inAttackRollAdvantageAura: false,
  }

  run bloodiedTraitStartsAtHalfHitPointsAndReachesEveryTarget = {
    val boar = { ...untraitedCreature, traits: Set(AdvantageWhileBloodied({ meleeOnly: false })) }
    val meleeBoar = { ...untraitedCreature, traits: Set(AdvantageWhileBloodied({ meleeOnly: true })) }
    val ranged = { ...plainCircumstances, ranged: true }
    pure def mode(attacker, c) = attackRollModeWithStateTraits(attacker, untraitedCreature, c)
    all {
      assert(mode({ ...boar, hitPoints: 7 }, plainCircumstances) == NormalD20TestRoll),
      assert(mode({ ...boar, hitPoints: 6 }, plainCircumstances) == AdvantageD20TestRoll),
      assert(mode({ ...boar, hitPoints: 6 }, againstObject(plainCircumstances)) == AdvantageD20TestRoll),
      assert(mode({ ...boar, hitPoints: 6 }, ranged) == AdvantageD20TestRoll),
      assert(mode({ ...boar, hitPoints: 6 }, grappledAttacker) == NormalD20TestRoll),
      assert(mode({ ...meleeBoar, hitPoints: 6 }, plainCircumstances) == AdvantageD20TestRoll),
      assert(mode({ ...meleeBoar, hitPoints: 6 }, ranged) == NormalD20TestRoll),
    }
  }

  run missingHitPointsTraitNeedsAnInjuredCreature = {
    val sahuagin = { ...untraitedCreature, traits: Set(AdvantageAgainstCreatureMissingHitPoints) }
    val injured = { ...untraitedCreature, hitPoints: 12 }
    all {
      assert(attackRollModeWithStateTraits(sahuagin, untraitedCreature, plainCircumstances) == NormalD20TestRoll),
      assert(attackRollModeWithStateTraits(sahuagin, injured, plainCircumstances) == AdvantageD20TestRoll),
      assert(attackRollModeWithStateTraits(sahuagin, injured, againstObject(plainCircumstances)) == NormalD20TestRoll),
      assert(attackRollModeWithStateTraits(injured, sahuagin, plainCircumstances) == NormalD20TestRoll),
    }
  }

  run blurredTargetGivesDisadvantageUnlessIncapacitated = {
    val mephit = { ...untraitedCreature, traits: Set(DisadvantageAgainstSelfUnlessIncapacitated) }
    all {
      assert(attackRollModeWithStateTraits(untraitedCreature, mephit, plainCircumstances) == DisadvantageD20TestRoll),
      assert(attackRollModeWithStateTraits(untraitedCreature, { ...mephit, incapacitated: true }, plainCircumstances) == NormalD20TestRoll),
      assert(attackRollModeWithStateTraits(mephit, untraitedCreature, plainCircumstances) == NormalD20TestRoll),
    }
  }

  run lightSensitiveAttackerNeedsTheLightItsTraitNames = {
    val kobold = { ...untraitedCreature, traits: Set(DisadvantageWhileInLight(Sunlight)) }
    val cloaker = { ...untraitedCreature, traits: Set(DisadvantageWhileInLight(BrightLight)) }
    val sunlit = { ...kobold, inLights: Set(Sunlight) }
    pure def mode(attacker, c) = attackRollModeWithStateTraits(attacker, untraitedCreature, c)
    all {
      assert(mode(kobold, plainCircumstances) == NormalD20TestRoll),
      assert(mode(sunlit, plainCircumstances) == DisadvantageD20TestRoll),
      assert(mode(sunlit, againstObject(plainCircumstances)) == DisadvantageD20TestRoll),
      assert(mode({ ...kobold, inLights: Set(BrightLight) }, plainCircumstances) == NormalD20TestRoll),
      assert(mode({ ...cloaker, inLights: Set(Sunlight) }, plainCircumstances) == NormalD20TestRoll),
      assert(mode({ ...cloaker, inLights: Set(BrightLight) }, plainCircumstances) == DisadvantageD20TestRoll),
      assert(attackRollModeWithStateTraits(untraitedCreature, sunlit, plainCircumstances) == NormalD20TestRoll),
    }
  }

  run attackRollAdvantageAuraReachesItsMembersOwnRolls = {
    val member = { ...untraitedCreature, inAttackRollAdvantageAura: true }
    val sunlitMember = { ...member, traits: Set(DisadvantageWhileInLight(Sunlight)), inLights: Set(Sunlight) }
    all {
      assert(attackRollModeWithStateTraits(member, untraitedCreature, plainCircumstances) == AdvantageD20TestRoll),
      assert(attackRollModeWithStateTraits(member, untraitedCreature, againstObject(plainCircumstances)) == AdvantageD20TestRoll),
      assert(attackRollModeWithStateTraits(untraitedCreature, member, plainCircumstances) == NormalD20TestRoll),
      assert(attackRollModeWithStateTraits(sunlitMember, untraitedCreature, plainCircumstances) == NormalD20TestRoll),
    }
  }

}
