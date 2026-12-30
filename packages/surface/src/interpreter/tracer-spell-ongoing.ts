import type {
  Attachment,
  AuthoredConditionalMechanic,
  EffectAtom,
  MarkTransfer,
  OngoingActionCost,
  OngoingEffectMechanics,
  OngoingEffectMechanicsOperation,
  OngoingSpecialFunction,
  Range,
} from "../surface/types.ts";
import { Match } from "effect";
import type { TraceEdge, TraceNode, TraceNodeId } from "./tracer-model.ts";
import {
  describeAbilityCheck,
  describeAttackOutcomeTrigger,
  describeDc,
  describeDiceAmount,
  describeOngoingPredicate,
  describeRandomTableOutcomeRange,
  describeRandomTableRoll,
  describeTransferEvent,
} from "./tracer-rule-labels.ts";
import type { IdGen } from "./tracer-rule-labels.ts";
import type { OngoingTriggerCtx, SpellCtx } from "./tracer-spell-context.ts";

import {
  traceCreatureTypeProtections,
  traceEffectAtom,
} from "./tracer-effect-atom.ts";

import {
  traceEffectAtomScaling,
  traceUsageLimit,
} from "./tracer-effect-scaling.ts";

import { tracePhase } from "./tracer-activation.ts";

import {
  describeOngoingActionCost,
  traceAttachment,
} from "./tracer-attachments.ts";

import {
  traceDiceAmountScaling,
  traceTargetCountScaling,
} from "./tracer-scaling.ts";

const authoredConditionalMechanicByKind = Match.discriminator("kind");
const ongoingOperationEffectByKind = Match.discriminator("kind");

function saveGateVisibilityLabel(
  visibility: "caster_can_see" | undefined,
): string {
  return visibility === "caster_can_see" ? "\ntarget: caster can see" : "";
}

function saveGateTargetLabel(
  target: { readonly distanceFeet: number } | undefined,
): string {
  return target === undefined
    ? ""
    : `\ntarget: one enemy within ${target.distanceFeet} ft of spatial manifestation`;
}

function authoredConditionalMechanicTraceNode(
  mechanic: AuthoredConditionalMechanic,
): Pick<TraceNode, "category" | "label"> {
  return Match.value(mechanic).pipe(
    authoredConditionalMechanicByKind(
      "phantasm_damage",
      (mechanic) =>
        ({
          category: "effect",
          label:
            `${mechanic.source}\n${mechanic.choice}\n${mechanic.timing}\n` +
            `${mechanic.eligibility.kind} (${mechanic.eligibility.feet} ft)\n` +
            `${describeDiceAmount(mechanic.amount)} ${mechanic.damageType} damage\n` +
            `perceived as: ${mechanic.perceivedAs}\n(non-executable)`,
        }) satisfies Pick<TraceNode, "category" | "label">,
    ),
    authoredConditionalMechanicByKind(
      "camouflaged_area_recognition",
      (mechanic) =>
        ({
          category: "resolution",
          label:
            `camouflage: ${mechanic.camouflage}\n` +
            `eligible: ${mechanic.eligibility.kind}\n` +
            `${mechanic.attempt.action} action\n` +
            `${describeAbilityCheck(mechanic.attempt.check.ability, undefined)} ` +
            `(${mechanic.attempt.check.skillOptions.join(" or ")}) vs ` +
            `${describeDc(mechanic.attempt.check.dc)}\n` +
            `on success: ${mechanic.attempt.check.onSuccess.kind}\n` +
            `${mechanic.attempt.check.onSuccess.timing}\n(table-owned)`,
        }) satisfies Pick<TraceNode, "category" | "label">,
    ),
    Match.exhaustive,
  );
}

export function traceOngoingEffect(
  m: OngoingEffectMechanics,
  ctx: SpellCtx,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): void {
  const attId = traceAttachment(m.attachment, ctx.range, nodes, ids);
  edges.push({ from: ctx.procId, to: attId, relation: "attaches_to" });

  traceTargetCountScaling(m.attachment, attId, ctx.slotId, nodes, edges, ids);
  traceMarkAttachmentEffects(
    m.attachment,
    ctx.procId,
    attId,
    nodes,
    edges,
    ids,
  );

  if (m.initialPhase !== undefined) {
    tracePhase(m.initialPhase, 0, ctx, nodes, edges, ids);
  }

  for (const op of m.operations) {
    traceOngoingOperation(
      op,
      ctx.procId,
      attId,
      ctx.slotId,
      ctx.range,
      nodes,
      edges,
      ids,
    );
  }

  for (const mechanic of m.authoredConditionalMechanics ?? []) {
    const mechanicId = ids("authored");
    const tracedMechanic = authoredConditionalMechanicTraceNode(mechanic);
    nodes.push({
      id: mechanicId,
      category: tracedMechanic.category,
      atomKind: "authored_conditional_mechanic",
      label: `authored_conditional_mechanic\n${tracedMechanic.label}`,
    });
    edges.push({ from: ctx.procId, to: mechanicId, relation: "documents" });
  }
}

