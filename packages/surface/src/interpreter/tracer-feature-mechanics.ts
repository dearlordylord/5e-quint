import { Match } from "effect";
import type {
  ClassFeatureMechanics,
  EmanationAuraMemberGrant,
  FeatureAugmentAddition,
  MagicActionSaveGatedConditionMechanics,
  PassiveMechanics,
  PassiveOperation,
  PassiveSuppressor,
  ResourceExchange,
  ResourceRecovery,
} from "../surface/types.ts";
import type { TraceEdge, TraceNode, TraceNodeId } from "./tracer-model.ts";
import {
  describeClassLevelChoiceCount,
  describeConditionList,
  describeDiceAmount,
  describeOngoingPredicate,
} from "./tracer-rule-labels.ts";
import type { IdGen } from "./tracer-rule-labels.ts";

import { traceEquipmentPredicate } from "./tracer-equipment-predicates.ts";

import { traceEffectAtom } from "./tracer-effect-atom.ts";

import {
  describeWeaponMasteryEligibility,
  describeUseCountCap,
  traceActivatedAbility,
  traceActivationResource,
  traceActivationCost,
  traceCountedResourceCapScaling,
  traceResetCadence,
} from "./tracer-activated-abilities.ts";

import {
  describeAttackOutcomeTrigger,
  describeSpellOutcomeTrigger,
} from "./tracer-rule-labels.ts";
import { traceOnHitTriggerMechanics } from "./tracer-mastery.ts";

function traceRestExhaustionReduction(
  value: Extract<
    ClassFeatureMechanics,
    { family: "rest_triggered_exhaustion_reduction" }
  >,
  nodes: TraceNode[],
  ids: IdGen,
): TraceNodeId {
  const effectId = ids("exhaustion-reduction");
  nodes.push({
    id: effectId,
    category: "effect",
    atomKind: value.effect.kind,
    label: `${value.effect.kind}\n${value.effect.levels} after ${value.trigger.rest} rest`,
  });
  return effectId;
}

function describeSaveGatedConditionTargets(
  targets: MagicActionSaveGatedConditionMechanics["targetSelection"],
): string {
  return Match.value(targets).pipe(
    Match.discriminatorsExhaustive("kind")({
      visible_creatures_within_range: ({ rangeFeet, count }) =>
        `${count.ability} targets min ${count.minimum} within ${rangeFeet} ft`,
      chosen_creatures_of_type_within_range: ({ rangeFeet, creatureTypes }) =>
        `chosen ${creatureTypes.join(" | ")} within ${rangeFeet} ft`,
    }),
  );
}

