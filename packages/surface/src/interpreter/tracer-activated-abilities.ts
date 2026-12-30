import { Match } from "effect";
import type {
  ActivatedAbilityMechanics,
  Ability,
  ActivationResource,
  ClassFeatureActivationCost,
  ClassFeatureMechanics,
  Condition,
  ConsumableMagicItemMechanics,
  MagicItemMechanics,
  MagicItemSpawnedCreatureMechanics,
  ResetCadence,
  StandardActionKind,
  TriggeredReactionAbilityMechanics,
  UseCountResource,
  WeaponProficiency,
} from "../surface/types.ts";
import { itemChargeSpellCastingCost } from "../surface/schema.ts";
import type { TraceEdge, TraceNode, TraceNodeId } from "./tracer-model.ts";
import {
  capitalizeWords,
  describeAreaShape,
  describeDiceAmount,
  describeReactionTrigger,
  formatElapsedHours,
} from "./tracer-rule-labels.ts";
import type { IdGen } from "./tracer-rule-labels.ts";

import { traceDuration } from "./tracer-duration.ts";

import { traceEquipmentPredicate } from "./tracer-equipment-predicates.ts";
import type { SpellCtx } from "./tracer-spell-context.ts";

import { traceUsageLimit } from "./tracer-effect-scaling.ts";

import { traceSpawnedCreature } from "./tracer-creature-actions.ts";

import { tracePhases } from "./tracer-activation.ts";
import { traceDecisionCommit } from "./tracer-decision.ts";

/** The procedure node of drinking the item or giving it to another creature. */
function traceConsumableUse(
  mechanics: ConsumableMagicItemMechanics,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): TraceNodeId {
  const procId = ids("act");
  nodes.push({
    id: procId,
    category: "procedure",
    atomKind: mechanics.family,
    label: `drink or administer within ${mechanics.recipient.administerRangeFeet} ft\nrecipient must swallow`,
  });
  traceActivationCost(mechanics.activationCost, procId, nodes, edges, ids);
  return procId;
}

export function traceConsumableHealingMagicItem(
  mechanics: Extract<
    ConsumableMagicItemMechanics,
    { family: "consumable_healing" }
  >,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): TraceNodeId {
  const procId = traceConsumableUse(mechanics, nodes, edges, ids);
  const healId = ids("eff");
  nodes.push({
    id: healId,
    category: "effect",
    atomKind: "heal_hp",
    label: `heal_hp\n${describeDiceAmount(mechanics.amount)} HP`,
  });
  edges.push({ from: procId, to: healId, relation: "applies" });
  return procId;
}

type ConsumableEffect = Extract<
  ConsumableMagicItemMechanics,
  { family: "consumable_effects" }
>["effects"][number];

function consumableEffectLabel(effect: ConsumableEffect): string {
  return Match.value(effect).pipe(
    Match.when({ kind: "grant_resistance" }, ({ kind, damageType }) =>
      damageType.kind === "all_damage_types"
        ? `${kind}\nall damage`
        : `${kind}\none of ${damageType.value.options.join(", ")}`,
    ),
    Match.when(
      { kind: "grant_temp_hp" },
      ({ kind, amount }) => `${kind}\n${amount.expr.flat} temporary HP`,
    ),
    Match.when(
      { kind: "effect_of_spell" },
      ({ kind, spellId, modeId, aftermath }) =>
        [
          `${kind}\n${spellId}`,
          ...(modeId === undefined ? [] : [modeId]),
          ...(aftermath === undefined ? [] : ["nothing as it ends"]),
        ].join(", "),
    ),
    Match.when(
      { kind: "apply_condition" },
      ({ kind, condition }) => `${kind}\n${condition}`,
    ),
    Match.when(
      { kind: "grant_speed" },
      ({ kind, speedKind }) => `${kind}\n${speedKind} equal to Speed`,
    ),
    Match.when(
      { kind: "modify_roll_advantage" },
      ({ kind, mode, skillFilter, abilityCheckTrigger }) =>
        `${kind}\n${mode} on ${skillFilter.skills.join(", ")} checks to ${abilityCheckTrigger.kind}`,
    ),
    Match.when(
      { kind: "set_ability_score" },
      ({ kind, ability, value }) => `${kind}\n${ability} at least ${value}`,
    ),
    Match.exhaustive,
  );
}

