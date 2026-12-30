// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-SPELL-INVOCATION-UNRESTRICTED-001
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.spell-invocation.unrestricted
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SPELL_INVOCATION_UNRESTRICTED
import { Match } from "effect";
import { attackExecutionAmmunitionMagicBonus } from "./battle-action-options.ts";
import { optionalProperty } from "./optional-property.ts";
import type { SupportedSpellInvocation } from "./battle-state-execution.ts";
import type { SpellProcedureExecution } from "./procedure-execution/spell-procedure-execution.ts";
import type {
  AuthoredSpellInvocationCastingFacts,
  SpellInvocationCastingFacts,
} from "./procedure-execution/spell-invocation-casting-facts.ts";
import type { SpellDefinitionRuleFacts } from "./procedure-execution/spell-rule-facts.ts";
import {
  isCantripSpellAccess,
  isLeveledSpellAccess,
} from "./procedure-execution/spell-invocation-vocabulary.ts";
export function spellProcedureExecution<
  Invocation extends SupportedSpellInvocation,
>(invocation: Invocation): SpellProcedureExecution<Invocation>;
export function spellProcedureExecution(
  invocation: SupportedSpellInvocation,
): SpellProcedureExecution {
  const execution = Match.value(invocation).pipe(
    Match.discriminatorsExhaustive("procedure")({
      abilityD20TestRollModeSaveGate: (value) => ({
        ability: value.ability,
        dc: value.dc,
        failedSaveDamagePenaltyEffect: value.failedSaveDamagePenaltyEffect,
        failedSaveEffect: value.failedSaveEffect,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        successEffect: value.successEffect,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      afterHitDamage: (value) => ({
        conditionalBonusDamage: value.conditionalBonusDamage,
        damage: value.damage,
        procedure: value.procedure,
        trigger: value.trigger,
        ...projectCastingFacts(value),
      }),
      afterHitDamageAndIllumination: (value) => ({
        activeEffect: value.activeEffect,
        damage: value.damage,
        illumination: value.illumination,
        procedure: value.procedure,
        trigger: value.trigger,
        ...projectCastingFacts(value),
      }),
      afterHitSaveGatedCondition: (value) => ({
        ability: value.ability,
        dc: value.dc,
        effect: value.effect,
        procedure: value.procedure,
        trigger: value.trigger,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      afterHitTimedDamageAndSave: (value) => ({
        activeEffect: value.activeEffect,
        immediateDamage: value.immediateDamage,
        procedure: value.procedure,
        trigger: value.trigger,
        ...projectCastingFacts(value),
      }),
      magicSuppressionEmanation: (value) => ({
        durationTicks: value.durationTicks,
        exceptSources: value.exceptSources,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      attackBurstSaveDamage: (value) => ({
        attackBonus: value.attackBonus,
        attackKind: value.attackKind,
        burst: value.burst,
        damage: value.damage,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      perceptionGatedAttackRollDefense: (value) => ({
        activeEffect: value.activeEffect,
        procedure: value.procedure,
        ...projectCastingFacts(value),
      }),
      chainedSpellAttackDamage: (value) => ({
        attackBonus: value.attackBonus,
        attackKind: value.attackKind,
        damage: value.damage,
        damageTypeChoices: value.damageTypeChoices,
        leapRangeFeet: value.leapRangeFeet,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      savingThrowAdvantageAndMaximizedHealing: (value) => ({
        activeEffects: value.activeEffects,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      meleeHitRetaliatoryDamage: (value) => ({
        attackerWithinFeet: value.attackerWithinFeet,
        damageExpr: value.damageExpr,
        expiresAt: value.expiresAt,
        light: value.light,
        modes: value.modes,
        procedure: value.procedure,
        spellCombiningKey: value.spellCombiningKey,
        ...projectCastingFacts(value),
      }),
      turnEndEtherealPhase: (value) => ({
        expiresAt: value.expiresAt,
        phaseRoll: value.phaseRoll,
        procedure: value.procedure,
        spellCombiningKey: value.spellCombiningKey,
        ...projectCastingFacts(value),
      }),
      chosenDamageResistance: (value) => ({
        damageTypeChoices: value.damageTypeChoices,
        expiresAt: value.expiresAt,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      spellEmanationAura: (value) => ({
        originRole: value.originRole,
        expiresAt: value.expiresAt,
        memberGrants: value.memberGrants,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        spellCombiningKey: value.spell.spellCombiningKey,
        ...projectCastingFacts(value),
      }),
      compelledNextTurnBehavior: (value) => ({
        ability: value.ability,
        dc: value.dc,
        procedure: value.procedure,
        targeting: value.targeting,
        visibility: value.visibility,
        ...projectCastingFacts(value),
      }),
      conditionImmunityAndTurnStartTemporaryHitPoints: (value) => ({
        activeEffects: value.activeEffects,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      spellDamageZeroHitPointProtection: (value) => ({
        activeEffect: value.activeEffect,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      mistCloudForm: (value) => ({
        activeEffects: value.activeEffects,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      unhinderedMovement: (value) => ({
        activeEffects: value.activeEffects,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      conditionRemovalProtection: (value) => ({
        procedure: value.procedure,
        protection: value.protection,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      spellCastInterruptionReaction: (value) => ({
        ability: value.ability,
        dc: value.dc,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        triggerComponents: value.triggerComponents,
        triggerRequiresVisibleCaster: value.triggerRequiresVisibleCaster,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      creatureSizeDecrease: (value) => ({
        ability: value.ability,
        activeEffect: value.activeEffect,
        dc: value.dc,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      creatureSizeIncrease: (value) => ({
        ability: value.ability,
        activeEffect: value.activeEffect,
        dc: value.dc,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      creatureTypeProtection: (value) => ({
        activeEffect: value.activeEffect,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      damageReduction: (value) => ({
        amount: value.amount,
        damageTypeChoices: value.damageTypeChoices,
        expiresAt: value.expiresAt,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      movableLightManifestation: (value) =>
        Match.value(value).pipe(
          Match.when(
            { operation: "create", form: "combinedMediumForm" },
            (created) => ({
              dimRadiusFeet: created.dimRadiusFeet,
              expiresAt: created.expiresAt,
              form: created.form,
              maxMoveFeet: created.maxMoveFeet,
              operation: created.operation,
              procedure: created.procedure,
              rangeFeet: created.rangeFeet,

              spacingFeet: created.spacingFeet,
              ...projectCastingFacts(created),
            }),
          ),
          Match.when(
            { operation: "create", form: "separateLights" },
            (created) => ({
              dimRadiusFeet: created.dimRadiusFeet,
              expiresAt: created.expiresAt,
              form: created.form,
              maxMoveFeet: created.maxMoveFeet,
              operation: created.operation,
              procedure: created.procedure,
              rangeFeet: created.rangeFeet,

              spacingFeet: created.spacingFeet,
              ...projectCastingFacts(created),
            }),
          ),
          Match.when({ operation: "reposition" }, (reposition) => ({
            activeEffectRef: reposition.activeEffectRef,
            maxMoveFeet: reposition.maxMoveFeet,
            operation: reposition.operation,
            procedure: reposition.procedure,
            rangeFeet: reposition.rangeFeet,

            sourceManifestationProcedureRef:
              reposition.sourceManifestationProcedureRef,
            spacingFeet: reposition.spacingFeet,
            ...projectCastingFacts(reposition),
          })),
          Match.exhaustive,
        ),
      directCondition: (value) => ({
        activeEffect: value.activeEffect,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      directConditionRemoval: (value) => ({
        conditionChoices: value.conditionChoices,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      directHitPointRestoration: (value) => ({
        healing: value.healing,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      grantedAreaSaveDamageAction: (value) => ({
        ability: value.ability,
        activeEffect: value.activeEffect,
        coneLengthFeet: value.coneLengthFeet,
        dc: value.dc,
        damageDice: value.damageDice,
        damageDieSize: value.damageDieSize,
        damageTypeChoices: value.damageTypeChoices,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      repeatableAreaSaveDamage: (value) => ({
        ability: value.ability,
        activeEffect: value.activeEffect,
        dc: value.dc,
        damageDice: value.damageDice,
        damageDieSize: value.damageDieSize,
        damageType: value.damageType,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        strikeRadiusFeet: value.strikeRadiusFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      grantedAlternateActionCost: (value) => ({
        activeEffect: value.activeEffect,
        procedure: value.procedure,
        ...projectCastingFacts(value),
      }),
      fallingCreatureMitigationReaction: (value) => ({
        activeEffect: value.activeEffect,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      persistentAreaSaveDamage: (value) =>
        Match.value(value).pipe(
          Match.when(
            {
              lifecycle: { kind: "stationary" },
              hazard: { kind: "damageHalvedOnSave" },
            },
            (stationary) => ({
              ability: stationary.ability,
              damage: stationary.damage,
              dc: stationary.dc,
              durationTicks: stationary.durationTicks,
              hazard: stationary.hazard,
              lifecycle: stationary.lifecycle,
              procedure: stationary.procedure,
              rangeFeet: stationary.rangeFeet,
              spellCombiningKey: stationary.spell.spellCombiningKey,
              targeting: stationary.targeting,
              ...projectCastingFacts(stationary),
            }),
          ),
          Match.when(
            {
              lifecycle: { kind: "stationary" },
              hazard: { kind: "damageAndRestrained" },
            },
            (stationary) => ({
              ability: stationary.ability,
              damage: stationary.damage,
              dc: stationary.dc,
              durationTicks: stationary.durationTicks,
              hazard: stationary.hazard,
              lifecycle: stationary.lifecycle,
              procedure: stationary.procedure,
              rangeFeet: stationary.rangeFeet,
              spellCombiningKey: stationary.spell.spellCombiningKey,
              targeting: stationary.targeting,
              ...projectCastingFacts(stationary),
            }),
          ),
          Match.when(
            {
              lifecycle: { kind: "stationary" },
              hazard: { kind: "damageWithoutSaveAfterAppearance" },
            },
            (stationary) => ({
              ability: stationary.ability,
              damage: stationary.damage,
              dc: stationary.dc,
              durationTicks: stationary.durationTicks,
              hazard: stationary.hazard,
              lifecycle: stationary.lifecycle,
              procedure: stationary.procedure,
              rangeFeet: stationary.rangeFeet,
              spellCombiningKey: stationary.spell.spellCombiningKey,
              targeting: stationary.targeting,
              ...projectCastingFacts(stationary),
            }),
          ),
          Match.when(
            {
              lifecycle: { kind: "stationary" },
              hazard: { kind: "deflectingWindAfterAppearance" },
            },
            (stationary) => ({
              ability: stationary.ability,
              damage: stationary.damage,
              dc: stationary.dc,
              durationTicks: stationary.durationTicks,
              hazard: stationary.hazard,
              lifecycle: stationary.lifecycle,
              procedure: stationary.procedure,
              rangeFeet: stationary.rangeFeet,
              spellCombiningKey: stationary.spell.spellCombiningKey,
              targeting: stationary.targeting,
              ...projectCastingFacts(stationary),
            }),
          ),
          Match.when(
            { lifecycle: { kind: "originAttached" } },
            (originAttached) => ({
              ability: originAttached.ability,
              casterBonusAction: originAttached.casterBonusAction,
              damage: originAttached.damage,
              dc: originAttached.dc,
              durationTicks: originAttached.durationTicks,
              lifecycle: originAttached.lifecycle,
              procedure: originAttached.procedure,
              rangeFeet: originAttached.rangeFeet,
              spellCombiningKey: originAttached.spell.spellCombiningKey,
              targeting: originAttached.targeting,
              ...projectCastingFacts(originAttached),
            }),
          ),
          Match.when(
            { lifecycle: { kind: "spatialManifestation" } },
            (manifestation) => ({
              ability: manifestation.ability,
              damage: manifestation.damage,
              dc: manifestation.dc,
              durationTicks: manifestation.durationTicks,
              lifecycle: manifestation.lifecycle,
              procedure: manifestation.procedure,
              rangeFeet: manifestation.rangeFeet,
              spellCombiningKey: manifestation.spell.spellCombiningKey,
              targeting: manifestation.targeting,
              ...projectCastingFacts(manifestation),
            }),
          ),
          Match.when(
            { lifecycle: { kind: "sourceTurnStrike" } },
            (striker) => ({
              ability: striker.ability,
              damage: striker.damage,
              dc: striker.dc,
              durationTicks: striker.durationTicks,
              lifecycle: striker.lifecycle,
              procedure: striker.procedure,
              rangeFeet: striker.rangeFeet,
              spellCombiningKey: striker.spell.spellCombiningKey,
              targeting: striker.targeting,
              ...projectCastingFacts(striker),
            }),
          ),
          Match.when(
            { lifecycle: { kind: "casterMoveReposition" } },
            (pack) => ({
              ability: pack.ability,
              damage: pack.damage,
              dc: pack.dc,
              durationTicks: pack.durationTicks,
              lifecycle: pack.lifecycle,
              procedure: pack.procedure,
              rangeFeet: pack.rangeFeet,
              spellCombiningKey: pack.spell.spellCombiningKey,
              targeting: pack.targeting,
              ...projectCastingFacts(pack),
            }),
          ),
          Match.when(
            { lifecycle: { kind: "sourceTurnTranslation" } },
            (translation) => ({
              ability: translation.ability,

              damage: translation.damage,
              dc: translation.dc,
              durationTicks: translation.durationTicks,
              lifecycle: translation.lifecycle,
              procedure: translation.procedure,
              rangeFeet: translation.rangeFeet,
              spellCombiningKey: translation.spell.spellCombiningKey,
              targeting: translation.targeting,
              ...projectCastingFacts(translation),
            }),
          ),
          Match.when(
            {
              lifecycle: {
                kind: "casterActionReposition",
                collisionDisposition: "stopAndAffectAdjacent",
              },
            },
            (collision) => ({
              ability: collision.ability,

              damage: collision.damage,
              dc: collision.dc,
              durationTicks: collision.durationTicks,
              lifecycle: collision.lifecycle,
              procedure: collision.procedure,
              ramMaxMoveFeet: collision.ramMaxMoveFeet,
              rangeFeet: collision.rangeFeet,

              targeting: collision.targeting,
              ...projectCastingFacts(collision),
            }),
          ),
          Match.when(
            {
              lifecycle: {
                kind: "casterActionReposition",
                collisionDisposition: "ignoreObstacles",
              },
            },
            (directed) => ({
              ability: directed.ability,

              damage: directed.damage,
              dc: directed.dc,
              durationTicks: directed.durationTicks,
              lifecycle: directed.lifecycle,
              procedure: directed.procedure,
              rangeFeet: directed.rangeFeet,
              repositionMaxMoveFeet: directed.repositionMaxMoveFeet,

              targeting: directed.targeting,
              ...projectCastingFacts(directed),
            }),
          ),
          Match.exhaustive,
        ),
      persistentAreaTrait: (value) => ({
        durationTicks: value.durationTicks,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      persistentAreaSaveCondition: (value) => ({
        ability: value.ability,
        dc: value.dc,
        durationTicks: value.durationTicks,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      directionalPersistentArea: (value) => ({
        ability: value.ability,
        dc: value.dc,
        durationTicks: value.durationTicks,
        movementCost: value.movementCost,
        procedure: value.procedure,
        pushDistanceFeet: value.pushDistanceFeet,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      compositeTargetBuffWithAftermath: (value) => ({
        activeEffects: value.activeEffects,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      heldLight: (value) => ({
        expiresAt: value.expiresAt,
        hurl: value.hurl,
        light: value.light,
        procedure: value.procedure,
        ...projectCastingFacts(value),
      }),
      /* v8 ignore start -- @preserve -- Held-light hurl is synthesized from an admitted active effect; it is never an authored character spell invocation at this projection boundary. */
      heldLightHurl: (value) => ({
        attackBonus: value.attackBonus,
        attackKind: value.attackKind,
        damage: value.damage,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        sourceEffectRef: value.sourceEffectRef,
        sourceHeldLightProcedureRef: value.sourceHeldLightProcedureRef,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      saveGatedConditionWithRepeat: (value) => ({
        ability: value.ability,
        dc: value.dc,
        durationTicks: value.durationTicks,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      /* v8 ignore stop -- @preserve */
      saveGatedAreaControl: (value) => ({
        ability: value.ability,
        dc: value.dc,
        durationTicks: value.durationTicks,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      fixedCostMovementReplacement: (value) => ({
        activeEffect: value.activeEffect,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      controlledVerticalSuspension: (value) => ({
        ability: value.ability,
        activeEffect: value.activeEffect,
        dc: value.dc,
        maxAltitudeChangeFeet: value.maxAltitudeChangeFeet,
        maxInitialRiseFeet: value.maxInitialRiseFeet,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      enclosingBarrier: (value) => ({
        ability: value.ability,
        activeEffect: value.activeEffect,
        dc: value.dc,
        maxTargetSize: value.maxTargetSize,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      creatureTypeWardedArea: (value) => ({
        durationTicks: value.durationTicks,
        magicalCrossingSave: value.magicalCrossingSave,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      sunlightEmission: (value) => ({
        dimAdditionalFeet: value.dimAdditionalFeet,
        dispelledSpellCreatedDarknessMaxSpellLevel:
          value.dispelledSpellCreatedDarknessMaxSpellLevel,
        durationTicks: value.durationTicks,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      movementCostArea: (value) => ({
        feetPerFoot: value.feetPerFoot,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      soundlessArea: (value) => ({
        durationTicks: value.durationTicks,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      illusoryImage: (value) => ({
        disbeliefCheck: value.disbeliefCheck,
        expiresAt: value.expiresAt,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      magicalDarknessPointOrigin: (value) => ({
        dispelledSpellCreatedLightMaxSpellLevel:
          value.dispelledSpellCreatedLightMaxSpellLevel,
        durationTicks: value.durationTicks,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      weaponAttackDamageEnhancement: (value) => ({
        bonus: value.bonus,
        durationTicks: value.durationTicks,
        procedure: value.procedure,
        ...projectCastingFacts(value),
      }),
      makeStable: (value) => ({
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        ...projectCastingFacts(value),
      }),
      reviveDeadCreature: (value) => ({
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        revival: value.revival,
        ...projectCastingFacts(value),
      }),
      curseRemoval: (value) => ({
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      markedDamageRider: (value) =>
        Match.value(value).pipe(
          Match.when({ action: "cast" }, (cast) => {
            return {
              abilityCheckBehavior: cast.abilityCheckBehavior,
              action: cast.action,
              damage: cast.damage,
              expiresAt: cast.expiresAt,
              procedure: cast.procedure,
              rangeFeet: cast.rangeFeet,
              retargetTiming: cast.retargetTiming,
              targeting: cast.targeting,
              ...optionalProperty("isCurse", cast.isCurse),
              ...projectCastingFacts(cast),
            };
          }),
          Match.when({ action: "transfer" }, (transfer) => ({
            action: transfer.action,
            activeEffectRef: transfer.activeEffect.effectRef,
            activeEffectSourceProcedureRef:
              transfer.activeEffect.sourceProcedureRef,
            procedure: transfer.procedure,
          })),
          Match.exhaustive,
        ),
      duplicateHitInterception: (value) => ({
        activeEffect: value.activeEffect,
        procedure: value.procedure,
        ...projectCastingFacts(value),
      }),
      objectContactDamage: (value) => ({
        damage: value.damage,
        durationTicks: value.durationTicks,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      objectContactDamageRepeat: (value) => ({
        activeEffectRef: value.activeEffect.effectRef,
        activeEffectSourceProcedureRef: value.activeEffect.sourceProcedureRef,
        procedure: value.procedure,
      }),
      objectLight: (value) =>
        Match.value(value).pipe(
          Match.when({ access: isCantripSpellAccess }, (value) => ({
            expiresAt: value.expiresAt,
            light: value.light,
            procedure: value.procedure,
            targeting: value.targeting,
            ...projectCastingFacts(value),
          })),
          Match.when({ access: isLeveledSpellAccess }, (value) => ({
            expiresAt: value.expiresAt,
            light: value.light,
            procedure: value.procedure,
            targeting: value.targeting,
            ...projectCastingFacts(value),
          })),
          Match.exhaustive,
        ),
      ongoingSpellEnd: (value) => ({
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        abilityCheckDcBase: value.abilityCheckDcBase,
        ...projectCastingFacts(value),
      }),
      persistentArmorEffect: (value) =>
        Match.value(value).pipe(
          Match.when({ access: isLeveledSpellAccess }, (value) => ({
            activeEffect: value.activeEffect,
            procedure: value.procedure,
            rangeFeet: value.rangeFeet,
            ...projectCastingFacts(value),
          })),
          Match.when({ access: { tag: "armorOfShadows" } }, (value) => ({
            activeEffect: value.activeEffect,
            procedure: value.procedure,
            rangeFeet: value.rangeFeet,
            ...projectCastingFacts(value),
          })),
          Match.exhaustive,
        ),
      repeatedDamageAllocation: (value) => ({
        damage: value.damage,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      rollModifier: (value) =>
        "abilityChoiceApplication" in value
          ? {
              abilityChoiceApplication: value.abilityChoiceApplication,
              abilityChoices: value.abilityChoices,
              effect: value.effect,
              procedure: value.procedure,
              rangeFeet: value.rangeFeet,
              saveGate: value.saveGate,
              targeting: value.targeting,
              ...projectCastingFacts(value),
            }
          : {
              abilityChoices: value.abilityChoices,
              effect: value.effect,
              procedure: value.procedure,
              rangeFeet: value.rangeFeet,
              saveGate: value.saveGate,
              targeting: value.targeting,
              ...projectCastingFacts(value),
            },
      targetingSaveInterdiction: (value) => ({
        activeEffect: value.activeEffect,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      saveGatedAttackRollAdvantage: (value) => ({
        ability: value.ability,
        dc: value.dc,
        effect: value.effect,
        illumination: value.illumination,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      saveGatedCondition: (value) => ({
        ability: value.ability,
        dc: value.dc,
        effect: value.effect,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        saveRollModeRule: value.saveRollModeRule,
        targetCreatureTypes: value.targetCreatureTypes,
        targeting: value.targeting,
        ...optionalProperty("addressee", value.addressee),
        ...projectCastingFacts(value),
      }),
      saveGatedCurse: (value) => ({
        ability: value.ability,
        curses: value.curses,
        dc: value.dc,
        expiresAt: value.expiresAt,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        spellCombiningKey: value.spell.spellCombiningKey,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      saveGatedPhantasm: (value) => ({
        ability: value.ability,
        damage: value.damage,
        damageWithinFeet: value.damageWithinFeet,
        dc: value.dc,
        disbeliefCheck: value.disbeliefCheck,
        durationTicks: value.durationTicks,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        spellCombiningKey: value.spell.spellCombiningKey,
        targeting: value.targeting,
        visibility: value.visibility,
        ...projectCastingFacts(value),
      }),
      saveGatedShapeShift: (value) => ({
        ability: value.ability,
        dc: value.dc,
        durationTicks: value.durationTicks,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        visibility: value.visibility,
        ...projectCastingFacts(value),
      }),
      saveGatedConditionImmunity: (value) => ({
        ability: value.ability,
        activeEffects: value.activeEffects,
        dc: value.dc,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targetCreatureTypes: value.targetCreatureTypes,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      saveGatedDamage: (value) =>
        Match.value(value).pipe(
          Match.when({ access: isCantripSpellAccess }, (value) => ({
            spellCombiningKey: value.spell.spellCombiningKey,
            ability: value.ability,
            additionalDamageComponents: value.additionalDamageComponents,
            castingTime: value.castingTime,
            damage: value.damage,
            dc: value.dc,
            failedSaveAbilityChoices: value.failedSaveAbilityChoices,
            failedSaveConditionEffects: value.failedSaveConditionEffects,
            failedSavePostDamageRiders: value.failedSavePostDamageRiders,
            ...(value.postSaveAreaEffect === undefined
              ? {}
              : { postSaveAreaEffect: value.postSaveAreaEffect }),
            procedure: value.procedure,
            rangeFeet: value.rangeFeet,
            saveRollModeRule: value.saveRollModeRule,
            saveCoverBenefit: value.saveCoverBenefit,
            successDamage: value.successDamage,
            targeting: value.targeting,
            ...projectCastingFacts(value),
          })),
          Match.when({ access: isLeveledSpellAccess }, (value) => ({
            spellCombiningKey: value.spell.spellCombiningKey,
            ability: value.ability,
            additionalDamageComponents: value.additionalDamageComponents,
            castingTime: value.castingTime,
            damage: value.damage,
            dc: value.dc,
            failedSaveAbilityChoices: value.failedSaveAbilityChoices,
            failedSaveConditionEffects: value.failedSaveConditionEffects,
            failedSavePostDamageRiders: value.failedSavePostDamageRiders,
            ...(value.postSaveAreaEffect === undefined
              ? {}
              : { postSaveAreaEffect: value.postSaveAreaEffect }),
            procedure: value.procedure,
            rangeFeet: value.rangeFeet,
            saveRollModeRule: value.saveRollModeRule,
            saveCoverBenefit: value.saveCoverBenefit,
            successDamage: value.successDamage,
            targeting: value.targeting,
            ...projectCastingFacts(value),
          })),
          Match.exhaustive,
        ),
      scalarBuff: (value) => ({
        effect: value.effect,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      seeInvisibleObserverSight: (value) => ({
        activeEffect: value.activeEffect,
        procedure: value.procedure,
        ...projectCastingFacts(value),
      }),
      selfTeleport: (value) => ({
        maxDistanceFeet: value.maxDistanceFeet,
        procedure: value.procedure,
        ...projectCastingFacts(value),
      }),
      creatureSummoning: (value) => ({
        procedure: value.procedure,
        spellCombiningKey: value.spell.spellCombiningKey,
        summoning: value.summoning,
        ...projectCastingFacts(value),
      }),
      creatureReanimation: (value) => ({
        procedure: value.procedure,
        spellCombiningKey: value.spell.spellCombiningKey,
        reanimation: value.reanimation,
        ...projectCastingFacts(value),
      }),
      accompaniedTeleportation: (value) => ({
        procedure: value.procedure,
        teleportation: value.teleportation,
        ...projectCastingFacts(value),
      }),
      selfTransformationMode: (value) => ({
        expiresAt: value.expiresAt,
        modeChoices: value.modeChoices,
        naturalWeaponFacts: value.naturalWeaponFacts,
        procedure: value.procedure,
        ...projectCastingFacts(value),
      }),
      triggeredArmorDefense: (value) => ({
        armorClassBonus: value.armorClassBonus,
        negatesRepeatedDamageAllocation: value.negatesRepeatedDamageAllocation,
        procedure: value.procedure,
        spellCombiningKey: value.spell.spellCombiningKey,
        ...projectCastingFacts(value),
      }),
      saveGatedRolledTurnBehavior: (value) => ({
        ability: value.ability,
        dc: value.dc,
        durationTicks: value.durationTicks,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        turnBehavior: value.turnBehavior,
        ...projectCastingFacts(value),
      }),
      saveGatedTurnConstraintBundle: (value) => ({
        ability: value.ability,
        constraints: value.constraints,
        dc: value.dc,
        durationTicks: value.durationTicks,
        maxTargets: value.maxTargets,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      persistentAreaSaveComposite: (value) => {
        const shared = {
          dc: value.dc,
          durationTicks: value.durationTicks,
          procedure: value.procedure,
          rangeFeet: value.rangeFeet,
          ...projectCastingFacts(value),
        };
        // One arm per hazard keeps its ability and targeting types with it.
        return Match.value(value).pipe(
          Match.when(
            { hazard: { kind: "proneAndConcentrationLoss" } },
            ({ ability, hazard, targeting }) => ({
              ...shared,
              ability,
              hazard,
              targeting,
            }),
          ),
          Match.when(
            { hazard: { kind: "poisonedWithoutActions" } },
            ({ ability, hazard, targeting }) => ({
              ...shared,
              ability,
              hazard,
              targeting,
            }),
          ),
          Match.exhaustive,
        );
      },
      stagedSaveCondition: (value) => ({
        ability: value.ability,
        automaticSuccessPredicates: value.automaticSuccessPredicates,
        dc: value.dc,
        durationTicks: value.durationTicks,
        escapeAction: value.escapeAction,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      spellAttackDamage: (value) =>
        Match.value(value).pipe(
          Match.when({ access: isCantripSpellAccess }, (value) => ({
            attackBonus: value.attackBonus,
            attackKind: value.attackKind,
            damage: value.damage,
            laterDamage: value.laterDamage,
            missDamage: value.missDamage,
            objectHitEffect: value.objectHitEffect,
            postDamageRiders: value.postDamageRiders,
            procedure: value.procedure,
            rangeFeet: value.rangeFeet,
            spellCombiningKey: value.spell.spellCombiningKey,
            targeting: value.targeting,
            ...optionalProperty("hitPush", value.hitPush),
            ...projectCastingFacts(value),
          })),
          Match.when({ access: isLeveledSpellAccess }, (value) => ({
            attackBonus: value.attackBonus,
            attackKind: value.attackKind,
            damage: value.damage,
            laterDamage: value.laterDamage,
            missDamage: value.missDamage,
            objectHitEffect: value.objectHitEffect,
            postDamageRiders: value.postDamageRiders,
            procedure: value.procedure,
            rangeFeet: value.rangeFeet,
            spellCombiningKey: value.spell.spellCombiningKey,
            targeting: value.targeting,
            ...(value.repeatSiphonDurationTicks === undefined
              ? {}
              : { repeatSiphonDurationTicks: value.repeatSiphonDurationTicks }),
            ...projectCastingFacts(value),
          })),
          Match.exhaustive,
        ),
      spellAttackSequence: (value) =>
        Match.value(value).pipe(
          Match.when({ access: isCantripSpellAccess }, (value) => ({
            attackBonus: value.attackBonus,
            attackKind: value.attackKind,
            damage: value.damage,
            procedure: value.procedure,
            rangeFeet: value.rangeFeet,
            targeting: value.targeting,
            ...optionalProperty("hitPush", value.hitPush),
            ...projectCastingFacts(value),
          })),
          Match.when({ access: isLeveledSpellAccess }, (value) => ({
            attackBonus: value.attackBonus,
            attackKind: value.attackKind,
            damage: value.damage,
            procedure: value.procedure,
            rangeFeet: value.rangeFeet,
            targeting: value.targeting,
            ...projectCastingFacts(value),
          })),
          Match.exhaustive,
        ),
      spellCreatedHeldObject: (value) => ({
        activeEffect: value.activeEffect,
        procedure: value.procedure,
        ...projectCastingFacts(value),
      }),
      /* v8 ignore start -- @preserve -- The held-object attack is synthesized from an admitted active effect; it is never an authored character spell invocation at this projection boundary. */
      spellCreatedHeldObjectAttack: (value) => ({
        sourceEffectRef: value.sourceEffectRef,
        sourceHeldObjectProcedureRef: value.sourceHeldObjectProcedureRef,
        attackBonus: value.attackBonus,
        attackKind: value.attackKind,
        damage: value.damage,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      /* v8 ignore stop -- @preserve */
      /* v8 ignore start -- @preserve -- Held-object re-evocation is synthesized from an admitted active effect; it is never an authored character spell invocation at this projection boundary. */
      spellCreatedHeldObjectReEvoke: (value) => ({
        sourceEffectRef: value.sourceEffectRef,
        sourceHeldObjectProcedureRef: value.sourceHeldObjectProcedureRef,
        procedure: value.procedure,
        ...projectCastingFacts(value),
      }),
      /* v8 ignore stop -- @preserve */
      spellHostedWeaponAttack: (value) => ({
        attackBonus: value.attackBonus,
        bonusDamage: value.bonusDamage,
        componentWeaponObjectId: value.componentWeapon.objectId,
        ...optionalProperty(
          "ammunitionMagicBonus",
          attackExecutionAmmunitionMagicBonus(value.componentWeapon.attack),
        ),
        damageTypeChoices: value.damageTypeChoices,
        procedure: value.procedure,
        spellcastingAbilityModifier: value.spellcastingAbilityModifier,
        ...projectCastingFacts(value),
      }),
      areaMovementDistanceDamage: (value) => ({
        damage: value.damage,
        damagePerFeet: value.damagePerFeet,
        durationTicks: value.durationTicks,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
      spatialMeleeSpellAttackProxy: (value) =>
        Match.value(value).pipe(
          Match.when({ operation: "createAndAttack" }, (created) => {
            return {
              attackBonus: created.attackBonus,
              attackKind: created.attackKind,
              damage: created.damage,
              durationTicks: created.durationTicks,
              forceReachFeet: created.forceReachFeet,
              operation: created.operation,
              procedure: created.procedure,
              rangeFeet: created.rangeFeet,
              repeatMoveMaxFeet: created.repeatMoveMaxFeet,

              targeting: created.targeting,
              ...projectCastingFacts(created),
            };
          }),
          Match.when({ operation: "repositionAndAttack" }, (repeat) => ({
            activeEffectRef: repeat.activeEffect.effectRef,
            activeEffectSourceProcedureRef:
              repeat.activeEffect.sourceProcedureRef,
            operation: repeat.operation,
            procedure: repeat.procedure,
            repeatTargeting: repeat.repeatTargeting,
          })),
          Match.exhaustive,
        ),
      spawnedCompanionLifecycle: (value) => ({
        casting: value.casting,
        control: value.control,
        formEligibility: value.formEligibility,
        initialPlacement: value.initialPlacement,
        lifecycle: value.lifecycle,
        procedure: value.procedure,
        sharedSensesActionCost: value.sharedSensesActionCost,
        telepathyRangeFeet: value.telepathyRangeFeet,
        touchSpellProxy: value.touchSpellProxy,
      }),
      temporaryAbilityCheckRollMode: (value) => ({
        activeEffect: value.activeEffect,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        selectedMode: value.selectedMode,
        concurrentDurationModeLimit: value.concurrentDurationModeLimit,
        ...projectCastingFacts(value),
      }),
      linkedDefenseResistanceDamageShare: (value) => ({
        activeEffect: value.activeEffect,
        connectionRangeFeet: value.connectionRangeFeet,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        ...projectCastingFacts(value),
      }),
      weaponAttackOverride: (value) => ({
        activeEffect: value.activeEffect,
        attachedWeaponSlot: value.attachedWeaponSlot,
        procedure: value.procedure,
        ...projectCastingFacts(value),
      }),
      weaponDamageRider: (value) => ({
        activeEffect: value.activeEffect,
        procedure: value.procedure,
        ...projectCastingFacts(value),
      }),
      persistentAreaSaveConditionEscape: (value) => ({
        ability: value.ability,
        dc: value.dc,
        durationTicks: value.durationTicks,
        procedure: value.procedure,
        rangeFeet: value.rangeFeet,
        targeting: value.targeting,
        ...projectCastingFacts(value),
      }),
    }),
  );
  return execution;
}

type AuthoredCastingInput = AuthoredSpellInvocationCastingFacts<{
  readonly spellDefinitionRuleFacts: SpellDefinitionRuleFacts;
}>;
type ProjectedCastingFacts<Input extends AuthoredCastingInput> =
  Input extends AuthoredCastingInput
    ? {
        readonly spellRuleFacts: Input["spell"]["spellDefinitionRuleFacts"] & {
          readonly castingSource: Input["spell"]["castingSource"];
        };
        readonly access: Input["access"];
        readonly resource: Input["resource"];
      } & (Input extends {
        readonly access: {
          readonly tag: "statBlockCantrip" | "statBlockLeveled";
        };
      }
        ? { readonly actionCost: "magicAction" | "bonusAction" }
        : Input extends { readonly actionCost: infer Cost }
          ? { readonly actionCost: Cost }
          : object)
    : never;
function projectCastingFacts<Input extends AuthoredCastingInput>(
  value: Input,
): ProjectedCastingFacts<Input>;
function projectCastingFacts(
  value: AuthoredCastingInput,
): SpellInvocationCastingFacts {
  return Match.value(value).pipe(
    Match.when({ access: { tag: "classCantrip" } }, (selected) => ({
      ...authoredNativeCastingCost(selected),
      access: selected.access,
      resource: selected.resource,
      spellRuleFacts: {
        ...selected.spell.spellDefinitionRuleFacts,
        castingSource: selected.spell.castingSource,
      },
    })),
    Match.when({ access: { tag: "spellAccessCantrip" } }, (selected) => ({
      ...authoredNativeCastingCost(selected),
      access: selected.access,
      resource: selected.resource,
      spellRuleFacts: {
        ...selected.spell.spellDefinitionRuleFacts,
        castingSource: selected.spell.castingSource,
      },
    })),
    Match.when(
      { access: { tag: "prepared" }, resource: { tag: "spellSlot" } },
      (selected) => ({
        ...authoredNativeCastingCost(selected),
        access: selected.access,
        resource: selected.resource,
        spellRuleFacts: {
          ...selected.spell.spellDefinitionRuleFacts,
          castingSource: selected.spell.castingSource,
        },
      }),
    ),
    Match.when(
      { access: { tag: "prepared" }, resource: { tag: "spellAccessFreeCast" } },
      (selected) => ({
        ...authoredNativeCastingCost(selected),
        access: selected.access,
        resource: selected.resource,
        spellRuleFacts: {
          ...selected.spell.spellDefinitionRuleFacts,
          castingSource: selected.spell.castingSource,
        },
      }),
    ),
    Match.when(
      { access: { tag: "prepared" }, resource: { tag: "heldItemCharges" } },
      (selected) => ({
        ...authoredNativeCastingCost(selected),
        access: selected.access,
        resource: selected.resource,
        spellRuleFacts: {
          ...selected.spell.spellDefinitionRuleFacts,
          castingSource: selected.spell.castingSource,
        },
      }),
    ),
    Match.when({ access: { tag: "armorOfShadows" } }, (selected) => ({
      ...authoredNativeCastingCost(selected),
      access: selected.access,
      resource: selected.resource,
      spellRuleFacts: {
        ...selected.spell.spellDefinitionRuleFacts,
        castingSource: selected.spell.castingSource,
      },
    })),
    Match.when({ access: { tag: "statBlockCantrip" } }, (selected) => ({
      ...authoredNativeCastingCost(selected),
      actionCost: selected.spell.castingSource.actionCost,
      access: selected.access,
      resource: selected.resource,
      spellRuleFacts: {
        ...selected.spell.spellDefinitionRuleFacts,
        castingSource: selected.spell.castingSource,
      },
    })),
    Match.when({ access: { tag: "statBlockLeveled" } }, (selected) => ({
      ...authoredNativeCastingCost(selected),
      actionCost: selected.spell.castingSource.actionCost,
      access: selected.access,
      resource: selected.resource,
      spellRuleFacts: {
        ...selected.spell.spellDefinitionRuleFacts,
        castingSource: selected.spell.castingSource,
      },
    })),
    Match.when({ access: { tag: "spellEffect" } }, (selected) => ({
      ...authoredNativeCastingCost(selected),
      access: selected.access,
      resource: selected.resource,
      spellRuleFacts: {
        ...selected.spell.spellDefinitionRuleFacts,
        castingSource: selected.spell.castingSource,
      },
    })),
    Match.exhaustive,
  );
}

function authoredNativeCastingCost(
  value: AuthoredCastingInput & {
    readonly actionCost?: "magicAction" | "bonusAction";
  },
) {
  return value.actionCost === undefined ? {} : { actionCost: value.actionCost };
}