export function traceClassFeatureMechanics(
  m: ClassFeatureMechanics,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): TraceNodeId[] {
  if (isResourceLinkedClassMechanics(m)) {
    return traceResourceLinkedClassMechanics(m, nodes, ids);
  }

  return Match.value(m).pipe(
    Match.discriminatorsExhaustive("family")({
      ongoing_feature_activation_movement_rider: (m) => {
        const movementId = ids("activation-movement");
        nodes.push({
          id: movementId,
          category: "effect",
          atomKind: m.family,
          label: `${m.family}\n${m.activatesWith.resourceUnitId}\n${m.movement.maximum}\nordinary Opportunity Attacks`,
        });
        return [movementId];
      },
      activation: (m) => {
        return [traceActivatedAbility(m, nodes, edges, ids)];
      },
      passive: (m) => {
        return [tracePassiveMechanics(m, nodes, edges, ids)];
      },
      alternate_action_cost: (m) => {
        return [traceAlternateActionCostMechanics(m, nodes, ids)];
      },
      feature_choice: (m) => {
        return [traceFeatureChoiceMechanics(m, nodes, ids)];
      },
      on_hit_trigger: (m) => {
        return [traceOnHitTriggerMechanics(m, nodes, edges, ids)];
      },
      save_damage_replacement: (m) => {
        return [traceSaveDamageReplacementMechanics(m, nodes, ids)];
      },
      reaction_roll_or_damage_reduction: (m) => {
        return [traceReactionRollOrDamageReductionMechanics(m, nodes, ids)];
      },
      weapon_mastery_choice: (m) => {
        const masteryId = ids("mastery");
        nodes.push({
          id: masteryId,
          category: "hole",
          atomKind: "class_weapon_mastery_choice",
          label:
            `class_weapon_mastery_choice\n${describeWeaponMasteryChoiceCount(m.choose)}\n` +
            `${describeWeaponMasteryEligibility(m.eligibleWeapons)}\n` +
            `change ${m.changeOn.count} on ${m.changeOn.kind}`,
        });
        return [masteryId];
      },
      class_feature_acquisition_choice: (m) => {
        const choiceId = ids("classFeatureAcquisitionChoice");
        nodes.push({
          id: choiceId,
          category: "procedure",
          atomKind: "class_feature_acquisition_choice",
          label: `class_feature_acquisition_choice\n${m.choiceKey}\n${m.options.map((option) => option.displayName).join(" | ")}`,
        });
        for (const option of m.options) {
          const optionIds = Match.value(option.mechanics).pipe(
            Match.discriminatorsExhaustive("family")({
              passive: (value) => [
                tracePassiveMechanics(value, nodes, edges, ids),
              ],
              on_hit_trigger: (value) => [
                traceOnHitTriggerMechanics(value, nodes, edges, ids),
              ],
              class_cantrip_damage_ability_modifier: (value) => [
                traceClassCantripDamageAbilityModifierMechanics(
                  value,
                  nodes,
                  ids,
                ),
              ],
              composite: (value) =>
                traceCompositeClassFeatureParts(value, nodes, edges, ids),
            }),
          );
          for (const optionId of optionIds)
            edges.push({ from: choiceId, to: optionId, relation: option.id });
        }
        return [choiceId];
      },
      resource_container: (m) => {
        return [traceResourceContainerMechanics(m, nodes, edges, ids)];
      },
      resource_pool: (m) => {
        return [traceResourcePoolMechanics(m, nodes, edges, ids)];
      },
      metamagic_options: (m) => {
        return [traceMetamagicOptionsMechanics(m, nodes, edges, ids)];
      },
      druid_wild_companion_spell_cast: (m) => {
        return [
          traceDruidWildCompanionSpellCastMechanics(m, nodes, edges, ids),
        ];
      },
      class_spellcasting_projection: (m) => {
        const spellcastingId = ids("spellcasting");
        nodes.push({
          id: spellcastingId,
          category: "procedure",
          atomKind: "class_spellcasting_projection",
          label: `class_spellcasting_projection\n${m.spellcastingKind}\nsource ${m.source}`,
        });
        return [spellcastingId];
      },
      spellbook_ritual_access: (m) => {
        const ritualId = ids("ritual");
        nodes.push({
          id: ritualId,
          category: "procedure",
          atomKind: "spellbook_ritual_access",
          label:
            `spellbook_ritual_access\nsource ${m.source}\n` +
            `preparation ${m.preparationRequirement}`,
        });
        return [ritualId];
      },
      circle_spell_recovery: (m) => {
        const recoveryId = ids("slot-recovery");
        const freeCastId = ids("circle-free-cast");
        nodes.push(
          {
            id: recoveryId,
            category: "resource",
            atomKind: "resource_recovery",
            label: describeResourceRecovery(m.recovery),
          },
          {
            id: freeCastId,
            category: "resource",
            atomKind: m.family,
            label: `source ${m.preparedSpellFreeCast.sourceUnitId}\nspell level ≥ ${m.preparedSpellFreeCast.minimumSpellLevel}\nuses ${m.preparedSpellFreeCast.resource.cap.uses}\nreset ${m.preparedSpellFreeCast.resetCadence.kind}`,
          },
        );
        return [recoveryId, freeCastId];
      },
      wizard_spellbook_learning: (m) => {
        const learningId = ids("wizard-spellbook-learning");
        nodes.push({
          id: learningId,
          category: "hole",
          atomKind: "wizard_spellbook_learning",
          label:
            `wizard_spellbook_learning\nsource ${m.spellbookSource.className}\n` +
            m.grants
              .map(
                (grant) =>
                  `${grant.timing.kind}\nchoose ${grant.choiceCount} ${grant.eligibility.school}`,
              )
              .join("\n"),
        });
        return [learningId];
      },
      spell_slot_healing_modifier: (m) => {
        const healingId = ids("spell-slot-healing");
        nodes.push({
          id: healingId,
          category: "effect",
          atomKind: "spell_slot_healing_modifier",
          label:
            `spell_slot_healing_modifier\n${m.trigger.kind}\n` +
            `${m.trigger.timing}\n${m.appliesTo}\n` +
            `${m.bonus.kind} +${m.bonus.flat}`,
        });
        return [healingId];
      },
      spell_slot_healing_caster_recovery: (m) => {
        const recoveryId = ids("spell-slot-healing-caster-recovery");
        nodes.push({
          id: recoveryId,
          category: "effect",
          atomKind: "spell_slot_healing_caster_recovery",
          label: `spell_slot_healing_caster_recovery\n${m.amount.kind} +${m.amount.flat}`,
        });
        return [recoveryId];
      },
      magic_action_healing_pool: (m) => {
        const poolId = ids("healing-pool");
        nodes.push({
          id: poolId,
          category: "resource",
          atomKind: "magic_action_healing_pool",
          label:
            `magic_action_healing_pool\n${m.activationCost.kind}:${m.activationCost.action}\n` +
            `spend ${m.spends.amount} ${m.spends.resourceUnitId}\n` +
            `${m.range.feet} feet\n` +
            `pool ${m.pool.multiplier}x class level\n` +
            `${m.perTargetCap}`,
        });
        return [poolId];
      },
      magic_action_area_save_damage_healing: (m) => {
        const areaId = ids("area-damage-healing");
        nodes.push({
          id: areaId,
          category: "procedure",
          atomKind: "magic_action_area_save_damage_healing",
          label:
            `magic_action_area_save_damage_healing\n${m.activationCost.kind}:${m.activationCost.action}\n` +
            `spend ${m.spends.amount} ${m.spends.resourceUnitId}\n` +
            `${m.area.origin.rangeFeet} foot point range\n` +
            `${m.area.shape.radiusFeet} foot ${m.area.shape.kind}\n` +
            `${m.save.ability} save ${m.save.dc.kind}\n` +
            `${describeDiceAmount(m.damage.amount)} ${m.damage.damageType} ${m.damage.onSuccess}\n` +
            `heals ${describeDiceAmount(m.healing.amount)}`,
        });
        return [areaId];
      },
      magic_action_heal_or_save_damage: (m) => {
        const sparkId = ids("heal-or-save-damage");
        nodes.push({
          id: sparkId,
          category: "procedure",
          atomKind: "magic_action_heal_or_save_damage",
          label:
            `magic_action_heal_or_save_damage\n${m.activationCost.kind}:${m.activationCost.action}\n` +
            `spend ${m.spends.amount} ${m.spends.resourceUnitId}\n` +
            `${m.targetSelection.kind} ${m.targetSelection.rangeFeet} ft\n` +
            `${describeDiceAmount(m.amount)}\n` +
            `${m.healing.kind} or ${m.save.ability} save ${m.save.dc.kind}\n` +
            `${m.damage.damageTypeChoice.join(" | ")} ${m.damage.onSuccess}`,
        });
        return [sparkId];
      },
      enemy_zero_hit_point_temporary_hit_points: (m) => {
        const tempHpId = ids("enemy-zero-temp-hp");
        nodes.push({
          id: tempHpId,
          category: "effect",
          atomKind: "enemy_zero_hit_point_temporary_hit_points",
          label:
            `enemy_zero_hit_point_temporary_hit_points\n${m.trigger.kind}\n` +
            `self ${m.trigger.bySelf}\n` +
            `other within ${m.trigger.byOtherWithinFeet} feet\n` +
            `${m.amount.ability} modifier + class level, min ${m.amount.minimum}`,
        });
        return [tempHpId];
      },
      bonus_action_delegated_standard_actions: (m) => {
        const actionId = ids("delegated-bonus-actions");
        nodes.push({
          id: actionId,
          category: "procedure",
          atomKind: "bonus_action_delegated_standard_actions",
          label:
            `bonus_action_delegated_standard_actions\n${m.activationCost.kind}\n` +
            `${m.sleightOfHand.abilityCheck.ability} ${m.sleightOfHand.abilityCheck.skill}\n` +
            `${m.objectUse.actions.map((action) => action.action).join(" | ")}`,
        });
        return [actionId];
      },
      remarkable_athlete: (m) => {
        const remarkableId = ids("remarkable-athlete");
        nodes.push({
          id: remarkableId,
          category: "procedure",
          atomKind: "remarkable_athlete",
          label:
            `remarkable_athlete\n${m.initiative.roll} ${m.initiative.kind}\n` +
            `${m.abilityCheck.ability} ${m.abilityCheck.skill} ${m.abilityCheck.kind}\n` +
            `${describeAttackOutcomeTrigger(m.criticalHitMovement.trigger)}\n` +
            `${m.criticalHitMovement.distance.kind}\n${m.criticalHitMovement.opportunityAttacks}`,
        });
        return [remarkableId];
      },
      open_hand_technique: (m) => {
        const openHandId = ids("open-hand-technique");
        nodes.push({
          id: openHandId,
          category: "procedure",
          atomKind: "open_hand_technique",
          label:
            `open_hand_technique\n${describeAttackOutcomeTrigger(m.trigger)}\n` +
            `${m.effectSaveDc.ability} save DC\n` +
            m.choices.map((choice) => choice.id).join(" | "),
        });
        return [openHandId];
      },
      stunning_strike: (m) => {
        const stunningId = ids("stunning-strike");
        nodes.push({
          id: stunningId,
          category: "procedure",
          atomKind: "stunning_strike",
          label:
            `stunning_strike\n${describeAttackOutcomeTrigger(m.trigger)} ${m.usageLimit.kind}\n` +
            `spend ${m.spends.amount} ${m.spends.resourceUnitId}\n` +
            `${m.savingThrow.ability} save via ${m.spends.resourceUnitId}\n` +
            `${m.onFail.condition} until ${m.onFail.expires}\n` +
            `${m.onSuccess.speed.kind} speed\n${m.onSuccess.attackRoll.mode} next attack`,
        });
        return [stunningId];
      },
      cunning_strike: (m) => {
        const cunningId = ids("cunning-strike");
        nodes.push({
          id: cunningId,
          category: "procedure",
          atomKind: "cunning_strike",
          label:
            `cunning_strike\n${m.trigger.kind}:${m.trigger.sourceUnitId}\n` +
            `${m.effectSaveDc.ability} save DC\n` +
            m.options.map((option) => option.id).join(" | "),
        });
        return [cunningId];
      },
      brutal_strike: (m) => {
        const brutalId = ids("brutal-strike");
        nodes.push({
          id: brutalId,
          category: "procedure",
          atomKind: "brutal_strike",
          label:
            `brutal_strike\n${describeAttackOutcomeTrigger(m.trigger)}\n` +
            `after ${m.chosenAttackRoll.prerequisiteUnitId}\n` +
            `${m.damage.dice.dice}d${m.damage.dice.dieSize} ${m.damage.damageType}\n` +
            m.options.map((option) => option.id).join(" | "),
        });
        return [brutalId];
      },
      failed_saving_throw_reroll: (m) => {
        const indomitableId = ids("indomitable");
        nodes.push({
          id: indomitableId,
          category: "resource",
          atomKind: "failed_saving_throw_reroll",
          label:
            `failed_saving_throw_reroll\n${m.trigger.kind}\n` +
            `bonus ${m.reroll.bonus.className} ${m.reroll.bonus.kind}\n` +
            `must use new roll ${m.reroll.mustUseNewRoll}\n` +
            `reset ${m.resetCadence.kind}`,
        });
        return [indomitableId];
      },
      failed_saving_throw_reaction_reroll: (m) => {
        const rerollId = ids("failed-saving-throw-reaction-reroll");
        nodes.push({
          id: rerollId,
          category: "procedure",
          atomKind: "failed_saving_throw_reaction_reroll",
          label:
            `failed_saving_throw_reaction_reroll\n${m.activationCost.kind}\n` +
            `${m.trigger.kind} ${m.trigger.creatures} ${m.trigger.rangeFeet} ft\n` +
            `against ${m.trigger.againstEffectApplyingAnyOf.join(" | ")}\n` +
            `reroll ${m.reroll.rollMode}, must use new roll ${m.reroll.mustUseNewRoll}`,
        });
        return [rerollId];
      },
      weapon_mastery_property_replacement: (m) => {
        const tacticalId = ids("tactical-master");
        nodes.push({
          id: tacticalId,
          category: "procedure",
          atomKind: "weapon_mastery_property_replacement",
          label:
            `weapon_mastery_property_replacement\n${describeAttackOutcomeTrigger(m.trigger)}\n` +
            `${m.replacement.timing}\n` +
            m.replacement.chooseOne.join(" | "),
        });
        return [tacticalId];
      },
      magic_action_save_gated_condition: (m) => {
        const conditionId = ids("magic-action-save-gated-condition");
        nodes.push({
          id: conditionId,
          category: "procedure",
          atomKind: "magic_action_save_gated_condition",
          label:
            `magic_action_save_gated_condition\n${m.activationCost.kind}:${m.activationCost.action}\n` +
            `spend ${m.spends.amount} ${m.spends.resourceUnitId}\n` +
            `${describeSaveGatedConditionTargets(m.targetSelection)}\n` +
            `${m.save.ability} save\n${m.onFail.conditions.join(" + ")}\n` +
            `ends on ${m.onFail.duration.endsOn.join(" | ")}\n` +
            m.onFail.turnBehavior.kind,
        });
        return [conditionId];
      },
      self_restoration: (m) => {
        const conditionRemovalId = ids("self-restoration-condition-removal");
        const exhaustionPreventionId = ids(
          "self-restoration-exhaustion-prevention",
        );
        nodes.push(
          {
            id: conditionRemovalId,
            category: "procedure",
            atomKind: "self_restoration_condition_removal",
            label: `self_restoration_condition_removal\n${m.timing}\n${m.removableConditions.join(" | ")}`,
          },
          {
            id: exhaustionPreventionId,
            category: "effect",
            atomKind: "self_restoration_exhaustion_prevention",
            label: "self_restoration_exhaustion_prevention\nfood_and_drink",
          },
        );
        return [conditionRemovalId, exhaustionPreventionId];
      },
      acrobatic_movement: (m) => {
        const acrobaticId = ids("acrobatic-movement");
        nodes.push({
          id: acrobaticId,
          category: "effect",
          atomKind: "acrobatic_movement",
          label:
            `acrobatic_movement\n${m.movement.timing}\n` +
            `${m.movement.verticalSurfaces.path}\n${m.movement.liquids.path}`,
        });
        return [acrobaticId];
      },
      cunning_strike_option_grant: (m) => {
        const optionId = ids("cunning-strike-option");
        nodes.push({
          id: optionId,
          category: "procedure",
          atomKind: "cunning_strike_option_grant",
          label:
            `cunning_strike_option_grant\n${m.sourceUnitId}\n` +
            `${m.option.id}\n` +
            `${m.option.cost.dice}d${m.option.cost.dieSize}`,
        });
        return [optionId];
      },
      sacred_weapon: (m) => {
        const sacredWeaponId = ids("sacred-weapon");
        nodes.push({
          id: sacredWeaponId,
          category: "procedure",
          atomKind: "sacred_weapon",
          label:
            `sacred_weapon\n${m.activationCost.kind}:${m.activationCost.action}\n` +
            `spend ${m.spends.amount} ${m.spends.resourceUnitId}\n` +
            `${m.target.kind}\n${m.attackRollBonus.ability} modifier min ${m.attackRollBonus.minimum}\n` +
            `${m.duration.amount} ${m.duration.unit}`,
        });
        return [sacredWeaponId];
      },
      divine_sense: (m) => {
        const divineSenseId = ids("divine-sense");
        nodes.push({
          id: divineSenseId,
          category: "procedure",
          atomKind: "divine_sense",
          label:
            `divine_sense\n${m.activationCost.kind}\n` +
            `spend ${m.spends.amount} ${m.spends.resourceUnitId}\n` +
            `${m.sense.creatureTypes.join(",")} within ${m.sense.radiusFeet} ft\n` +
            `${m.duration.amount} ${m.duration.unit}`,
        });
        return [divineSenseId];
      },
      hunters_prey: (m) => {
        const preyId = ids("hunters-prey");
        nodes.push({
          id: preyId,
          category: "procedure",
          atomKind: "hunters_prey",
          label:
            `hunters_prey\n${m.choice.kind}\nreplace ${m.choice.replaceOn}\n` +
            m.options.map((option) => option.id).join(" | "),
        });
        return [preyId];
      },
      steady_aim: (m) => {
        const steadyAimId = ids("steady-aim");
        nodes.push({
          id: steadyAimId,
          category: "procedure",
          atomKind: "steady_aim",
          label:
            `steady_aim\n${m.activationCost.kind}\n${m.precondition.kind}\n` +
            `${m.attackRoll.mode} ${m.attackRoll.appliesTo}\n` +
            `${m.speed.kind} ${m.speed.until}`,
        });
        return [steadyAimId];
      },
      saving_throw_proficiency_grant: (m) => {
        const proficiencyId = ids("saving-throw-proficiency");
        nodes.push({
          id: proficiencyId,
          category: "effect",
          atomKind: m.family,
          label: `${m.family}\n${m.abilities.join(" | ")}`,
        });
        return [proficiencyId];
      },
      d20_test_die_minimum: (m) => {
        const minimumId = ids("d20-test-die-minimum");
        nodes.push({
          id: minimumId,
          category: "resolution",
          atomKind: "d20_test_die_minimum",
          label:
            `d20_test_die_minimum\n${m.appliesTo.kind}\n` +
            `minimum d20 ${m.minimumDieFace}`,
        });
        return [minimumId];
      },
      class_cantrip_damage_ability_modifier: (m) => [
        traceClassCantripDamageAbilityModifierMechanics(m, nodes, ids),
      ],
      potent_cantrip: (m) => {
        const cantripId = ids("potent-cantrip");
        nodes.push({
          id: cantripId,
          category: "procedure",
          atomKind: "potent_cantrip",
          label:
            `potent_cantrip\n${m.triggers.map(describeSpellOutcomeTrigger).join(" | ")}\n` +
            `${m.damage.kind}\n${m.additionalEffect}`,
        });
        return [cantripId];
      },
      spell_save_protected_creatures: (m) => {
        const protectionId = ids("spell-save-protected-creatures");
        nodes.push({
          id: protectionId,
          category: "procedure",
          atomKind: "spell_save_protected_creatures",
          label:
            `spell_save_protected_creatures\n${m.spellFilter.school} spells\n` +
            `${m.maxCreatures.kind} ${m.creatures}\n` +
            `${m.savingThrow}\n${m.successDamage}`,
        });
        return [protectionId];
      },
      martial_arts_self_healing: (m) => {
        const id = ids("martialArtsSelfHealing");
        nodes.push({
          id,
          category: "procedure",
          atomKind: m.family,
          label: `Bonus Action: heal Martial Arts die + Wisdom (minimum ${m.healing.amount.minimum})\nWisdom uses (minimum ${m.resource.cap.minimum}), reset on Long Rest`,
        });
        return [id];
      },
      initiative_focus_recovery: (m) => {
        return [traceInitiativeFocusRecoveryMechanics(m, nodes, edges, ids)];
      },
      combat_turn_start_heroic_inspiration: () => {
        const heroicInspirationId = ids("heroicInspiration");
        nodes.push({
          id: heroicInspirationId,
          category: "procedure",
          atomKind: "combat_turn_start_heroic_inspiration",
          label:
            "combat_turn_start_heroic_inspiration\nstart_turn\ncombat\nrequires missing Heroic Inspiration",
        });
        return [heroicInspirationId];
      },
      resource_recovery: (m) => {
        const recoveryId = ids("resource-recovery");
        nodes.push({
          id: recoveryId,
          category: "procedure",
          atomKind: m.family,
          label: [
            m.family,
            describeResourceRecovery(m.recovery),
            ...(m.exchanges ?? []).map(describeResourceExchange),
          ].join("\n"),
        });
        return [recoveryId];
      },
      resource_exchanges: (m) => {
        const exchangesId = ids("resource-exchanges");
        nodes.push({
          id: exchangesId,
          category: "procedure",
          atomKind: m.family,
          label: `${m.family}\n${m.exchanges.map(describeResourceExchange).join("\n")}`,
        });
        return [exchangesId];
      },
      emanation_aura: (m) => {
        const auraId = ids("emanation-aura");
        nodes.push({
          id: auraId,
          category: "procedure",
          atomKind: m.family,
          label:
            `${m.family}\n${m.radiusFeet}-foot Emanation from self, ${m.members}\n` +
            `inactive while origin has ${m.inactiveWhileOriginHas}\n${m.overlap}\n` +
            m.memberGrants.map(describeEmanationAuraMemberGrant).join("\n"),
        });
        return [auraId];
      },
      feature_augment: (m) => {
        const augmentId = ids("feature-augment");
        nodes.push({
          id: augmentId,
          category: "procedure",
          atomKind: m.family,
          label: `${m.family}\n${m.featureUnitId}\n${m.additions.map(describeFeatureAugmentAddition).join("\n")}`,
        });
        return [augmentId];
      },
      chosen_prepared_spell_access: (m) => {
        const accessId = ids("chosen-prepared-spell-access");
        nodes.push({
          id: accessId,
          category: "procedure",
          atomKind: m.family,
          label: `${m.family}\nchoose ${m.choiceCount}\n${m.eligibleSpellLists.join(" | ")}\n${m.eligibleSpellLevel}\n${m.preparation}\nreplace ${m.replacement.maximumCount} on ${m.replacement.trigger}`,
        });
        return [accessId];
      },
      marked_damage_secondary_target: (m) => {
        const damageId = ids("marked-damage-secondary-target");
        nodes.push({
          id: damageId,
          category: "procedure",
          atomKind: m.family,
          label: `${m.trigger.kind} (${m.spellId})\noptional, ${m.usageLimit.kind}\n${m.target.kind} within ${m.target.withinFeetOfOriginalTarget} feet of marked creature\n${m.damage.kind}`,
        });
        return [damageId];
      },
      spell_concentration_damage_protection: (mechanics) => {
        const id = ids("spell-concentration-damage-protection");
        nodes.push({
          id,
          category: "procedure",
          atomKind: mechanics.family,
          label: `${mechanics.family}\n${mechanics.spellId}`,
        });
        return [id];
      },
      marked_creature_defenses_disclosure: (m) => {
        const disclosureId = ids("marked-creature-defenses-disclosure");
        nodes.push({
          id: disclosureId,
          category: "procedure",
          atomKind: m.family,
          label: `${m.family}\n${m.spellId}`,
        });
        return [disclosureId];
      },
      attack_roll_defense_choice: (m) => {
        const defenseId = ids("attack-roll-defense-choice");
        nodes.push({
          id: defenseId,
          category: "procedure",
          atomKind: m.family,
          label: `${m.family}\n${m.choice.kind}\nreplace on ${m.choice.replaceOn}`,
        });
        for (const option of m.options) {
          const optionId = ids("attack-roll-defense-option");
          const detail = Match.value(option).pipe(
            Match.when(
              { trigger: { kind: "opportunity_attack" } },
              (value) => `${value.trigger.kind}\n${value.attackRoll.mode}`,
            ),
            Match.when(
              { trigger: { kind: "hit_by_attack_roll" } },
              (value) =>
                `${value.trigger.kind}\n${value.attackRoll.mode} ${value.attackRoll.appliesTo}\n${value.attackRoll.until}`,
            ),
            Match.exhaustive,
          );
          nodes.push({
            id: optionId,
            category: "procedure",
            atomKind: "attack_roll_defense_option",
            label: `${option.id}\n${detail}`,
          });
          edges.push({ from: defenseId, to: optionId, relation: option.id });
        }
        return [defenseId];
      },
      prepared_spell_rest_replacement: (m) => {
        const replacementId = ids("prepared-spell-rest-replacement");
        nodes.push({
          id: replacementId,
          category: "procedure",
          atomKind: m.family,
          label: `${m.family}\n${m.trigger}\nreplace ${m.replacementCount}\n${m.preparedSpellSource} → ${m.replacementSource}\nminimum spell level ${m.minimumSpellLevel}`,
        });
        return [replacementId];
      },
      prepared_spell_list_expansion: (m) => {
        const expansionId = ids("prepared-spell-list-expansion");
        nodes.push({
          id: expansionId,
          category: "procedure",
          atomKind: "prepared_spell_list_expansion",
          label:
            `prepared_spell_list_expansion\n${m.baseSpellList}\n` +
            m.additionalEligibleSpellLists.join(" | "),
        });
        return [expansionId];
      },
      spell_damage_roll_ability_modifier: (m) => [
        traceSpellDamageRollAbilityModifierMechanics(m, nodes, ids),
      ],
      rest_triggered_exhaustion_reduction: (m) => [
        traceRestExhaustionReduction(m, nodes, ids),
      ],
      composite: (m) => [
        ...traceCompositeClassFeatureParts(m, nodes, edges, ids),
      ],
    }),
  );
}

