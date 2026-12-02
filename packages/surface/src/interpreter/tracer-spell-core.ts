import type {
  CastingTime,
  Components,
  ModalActivationMechanics,
  ModalOngoingEffectMechanics,
  SpellLevel,
  SpellMechanics,
  SpellRecord,
} from "../surface/types.ts";
import { Match } from "effect";
import type {
  TraceDraft,
  TraceEdge,
  TraceNode,
  TraceNodeId,
} from "./tracer-model.ts";
import {
  describeBonusActionTrigger,
  procedureForFamily,
  procedurePrefix,
} from "./tracer-rule-labels.ts";
import type { IdGen } from "./tracer-rule-labels.ts";
import { traceRoot } from "./tracer-root.ts";

import { traceDuration } from "./tracer-duration.ts";
import type { SpellCtx } from "./tracer-spell-context.ts";
import { traceAttachment } from "./tracer-attachments.ts";

import { traceOngoingEffect } from "./tracer-spell-ongoing.ts";

import {
  traceGlyphWarding,
  traceMagicCircleWard,
  traceStoneMerge,
  traceAnchoredTrigger,
  traceTriggeredReaction,
} from "./tracer-spell-reactions-anchors.ts";

import {
  traceReanimatedCreature,
  traceTemplatedMultiSpawn,
} from "./tracer-spell-spawned-creatures.ts";

import { traceSpawnedCreature } from "./tracer-creature-actions.ts";

import { traceActivation, traceEffectModeChoice } from "./tracer-activation.ts";

import { traceEffectAtom } from "./tracer-effect-atom.ts";

import { traceEffectAtomScaling } from "./tracer-effect-scaling.ts";

import { traceTargetCountScaling } from "./tracer-scaling.ts";

const byFamily = Match.discriminator("family");

type ObjectRepairEffect = Extract<
  SpellMechanics,
  { readonly family: "object_repair" }
>["effect"];
type MinorMagicEffectMenu = Extract<
  SpellMechanics,
  { readonly family: "minor_magic_effect_menu" }
>["effects"];
type NamedSpellEffect =
  | ObjectRepairEffect
  | MinorMagicEffectMenu[keyof MinorMagicEffectMenu];

export function traceSpellUnit(spell: SpellRecord): TraceDraft {
  const { rootId, nodes, edges, ids } = traceRoot(
    "spell_root",
    `spell_root\n${spell.name}`,
  );

  const procedureId = traceSpellMechanics(spell.mechanics, nodes, edges, ids);
  edges.push({ from: rootId, to: procedureId, relation: "roots" });

  return {
    unitId: spell.id,
    unitName: spell.name,
    nodes,
    edges,
  };
}

export function traceSpellMechanics(
  m: SpellMechanics,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): TraceNodeId {
  // Procedure kind depends on family (v4 procedure atoms):
  //   - active casts → `activate`
  //   - triggered reactions → `respond`
  //   - anchored triggers → `store` (released later when the anchor fires)
  const procKind = procedureForFamily(m.family);
  const procId = ids(procedurePrefix(procKind));
  nodes.push({
    id: procId,
    category: "procedure",
    atomKind: procKind,
    label: procKind,
  });

  if (m.family !== "modal_activation") {
    const quotaId = traceCastingTimeQuota(m.castingTime, nodes, ids);
    edges.push({ from: procId, to: quotaId, relation: "consumes" });
  }

  const slotId =
    m.level === 0 ? null : createSpellSlotNode(m.level, nodes, ids);
  if (slotId !== null)
    edges.push({ from: procId, to: slotId, relation: "consumes" });

  traceDuration(m.duration, procId, nodes, edges, ids);
  traceMaterialComponents(m.components, procId, nodes, edges, ids);

  const ctx: SpellCtx = { procId, slotId, range: m.range };

  Match.value(m).pipe(
    byFamily("ongoing_effect", (mechanics) =>
      traceOngoingEffect(mechanics, ctx, nodes, edges, ids),
    ),
    byFamily("modal_ongoing_effect", (mechanics) =>
      traceModalOngoingEffect(mechanics, ctx, nodes, edges, ids),
    ),
    byFamily("activation", (mechanics) =>
      traceActivation(mechanics, ctx, nodes, edges, ids),
    ),
    byFamily("modal_activation", (mechanics) =>
      traceModalActivation(mechanics, ctx, nodes, edges, ids),
    ),
    byFamily("triggered_reaction", (mechanics) =>
      traceTriggeredReaction(mechanics, ctx, nodes, edges, ids),
    ),
    byFamily("passive_hit_intercept", (mechanics) =>
      tracePassiveHitIntercept(mechanics, ctx, nodes, edges, ids),
    ),
    byFamily("anchored_trigger", (mechanics) =>
      traceAnchoredTrigger(mechanics, ctx, nodes, edges, ids),
    ),
    byFamily("written_illusion", (mechanics) => {
      const effectId = ids("eff");
      nodes.push({
        id: effectId,
        category: "effect",
        atomKind: mechanics.family,
        label: [
          "Written illusion on suitable touched writing material",
          "Normal writing for the caster and creatures designated at casting",
          "Normal writing shows the caster's handwriting and intended meaning",
          "Creatures with Truesight can read the hidden message",
          "Other readers: unintelligible script or altered meaning and handwriting in a language the caster knows",
          "Dispel erases the original writing and the illusion",
        ].join("\n"),
      });
      edges.push({ from: procId, to: effectId, relation: "applies" });
    }),
    byFamily("magic_circle_ward", (mechanics) =>
      traceMagicCircleWard(mechanics, ctx, nodes, edges, ids),
    ),
    byFamily("stone_merge", (mechanics) =>
      traceStoneMerge(mechanics, ctx, nodes, edges, ids),
    ),
    byFamily("glyph_warding", (mechanics) =>
      traceGlyphWarding(mechanics, ctx, nodes, edges, ids),
    ),
    byFamily("spawned_creature", (mechanics) =>
      traceSpawnedCreature(mechanics, ctx, nodes, edges, ids),
    ),
    byFamily("reanimated_creature", (mechanics) =>
      traceReanimatedCreature(mechanics, ctx, nodes, edges, ids),
    ),
    byFamily("templated_multi_spawn", (mechanics) =>
      traceTemplatedMultiSpawn(mechanics, ctx, nodes, edges, ids),
    ),
    byFamily("object_repair", ({ effect }) =>
      traceNamedSpellEffects([effect], ctx, nodes, edges, ids),
    ),
    byFamily("minor_magic_effect_menu", ({ effects }) =>
      traceNamedSpellEffects(Object.values(effects), ctx, nodes, edges, ids),
    ),
    Match.exhaustive,
  );

  return procId;
}

