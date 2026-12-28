import type { AreaDirectEffectAtom } from "../surface/types.ts";
import type { TraceEdge, TraceNode, TraceNodeId } from "./tracer-model.ts";
import {
  describeAreaShape,
  describeCubeArea,
  describeContainerStorage,
  describeDamageTypeRef,
  describeDc,
  describeDiceAmount,
  describeDurationValue,
  describeObjectFilter,
} from "./tracer-rule-labels.ts";
import type { IdGen } from "./tracer-rule-labels.ts";
import type { TraceEffectAtomFn } from "./tracer-effect-types.ts";

export type AttachmentAndAreaEffectAtom = Extract<
  AreaDirectEffectAtom,
  {
    readonly kind:
      | "teleport"
      | "transport_exile"
      | "ethereal_phase"
      | "make_weapon_attack"
      | "override_attached_weapon_attack"
      | "container_storage"
      | "create_sensor"
      | "remote_perception"
      | "set_speed"
      | "set_speed_ratio"
      | "emit_bright_and_dim_illumination"
      | "emit_bright_illumination"
      | "emit_dim_illumination"
      | "emit_dim_illumination_until_end_of_caster_next_turn"
      | "block_reanimation"
      | "ignite_objects"
      | "create_object"
      | "create_illusion"
      | "create_phantasmal_illusion"
      | "force_drop_item"
      | "move_object"
      | "pull_object_away"
      | "manipulate_object"
      | "break_concentration"
      | "damage_structure"
      | "collapse_structure"
      | "bury_in_rubble"
      | "bond_objects"
      | "lock_object"
      | "release_object_access"
      | "suppress_arcane_lock"
      | "reposition_attachment"
      | "area_is_difficult_terrain"
      | "area_emits_dim_light"
      | "area_is_lightly_obscured"
      | "area_is_heavily_obscured"
      | "douse_exposed_flames"
      | "area_is_magical_darkness"
      | "area_of_silence"
      | "truthfulness_constraint"
      | "reveal_save_outcome_to_caster"
      | "end_overlapping_spell_created_bright_or_dim_light"
      | "end_overlapping_spell_created_darkness"
      | "area_anchor_or_layering_requirement"
      | "area_section_burns_away"
      | "area_has_strong_wind"
      | "prevent_ranged_weapon_attacks"
      | "area_movement_cost_multiplier"
      | "plant_enrichment"
      | "grant_cover"
      | "block_line_of_sight"
      | "prevent_creature_passage"
      | "prevent_spellcasting_and_magic_actions"
      | "prevent_magical_ranged_attacks"
      | "block_magical_targeting_and_aoe"
      | "block_teleport_and_planar_travel"
      | "suppress_magic_items"
      | "suppress_ongoing_magic_effects"
      | "ordered_barrier_layers"
      | "allow_reaction_stand_up"
      | "revert_shape_shift_to_true_form"
      | "suppress_shape_shifting_while_in_area";
  }
>;

function transportExileLabel(
  e: Extract<AreaDirectEffectAtom, { readonly kind: "transport_exile" }>,
): string {
  const label = `transport_exile\ndest: ${e.destination}`;
  return e.afterFullDuration === undefined
    ? label
    : `${label}\nafter full duration: ${e.afterFullDuration.creatureTypes.join(", ")} to ${e.afterFullDuration.destination}`;
}

function teleportLabel(
  e: Extract<AttachmentAndAreaEffectAtom, { readonly kind: "teleport" }>,
): string {
  const label = `teleport\nup to ${e.maxFeet} ft\ndest: ${e.destination}`;
  if (e.destination === "unoccupied_visible_space") return label;
  if (e.destination === "unoccupied_space") return `${label}\nwith its rider`;
  const { companion, blockedArrivalDamage: damage } = e;
  return `${label}\nbrings one ${companion.disposition} creature within ${companion.withinFeet} ft, to within ${companion.arrivesWithinFeet} ft of dest\nblocked arrival: ${damage.expr.dice}d${damage.expr.dieSize} ${damage.damageType} each, no teleport`;
}

function brightAndDimIlluminationLabel(
  e: Extract<
    AttachmentAndAreaEffectAtom,
    { readonly kind: "emit_bright_and_dim_illumination" }
  >,
): string {
  const label = `emit_bright_and_dim_illumination\nbright: ${e.brightRadiusFeet} ft\ndim: +${e.dimAdditionalFeet} ft`;
  return e.sunlight === true ? `${label}\nsunlight` : label;
}