type ResourceLinkedClassMechanics = Extract<
  ClassFeatureMechanics,
  {
    readonly family:
      | "failed_ability_check_resource_boost"
      | "d20_test_feature_die"
      | "bonus_action_healing_movement_rider";
  }
>;

function isResourceLinkedClassMechanics(
  mechanics: ClassFeatureMechanics,
): mechanics is ResourceLinkedClassMechanics {
  return (
    mechanics.family === "failed_ability_check_resource_boost" ||
    mechanics.family === "d20_test_feature_die" ||
    mechanics.family === "bonus_action_healing_movement_rider"
  );
}

function traceResourceLinkedClassMechanics(
  mechanics: ResourceLinkedClassMechanics,
  nodes: TraceNode[],
  ids: IdGen,
): TraceNodeId[] {
  return Match.value(mechanics).pipe(
    Match.when({ family: "failed_ability_check_resource_boost" }, (m) => {
      const tacticalId = ids("tactical");
      nodes.push({
        id: tacticalId,
        category: "resource",
        atomKind: "failed_ability_check_resource_boost",
        label:
          `failed_ability_check_resource_boost\n` +
          `spend ${m.spends.resourceUnitId}\n` +
          `+${m.bonus.expr.dice}d${m.bonus.expr.dieSize}`,
      });
      return [tacticalId];
    }),
    Match.when({ family: "d20_test_feature_die" }, (m) => {
      const featureDieId = ids("feature-die");
      const spends = Match.value(m.spends).pipe(
        Match.discriminatorsExhaustive("kind")({
          linked_resource_use: ({ resourceUnitId }) => resourceUnitId,
          own_use: () => "own use",
        }),
      );
      nodes.push({
        id: featureDieId,
        category: "resource",
        atomKind: "d20_test_feature_die",
        label:
          `d20_test_feature_die\n` +
          `${m.trigger.tests.join(", ")}\n` +
          `spend ${spends}\n` +
          `+${m.bonus.expr.dice}d${m.bonus.expr.dieSize}`,
      });
      return [featureDieId];
    }),
    Match.when({ family: "bonus_action_healing_movement_rider" }, (m) => {
      const movementId = ids("healing-movement");
      const opportunityAttackPolicy = Match.value(
        m.movement.opportunityAttacks,
      ).pipe(
        Match.when("does_not_provoke", () => "no Opportunity Attacks"),
        Match.exhaustive,
      );
      nodes.push({
        id: movementId,
        category: "effect",
        atomKind: "bonus_action_healing_movement_rider",
        label:
          `bonus_action_healing_movement_rider\n${m.activatesWith.resourceUnitId}\n` +
          `${m.movement.maximum}\n` +
          `${m.movement.optional ? "optional" : "required"} movement\n` +
          opportunityAttackPolicy,
      });
      return [movementId];
    }),
    Match.exhaustive,
  );
}