export function traceConsumableEffectsMagicItem(
  mechanics: Extract<
    ConsumableMagicItemMechanics,
    { family: "consumable_effects" }
  >,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): TraceNodeId {
  const procId = traceConsumableUse(mechanics, nodes, edges, ids);
  for (const effect of mechanics.effects) {
    const effectId = ids("eff");
    nodes.push({
      id: effectId,
      category: "effect",
      atomKind: effect.kind,
      label: consumableEffectLabel(effect),
    });
    edges.push({ from: procId, to: effectId, relation: "applies" });
  }
  traceDuration(mechanics.duration, procId, nodes, edges, ids);
  return procId;
}

type RestorationMechanics = Extract<
  ConsumableMagicItemMechanics,
  { family: "consumable_restoration" }
>;

function restorationEffectLabel(
  effect: RestorationMechanics["effects"][number],
): string {
  return Match.value(effect).pipe(
    Match.when(
      { kind: "remove_condition" },
      ({ kind, condition }) => `${kind}\n${condition.join(", ")}`,
    ),
    Match.when(
      { kind: "remove_exhaustion" },
      ({ kind, levels }) => `${kind}\n${levels} levels`,
    ),
    Match.when({ kind: "cure_magical_contagions" }, ({ kind }) => kind),
    Match.when(
      { kind: "maximize_hit_point_dice" },
      ({ kind }) => `${kind}\nmost HP from each die spent`,
    ),
    Match.exhaustive,
  );
}

export function traceConsumableRestorationMagicItem(
  mechanics: RestorationMechanics,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): TraceNodeId {
  const procId = traceConsumableUse(mechanics, nodes, edges, ids);
  for (const effect of mechanics.effects) {
    const effectId = ids("eff");
    nodes.push({
      id: effectId,
      category: "effect",
      atomKind: effect.kind,
      label: restorationEffectLabel(effect),
    });
    edges.push({ from: procId, to: effectId, relation: "applies" });
    if (effect.kind === "maximize_hit_point_dice")
      traceDuration(effect.duration, effectId, nodes, edges, ids);
  }
  return procId;
}

export function traceConsumablePoisonMagicItem(
  mechanics: Extract<
    ConsumableMagicItemMechanics,
    { family: "consumable_poison" }
  >,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): TraceNodeId {
  const { damage, savingThrow } = mechanics;
  const procId = traceConsumableUse(mechanics, nodes, edges, ids);
  const damageId = ids("eff");
  nodes.push({
    id: damageId,
    category: "effect",
    atomKind: "damage",
    label: `damage\n${describeDiceAmount(damage.amount)} ${damage.damageType}`,
  });
  edges.push({ from: procId, to: damageId, relation: "applies" });
  traceItemSaveGatedCondition(savingThrow, procId, nodes, edges, ids);
  return procId;
}

type ItemSaveGatedCondition = {
  readonly ability: Ability;
  readonly dc: { readonly dc: number };
  readonly onFail: {
    readonly kind: "apply_condition";
    readonly condition: Condition;
    readonly duration: Parameters<typeof traceDuration>[0];
  };
};

/** The save against an item's printed DC, and the condition a failed one gives. */
function traceItemSaveGatedCondition(
  { ability, dc, onFail }: ItemSaveGatedCondition,
  procId: TraceNodeId,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): TraceNodeId {
  const saveId = ids("save");
  nodes.push({
    id: saveId,
    category: "procedure",
    atomKind: "save_gate",
    label: `save_gate\n${ability.toUpperCase()} save DC ${dc.dc}`,
  });
  edges.push({ from: procId, to: saveId, relation: "applies" });
  const conditionId = ids("eff");
  nodes.push({
    id: conditionId,
    category: "effect",
    atomKind: onFail.kind,
    label: `${onFail.kind}\n${onFail.condition}`,
  });
  edges.push({ from: saveId, to: conditionId, relation: "branches_on_fail" });
  traceDuration(onFail.duration, conditionId, nodes, edges, ids);
  return saveId;
}

type SharedChargePoolActivation = Extract<
  MagicItemMechanics,
  { family: "shared_charge_pool" }
>["activations"][number];