const ongoingSpecialFunctionByKind = Match.discriminator("kind");

export function traceOngoingSpecialFunction(
  specialFunction: OngoingSpecialFunction,
  creatureTypeWardId: TraceNodeId,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): void {
  const functionId = ids("proc");
  nodes.push({
    id: functionId,
    category: "procedure",
    atomKind: specialFunction.kind,
    label: `${specialFunction.kind}\n${specialFunction.action} action`,
  });
  edges.push({ from: creatureTypeWardId, to: functionId, relation: "offers" });

  Match.value(specialFunction).pipe(
    ongoingSpecialFunctionByKind(
      "end_source_scoped_relevant_effects",
      (specialFunction) => {
        const targetId = ids("att");
        nodes.push({
          id: targetId,
          category: "attachment",
          atomKind: specialFunction.target.kind,
          label: specialFunction.target.kind,
        });
        edges.push({ from: functionId, to: targetId, relation: "attaches_to" });

        const resultId = ids("eff");
        nodes.push({
          id: resultId,
          category: "effect",
          atomKind: "end_source_scoped_relevant_effects_result",
          label:
            `end_source_scoped_relevant_effects_result\nconditions: ${specialFunction.conditions.join("/")}\n` +
            `possession: ${specialFunction.possession}`,
        });
        edges.push({ from: functionId, to: resultId, relation: "grants" });
        traceSpecialFunctionSpellEnding(functionId, nodes, edges, ids);
      },
    ),
    ongoingSpecialFunctionByKind(
      "dismiss_creature_to_home_plane",
      (specialFunction) => {
        const targetId = ids("att");
        nodes.push({
          id: targetId,
          category: "attachment",
          atomKind: specialFunction.target.kind,
          label: `${specialFunction.target.kind}\nwithin ${specialFunction.target.feet} ft`,
        });
        edges.push({ from: functionId, to: targetId, relation: "attaches_to" });

        const saveId = ids("res");
        nodes.push({
          id: saveId,
          category: "resolution",
          atomKind: "saving_throw",
          label: `saving_throw\n${specialFunction.save.ability}\n${describeDc(specialFunction.save.dc)}`,
        });
        edges.push({ from: functionId, to: saveId, relation: "resolves_via" });

        const resultId = ids("eff");
        const overrides =
          specialFunction.save.onFailure.creatureTypeDestinationOverrides
            .map(
              ({ creatureType, destination }) =>
                `${creatureType}->${destination}`,
            )
            .join(", ");
        nodes.push({
          id: resultId,
          category: "effect",
          atomKind: specialFunction.save.onFailure.kind,
          label: `${specialFunction.save.onFailure.kind}\noverrides: ${overrides}`,
        });
        edges.push({ from: saveId, to: resultId, relation: "on_failure" });
        traceSpecialFunctionSpellEnding(functionId, nodes, edges, ids);
      },
    ),
    Match.exhaustive,
  );
}

function traceSpecialFunctionSpellEnding(
  functionId: TraceNodeId,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): void {
  const endingId = ids("end");
  nodes.push({
    id: endingId,
    category: "lifecycle",
    atomKind: "end_current_spell",
    label: "end_current_spell\nafter special function use",
  });
  edges.push({ from: functionId, to: endingId, relation: "ends" });
}

export function traceMarkAttachmentEffects(
  a: Attachment,
  procId: TraceNodeId,
  attId: TraceNodeId,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): void {
  const mark = markAttachmentValue(a);
  if (mark === null) return;
  const markId = ids("mk");
  nodes.push({
    id: markId,
    category: "effect",
    atomKind: "mark_target",
    label: "mark_target",
  });
  edges.push({ from: procId, to: markId, relation: "grants" });
  edges.push({ from: markId, to: attId, relation: "attaches_to" });

  if (mark.transfer !== undefined) {
    const transferId = traceMarkTransfer(
      mark.transfer,
      procId,
      nodes,
      edges,
      ids,
    );
    edges.push({ from: transferId, to: attId, relation: "transfers_to" });
  }
}

function markAttachmentValue(
  attachment: Attachment,
): Extract<Attachment, { readonly kind: "mark" }> | null {
  if (attachment.kind === "mark") return attachment;
  return attachment.kind === "hole" && attachment.value.kind === "mark"
    ? attachment.value
    : null;
}