export function traceInitiativeFocusRecoveryMechanics(
  m: Extract<
    ClassFeatureMechanics,
    { readonly family: "initiative_focus_recovery" }
  >,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): TraceNodeId {
  const triggerId = ids("initiative");
  nodes.push({
    id: triggerId,
    category: "window",
    atomKind: "initiative_focus_recovery_window",
    label: `initiative_focus_recovery\n${m.recovery.when.kind}\noptional ${m.recovery.optional}`,
  });

  const recoveryId = ids("focus");
  nodes.push({
    id: recoveryId,
    category: "resource",
    atomKind: m.recovery.recovers.kind,
    label: describeResourceRecovery(m.recovery),
  });
  edges.push({ from: triggerId, to: recoveryId, relation: "recovers" });

  const healingId = ids("heal");
  nodes.push({
    id: healingId,
    category: "effect",
    atomKind: m.healing.kind,
    label:
      `${m.healing.kind}\n${m.healing.target}\n` +
      `${m.healing.amount.kind}\n${m.healing.amount.martialArtsUnitId}`,
  });
  edges.push({ from: recoveryId, to: healingId, relation: "also_grants" });

  return triggerId;
}

export function traceDruidWildCompanionSpellCastMechanics(
  m: Extract<
    ClassFeatureMechanics,
    { readonly family: "druid_wild_companion_spell_cast" }
  >,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): TraceNodeId {
  const castId = ids("wild-companion");
  nodes.push({
    id: castId,
    category: "procedure",
    atomKind: "druid_wild_companion_spell_cast",
    label: `druid_wild_companion_spell_cast\nspell ${m.spellId}`,
  });

  traceActivationCost(m.activationCost, castId, nodes, edges, ids);

  for (const spendOption of m.spendOptions) {
    const spendId = ids("spend-option");
    nodes.push({
      id: spendId,
      category: "resource",
      atomKind: spendOption.kind,
      label: describeDruidWildCompanionSpendOption(spendOption),
    });
    edges.push({ from: castId, to: spendId, relation: "may_spend" });
  }

  const componentOverrideId = ids("component-override");
  nodes.push({
    id: componentOverrideId,
    category: "effect",
    atomKind: "material_component_override",
    label: `material_component_override\n${m.componentOverride.material}`,
  });
  edges.push({
    from: castId,
    to: componentOverrideId,
    relation: "casts_without",
  });

  const modeOverrideId = ids("mode-override");
  nodes.push({
    id: modeOverrideId,
    category: "effect",
    atomKind: m.spellModeOverride.kind,
    label: `${m.spellModeOverride.kind}\n${m.spellModeOverride.optionId}`,
  });
  edges.push({ from: castId, to: modeOverrideId, relation: "fixes_mode" });

  const dismissalId = ids("dismissal");
  nodes.push({
    id: dismissalId,
    category: "window",
    atomKind: "familiar_dismissal",
    label: `familiar_dismissal\n${m.familiarDismissal.kind}`,
  });
  edges.push({ from: castId, to: dismissalId, relation: "ends_on" });

  return castId;
}