function traceItemChargeSaveGate(
  phase: Extract<
    SharedChargePoolActivation["phase"],
    { readonly kind: "save_gate" }
  >,
  procId: TraceNodeId,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): void {
  const { target, onFail } = phase;
  const targetId = ids("att");
  nodes.push({
    id: targetId,
    category: "attachment",
    atomKind: target.kind,
    label: `${target.kind}\n${target.rangeFeet} ft`,
  });
  edges.push({ from: procId, to: targetId, relation: "attaches_to" });
  const saveId = traceItemSaveGatedCondition(phase, procId, nodes, edges, ids);
  const repeatId = ids("rep");
  nodes.push({
    id: repeatId,
    category: "resolution",
    atomKind: "repeat_save",
    label: `repeat_save\ncadence: ${onFail.repeatSave.cadence}\non success: ${onFail.repeatSave.onSuccess}`,
  });
  edges.push({ from: saveId, to: repeatId, relation: "repeats_as" });
}

export function traceSharedChargePoolMagicItem(
  mechanics: Extract<MagicItemMechanics, { family: "shared_charge_pool" }>,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): TraceNodeId[] {
  const poolId = traceActivationResource(mechanics.pool, nodes, edges, ids);
  if (mechanics.pool.recharge !== undefined)
    traceResetCadence(mechanics.pool.recharge, poolId, nodes, edges, ids);
  return mechanics.activations.map((activation) => {
    const procId = ids("act");
    nodes.push({
      id: procId,
      category: "procedure",
      atomKind: "activate",
      label: `activate\n${activation.activationId}\ncharge cost ${activation.chargeCost}`,
    });
    for (const conditionId of traceEquipmentPredicate(
      activation.condition,
      nodes,
      ids,
    )) {
      edges.push({ from: procId, to: conditionId, relation: "requires" });
    }
    traceActivationCost(activation.activationCost, procId, nodes, edges, ids);
    edges.push({ from: procId, to: poolId, relation: "spends" });
    if (activation.phase.kind === "save_gate")
      traceItemChargeSaveGate(activation.phase, procId, nodes, edges, ids);
    else
      tracePhases(
        [activation.phase],
        { procId, slotId: null, range: { kind: "self" } },
        nodes,
        edges,
        ids,
      );
    return procId;
  });
}

/**
 * Casting a spell from an item takes the spell's own casting time, so the
 * procedure has no activation cost of its own.
 */
export function traceSpellcastingChargePoolMagicItem(
  mechanics: Extract<
    MagicItemMechanics,
    { family: "spellcasting_charge_pool" }
  >,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): TraceNodeId[] {
  const poolId = traceActivationResource(mechanics.pool, nodes, edges, ids);
  if (mechanics.pool.recharge !== undefined)
    traceResetCadence(mechanics.pool.recharge, poolId, nodes, edges, ids);
  return mechanics.castings.map((casting) => {
    const { spellId, castLevels, saveDc, areaOverride, allowedOptions } =
      casting;
    const procId = ids("act");
    nodes.push({
      id: procId,
      category: "procedure",
      atomKind: "cast_spell_from_item",
      label: [
        "cast_spell_from_item",
        spellId,
        `levels ${castLevels.minimum}-${castLevels.maximum}`,
        `charge cost ${itemChargeSpellCastingCost(casting, castLevels.minimum)}-${itemChargeSpellCastingCost(casting, castLevels.maximum)}`,
        ...(saveDc === undefined ? [] : [`save DC ${saveDc.dc}`]),
        ...(areaOverride === undefined
          ? []
          : [`area ${describeAreaShape(areaOverride)}`]),
        ...(allowedOptions === undefined
          ? []
          : [`options ${allowedOptions.join(", ")}`]),
      ].join("\n"),
    });
    for (const conditionId of traceEquipmentPredicate(
      casting.condition,
      nodes,
      ids,
    )) {
      edges.push({ from: procId, to: conditionId, relation: "requires" });
    }
    edges.push({ from: procId, to: poolId, relation: "spends" });
    return procId;
  });
}