function traceModalOngoingEffect(
  mechanics: ModalOngoingEffectMechanics,
  ctx: SpellCtx,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): void {
  const attachmentId = traceAttachment(
    mechanics.attachment,
    ctx.range,
    nodes,
    ids,
  );
  edges.push({
    from: ctx.procId,
    to: attachmentId,
    relation: "attaches_to",
  });
  traceEffectModeChoice(
    mechanics.mode,
    ctx.procId,
    attachmentId,
    ctx.slotId,
    nodes,
    edges,
    ids,
  );

  if (mechanics.concurrentEffectLimit !== undefined) {
    const limitId = ids("limit");
    nodes.push({
      id: limitId,
      category: "resource",
      atomKind: "concurrent_effect_limit",
      label: `concurrent_effect_limit\n${mechanics.concurrentEffectLimit.maximumActive} ${mechanics.concurrentEffectLimit.appliesTo.replaceAll("_", " ")}`,
    });
    edges.push({ from: ctx.procId, to: limitId, relation: "limited_by" });
  }
}

function traceNamedSpellEffects(
  effects: ReadonlyArray<NamedSpellEffect>,
  ctx: SpellCtx,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): void {
  for (const effect of effects) {
    const effectId = ids("utl");
    nodes.push({
      id: effectId,
      category: "effect",
      atomKind: effect.kind,
      label: effect.kind.replaceAll("_", " "),
    });
    edges.push({
      from: ctx.procId,
      to: effectId,
      relation: "produces",
    });
  }
}

function traceModalActivation(
  m: ModalActivationMechanics,
  ctx: SpellCtx,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): void {
  const choiceId = ids("mode");
  nodes.push({
    id: choiceId,
    category: "resolution",
    atomKind: "modal_activation_choice",
    label: `choose\n${m.mode.label}\n${m.mode.options
      .map((option) => option.displayName)
      .join(" | ")}`,
  });
  edges.push({ from: ctx.procId, to: choiceId, relation: "prompts" });

  for (const option of m.mode.options) {
    const modeId = ids("mode");
    nodes.push({
      id: modeId,
      category: "procedure",
      atomKind: "modal_activation_mode",
      label: `mode\n${option.displayName}`,
    });
    edges.push({ from: choiceId, to: modeId, relation: "branches_to" });

    const quotaId = traceCastingTimeQuota(option.castingTime, nodes, ids);
    edges.push({ from: modeId, to: quotaId, relation: "consumes" });

    const attachmentId = traceAttachment(
      option.attachment,
      ctx.range,
      nodes,
      ids,
    );
    edges.push({ from: modeId, to: attachmentId, relation: "attaches_to" });
    traceTargetCountScaling(
      option.attachment,
      attachmentId,
      ctx.slotId,
      nodes,
      edges,
      ids,
    );

    for (const effect of option.effects) {
      const effectId = traceEffectAtom(effect, nodes, ids, edges);
      if (effectId === null) continue;
      edges.push({ from: modeId, to: effectId, relation: "grants" });
      edges.push({ from: effectId, to: attachmentId, relation: "attaches_to" });
      traceEffectAtomScaling(effect, effectId, ctx.slotId, nodes, edges, ids);
    }
  }
}