export function traceMarkTransfer(
  t: MarkTransfer,
  procId: TraceNodeId,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): TraceNodeId {
  // Bonus-action cost → bonus_action_quota resource consumed by the
  // caster when invoking the transfer.
  const quotaId = ids("q");
  nodes.push({
    id: quotaId,
    category: "resource",
    atomKind: "bonus_action_quota",
    label: "bonus_action_quota\n(transfer mark)",
  });
  const transferId = ids("xfer");
  nodes.push({
    id: transferId,
    category: "effect",
    atomKind: "transfer_mark",
    label: `transfer_mark\non: ${describeTransferEvent(t)}`,
  });
  edges.push({ from: procId, to: transferId, relation: "grants" });
  edges.push({ from: transferId, to: quotaId, relation: "consumes" });
  return transferId;
}

export function traceOngoingOperation(
  op: OngoingEffectMechanicsOperation,
  procId: TraceNodeId,
  attId: TraceNodeId,
  slotId: TraceNodeId | null,
  range: Range,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): void {
  // §A15 unified grammar: trigger → (optional predicate) → effect.
  // Attack-hit riders open an on_hit_window between procedure and
  // effect; other triggers emit a window node matching the cadence
  // so the trace reads as "procedure opens window, window grants
  // effect, effect attaches to the attachment".
  const triggerCtx = traceOngoingTrigger(op.trigger, procId, nodes, edges, ids);
  // The host for the effect is either the procedure (passive) or a
  // window atom emitted for the trigger.
  const hostId = triggerCtx.hostId;
  const hostRelation = triggerCtx.hostRelation;
  traceUsageLimit(op.usageLimit, hostId, "limits", nodes, edges, ids);
  const effectHostId =
    op.predicate === undefined
      ? hostId
      : traceOngoingPredicateGate(op.predicate, hostId, nodes, edges, ids);
  const effectHostRelation =
    op.predicate === undefined ? hostRelation : "grants";
  if (op.targetLimit !== undefined) {
    const limitId = ids("limit");
    const targetTypes = op.targetLimit.targetTypes.join("/");
    const distinct = op.targetLimit.distinct === true ? " distinct" : "";
    nodes.push({
      id: limitId,
      category: "resolution",
      atomKind: "target_limit",
      label: `target_limit\n${op.targetLimit.count}${distinct} ${targetTypes}`,
    });
    edges.push({ from: hostId, to: limitId, relation: "limits" });
  }
  traceOngoingOpEffect(
    op.effect,
    effectHostId,
    effectHostRelation,
    attId,
    slotId,
    range,
    nodes,
    edges,
    ids,
  );
}

function ongoingActionWindowAtomKind(
  cost: OngoingActionCost,
): "action_window" | "bonus_action_window" {
  return cost.kind === "bonus_action" ? "bonus_action_window" : "action_window";
}

export function traceOngoingPredicateGate(
  predicate: import("../surface/types.ts").OngoingPredicate,
  hostId: TraceNodeId,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): TraceNodeId {
  const id = ids("pred");
  nodes.push({
    id,
    category: "resolution",
    atomKind: "ongoing_predicate",
    label: `ongoing_predicate\n${describeOngoingPredicate(predicate)}`,
  });
  edges.push({ from: hostId, to: id, relation: "gates" });
  return id;
}

type SpatialManifestationTrigger = Extract<
  Parameters<typeof traceOngoingTrigger>[0],
  {
    readonly kind:
      | "on_spatial_manifestation_moves_within_distance_of_creature"
      | "on_creature_enters_distance_of_spatial_manifestation"
      | "on_creature_starts_turn_within_distance_of_spatial_manifestation"
      | "on_creature_ends_turn_within_distance_of_spatial_manifestation";
  }
>;

function describeTriggeringCreature(
  trigger: SpatialManifestationTrigger,
): string {
  const creature =
    "creatureDispositionFilter" in trigger ? "enemy" : "creature";
  return "requiresVisibleCreature" in trigger &&
    trigger.requiresVisibleCreature === true
    ? `visible ${creature}`
    : creature;
}

function describeSpatialManifestationTrigger(
  trigger: SpatialManifestationTrigger,
): string {
  const creature = describeTriggeringCreature(trigger);
  const within = `within ${trigger.distanceFeet} ft of`;
  switch (trigger.kind) {
    case "on_spatial_manifestation_moves_within_distance_of_creature":
      return `spatial manifestation moves ${within} ${creature}`;
    case "on_creature_enters_distance_of_spatial_manifestation":
      return `${creature} enters ${within} spatial manifestation`;
    case "on_creature_starts_turn_within_distance_of_spatial_manifestation":
      return `${creature} starts turn ${within} spatial manifestation`;
    case "on_creature_ends_turn_within_distance_of_spatial_manifestation":
      return `${creature} ends turn ${within} spatial manifestation`;
  }
}