function createObjectLabel(
  e: Extract<AttachmentAndAreaEffectAtom, { readonly kind: "create_object" }>,
): string {
  const shapeTag = e.shape ? `\n${describeAreaShape(e.shape)}` : "";
  const consumableTag = e.consumable === true ? "\nconsumable" : "";
  const durabilityTag = e.durability
    ? `\nAC ${e.durability.acValue}, HP ${e.durability.hpPerSection}/section`
    : "";
  return `create_object\nmax ${e.maxSize}${shapeTag}${consumableTag}${durabilityTag}`;
}

export function traceAttachmentAndAreaEffectAtom(
  e: AttachmentAndAreaEffectAtom,
  nodes: TraceNode[],
  ids: IdGen,
  edges: TraceEdge[] | undefined,
  traceEffectAtom: TraceEffectAtomFn,
): TraceNodeId | null {
  switch (e.kind) {
    case "teleport": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "teleport",
        label: teleportLabel(e),
      });
      return id;
    }
    case "transport_exile": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "transport_exile",
        label: transportExileLabel(e),
      });
      return id;
    }
    case "ethereal_phase": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "ethereal_phase",
        label: [
          "ethereal_phase",
          `dest: ${e.destination}`,
          `already there: ${e.alreadyAtDestination.kind}`,
          `origin: ${e.originSpace}`,
          `perceive origin: ${e.perception.maxOriginPlaneSightFeet} ft, ${e.perception.originPlaneAppearance}`,
          `origin perception: ${e.perception.originPlaneCreaturesPerceiveSubject}`,
          `interaction: ${e.interaction}`,
          `return: ${e.returnPlan.timings.join(", ")}`,
          `placement: ${e.returnPlan.placement.chooser} visible unoccupied within ${e.returnPlan.placement.maxFeet} ft, fallback ${e.returnPlan.placement.unavailableFallback}`,
        ].join("\n"),
      });
      return id;
    }
    case "make_weapon_attack": {
      const id = ids("eff");
      const ability =
        e.abilityOverride === undefined
          ? ""
          : `\nability: ${e.abilityOverride}`;
      const damageChoice =
        e.damageTypeChoice === undefined
          ? ""
          : `\ndamage choice: ${e.damageTypeChoice.join(" or ")}`;
      const bonus =
        e.bonusDamage === undefined
          ? ""
          : `\nbonus: ${describeDiceAmount(e.bonusDamage.amount)} ${describeDamageTypeRef(e.bonusDamage.damageType)}`;
      nodes.push({
        id,
        category: "effect",
        atomKind: "make_weapon_attack",
        label: `make_weapon_attack\nweapon: ${e.weapon}${ability}${damageChoice}${bonus}`,
      });
      return id;
    }
    case "override_attached_weapon_attack": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "override_attached_weapon_attack",
        label:
          `override_attached_weapon_attack\n` +
          `attack: ${e.attackRollAbility} for ${e.replacesAbility}\n` +
          `damage: ${e.damageRollAbility} for ${e.replacesAbility}\n` +
          `${describeDiceAmount(e.damageDie)}\n` +
          `damage choice: ${e.damageTypeChoice.join(" or ")}\n` +
          e.attackScope,
      });
      return id;
    }
    case "container_storage": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "container_storage",
        label: describeContainerStorage(e.storage),
      });
      return id;
    }
    case "create_sensor": {
      const id = ids("eff");
      const senses =
        e.sensorSenses === undefined
          ? ""
          : `\nsenses: ${e.sensorSenses.map((s) => `${s.kind} ${s.rangeFeet} ft`).join(", ")}`;
      nodes.push({
        id,
        category: "effect",
        atomKind: "create_sensor",
        label: `create_sensor\n${e.visibility}, ${e.durability}${senses}`,
      });
      return id;
    }
    case "remote_perception": {
      const id = ids("eff");
      const switchTag =
        e.switchCost === "bonus_action" ? "\nswitch: Bonus Action" : "";
      nodes.push({
        id,
        category: "effect",
        atomKind: "remote_perception",
        label: `remote_perception\n${e.senses.join(" or ")}${switchTag}`,
      });
      return id;
    }
    case "set_speed": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "set_speed",
        label: `set_speed\n= ${e.feet} ft`,
      });
      return id;
    }
    case "set_speed_ratio": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "set_speed_ratio",
        label: `set_speed_ratio\n× ${e.numerator}/${e.denominator}`,
      });
      return id;
    }
    case "emit_bright_and_dim_illumination": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "emit_bright_and_dim_illumination",
        label: brightAndDimIlluminationLabel(e),
      });
      return id;
    }
    case "emit_bright_illumination": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "emit_bright_illumination",
        label: `emit_bright_illumination\nradius: ${e.radiusFeet} ft`,
      });
      return id;
    }
    case "emit_dim_illumination": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "emit_dim_illumination",
        label: `emit_dim_illumination\nradius: ${e.radiusFeet} ft`,
      });
      return id;
    }
    case "emit_dim_illumination_until_end_of_caster_next_turn": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "emit_dim_illumination_until_end_of_caster_next_turn",
        label: `emit_dim_illumination_until_end_of_caster_next_turn\nradius: ${e.radiusFeet} ft`,
      });
      return id;
    }
    case "block_reanimation": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "block_reanimation",
        label: "block_reanimation",
      });
      return id;
    }
    case "ignite_objects": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "ignite_objects",
        label: `ignite_objects${describeObjectFilter(e.filter)}`,
      });
      return id;
    }
    case "create_object": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "create_object",
        label: createObjectLabel(e),
      });
      return id;
    }
    case "create_illusion": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "create_illusion",
        label: `create_illusion\nmax ${e.maxSize}\nchannels: ${e.channels.join(", ")}`,
      });
      return id;
    }
    case "create_phantasmal_illusion": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "create_phantasmal_illusion",
        label: `create_phantasmal_illusion\nmax ${e.maxCubeSideFeet}-ft cube\nperception: ${e.perception}\nrationalization: ${e.rationalization}\nchannels: ${e.channels.join(", ")}`,
      });
      return id;
    }
    case "force_drop_item": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "force_drop_item",
        label: "force_drop_item",
      });
      return id;
    }
    case "move_object": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "move_object",
        label: `move_object\nup to ${e.maxDistanceFeet} ft`,
      });
      return id;
    }
    case "pull_object_away": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "pull_object_away",
        label: `pull_object_away\nup to ${e.maxDistanceFeet} ft`,
      });
      return id;
    }
    case "manipulate_object": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "manipulate_object",
        label: "manipulate_object",
      });
      return id;
    }
    case "break_concentration": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "break_concentration",
        label: "break_concentration",
      });
      return id;
    }
    case "damage_structure": {
      const id = ids("dmg");
      nodes.push({
        id,
        category: "effect",
        atomKind: "damage_structure",
        label: `damage_structure\n${describeDiceAmount(e.amount)} ${describeDamageTypeRef(e.damageType)}\ncontact: ${e.structureContact}`,
      });
      return id;
    }
    case "collapse_structure": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "collapse_structure",
        label: `collapse_structure\ntrigger: ${e.trigger}`,
      });
      return id;
    }
    case "bury_in_rubble": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "bury_in_rubble",
        label: `bury_in_rubble\nescape: ${e.escape.action} ${e.escape.ability.toUpperCase()} (${e.escape.skill}) DC ${e.escape.dc}`,
      });
      return id;
    }
    case "bond_objects": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "bond_objects",
        label: "bond_objects",
      });
      return id;
    }
    case "lock_object": {
      const id = ids("eff");
      const pwTag = e.password !== undefined ? `\npassword set` : "";
      nodes.push({
        id,
        category: "effect",
        atomKind: "lock_object",
        label: `lock_object${pwTag}`,
      });
      return id;
    }
    case "release_object_access": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "release_object_access",
        label: `release_object_access\nmundane locks: ${e.mundaneLockLimit}`,
      });
      return id;
    }
    case "suppress_arcane_lock": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "suppress_arcane_lock",
        label: `suppress_arcane_lock\n${describeDurationValue(e.duration)}\nopen/close allowed`,
      });
      return id;
    }
    case "reposition_attachment": {
      const id = ids("eff");
      const capTag =
        e.maxMoveFeet !== undefined ? `\nmax ${e.maxMoveFeet} ft` : "";
      const destination =
        e.destination === undefined
          ? ""
          : `\ndest: ${e.destination.chooser} ${e.destination.kind.replaceAll("_", " ")}`;
      nodes.push({
        id,
        category: "effect",
        atomKind: "reposition_attachment",
        label: `reposition_attachment${capTag}${destination}`,
      });
      return id;
    }
    case "area_is_difficult_terrain": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "area_is_difficult_terrain",
        label: "area_is_difficult_terrain",
      });
      return id;
    }
    case "area_emits_dim_light": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "area_emits_dim_light",
        label: "area_emits_dim_light",
      });
      return id;
    }
    case "area_is_lightly_obscured": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "area_is_lightly_obscured",
        label: "area_is_lightly_obscured",
      });
      return id;
    }
    case "area_is_heavily_obscured": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "area_is_heavily_obscured",
        label: "area_is_heavily_obscured",
      });
      return id;
    }
    case "douse_exposed_flames": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "douse_exposed_flames",
        label: "douse_exposed_flames",
      });
      return id;
    }
    case "area_is_magical_darkness": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "area_is_magical_darkness",
        label: "area_is_magical_darkness",
      });
      return id;
    }
    case "area_of_silence": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "area_of_silence",
        label: [
          "area_of_silence",
          e.soundBoundary,
          e.appliesWhen,
          `immunity: ${e.grantsDamageImmunity}`,
          `condition: ${e.imposesCondition}`,
          `blocks component: ${e.preventsSpellComponent}`,
        ].join("\n"),
      });
      return id;
    }
    case "truthfulness_constraint": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "truthfulness_constraint",
        label: [
          "truthfulness_constraint",
          `prohibits: ${e.prohibitedCommunication}`,
          `while: ${e.appliesWhile}`,
          `target: ${e.targetAwareness}`,
          `may respond: ${e.allowedResponse}`,
        ].join("\n"),
      });
      return id;
    }
    case "reveal_save_outcome_to_caster": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "reveal_save_outcome_to_caster",
        label: "reveal_save_outcome_to_caster",
      });
      return id;
    }
    case "end_overlapping_spell_created_bright_or_dim_light":
    case "end_overlapping_spell_created_darkness": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: e.kind,
        label: e.kind,
      });
      return id;
    }
    case "area_anchor_or_layering_requirement": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "area_anchor_or_layering_requirement",
        label: [
          "area_anchor_or_layering_requirement",
          `anchor: ${e.anchor.count} solid masses`,
          `layering: ${e.layering.surfaces.join(", ")}`,
          `flat depth: ${e.layering.flatSurfaceDepthFeet} ft`,
          `unmet: ${e.unmetOutcome.kind} at ${e.unmetOutcome.timing}`,
        ].join("\n"),
      });
      return id;
    }
    case "area_section_burns_away": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "area_section_burns_away",
        label: [
          "area_section_burns_away",
          `${describeCubeArea(e.section.sideFeet)} exposed to ${e.exposure}`,
          `after: ${describeDurationValue(e.burnsAwayAfter)}`,
          `start-turn fire: ${describeDiceAmount(
            e.creatureStartsTurnInFireDamage.amount,
          )} ${e.creatureStartsTurnInFireDamage.damageType}`,
        ].join("\n"),
      });
      return id;
    }
    case "area_has_strong_wind": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "area_has_strong_wind",
        label: "area_has_strong_wind",
      });
      return id;
    }
    case "prevent_ranged_weapon_attacks": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "prevent_ranged_weapon_attacks",
        label: "prevent_ranged_weapon_attacks",
      });
      return id;
    }
    case "area_movement_cost_multiplier": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "area_movement_cost_multiplier",
        label: `area_movement_cost_multiplier\nx${e.multiplier}\n${e.appliesTo}`,
      });
      return id;
    }
    case "plant_enrichment": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "plant_enrichment",
        label: [
          "plant_enrichment",
          `duration: ${describeDurationValue(e.duration)}`,
          `harvest yield x${e.harvestYieldMultiplier}`,
          e.benefitLimit.kind,
        ].join("\n"),
      });
      return id;
    }
    case "grant_cover": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "grant_cover",
        label: `grant_cover\n${e.cover}`,
      });
      return id;
    }
    case "block_line_of_sight": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "block_line_of_sight",
        label: "block_line_of_sight",
      });
      return id;
    }
    case "prevent_creature_passage": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "prevent_creature_passage",
        label: `prevent_creature_passage\nexcept: ${e.exceptCreatureTypes.join(", ")}\nallows: ${e.allowsThroughBarrier.join(", ")}`,
      });
      return id;
    }
    case "prevent_spellcasting_and_magic_actions": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "prevent_spellcasting_and_magic_actions",
        label: "prevent_spellcasting_and_magic_actions",
      });
      return id;
    }
    case "prevent_magical_ranged_attacks": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "prevent_magical_ranged_attacks",
        label: "prevent_magical_ranged_attacks",
      });
      return id;
    }
    case "block_magical_targeting_and_aoe": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "block_magical_targeting_and_aoe",
        label: "block_magical_targeting_and_aoe",
      });
      return id;
    }
    case "block_teleport_and_planar_travel": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "block_teleport_and_planar_travel",
        label: "block_teleport_and_planar_travel",
      });
      return id;
    }
    case "suppress_magic_items": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "suppress_magic_items",
        label: "suppress_magic_items",
      });
      return id;
    }
    case "suppress_ongoing_magic_effects": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "suppress_ongoing_magic_effects",
        label: `suppress_ongoing_magic_effects\nexcept: ${e.exceptSources.join(", ")}\ntime counts: ${e.suppressedTimeCountsAgainstDuration}`,
      });
      return id;
    }
    case "ordered_barrier_layers": {
      const id = ids("layers");
      nodes.push({
        id,
        category: "resolution",
        atomKind: "ordered_barrier_layers",
        label: `ordered_barrier_layers\n${e.layers.length} layers`,
      });
      if (edges !== undefined) {
        for (const layer of e.layers) {
          const layerId = ids("layer");
          nodes.push({
            id: layerId,
            category: "resolution",
            atomKind: "barrier_layer",
            label: `layer ${layer.order}: ${layer.label}\ndestroyed by: ${layer.destroyedBy}`,
          });
          edges.push({ from: id, to: layerId, relation: "orders" });
          if (layer.save !== undefined) {
            const saveId = ids("sg");
            nodes.push({
              id: saveId,
              category: "resolution",
              atomKind: "save_gate",
              label: `save_gate\n${layer.save.ability.toUpperCase()} vs ${describeDc(layer.save.dc)}`,
            });
            edges.push({ from: layerId, to: saveId, relation: "requires" });
            const failId = traceEffectAtom(
              layer.save.onFail,
              nodes,
              ids,
              edges,
            );
            if (failId !== null) {
              edges.push({
                from: saveId,
                to: failId,
                relation: "branches_on_save",
              });
            }
            if (layer.save.onSuccess.kind === "half_damage") {
              const halfId = ids("eff");
              nodes.push({
                id: halfId,
                category: "effect",
                atomKind: "half_damage",
                label: "half_damage\n(½ of onFail damage)",
              });
              edges.push({
                from: saveId,
                to: halfId,
                relation: "branches_on_save",
              });
            } else {
              const successId = traceEffectAtom(
                layer.save.onSuccess,
                nodes,
                ids,
                edges,
              );
              if (successId !== null) {
                edges.push({
                  from: saveId,
                  to: successId,
                  relation: "branches_on_save",
                });
              }
            }
          }
          if (layer.passiveEffects !== undefined) {
            for (const passive of layer.passiveEffects) {
              const passiveId = traceEffectAtom(passive, nodes, ids, edges);
              if (passiveId !== null) {
                edges.push({
                  from: layerId,
                  to: passiveId,
                  relation: "grants",
                });
              }
            }
          }
        }
      }
      return id;
    }
    case "allow_reaction_stand_up": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "allow_reaction_stand_up",
        label: "allow_reaction_stand_up",
      });
      return id;
    }
    case "revert_shape_shift_to_true_form": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "revert_shape_shift_to_true_form",
        label: "revert_shape_shift_to_true_form",
      });
      return id;
    }
    case "suppress_shape_shifting_while_in_area": {
      const id = ids("eff");
      nodes.push({
        id,
        category: "effect",
        atomKind: "suppress_shape_shifting_while_in_area",
        label: "suppress_shape_shifting_while_in_area",
      });
      return id;
    }
  }
  /* v8 ignore start -- @preserve -- this attachment/area effect subset is decoder-narrowed to the handled tags */
  {
    const _exhaustive: never = e;
    throw new Error(
      `unhandled attachment or area effect atom: ${String(_exhaustive)}`,
    );
  }
  /* v8 ignore stop -- @preserve */
}