/** Thrown charges detonate as a spell: an effect of the item, not a casting. */
export function traceThrownSpellDetonationMagicItem(
  mechanics: Extract<MagicItemMechanics, { family: "thrown_spell_detonation" }>,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): TraceNodeId {
  const { pool, condition, detonation, furtherCharges } = mechanics;
  const poolId = traceActivationResource(pool, nodes, edges, ids);
  const procId = ids("act");
  nodes.push({
    id: procId,
    category: "procedure",
    atomKind: "detonate_as_spell",
    label: [
      "detonate_as_spell",
      detonation.spellId,
      `level ${detonation.castLevel}`,
      `save DC ${detonation.saveDc.dc}`,
      `thrown ${mechanics.throwRangeFeet} ft`,
      `each further charge +${furtherCharges.diceEach} dice, maximum ${furtherCharges.maximumDice}`,
    ].join("\n"),
  });
  for (const conditionId of traceEquipmentPredicate(condition, nodes, ids)) {
    edges.push({ from: procId, to: conditionId, relation: "requires" });
  }
  traceActivationCost(mechanics.activationCost, procId, nodes, edges, ids);
  edges.push({ from: procId, to: poolId, relation: "spends" });
  return procId;
}

/** The damage type a hit can deal instead, and the bolt a throw can become. */
export function traceThrownWeaponBoltMagicItem(
  mechanics: Extract<MagicItemMechanics, { family: "thrown_weapon_bolt" }>,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): TraceNodeId[] {
  const { hitDamage, bolt } = mechanics;
  const hitId = ids("eff");
  nodes.push({
    id: hitId,
    category: "effect",
    atomKind: "replace_damage_type",
    label: `replace_damage_type\n${hitDamage.from} -> ${hitDamage.to}\nwielder may, on a hit`,
  });
  const procId = ids("act");
  nodes.push({
    id: procId,
    category: "procedure",
    atomKind: "throw_weapon_as_bolt",
    label: [
      "throw_weapon_as_bolt",
      `target within ${bolt.targetRangeFeet} ft`,
      `${bolt.line.widthFeet}-ft-wide Line between thrower and target`,
      `${bolt.save.ability.toUpperCase()} save DC ${bolt.save.dc.dc}`,
      `${bolt.damage.amount.dice}d${bolt.damage.amount.dieSize} ${bolt.damage.damageType}, half on a success`,
      "returns to hand",
    ].join("\n"),
  });
  traceActivationCost(mechanics.activationCost, procId, nodes, edges, ids);
  const useId = traceActivationResource(mechanics.resource, nodes, edges, ids);
  edges.push({ from: procId, to: useId, relation: "consumes" });
  traceResetCadence(mechanics.resetCadence, useId, nodes, edges, ids);
  return [hitId, procId];
}

export function traceActivatedAbility(
  m: ActivatedAbilityMechanics,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): TraceNodeId {
  const procId = traceActivatedProcedurePrelude(
    m,
    "activate",
    "act",
    nodes,
    edges,
    ids,
  );

  // Phases — iterate in sequence, threading branches_on_completion
  // edges like spell activations.
  const ctx: SpellCtx = {
    procId,
    slotId: null,
    range: m.range ?? { kind: "self" },
  };
  tracePhases(m.phases, ctx, nodes, edges, ids);

  return procId;
}

export function traceTriggeredReactionAbility(
  m: TriggeredReactionAbilityMechanics,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): TraceNodeId {
  const procId = traceActivatedProcedurePrelude(
    m,
    "respond",
    "rsp",
    nodes,
    edges,
    ids,
  );

  const commitId = traceDecisionCommit({
    procedureId: procId,
    interruptsTrigger: m.interruptsTrigger,
    nodes,
    edges,
    ids,
  });

  const ctx: SpellCtx = {
    procId: commitId,
    slotId: null,
    range: m.range,
  };
  tracePhases(m.phases, ctx, nodes, edges, ids);

  return procId;
}

export function traceMagicItemSpawnedCreature(
  m: MagicItemSpawnedCreatureMechanics,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): TraceNodeId {
  const procId = traceActivatedProcedurePrelude(
    m,
    "activate",
    "act",
    nodes,
    edges,
    ids,
  );
  const ctx: SpellCtx = { procId, slotId: null, range: m.range };
  traceSpawnedCreature(m, ctx, nodes, edges, ids);
  return procId;
}