function describeAreaProximity(
  trigger: Extract<
    Parameters<typeof traceOngoingTrigger>[0],
    { readonly kind: "on_creature_ends_turn_within_distance_of_area" }
  >,
): string {
  const within = `within ${trigger.distanceFeet} ft of`;
  return trigger.side === undefined
    ? `${within} area`
    : `in area or ${within} the side chosen at casting`;
}

const POST_ACTION_WINDOW_CAUSES = {
  on_creature_exits_area: "creature exits area",
  on_object_section_destroyed: "object section destroyed",
  on_physical_interaction: "physical interaction with attachment",
} as const;

type PostActionTrigger = Extract<
  import("../surface/types.ts").OngoingTrigger,
  { readonly kind: keyof typeof POST_ACTION_WINDOW_CAUSES }
>;

const opensPlainPostActionWindow = (
  trigger: import("../surface/types.ts").OngoingTrigger,
): trigger is PostActionTrigger =>
  Object.hasOwn(POST_ACTION_WINDOW_CAUSES, trigger.kind);

export function traceOngoingTrigger(
  trigger: import("../surface/types.ts").OngoingTrigger,
  procId: TraceNodeId,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): OngoingTriggerCtx {
  if (opensPlainPostActionWindow(trigger)) {
    const winId = ids("win");
    nodes.push({
      id: winId,
      category: "window",
      atomKind: "post_action_window",
      label: `post_action_window\n(${POST_ACTION_WINDOW_CAUSES[trigger.kind]})`,
    });
    edges.push({ from: procId, to: winId, relation: "opens_window" });
    return { hostId: winId, hostRelation: "grants" };
  }
  switch (trigger.kind) {
    case "passive":
      // No event window — the effect is granted directly by the
      // procedure.
      return { hostId: procId, hostRelation: "grants" };
    case "on_effect_starts": {
      const winId = ids("win");
      nodes.push({
        id: winId,
        category: "window",
        atomKind: "effect_start_window",
        label: "effect_start_window",
      });
      edges.push({ from: procId, to: winId, relation: "opens_window" });
      return { hostId: winId, hostRelation: "grants" };
    }
    case "attack_outcome": {
      const winId = ids("win");
      nodes.push({
        id: winId,
        category: "window",
        atomKind: "on_hit_window",
        label: `on_hit_window\n${describeAttackOutcomeTrigger(trigger)}`,
      });
      edges.push({ from: procId, to: winId, relation: "opens_window" });
      return { hostId: winId, hostRelation: "grants" };
    }
    case "on_caster_deals_damage_to_attachment": {
      const winId = ids("win");
      nodes.push({
        id: winId,
        category: "window",
        atomKind: "damage_window",
        label: `damage_window\n(caster damages attachment)\nsource: ${trigger.damageSource.join(" or ")}`,
      });
      edges.push({ from: procId, to: winId, relation: "opens_window" });
      return { hostId: winId, hostRelation: "grants" };
    }
    case "on_attached_hit_by_attack_roll": {
      const winId = ids("win");
      const attack =
        trigger.attackKind === undefined
          ? ""
          : `\nattack: ${trigger.attackKind}`;
      const range =
        trigger.attackerWithinFeet === undefined
          ? ""
          : `\nattacker within ${trigger.attackerWithinFeet} ft`;
      const attackerTypes =
        trigger.attackerTypeFilter === undefined
          ? ""
          : `\nattacker type: ${trigger.attackerTypeFilter.join("/")}`;
      nodes.push({
        id: winId,
        category: "window",
        atomKind: "on_hit_window",
        label: `on_hit_window\n(attached hit by attack roll)${attack}${range}${attackerTypes}`,
      });
      edges.push({ from: procId, to: winId, relation: "opens_window" });
      return { hostId: winId, hostRelation: "grants" };
    }
    case "on_attached_turn_start": {
      const winId = ids("win");
      nodes.push({
        id: winId,
        category: "window",
        atomKind: "turn_start_window",
        label: "turn_start_window\n(attached creature)",
      });
      edges.push({ from: procId, to: winId, relation: "opens_window" });
      return { hostId: winId, hostRelation: "grants" };
    }
    case "on_attached_turn_end": {
      const winId = ids("win");
      nodes.push({
        id: winId,
        category: "window",
        atomKind: "turn_end_window",
        label: "turn_end_window\n(attached creature)",
      });
      edges.push({ from: procId, to: winId, relation: "opens_window" });
      return { hostId: winId, hostRelation: "grants" };
    }
    case "on_caster_turn_start": {
      const winId = ids("win");
      const turn =
        trigger.turnWindow === undefined
          ? ""
          : `\n${describeOngoingTurnWindow(trigger.turnWindow)}`;
      nodes.push({
        id: winId,
        category: "window",
        atomKind: "turn_start_window",
        label: `turn_start_window\n(caster)${turn}`,
      });
      edges.push({ from: procId, to: winId, relation: "opens_window" });
      return { hostId: winId, hostRelation: "grants" };
    }
    case "on_caster_turn_end": {
      const winId = ids("win");
      nodes.push({
        id: winId,
        category: "window",
        atomKind: "turn_end_window",
        label: "turn_end_window\n(caster)",
      });
      edges.push({ from: procId, to: winId, relation: "opens_window" });
      return { hostId: winId, hostRelation: "grants" };
    }
    case "on_attached_damaged": {
      const winId = ids("win");
      nodes.push({
        id: winId,
        category: "window",
        atomKind: "post_action_window",
        label: "post_action_window\n(attached takes damage)",
      });
      edges.push({ from: procId, to: winId, relation: "opens_window" });
      return { hostId: winId, hostRelation: "grants" };
    }
    case "on_attached_targeted": {
      const winId = ids("win");
      nodes.push({
        id: winId,
        category: "window",
        atomKind: "targeting_window",
        label: `targeting_window\nattached targeted by ${trigger.targeting.join(" or ")}\nexcludes: ${trigger.excludes}`,
      });
      edges.push({ from: procId, to: winId, relation: "opens_window" });
      return { hostId: winId, hostRelation: "grants" };
    }
    case "on_creature_moves": {
      const winId = ids("win");
      const label =
        trigger.perFeet !== undefined
          ? `post_action_window\n(creature moves per ${trigger.perFeet} ft)`
          : "post_action_window\n(creature moves)";
      nodes.push({
        id: winId,
        category: "window",
        atomKind: "post_action_window",
        label,
      });
      edges.push({ from: procId, to: winId, relation: "opens_window" });
      return { hostId: winId, hostRelation: "grants" };
    }
    case "on_creature_enters_area": {
      const winId = ids("win");
      nodes.push({
        id: winId,
        category: "window",
        atomKind: "post_action_window",
        label: "post_action_window\n(creature enters area)",
      });
      edges.push({ from: procId, to: winId, relation: "opens_window" });
      return { hostId: winId, hostRelation: "grants" };
    }
    case "on_creature_starts_turn_in_area": {
      const winId = ids("win");
      nodes.push({
        id: winId,
        category: "window",
        atomKind: "turn_start_window",
        label: "turn_start_window\n(creature in area)",
      });
      edges.push({ from: procId, to: winId, relation: "opens_window" });
      return { hostId: winId, hostRelation: "grants" };
    }
    case "on_creature_moves_through_area": {
      const winId = ids("win");
      nodes.push({
        id: winId,
        category: "window",
        atomKind: "post_action_window",
        label: "post_action_window\n(creature moves through area)",
      });
      edges.push({ from: procId, to: winId, relation: "opens_window" });
      return { hostId: winId, hostRelation: "grants" };
    }
    case "on_creature_moves_within_area": {
      const winId = ids("win");
      nodes.push({
        id: winId,
        category: "window",
        atomKind: "post_action_window",
        label: `post_action_window\n(creature moves within ${trigger.distanceFeet} ft of area)`,
      });
      edges.push({ from: procId, to: winId, relation: "opens_window" });
      return { hostId: winId, hostRelation: "grants" };
    }
    case "on_creature_starts_turn_within_area": {
      const winId = ids("win");
      nodes.push({
        id: winId,
        category: "window",
        atomKind: "turn_start_window",
        label: `turn_start_window\n(creature within ${trigger.distanceFeet} ft of area)`,
      });
      edges.push({ from: procId, to: winId, relation: "opens_window" });
      return { hostId: winId, hostRelation: "grants" };
    }
    case "on_creature_attempts_magical_escape": {
      const winId = ids("win");
      nodes.push({
        id: winId,
        category: "window",
        atomKind: "escape_attempt_window",
        label: `escape_attempt_window\n${trigger.methods.join(", ")}`,
      });
      edges.push({ from: procId, to: winId, relation: "opens_window" });
      return { hostId: winId, hostRelation: "grants" };
    }
    case "on_area_moves_into_creature_space": {
      const winId = ids("win");
      const size =
        trigger.maxCreatureSize === undefined
          ? ""
          : `\nmax size: ${trigger.maxCreatureSize}`;
      nodes.push({
        id: winId,
        category: "window",
        atomKind: "post_action_window",
        label: `post_action_window\n(area moves into creature space)${size}`,
      });
      edges.push({ from: procId, to: winId, relation: "opens_window" });
      return { hostId: winId, hostRelation: "grants" };
    }
    case "on_spatial_manifestation_moves_within_distance_of_creature":
    case "on_creature_enters_distance_of_spatial_manifestation":
    case "on_creature_starts_turn_within_distance_of_spatial_manifestation":
    case "on_creature_ends_turn_within_distance_of_spatial_manifestation": {
      const winId = ids("win");
      nodes.push({
        id: winId,
        category: "window",
        atomKind: "post_action_window",
        label: `post_action_window\n(${describeSpatialManifestationTrigger(trigger)})`,
      });
      edges.push({ from: procId, to: winId, relation: "opens_window" });
      return { hostId: winId, hostRelation: "grants" };
    }
    case "on_caster_moves_on_turn": {
      const winId = ids("win");
      nodes.push({
        id: winId,
        category: "window",
        atomKind: "movement_window",
        label: "movement_window\n(caster moves on own turn)",
      });
      edges.push({ from: procId, to: winId, relation: "opens_window" });
      return { hostId: winId, hostRelation: "grants" };
    }
    case "on_caster_spends_action": {
      const winId = ids("win");
      const atomKind = ongoingActionWindowAtomKind(trigger.cost);
      const laterSuffix =
        trigger.laterTurnsOnly === true ? ", later turns only" : "";
      nodes.push({
        id: winId,
        category: "window",
        atomKind,
        label: `${atomKind}\n(caster spends ${describeOngoingActionCost(trigger.cost)}${laterSuffix})`,
      });
      edges.push({ from: procId, to: winId, relation: "opens_window" });
      return { hostId: winId, hostRelation: "grants" };
    }
    case "on_attached_spends_action": {
      const winId = ids("win");
      const atomKind = ongoingActionWindowAtomKind(trigger.cost);
      nodes.push({
        id: winId,
        category: "window",
        atomKind,
        label: `${atomKind}\n(attached creature spends ${describeOngoingActionCost(trigger.cost)})`,
      });
      edges.push({ from: procId, to: winId, relation: "opens_window" });
      return { hostId: winId, hostRelation: "grants" };
    }
    case "on_affected_creature_spends_action": {
      const winId = ids("win");
      const atomKind = ongoingActionWindowAtomKind(trigger.cost);
      nodes.push({
        id: winId,
        category: "window",
        atomKind,
        label: `${atomKind}\n(affected creature spends ${describeOngoingActionCost(trigger.cost)})`,
      });
      edges.push({ from: procId, to: winId, relation: "opens_window" });
      return { hostId: winId, hostRelation: "grants" };
    }
    case "on_creature_studies": {
      const winId = ids("win");
      nodes.push({
        id: winId,
        category: "window",
        atomKind: "action_window",
        label: "action_window\n(creature Study action on attachment)",
      });
      edges.push({ from: procId, to: winId, relation: "opens_window" });
      return { hostId: winId, hostRelation: "grants" };
    }
    case "on_creature_ends_turn_in_area": {
      const winId = ids("win");
      nodes.push({
        id: winId,
        category: "window",
        atomKind: "post_action_window",
        label: "post_action_window\n(creature ends turn in area)",
      });
      edges.push({ from: procId, to: winId, relation: "opens_window" });
      return { hostId: winId, hostRelation: "grants" };
    }
    case "on_creature_ends_turn_within_distance_of_area": {
      const winId = ids("win");
      nodes.push({
        id: winId,
        category: "window",
        atomKind: "post_action_window",
        label: `post_action_window\n(creature ends turn ${describeAreaProximity(trigger)})`,
      });
      edges.push({ from: procId, to: winId, relation: "opens_window" });
      return { hostId: winId, hostRelation: "grants" };
    }
    case "on_structure_collapses": {
      const winId = ids("win");
      nodes.push({
        id: winId,
        category: "window",
        atomKind: "post_action_window",
        label: `post_action_window\n(structure collapses, affected within ${trigger.affectedWithin})`,
      });
      edges.push({ from: procId, to: winId, relation: "opens_window" });
      return { hostId: winId, hostRelation: "grants" };
    }
  }
  /* v8 ignore start -- @preserve -- OngoingTrigger is a decoded tagged union exhausted above */
  {
    const _: never = trigger;
    throw new Error(`unhandled ongoing trigger: ${String(_)}`);
  }
  /* v8 ignore stop -- @preserve */
}

