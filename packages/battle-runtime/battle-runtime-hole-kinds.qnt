// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner BATTLE.PROTOCOL.HOLE_FAMILY_VOCABULARY

// Battle hole-family vocabulary shared by protocol witnesses and the
// rules-kernel frontier registry.
//
// LEAF MODULE -- intentionally has no imports. These variants are promoted
// from semantic-frontier `holeKind` rows in
// plans/rules-kernel-coverage/battle-hole-frontier.jsonl. Table-owned fact
// rows stay boundary-documented and are intentionally not modeled here.
module battleRuntimeHoleKinds {
  type BattleHoleFamilyKind =
    | AbilityCheckHoleKind
    | AbilityChoiceHoleKind
    | AttackDamageDispositionHoleKind
    | AttackRollHoleKind
    | CompelledBehaviorOptionChoiceHoleKind
    | CompanionReappearanceInitiativeHoleKind
    | ConcentrationSavingThrowHoleKind
    | ConditionChoiceHoleKind
    | DamageTypeChoiceHoleKind
    | DeathSavingThrowHoleKind
    | EndTurnOccurrenceOrderHoleKind
    | GrappleOutcomeHoleKind
    | DirectedMoveDirectionChoiceHoleKind
    | DirectionalPersistentAreaDirectionChoiceHoleKind
    | HitPointHealingDistributionHoleKind
    | HealingPoolTouchHoleKind
    | InterruptDecisionHoleKind
    | ControlledVerticalSuspensionAltitudeChangeHoleKind
    | ControlledVerticalSuspensionInitialRiseHoleKind
    | MovementHoleKind
    | ObjectDropResolutionHoleKind
    | OngoingSpellTargetChoiceHoleKind
    | ReadyDeclarationHoleKind
    | RolledDiceHoleKind
    | TargetingSaveInterdictionOutcomeHoleKind
    | SavingThrowOutcomeHoleKind
    | SelfRestorationChoiceHoleKind
    | SelfTransformationModeChoiceHoleKind
    | ShoveOutcomeHoleKind
    | SkillChoiceHoleKind
    | SpellCurseChoiceHoleKind
    | SpellShapeShiftFormChoiceHoleKind
    | TurnConstraintSomaticSpellFailureOutcomeHoleKind
    | SpellTargetAllocationHoleKind
    | SpellTargetListHoleKind
    | SpellcastingAbilityCheckHoleKind
    | StartTurnOccurrenceOrderHoleKind
    | StatBlockRechargeRollHoleKind
    | TargetAbilityChoicesHoleKind
    | TargetChoiceHoleKind
    | TemporaryHitPointChoiceHoleKind
    | TriggeredUseDecisionHoleKind
    | SimultaneousDamageOrderHoleKind
    | SimultaneousEffectOrderHoleKind
    | CunningStrikeOptionHoleKind
    | TurnStartHeroicInspirationChoiceHoleKind
    | HeroicInspirationDamageDieDecisionHoleKind
    | HeroicInspirationDamageDieReplacementHoleKind
    | UnitFeatureDecisionHoleKind
    | WildShapeEquipmentDispositionHoleKind
}