type DruidWildCompanionSpendOption = Extract<
  ClassFeatureMechanics,
  { readonly family: "druid_wild_companion_spell_cast" }
>["spendOptions"][number];

function describeDruidWildCompanionSpendOption(
  spendOption: DruidWildCompanionSpendOption,
): string {
  return Match.value(spendOption).pipe(
    Match.when({ kind: "spell_slot" }, () => "Spell Slot"),
    Match.when(
      { kind: "one_class_feature_use" },
      (option) => `one use of ${option.resourceUnitId}`,
    ),
    Match.exhaustive,
  );
}

function describeResourceRecovery(recovery: ResourceRecovery): string {
  const when = Match.value(recovery.when).pipe(
    Match.when({ kind: "finish_rest" }, (w) => `finish ${w.rest} rest`),
    Match.when({ kind: "roll_initiative" }, () => "roll Initiative"),
    Match.when(
      { kind: "activation" },
      (w) => `activation ${w.activationCost.kind}`,
    ),
    Match.exhaustive,
  );
  const recovers = Match.value(recovery.recovers).pipe(
    Match.when(
      { kind: "all_expended_uses" },
      (r) => `all expended ${r.resourceUnitId} uses`,
    ),
    Match.when(
      { kind: "expended_points_up_to" },
      (r) => `expended ${r.resourceUnitId} points up to ${r.cap.kind}`,
    ),
    Match.when(
      { kind: "expended_spell_slots_by_combined_level" },
      (r) =>
        `expended spell slots, combined level up to ${r.combinedLevelCap.kind}, slot level < ${r.maximumSlotLevelExclusive}`,
    ),
    Match.when(
      { kind: "expended_pact_slots_up_to" },
      (r) =>
        `expended pact slots up to ${r.cap.kind}` +
        (r.recoverAllAtClassLevel === undefined
          ? ""
          : `, all at class level ${r.recoverAllAtClassLevel}`),
    ),
    Match.exhaustive,
  );
  const limit =
    recovery.limit === undefined
      ? ""
      : `, once until ${recovery.limit.rest} rest finished`;
  return `${when}: ${recovers}${recovery.optional ? " (optional)" : ""}${limit}`;
}