export function describeOngoingTurnWindow(
  turnWindow: NonNullable<
    Extract<
      import("../surface/types.ts").OngoingTrigger,
      { readonly kind: "on_caster_turn_start" }
    >["turnWindow"]
  >,
): string {
  switch (turnWindow.kind) {
    case "effect_turn":
      return `effect turn ${turnWindow.turn}`;
    case "effect_turn_range":
      return `effect turns ${turnWindow.from}-${turnWindow.to}`;
  }
  /* v8 ignore start -- @preserve -- the decoded ongoing turn-window union is exhausted above */
  {
    const _: never = turnWindow;
    throw new Error(`unhandled ongoing turn window: ${String(_)}`);
  }
  /* v8 ignore stop -- @preserve */
}

export function traceOngoingOpEffect(
  eff: OngoingEffectMechanicsOperation["effect"],
  hostId: TraceNodeId,
  hostRelation: "grants" | "opens_window",
  attId: TraceNodeId,
  slotId: TraceNodeId | null,
  range: Range,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): void {
  return Match.value(eff).pipe(
    ongoingOperationEffectByKind("creature_type_ward", (eff) => {
      const wardId = traceCreatureTypeProtections(eff, nodes, ids, edges);
      edges.push({ from: hostId, to: wardId, relation: hostRelation });
      edges.push({ from: wardId, to: attId, relation: "attaches_to" });
      for (const specialFunction of eff.specialFunctions) {
        traceOngoingSpecialFunction(specialFunction, wardId, nodes, edges, ids);
      }
    }),
    ongoingOperationEffectByKind("modify_ac_set_floor", (eff) => {
      const id = ids("op");
      nodes.push({
        id,
        category: "effect",
        atomKind: "modify_ac",
        label: `modify_ac\nfloor: max(AC, ${eff.const})`,
      });
      edges.push({ from: hostId, to: id, relation: hostRelation });
      edges.push({ from: id, to: attId, relation: "attaches_to" });
    }),
    ongoingOperationEffectByKind("random_table", (eff) => {
      const resId = ids("res");
      nodes.push({
        id: resId,
        category: "resolution",
        atomKind: "random_table",
        label: `random_table\nroll: ${describeRandomTableRoll(eff.roll)}`,
      });
      edges.push({ from: hostId, to: resId, relation: hostRelation });
      edges.push({ from: resId, to: attId, relation: "attaches_to" });

      for (const outcome of eff.outcomes) {
        const branchId = ids("tbl");
        nodes.push({
          id: branchId,
          category: "resolution",
          atomKind: "table_result",
          label:
            `table_result\n${describeRandomTableOutcomeRange(outcome)}` +
            `\n${outcome.label}`,
        });
        edges.push({ from: resId, to: branchId, relation: "branches_on_roll" });

        for (const effect of outcome.effects ?? []) {
          traceOngoingOpEffect(
            effect,
            branchId,
            "grants",
            attId,
            slotId,
            range,
            nodes,
            edges,
            ids,
          );
        }
      }
    }),
    ongoingOperationEffectByKind("save_gate", (eff) => {
      // §A9 — damage-triggered or turn-start save inside an ongoing
      // effect. Reuses the activation save_gate atom.
      const saveAttachmentId =
        eff.attachment === undefined
          ? attId
          : traceAttachment(eff.attachment, range, nodes, ids);
      const sgId = ids("sg");
      const visibility = saveGateVisibilityLabel(eff.targetVisibility);
      const application =
        eff.saveApplication?.kind === "caster_may_force_target_save"
          ? "\napplication: caster may force target save"
          : "";
      nodes.push({
        id: sgId,
        category: "resolution",
        atomKind: "save_gate",
        label: `save_gate\n${eff.ability.toUpperCase()} vs ${describeDc(eff.dc)}${application}${visibility}${saveGateTargetLabel(eff.target)}`,
      });
      edges.push({ from: hostId, to: sgId, relation: hostRelation });
      edges.push({ from: sgId, to: saveAttachmentId, relation: "attaches_to" });
      const failId = traceEffectAtom(eff.onFail, nodes, ids, edges);
      if (failId !== null) {
        edges.push({ from: sgId, to: failId, relation: "branches_on_save" });
        traceEffectAtomScaling(eff.onFail, failId, slotId, nodes, edges, ids);
      }
      if (
        eff.onSuccess.kind !== "none" &&
        eff.onSuccess.kind !== "half_damage"
      ) {
        const sucId = traceEffectAtom(eff.onSuccess, nodes, ids, edges);
        if (sucId !== null) {
          edges.push({ from: sgId, to: sucId, relation: "branches_on_save" });
          traceEffectAtomScaling(
            eff.onSuccess,
            sucId,
            slotId,
            nodes,
            edges,
            ids,
          );
        }
      }
    }),
    ongoingOperationEffectByKind("attack_roll", (eff) => {
      const arId = ids("ar");
      nodes.push({
        id: arId,
        category: "resolution",
        atomKind: "attack_roll",
        label: `attack_roll\n${eff.attackKind}`,
      });
      edges.push({ from: hostId, to: arId, relation: hostRelation });
      edges.push({ from: arId, to: attId, relation: "attaches_to" });
      if (eff.attachment !== undefined) {
        const targetId = traceAttachment(eff.attachment, range, nodes, ids);
        edges.push({ from: arId, to: targetId, relation: "targets" });
        traceTargetCountScaling(
          eff.attachment,
          targetId,
          slotId,
          nodes,
          edges,
          ids,
        );
      }
      for (const hit of eff.onHit) {
        const hitId = traceEffectAtom(hit, nodes, ids, edges);
        if (hitId !== null) {
          edges.push({ from: arId, to: hitId, relation: "branches_on_hit" });
          traceEffectAtomScaling(hit, hitId, slotId, nodes, edges, ids);
        }
      }
      for (const miss of eff.onMiss) {
        const missId = traceEffectAtom(miss, nodes, ids, edges);
        if (missId !== null) {
          edges.push({ from: arId, to: missId, relation: "branches_on_miss" });
          traceEffectAtomScaling(miss, missId, slotId, nodes, edges, ids);
        }
      }
    }),
    ongoingOperationEffectByKind("composite_ongoing", (eff) => {
      const id = ids("op");
      nodes.push({
        id,
        category: "effect",
        atomKind: "composite_ongoing",
        label: `composite_ongoing\n(${eff.effects.length} effects)`,
      });
      edges.push({ from: hostId, to: id, relation: hostRelation });
      edges.push({ from: id, to: attId, relation: "attaches_to" });
      for (const child of eff.effects) {
        traceOngoingOpEffect(
          child,
          id,
          "grants",
          attId,
          slotId,
          range,
          nodes,
          edges,
          ids,
        );
      }
    }),
    ongoingOperationEffectByKind("ability_check_gate", (eff) => {
      const acgId = ids("acg");
      nodes.push({
        id: acgId,
        category: "resolution",
        atomKind: "ability_check_gate",
        label: `ability_check_gate\n${describeAbilityCheck(eff.ability, eff.skill)} vs ${describeDc(eff.dc)}`,
      });
      edges.push({ from: hostId, to: acgId, relation: hostRelation });
      edges.push({ from: acgId, to: attId, relation: "attaches_to" });
      const passId = traceEffectAtom(eff.onPass, nodes, ids, edges);
      if (passId !== null) {
        edges.push({ from: acgId, to: passId, relation: "branches_on_pass" });
      }
      if (eff.onFail !== undefined) {
        const failId = traceEffectAtom(eff.onFail, nodes, ids, edges);
        if (failId !== null) {
          edges.push({
            from: acgId,
            to: failId,
            relation: "branches_on_fail",
          });
        }
      }
    }),
    ongoingOperationEffectByKind("choose_effect_mode", (eff) => {
      const id = ids("choice");
      nodes.push({
        id,
        category: "resolution",
        atomKind: "choose_effect_mode",
        label: `choose_effect_mode\n${eff.label}`,
      });
      edges.push({ from: hostId, to: id, relation: hostRelation });
      edges.push({ from: id, to: attId, relation: "attaches_to" });
      for (const option of eff.options) {
        const optionId = ids("opt");
        nodes.push({
          id: optionId,
          category: "resolution",
          atomKind: "effect_mode_option",
          label: `mode: ${option.displayName}`,
        });
        edges.push({ from: id, to: optionId, relation: "offers" });
        for (const effect of option.effects) {
          traceOngoingOpEffect(
            effect,
            optionId,
            "grants",
            attId,
            slotId,
            range,
            nodes,
            edges,
            ids,
          );
        }
      }
    }),
    Match.when(Match.any, (eff) => {
      // All other ongoing effects are EffectAtoms — delegate.
      const effectAtom: EffectAtom = eff;
      const effId = traceEffectAtom(effectAtom, nodes, ids, edges);
      if (effId === null) return;
      edges.push({ from: hostId, to: effId, relation: hostRelation });
      edges.push({ from: effId, to: attId, relation: "attaches_to" });
      if (
        effectAtom.kind === "damage" ||
        effectAtom.kind === "heal_hp" ||
        effectAtom.kind === "grant_temp_hp"
      ) {
        traceDiceAmountScaling(
          effectAtom.amount,
          effId,
          slotId,
          nodes,
          edges,
          ids,
        );
      } else if (effectAtom.kind === "modify_max_hp") {
        traceDiceAmountScaling(
          effectAtom.delta,
          effId,
          slotId,
          nodes,
          edges,
          ids,
        );
      }
    }),
    Match.exhaustive,
  );
}