function traceActivatedProcedurePrelude(
  m: Pick<
    ActivatedAbilityMechanics,
    | "activationCost"
    | "condition"
    | "duration"
    | "resetCadence"
    | "resource"
    | "usageLimit"
  >,
  atomKind: "activate" | "respond",
  idPrefix: "act" | "rsp",
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): TraceNodeId {
  const procId = ids(idPrefix);
  nodes.push({
    id: procId,
    category: "procedure",
    atomKind,
    label: atomKind,
  });

  if (m.condition !== undefined && m.condition.kind !== "always") {
    for (const predId of traceEquipmentPredicate(m.condition, nodes, ids)) {
      edges.push({ from: procId, to: predId, relation: "requires" });
    }
  }

  traceActivationCost(m.activationCost, procId, nodes, edges, ids);

  if (m.resource !== undefined && m.resetCadence !== undefined) {
    const resId = traceActivationResource(m.resource, nodes, edges, ids);
    edges.push({ from: procId, to: resId, relation: "consumes" });
    traceResetCadence(m.resetCadence, resId, nodes, edges, ids);
  }

  traceUsageLimit(m.usageLimit, procId, "consumes", nodes, edges, ids);

  if (m.duration !== undefined) {
    traceDuration(m.duration, procId, nodes, edges, ids);
  }

  return procId;
}

export function traceActivationCost(
  c: ClassFeatureActivationCost,
  procId: TraceNodeId,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): void {
  switch (c.kind) {
    case "free":
      // no quota consumed — feature is free on owner's turn
      return;
    case "standard_action": {
      const id = ids("q");
      nodes.push({
        id,
        category: "resource",
        atomKind: "action_quota",
        label: `action_quota\n(Activation: ${describeStandardActionCost(c.action)})`,
      });
      edges.push({ from: procId, to: id, relation: "consumes" });
      return;
    }
    case "action_plus_bonus_action": {
      const actionId = ids("q");
      nodes.push({
        id: actionId,
        category: "resource",
        atomKind: "action_quota",
        label: "action_quota\n(Activation: Action step)",
      });
      edges.push({ from: procId, to: actionId, relation: "consumes" });

      const bonusId = ids("q");
      nodes.push({
        id: bonusId,
        category: "resource",
        atomKind: "bonus_action_quota",
        label: "bonus_action_quota\n(Activation: Bonus Action step)",
      });
      edges.push({ from: procId, to: bonusId, relation: "consumes" });
      return;
    }
    case "bonus_action": {
      const id = ids("q");
      const activation =
        c.action === undefined
          ? "Bonus Action"
          : `Bonus Action: ${describeStandardActionCost(c.action)}`;
      nodes.push({
        id,
        category: "resource",
        atomKind: "bonus_action_quota",
        label: `bonus_action_quota\n(Activation: ${activation})`,
      });
      edges.push({ from: procId, to: id, relation: "consumes" });
      return;
    }
    case "reaction": {
      const id = ids("q");
      nodes.push({
        id,
        category: "resource",
        atomKind: "reaction_quota",
        label: "reaction_quota\n(Activation: Reaction)",
      });
      edges.push({ from: procId, to: id, relation: "consumes" });
      if (c.trigger !== undefined) {
        const winId = ids("win");
        nodes.push({
          id: winId,
          category: "window",
          atomKind: "reaction_window",
          label: `reaction_window\ntrigger: ${describeReactionTrigger(c.trigger)}`,
        });
        edges.push({ from: procId, to: winId, relation: "opens_window" });
      }
      return;
    }
    case "study": {
      const id = ids("study");
      const dayLabel = c.withinDays === 1 ? "day" : "days";
      nodes.push({
        id,
        category: "window",
        atomKind: "duration_window",
        label:
          `duration_window\nstudy ${formatElapsedHours(c.hours)}\n` +
          `within ${c.withinDays} ${dayLabel}`,
      });
      edges.push({ from: procId, to: id, relation: "requires" });
      return;
    }
    case "replace_attack": {
      const id = ids("q");
      nodes.push({
        id,
        category: "resource",
        atomKind: "attack_slot",
        label: "attack_slot\n(Activation: replaces one attack)",
      });
      edges.push({ from: procId, to: id, relation: "consumes" });
      return;
    }
  }
  /* v8 ignore start -- @preserve -- ActivationCost is a decoded tagged union exhausted above; another tag is malformed */
  {
    const _exhaustive: never = c;
    throw new Error(`unhandled activation cost: ${String(_exhaustive)}`);
  }
  /* v8 ignore stop -- @preserve */
}

export function describeStandardActionCost(action: StandardActionKind): string {
  return `${capitalizeWords(action.replaceAll("_", " "))} action`;
}