function describeFeatureAugmentAddition(
  addition: FeatureAugmentAddition,
): string {
  return Match.value(addition).pipe(
    Match.discriminatorsExhaustive("kind")({
      activation_alternate_cost: (value) =>
        `activate when ${value.condition}: spend ${value.spend.points} ${value.spend.resourceUnitId} points`,
      condition_immunity_while_active: (value) =>
        `immune to ${value.conditions.join(", ")} while active`,
      conditions_end_on_activation: (value) =>
        `${value.conditions.join(", ")} end on activation`,
      metamagic_options_per_spell_while_active: (value) =>
        `${value.count} Metamagic options per spell while active`,
      optional_damage_roll_on_failed_save: (value) =>
        `optional roll: ${value.dice.count.ability} modifier d${value.dice.dieSize} (min ${value.dice.count.minimum}) ${value.damageType} damage to each creature that fails the save`,
      emanation_aura_radius: (value) =>
        `aura is a ${value.radiusFeet}-foot Emanation`,
      emanation_aura_member_grant: (value) =>
        `aura members gain ${describeEmanationAuraMemberGrant(value.grant)}`,
    }),
  );
}

function describeEmanationAuraMemberGrant(
  grant: EmanationAuraMemberGrant,
): string {
  return Match.value(grant).pipe(
    Match.discriminatorsExhaustive("kind")({
      saving_throw_bonus: (value) =>
        `saving throw bonus: origin ${value.amount.ability} modifier (min ${value.amount.minimum})`,
      condition_immunity: (value) =>
        `immunity to ${value.conditions.join(", ")}`,
    }),
  );
}

function describeResourceExchange(exchange: ResourceExchange): string {
  const spend = Match.value(exchange.spend).pipe(
    Match.when({ kind: "spell_slot" }, () => "1 spell slot"),
    Match.when(
      { kind: "one_class_feature_use" },
      (spent) => `1 ${spent.resourceUnitId} use`,
    ),
    Match.when(
      { kind: "class_feature_points" },
      (spent) => `${spent.resourceUnitId} points`,
    ),
    Match.exhaustive,
  );
  const gain = Match.value(exchange.gain).pipe(
    Match.when(
      { kind: "one_expended_class_feature_use" },
      (gained) =>
        `1 expended ${gained.resourceUnitId} use${gained.condition === undefined ? "" : ` (${gained.condition})`}`,
    ),
    Match.when(
      { kind: "created_spell_slot" },
      (gained) =>
        `created level ${gained.spellLevel} spell slot until ${gained.createdSlotExpiry.kind}`,
    ),
    Match.when(
      { kind: "class_feature_points" },
      (gained) => `${gained.resourceUnitId} points ${gained.points.kind}`,
    ),
    Match.when(
      { kind: "created_spell_slot_by_point_cost" },
      (gained) =>
        `created spell slot until ${gained.createdSlotExpiry.kind}: ${gained.costs
          .map(
            (cost) =>
              `L${cost.spellSlotLevel} for ${cost.pointCost} points at class L${cost.minimumClassLevel}`,
          )
          .join(" | ")}`,
    ),
    Match.exhaustive,
  );
  const limit =
    exchange.limit === undefined
      ? ""
      : Match.value(exchange.limit).pipe(
          Match.when(
            { kind: "once_per_own_turn" },
            () => ", once per own turn",
          ),
          Match.when(
            { kind: "once_until_rest_finished" },
            (limited) => `, once until ${limited.rest} rest finished`,
          ),
          Match.exhaustive,
        );
  return `${spend} → ${gain}, ${exchange.actionCost} action cost${limit}`;
}