function traceMaterialComponents(
  components: Components,
  procId: TraceNodeId,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): void {
  if (components.m === false || typeof components.m === "string") return;
  switch (components.m.kind) {
    case "paired_worn_items": {
      const id = ids("mat");
      nodes.push({
        id,
        category: "resolution",
        atomKind: "paired_worn_material_component",
        label:
          `paired_worn_material_component\n${components.m.material} ${components.m.itemKind}s` +
          `\n${components.m.minimumValueGpEach}+ GP each` +
          `\nworn by ${components.m.wornBy.join(" and ")}` +
          `\nrequired: ${components.m.requiredFor}`,
      });
      edges.push({ from: procId, to: id, relation: "requires" });
      return;
    }
    /* v8 ignore start -- @preserve -- paired material component is a decoded tagged union exhausted above */
    default: {
      const _exhaustive: never = components.m.kind;
      throw new Error(`unhandled material component: ${String(_exhaustive)}`);
    }
    /* v8 ignore stop -- @preserve */
  }
}

function tracePassiveHitIntercept(
  m: Extract<SpellMechanics, { readonly family: "passive_hit_intercept" }>,
  ctx: SpellCtx,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): void {
  const attachmentId = traceAttachment(m.attachment, m.range, nodes, ids);
  edges.push({ from: ctx.procId, to: attachmentId, relation: "attaches" });

  const effectId = ids("eff");
  nodes.push({
    id: effectId,
    category: "effect",
    atomKind: "passive_hit_intercept",
    label: `hit intercept\n${m.duplicatePool.count} duplicates\n${m.duplicatePool.dicePerRemainingDuplicate}d${m.duplicatePool.dieSize} per duplicate, ${m.duplicatePool.successAtLeast}+`,
  });
  edges.push({ from: attachmentId, to: effectId, relation: "applies" });
}

export function traceCastingTimeQuota(
  ct: CastingTime,
  nodes: TraceNode[],
  ids: IdGen,
): TraceNodeId {
  const id = ids("q");
  switch (ct.kind) {
    case "action":
      nodes.push({
        id,
        category: "resource",
        atomKind: "action_quota",
        label: `action_quota\n(Casting Time: Action${
          ct.ritual === true ? " or Ritual" : ""
        })`,
      });
      return id;
    case "bonus_action":
      const trigger =
        ct.trigger === undefined
          ? ""
          : `\ntrigger: ${describeBonusActionTrigger(ct.trigger)}`;
      nodes.push({
        id,
        category: "resource",
        atomKind: "bonus_action_quota",
        label: `bonus_action_quota\n(Casting Time: Bonus Action)${trigger}`,
      });
      return id;
    case "reaction":
      nodes.push({
        id,
        category: "resource",
        atomKind: "reaction_quota",
        label: "reaction_quota\n(Casting Time: Reaction)",
      });
      return id;
    case "minutes":
      // Long-cast spells (Alarm: 1 minute or Ritual). No 1-action-quota
      // cost — the caster is locked into the cast for `amount` minutes.
      nodes.push({
        id,
        category: "resource",
        atomKind: "action_quota",
        label: `action_quota\n(Casting Time: ${ct.amount} min${
          ct.ritual ? " / Ritual" : ""
        })`,
      });
      return id;
    case "hours":
      nodes.push({
        id,
        category: "resource",
        atomKind: "long_cast",
        label: `long_cast\n(Casting Time: ${ct.amount} hour${
          ct.amount === 1 ? "" : "s"
        }${ct.ritual ? " / Ritual" : ""})`,
      });
      return id;
    /* v8 ignore start -- @preserve -- CastingTime is a decoded tagged union exhausted above */
    default: {
      const _exhaustive: never = ct;
      throw new Error(`unhandled casting time: ${String(_exhaustive)}`);
    }
    /* v8 ignore stop -- @preserve */
  }
}

export function createSpellSlotNode(
  level: SpellLevel,
  nodes: TraceNode[],
  ids: IdGen,
): TraceNodeId {
  const id = ids("slot");
  nodes.push({
    id,
    category: "resource",
    atomKind: "spell_slot",
    label: `spell_slot\n≥ level ${level}`,
  });
  return id;
}