export function traceActivationResource(
  r: ActivationResource,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): TraceNodeId {
  const atomKind = r.kind === "use_count" ? "use_count" : "charge";
  const id = ids(r.kind === "use_count" ? "use" : "pool");
  const capLabel = describeUseCountCap(r.cap);
  const initialLabel =
    r.kind === "charge_pool" && r.initialCount !== undefined
      ? `\ninitial ${describeDiceAmount(r.initialCount)}`
      : "";
  const lifetimeAbsorptionLabel =
    r.kind === "charge_pool" && r.lifetimeAbsorptionCap !== undefined
      ? `\nlifetime absorb <= ${r.lifetimeAbsorptionCap}`
      : "";
  nodes.push({
    id,
    category: "resource",
    atomKind,
    label: `${atomKind}\n${capLabel}${initialLabel}${lifetimeAbsorptionLabel}`,
  });
  traceCountedResourceCapScaling(r.cap, id, nodes, edges, ids);
  return id;
}

export function traceCountedResourceCapScaling(
  cap: UseCountResource["cap"],
  resourceId: TraceNodeId,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): void {
  // If the cap scales by level, emit a scaling node that modifies the pool.
  if (cap.kind === "threshold_tiers") {
    const scId = ids("sc");
    const tierText = cap.tiers
      .map((t) => `L${t.atLevel}:${t.value}`)
      .join(" | ");
    nodes.push({
      id: scId,
      category: "scaling",
      atomKind: "scale_numeric_bonus",
      label: `scale_numeric_bonus\naxis=${cap.axis}\ntiers: ${tierText}`,
    });
    edges.push({ from: scId, to: resourceId, relation: "modifies" });
  } else if (cap.kind === "linear_per_level") {
    const scId = ids("sc");
    const starts = cap.startingAtLevel;
    nodes.push({
      id: scId,
      category: "scaling",
      atomKind: "scale_numeric_bonus",
      label:
        `scale_numeric_bonus\naxis=${cap.axis}\n` +
        `${cap.base} + ${cap.perLevel}/level above L${starts}`,
    });
    edges.push({ from: scId, to: resourceId, relation: "modifies" });
  }
}

export function describeUseCountCap(cap: UseCountResource["cap"]): string {
  switch (cap.kind) {
    case "fixed":
      return `max ${cap.uses}`;
    case "threshold_tiers":
      return (
        `tiered(axis=${cap.axis}): ` +
        cap.tiers.map((t) => `L${t.atLevel}:${t.value}`).join(", ")
      );
    case "linear_per_level": {
      const starts = cap.startingAtLevel;
      return (
        `linear(axis=${cap.axis}): ` +
        `${cap.base} + ${cap.perLevel} per level above L${starts}`
      );
    }
    case "proficiency_bonus":
      return "max = proficiency bonus";
    case "ability_modifier":
      return `max = ${cap.ability.toUpperCase()} modifier${cap.minimum === undefined ? "" : ` (minimum ${cap.minimum})`}`;
    case "unlimited":
      return "unlimited";
  }
  /* v8 ignore start -- @preserve -- the decoded use-count cap union is exhausted above */
  {
    const _: never = cap;
    throw new Error(`unhandled use count cap: ${String(_)}`);
  }
  /* v8 ignore stop -- @preserve */
}

export function describeWeaponMasteryEligibility(
  eligibility: Extract<
    ClassFeatureMechanics,
    { readonly family: "weapon_mastery_choice" }
  >["eligibleWeapons"],
): string {
  return eligibility.usage === undefined
    ? "class proficient weapons"
    : `class proficient ${eligibility.usage} weapons`;
}

export function describeClassWeaponProficiency(
  proficiency: WeaponProficiency,
): string {
  switch (proficiency.kind) {
    case "weapon_category":
      return `${proficiency.category} weapons`;
    case "weapon_category_with_properties":
      return `${proficiency.category} weapons with ${proficiency.anyOfProperties.join(
        " or ",
      )}`;
  }
  /* v8 ignore start -- @preserve -- ToolProficiencyGrant is a decoded tagged union exhausted above */
  {
    const _exhaustive: never = proficiency;
    return _exhaustive;
  }
  /* v8 ignore stop -- @preserve */
}