export function traceFeatureChoiceMechanics(
  m: Extract<ClassFeatureMechanics, { readonly family: "feature_choice" }>,
  nodes: TraceNode[],
  ids: IdGen,
): TraceNodeId {
  const choiceId = ids("feature-choice");
  nodes.push({
    id: choiceId,
    category: "procedure",
    atomKind: "feature_choice",
    label:
      `feature_choice\n${m.choiceKey}\n${describeClassLevelChoiceCount(m.choiceCount)}\n` +
      `${m.optionSource.className} ${m.optionSource.optionKind}\n${describeFeatureChoiceChange(m.changeOn)}`,
  });
  return choiceId;
}

export function traceResourceContainerMechanics(
  m: Extract<ClassFeatureMechanics, { readonly family: "resource_container" }>,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): TraceNodeId {
  const containerId = ids("resource-container");
  const options = m.optionSet.initialOptions
    .map((option) => option.displayName)
    .join(" | ");
  const saveDc =
    m.effectSaveDc === undefined
      ? ""
      : `\nsave DC ${describeClassFeatureEffectSaveDc(m.effectSaveDc)}`;
  nodes.push({
    id: containerId,
    category: "procedure",
    atomKind: "class_feature_resource_container",
    label:
      `class_feature_resource_container\n${m.optionSet.choiceKey}\n` +
      `timing ${m.optionSet.timing}\n${options}${saveDc}`,
  });

  const resourceId = traceActivationResource(m.resource, nodes, edges, ids);
  edges.push({ from: containerId, to: resourceId, relation: "contains" });
  traceResetCadence(m.resetCadence, resourceId, nodes, edges, ids);
  return containerId;
}

export function traceResourcePoolMechanics(
  m: Extract<ClassFeatureMechanics, { readonly family: "resource_pool" }>,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): TraceNodeId {
  const containerId = ids("resource-pool");
  nodes.push({
    id: containerId,
    category: "procedure",
    atomKind: "class_feature_resource_pool",
    label: `class_feature_resource_pool\n${m.resource.poolId}`,
  });

  const resourceId = tracePointPoolResource(m.resource, nodes, edges, ids);
  edges.push({ from: containerId, to: resourceId, relation: "contains" });
  traceResetCadence(m.resetCadence, resourceId, nodes, edges, ids);

  const exchangesId = ids("resource-exchanges");
  nodes.push({
    id: exchangesId,
    category: "procedure",
    atomKind: "resource_exchanges",
    label: `resource_exchanges\n${m.exchanges.map(describeResourceExchange).join("\n")}`,
  });
  edges.push({ from: containerId, to: exchangesId, relation: "offers" });
  edges.push({ from: exchangesId, to: resourceId, relation: "spends" });
  edges.push({ from: exchangesId, to: resourceId, relation: "grants" });

  return containerId;
}

export function traceMetamagicOptionsMechanics(
  m: Extract<ClassFeatureMechanics, { readonly family: "metamagic_options" }>,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): TraceNodeId {
  const metamagicId = ids("metamagic");
  const resourceId = ids("metamagic-resource-ref");
  const options = m.options
    .map(
      (option) =>
        `${option.displayName} (${option.sorceryPointCost} SP, ${option.stackingMode})`,
    )
    .join(" | ");
  nodes.push({
    id: metamagicId,
    category: "procedure",
    atomKind: "metamagic_options",
    label:
      `metamagic_options\n${m.choiceKey}\n${describeClassLevelChoiceCount(
        m.choiceCount,
      )}\n` +
      `${m.changeOn.count} replacement on ${m.changeOn.kind}\n${options}`,
  });
  nodes.push({
    id: resourceId,
    category: "resource",
    atomKind: "class_feature_point_pool_ref",
    label: `class_feature_point_pool_ref\n${m.spends.resourceUnitId}`,
  });
  edges.push({ from: metamagicId, to: resourceId, relation: "spends" });
  return metamagicId;
}

function tracePointPoolResource(
  resource: Extract<
    ClassFeatureMechanics,
    { readonly family: "resource_pool" }
  >["resource"],
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): TraceNodeId {
  const resourceId = ids("point-pool");
  nodes.push({
    id: resourceId,
    category: "resource",
    atomKind: "point_pool",
    label: `point_pool\n${resource.poolId}\n${describeUseCountCap(resource.cap)}`,
  });
  traceCountedResourceCapScaling(resource.cap, resourceId, nodes, edges, ids);
  return resourceId;
}

type ClassFeatureEffectSaveDc = NonNullable<
  Extract<
    ClassFeatureMechanics,
    { readonly family: "resource_container" }
  >["effectSaveDc"]
>;

function describeClassFeatureEffectSaveDc(
  saveDc: ClassFeatureEffectSaveDc,
): string {
  return Match.value(saveDc).pipe(
    Match.when(
      { kind: "class_spellcasting_spell_save_dc" },
      () => "class spellcasting spell save DC",
    ),
    Match.when(
      { kind: "class_feature_ability_save_dc" },
      (dc) => `${dc.base} + ${dc.ability.toUpperCase()} mod + PB`,
    ),
    Match.exhaustive,
  );
}

export function describeFeatureChoiceChange(
  changeOn: Extract<
    ClassFeatureMechanics,
    { readonly family: "feature_choice" }
  >["changeOn"],
): string {
  return Match.value(changeOn).pipe(
    Match.when({ kind: "never" }, () => "no replacement"),
    Match.when(
      { kind: "class_level" },
      (change) => `change ${change.count} on class_level`,
    ),
    Match.exhaustive,
  );
}

function describeWeaponMasteryChoiceCount(
  choiceCount: Extract<
    ClassFeatureMechanics,
    { readonly family: "weapon_mastery_choice" }
  >["choose"],
): string {
  return typeof choiceCount === "number"
    ? `choose ${choiceCount}`
    : describeClassLevelChoiceCount(choiceCount);
}

export function traceAlternateActionCostMechanics(
  m: Extract<
    ClassFeatureMechanics,
    { readonly family: "alternate_action_cost" }
  >,
  nodes: TraceNode[],
  ids: IdGen,
): TraceNodeId {
  const alternateCostId = ids("alternate-cost");
  nodes.push({
    id: alternateCostId,
    category: "procedure",
    atomKind: "alternate_action_cost",
    label: `alternate_action_cost\n${m.from.actions.join(", ")}\nas ${m.to.kind}`,
  });
  return alternateCostId;
}

function traceCompositeClassFeatureParts(
  m: Extract<ClassFeatureMechanics, { readonly family: "composite" }>,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): readonly TraceNodeId[] {
  return m.parts.map((part) =>
    Match.value(part).pipe(
      Match.when({ family: "activation" }, (value) =>
        traceActivatedAbility(value, nodes, edges, ids),
      ),
      Match.when({ family: "passive" }, (value) =>
        tracePassiveMechanics(value, nodes, edges, ids),
      ),
      Match.when({ family: "rest_triggered_exhaustion_reduction" }, (value) =>
        traceRestExhaustionReduction(value, nodes, ids),
      ),
      Match.when({ family: "alternate_action_cost" }, (value) =>
        traceAlternateActionCostMechanics(value, nodes, ids),
      ),
      Match.when({ family: "on_hit_trigger" }, (value) =>
        traceOnHitTriggerMechanics(value, nodes, edges, ids),
      ),
      Match.when({ family: "save_damage_replacement" }, (value) =>
        traceSaveDamageReplacementMechanics(value, nodes, ids),
      ),
      Match.when({ family: "reaction_roll_or_damage_reduction" }, (value) =>
        traceReactionRollOrDamageReductionMechanics(value, nodes, ids),
      ),
      Match.when({ family: "spell_damage_roll_ability_modifier" }, (value) =>
        traceSpellDamageRollAbilityModifierMechanics(value, nodes, ids),
      ),
      Match.exhaustive,
    ),
  );
}

function traceSpellDamageRollAbilityModifierMechanics(
  m: Extract<
    ClassFeatureMechanics,
    { readonly family: "spell_damage_roll_ability_modifier" }
  >,
  nodes: TraceNode[],
  ids: IdGen,
): TraceNodeId {
  const modifierId = ids("spell-damage-roll-ability-modifier");
  const spells = Match.value(m.spellFilter).pipe(
    Match.discriminatorsExhaustive("kind")({
      class_spell_school: (filter) =>
        `${filter.spellSourceClassName}:${filter.school}`,
      deals_damage_type: (filter) => `deals ${filter.damageType}`,
    }),
  );
  nodes.push({
    id: modifierId,
    category: "procedure",
    atomKind: "spell_damage_roll_ability_modifier",
    label:
      `spell_damage_roll_ability_modifier\n${spells}\n` +
      `${m.ability} to ${m.damageRollCount} damage roll`,
  });
  return modifierId;
}

function traceClassCantripDamageAbilityModifierMechanics(
  m: Extract<
    ClassFeatureMechanics,
    { readonly family: "class_cantrip_damage_ability_modifier" }
  >,
  nodes: TraceNode[],
  ids: IdGen,
): TraceNodeId {
  const modifierId = ids("class-cantrip-damage-ability-modifier");
  nodes.push({
    id: modifierId,
    category: "procedure",
    atomKind: "class_cantrip_damage_ability_modifier",
    label:
      `class_cantrip_damage_ability_modifier\n${m.cantripSourceClassName} cantrips\n` +
      `${m.ability} to damage` +
      (m.improvement === undefined
        ? ""
        : `\nfrom level ${m.improvement.atClassLevel}: ` +
          classCantripImprovementLabel(m.improvement)),
  });
  return modifierId;
}

function classCantripImprovementLabel(
  improvement: NonNullable<
    Extract<
      ClassFeatureMechanics,
      { readonly family: "class_cantrip_damage_ability_modifier" }
    >["improvement"]
  >,
): string {
  return Match.value(improvement).pipe(
    Match.discriminatorsExhaustive("kind")({
      cantrip_range_increase: (range) =>
        `range ${range.minimumRangeFeet}+ ft increased by ` +
        `${range.rangeIncreaseFeet} ft`,
      cantrip_damage_temporary_hit_points: (grant) =>
        `damage grants ${grant.abilityModifierMultiplier}x modifier ` +
        `Temporary Hit Points within ${grant.recipientRangeFeet} ft`,
    }),
  );
}

export function traceSaveDamageReplacementMechanics(
  m: Extract<
    ClassFeatureMechanics,
    { readonly family: "save_damage_replacement" }
  >,
  nodes: TraceNode[],
  ids: IdGen,
): TraceNodeId {
  const replacementId = ids("save-damage-replacement");
  nodes.push({
    id: replacementId,
    category: "resolution",
    atomKind: "save_damage_replacement",
    label:
      `save_damage_replacement\n${m.trigger.ability} save\n` +
      `success ${m.replacement.onSuccess}\nfail ${m.replacement.onFail}`,
  });
  return replacementId;
}

export function traceReactionRollOrDamageReductionMechanics(
  m: Extract<
    ClassFeatureMechanics,
    { readonly family: "reaction_roll_or_damage_reduction" }
  >,
  nodes: TraceNode[],
  ids: IdGen,
): TraceNodeId {
  const modifierId = ids("reaction-roll-or-damage-reduction");
  nodes.push({
    id: modifierId,
    category: "resolution",
    atomKind: "reaction_roll_or_damage_reduction",
    label: `reaction_roll_or_damage_reduction\n${m.modifiers.length} modifier(s)`,
  });
  return modifierId;
}

// Passive family — "grants" edge from a passive_grant procedure node to
// each carried EffectAtom. Works across class_feature / species_trait /
// feat / magic_item.
export function tracePassiveMechanics(
  m: PassiveMechanics,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): TraceNodeId {
  const procId = ids("pass");
  nodes.push({
    id: procId,
    category: "procedure",
    atomKind: "grant",
    label: `grant (passive)\n${m.grants.length} effect(s)`,
  });
  if (m.condition !== undefined && m.condition.kind !== "always") {
    for (const predId of traceEquipmentPredicate(m.condition, nodes, ids)) {
      edges.push({ from: procId, to: predId, relation: "requires" });
    }
  }
  for (const suppressor of m.suppressedBy ?? []) {
    const suppressId = tracePassiveSuppressor(suppressor, nodes, ids);
    edges.push({ from: suppressId, to: procId, relation: "suppresses" });
  }
  for (const atom of m.grants) {
    const effId = traceEffectAtom(atom, nodes, ids, edges);
    if (effId !== null) {
      edges.push({ from: procId, to: effId, relation: "grants" });
    }
  }
  for (const operation of m.operations ?? []) {
    tracePassiveOperation(operation, procId, nodes, edges, ids);
  }
  return procId;
}

export function tracePassiveOperation(
  operation: PassiveOperation,
  procId: TraceNodeId,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): void {
  const winId = ids("win");
  nodes.push({
    id: winId,
    category: "window",
    atomKind: "duration_window",
    label: describePassiveOperationWindow(operation),
  });
  edges.push({ from: procId, to: winId, relation: "opens_window" });

  const effId = traceEffectAtom(operation.effect, nodes, ids, edges);
  if (effId !== null) {
    edges.push({ from: winId, to: effId, relation: "grants" });
  }
}

export function tracePassiveSuppressor(
  suppressor: PassiveSuppressor,
  nodes: TraceNode[],
  ids: IdGen,
): TraceNodeId {
  const id = ids("supp");
  nodes.push({
    id,
    category: "procedure",
    atomKind: "suppress",
    label: `suppress\nwhile ${describeConditionList(suppressor.conditions)} active`,
  });
  return id;
}

export function describePassiveOperationWindow(
  operation: PassiveOperation,
): string {
  const predicate =
    operation.predicate === undefined
      ? ""
      : `\nif ${describeOngoingPredicate(operation.predicate)}`;
  const unitLabel =
    operation.trigger.amount === 1
      ? operation.trigger.unit
      : `${operation.trigger.unit}s`;
  return (
    `duration_window\nevery ${operation.trigger.amount} ${unitLabel}` +
    predicate
  );
}