export function traceResetCadence(
  c: ResetCadence,
  resId: TraceNodeId,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): void {
  // Emit rest_window nodes labeled with whether each rest refills fully
  // or partially. "partial_short_full_long" is the Second Wind pattern:
  // short rest restores shortRestRefill uses; long rest restores all.
  // `dawn` is the magic-item idiom — emitted as a `duration_window`
  // since it is not a SRD Rest.
  type RestEntry = { kind: "short" | "long"; refillLabel: string };
  const rests = Match.value(c).pipe(
    Match.when({ kind: "short_or_long_rest" }, (): ReadonlyArray<RestEntry> => {
      return [
        { kind: "short", refillLabel: "refill all" },
        { kind: "long", refillLabel: "refill all" },
      ];
    }),
    Match.when({ kind: "short_rest" }, (): ReadonlyArray<RestEntry> => {
      return [{ kind: "short", refillLabel: "refill all" }];
    }),
    Match.when({ kind: "long_rest" }, (): ReadonlyArray<RestEntry> => {
      return [{ kind: "long", refillLabel: "refill all" }];
    }),
    Match.when(
      { kind: "partial_short_full_long" },
      (c): ReadonlyArray<RestEntry> => {
        return [
          { kind: "short", refillLabel: `refill ${c.shortRestRefill}` },
          { kind: "long", refillLabel: "refill all" },
        ];
      },
    ),
    Match.when({ kind: "dawn" }, (c): ReadonlyArray<RestEntry> => {
      const did = ids("dawn");
      const refill =
        c.regain == null
          ? "refill all"
          : `refill ${describeDiceAmount(c.regain)}`;
      nodes.push({
        id: did,
        category: "window",
        atomKind: "duration_window",
        label: `duration_window\ndaily at dawn (${refill})`,
      });
      edges.push({ from: resId, to: did, relation: "persists_until" });
      return [];
    }),
    Match.when({ kind: "century" }, (): ReadonlyArray<RestEntry> => {
      const cid = ids("century");
      nodes.push({
        id: cid,
        category: "window",
        atomKind: "duration_window",
        label: "duration_window\ncentury cooldown (refill all)\nafter spend",
      });
      edges.push({ from: resId, to: cid, relation: "persists_until" });
      return [];
    }),
    Match.when({ kind: "elapsed_days" }, (c): ReadonlyArray<RestEntry> => {
      const did = ids("days");
      const refill =
        c.regain == null
          ? "refill all"
          : `refill ${describeDiceAmount(c.regain)}`;
      const trigger =
        c.startsWhen === "resource_empty" ? "after pool empty" : "after spend";
      nodes.push({
        id: did,
        category: "window",
        atomKind: "duration_window",
        label:
          `duration_window\n${c.days} day cooldown (${refill})\n` +
          `${trigger}`,
      });
      edges.push({ from: resId, to: did, relation: "persists_until" });
      return [];
    }),
    Match.when({ kind: "elapsed_hours" }, (c): ReadonlyArray<RestEntry> => {
      const hid = ids("hours");
      const refill =
        c.regain == null
          ? "refill all"
          : `refill ${describeDiceAmount(c.regain)}`;
      nodes.push({
        id: hid,
        category: "window",
        atomKind: "duration_window",
        label: `duration_window\n${formatElapsedHours(c.hours)} cooldown (${refill})`,
      });
      edges.push({ from: resId, to: hid, relation: "persists_until" });
      return [];
    }),
    Match.when({ kind: "never" }, (): ReadonlyArray<RestEntry> => {
      // Pool never refills. No rest/window node — the resource is
      // exhausted permanently once depleted. Pair with
      // ItemDestructionPolicy.permanent_on_empty for item lifecycle.
      return [];
    }),
    /* v8 ignore start -- @preserve -- ResetCadence is a decoded tagged union exhausted above */
    Match.orElse((unhandled) => {
      const _: never = unhandled;
      throw new Error(`unhandled reset cadence: ${String(_)}`);
    }),
    /* v8 ignore stop -- @preserve */
  );
  for (const r of rests) {
    const rid = ids("rest");
    nodes.push({
      id: rid,
      category: "window",
      atomKind: "rest_window",
      label: `rest_window\n${r.kind} (${r.refillLabel})`,
    });
    edges.push({ from: resId, to: rid, relation: "persists_until" });
  }
}
