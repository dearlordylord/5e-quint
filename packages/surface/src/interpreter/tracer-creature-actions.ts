import { Match } from "effect";
import type {
  CreatureActions,
  CreatureControl,
  CreatureLimitedUse,
  CreatureNamedActionOption,
  CreatureNamedAttackRoll,
  CreatureNamedMultiattack,
  CreatureNamedSaveGate,
  CreatureNamedSupport,
  AreaDirectEffectAtom,
  CreatureStatBlock,
  SpawnedCreaturePayload,
  SpawnedCreatureStatBlock,
  StatBlockValue,
} from "../surface/types.ts";
import type { TraceEdge, TraceNode, TraceNodeId } from "./tracer-model.ts";
import {
  describeAreaShapeFixed,
  describeDamageTypeRef,
  describeDc,
  describeDiceAmount,
  describeRange,
} from "./tracer-rule-labels.ts";
import type { IdGen } from "./tracer-rule-labels.ts";
import type { SpellCtx } from "./tracer-spell-context.ts";

import { traceEffectAtom } from "./tracer-effect-atom.ts";

import { traceSaveBranch } from "./tracer-activation.ts";
import { traceEffectAtomScaling } from "./tracer-effect-scaling.ts";

export type CreatureActionsKind = "action" | "bonus_action" | "reaction";

export type CreatureCtx = {
  readonly procId: TraceNodeId;
  readonly compId: TraceNodeId;
  readonly slotId: TraceNodeId | null;
  readonly kind: CreatureActionsKind;
  readonly nodes: TraceNode[];
  readonly edges: TraceEdge[];
  readonly ids: IdGen;
};

export function traceSpawnedCreature(
  m: SpawnedCreaturePayload,
  ctx: SpellCtx,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): void {
  const compId = ids("cmp");
  nodes.push({
    id: compId,
    category: "attachment",
    atomKind: "companion",
    label: `companion\n${describeSpawnedCreatureStatBlock(m.creature)}\nrange ${describeRange(ctx.range)}`,
  });
  edges.push({ from: ctx.procId, to: compId, relation: "attaches_to" });

  const createId = ids("eff");
  nodes.push({
    id: createId,
    category: "effect",
    atomKind: "create_companion",
    label: [
      "create_companion",
      describeSpawnedCreatureDisplayName(m.creature),
      ...(m.placement === undefined
        ? []
        : [`placement: ${m.placement.kind} (${m.placement.chooser})`]),
    ].join("\n"),
  });
  edges.push({ from: ctx.procId, to: createId, relation: "grants" });
  edges.push({ from: createId, to: compId, relation: "attaches_to" });

  const creatureCtx = {
    procId: ctx.procId,
    slotId: ctx.slotId,
    nodes,
    edges,
    ids,
  };
  if (m.mode !== undefined) traceCreatureMode(creatureCtx, compId, m.mode);

  if (m.control !== undefined) {
    const cmdId = ids("eff");
    nodes.push({
      id: cmdId,
      category: "effect",
      atomKind: "command_companion",
      label: `command_companion\ncost: ${describeCommandCost(m.control)}\n${describeCommandRange(m.control)}`,
    });
    edges.push({ from: ctx.procId, to: cmdId, relation: "grants" });
    edges.push({ from: cmdId, to: compId, relation: "attaches_to" });
  }

  if (m.dismissal.onSpawnedCreatureDamage === "spell_ends") {
    const damageEndId = ids("exp");
    nodes.push({
      id: damageEndId,
      category: "lifecycle",
      atomKind: "expire",
      label: "expire\ntrigger: spawned creature takes damage",
    });
    edges.push({ from: compId, to: damageEndId, relation: "triggers" });
  }

  if (m.creature.kind === "inline")
    traceEveryActionKind({ ...creatureCtx, compId }, m.creature.statBlock);
}

/** The forms to choose from, and the actions that only one of them has. */
function traceCreatureMode(
  ctx: Omit<CreatureCtx, "compId" | "kind">,
  compId: TraceNodeId,
  { label, options }: NonNullable<SpawnedCreaturePayload["mode"]>,
): void {
  const modeId = ctx.ids("chz");
  ctx.nodes.push({
    id: modeId,
    category: "procedure",
    atomKind: "choose",
    label: `choose\n${label}\n${options.map((o) => o.displayName).join(" | ")}`,
  });
  ctx.edges.push({ from: ctx.procId, to: modeId, relation: "prompts" });
  ctx.edges.push({ from: modeId, to: compId, relation: "modifies" });
  for (const { displayName, overrides } of options) {
    if (!hasActions(overrides)) continue;
    const formId = ctx.ids("cmp");
    ctx.nodes.push({
      id: formId,
      category: "attachment",
      atomKind: "companion",
      label: `companion form\n${displayName}`,
    });
    ctx.edges.push({ from: modeId, to: formId, relation: "modifies" });
    traceEveryActionKind({ ...ctx, compId: formId }, overrides);
  }
}

type ActionsByKind = Pick<
  CreatureStatBlock,
  "actions" | "bonusActions" | "reactions"
>;

const hasActions = ({ actions, bonusActions, reactions }: ActionsByKind) =>
  [actions, bonusActions, reactions].some((slot) => slot !== undefined);

function traceEveryActionKind(
  ctx: Omit<CreatureCtx, "kind">,
  { actions, bonusActions, reactions }: ActionsByKind,
): void {
  for (const [slot, kind] of [
    [actions, "action"],
    [bonusActions, "bonus_action"],
    [reactions, "reaction"],
  ] as const) {
    if (slot !== undefined) traceCreatureActions({ ...ctx, kind }, slot);
  }
}

export function traceCreatureActions(
  ctx: CreatureCtx,
  actions: CreatureActions,
): void {
  // Multiattacks intentionally excluded from dispatch targets —
  // RAW forbids nesting (a Multiattack can't dispatch another
  // Multiattack; that would double-consume the action economy).
  const definedNames = new Set<string>([
    ...(actions.attacks ?? []).map((a) => a.name),
    ...(actions.saves ?? []).map((a) => a.name),
    ...(actions.supports ?? []).map((a) => a.name),
    ...(actions.actionOptions ?? []).map((a) => a.name),
  ]);
  traceCreatureMultiattacks(ctx, actions.multiattacks, definedNames);
  traceCreatureAttacks(ctx, actions.attacks);
  traceCreatureSaveGates(ctx, actions.saves);
  traceCreatureSupports(ctx, actions.supports);
  traceCreatureActionOptions(ctx, actions.actionOptions);
  traceCreatureSpecials(ctx, actions.specials);
}

function traceCreatureMultiattacks(
  ctx: CreatureCtx,
  multiattacks: CreatureActions["multiattacks"],
  definedNames: ReadonlySet<string>,
): void {
  multiattacks?.forEach((ma, idx) => {
    for (const name of ma.dispatches.flatMap(dispatchedActionNames)) {
      /* v8 ignore start -- @preserve -- a dispatch to an absent named action is malformed Stat Block action composition */
      if (!definedNames.has(name)) {
        throw new Error(
          `multiattack "${ma.name}" dispatches to unknown action "${name}"`,
        );
      }
      /* v8 ignore stop -- @preserve */
    }
    traceMultiattack(ctx, ma, idx + 1);
  });
}

function traceCreatureAttacks(
  ctx: CreatureCtx,
  attacks: CreatureActions["attacks"],
): void {
  attacks?.forEach((attack, idx) => traceCreatureAttack(ctx, attack, idx + 1));
}

function traceCreatureSaveGates(
  ctx: CreatureCtx,
  saves: CreatureActions["saves"],
): void {
  saves?.forEach((save, idx) => traceCreatureSaveGate(ctx, save, idx + 1));
}

function traceCreatureSupports(
  ctx: CreatureCtx,
  supports: CreatureActions["supports"],
): void {
  supports?.forEach((sp, idx) => traceCreatureSupport(ctx, sp, idx + 1));
}

function traceCreatureActionOptions(
  ctx: CreatureCtx,
  actionOptions: CreatureActions["actionOptions"],
): void {
  actionOptions?.forEach((option, idx) =>
    traceCreatureActionOption(ctx, option, idx + 1),
  );
}

type CreatureNamedSpecialAction = NonNullable<
  CreatureActions["specials"]
>[number];

function traceCreatureSpecials(
  ctx: CreatureCtx,
  specials: CreatureActions["specials"],
): void {
  specials?.forEach((special, idx) =>
    traceCreatureSpecial(ctx, special, idx + 1),
  );
}

function traceCreatureSpecial(
  ctx: CreatureCtx,
  special: CreatureNamedSpecialAction,
  idx: number,
): void {
  const specialId = ctx.ids("hole");
  ctx.nodes.push({
    id: specialId,
    category: "hole",
    atomKind: "text_only_special_action",
    label: `text_only [${ctx.kind} ${idx}: ${special.name}]\nlimited use: ${describeCreatureLimitedUse(special.limitedUse)}\n${special.description}`,
  });
  ctx.edges.push({ from: ctx.procId, to: specialId, relation: "retains" });
  ctx.edges.push({ from: specialId, to: ctx.compId, relation: "attaches_to" });
}

function describeCreatureLimitedUse(
  limitedUse: CreatureLimitedUse | undefined,
): string {
  if (limitedUse === undefined) return "none";
  return Match.value(limitedUse).pipe(
    Match.discriminatorsExhaustive("kind")({
      daily: ({ uses }) => `${uses}/day`,
      recharge: ({ minimumRoll }) => `recharge ${minimumRoll}–6`,
      recharge_after_rest: () => "recharge after rest",
    }),
  );
}

export function maTag(count: StatBlockValue | undefined): string {
  return count !== undefined
    ? `\nmultiattack ×${describeStatBlockValue(count)}`
    : "";
}

function advantageTag(
  advantageWhen: CreatureNamedAttackRoll["advantageWhen"],
): string {
  return advantageWhen === undefined ? "" : `\nAdvantage when ${advantageWhen}`;
}

export function traceCreatureAttack(
  ctx: CreatureCtx,
  ar: CreatureNamedAttackRoll,
  idx: number,
): void {
  const resId = ctx.ids("res");
  ctx.nodes.push({
    id: resId,
    category: "resolution",
    atomKind: "attack_roll",
    label: `attack_roll [${ctx.kind} ${idx}: ${ar.name}]\n${ar.attackType} (+${describeStatBlockValue(ar.attackBonus)})${advantageTag(ar.advantageWhen)}${maTag(ar.multiattackCount)}`,
  });
  ctx.edges.push({ from: ctx.procId, to: resId, relation: "grants" });
  ctx.edges.push({ from: resId, to: ctx.compId, relation: "attaches_to" });
  traceCreatureAttackWindow(
    ar.onHit,
    "on_hit_window",
    resId,
    ctx.compId,
    ctx.slotId,
    ctx.nodes,
    ctx.edges,
    ctx.ids,
  );
}

function traceCreatureAttackWindow(
  effects: CreatureNamedAttackRoll["onHit"],
  windowAtom: "on_hit_window",
  attackRollId: TraceNodeId,
  attId: TraceNodeId,
  slotId: TraceNodeId | null,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): void {
  const effectEntries: {
    readonly effectId: TraceNodeId;
    readonly scalingEffect: Parameters<typeof traceEffectAtomScaling>[0] | null;
  }[] = [];
  for (const effect of effects) {
    const entry = traceCreatureAttackEffect(effect, nodes, edges, ids);
    if (entry !== null) effectEntries.push(entry);
  }
  if (effectEntries.length === 0) return;

  const windowId = ids("win");
  nodes.push({
    id: windowId,
    category: "window",
    atomKind: windowAtom,
    label: windowAtom,
  });
  edges.push({ from: attackRollId, to: windowId, relation: "opens_window" });
  for (const { effectId, scalingEffect } of effectEntries) {
    edges.push({ from: windowId, to: effectId, relation: "grants" });
    edges.push({ from: effectId, to: attId, relation: "attaches_to" });
    if (scalingEffect !== null) {
      traceEffectAtomScaling(
        scalingEffect,
        effectId,
        slotId,
        nodes,
        edges,
        ids,
      );
    }
  }
}

type CreatureAttackEffect = CreatureNamedAttackRoll["onHit"][number];
type AttackEffectEntry = {
  readonly effectId: TraceNodeId;
  readonly scalingEffect: Parameters<typeof traceEffectAtomScaling>[0] | null;
};

function traceCreatureAttackEffect(
  effect: CreatureAttackEffect,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): AttackEffectEntry | null {
  if (effect.kind === "apply_condition_if_target_size_at_most") {
    return traceTargetSizeCondition(effect, nodes, ids);
  }
  if (effect.kind === "decrease_hit_point_maximum_by_damage_taken") {
    return traceHitPointMaximumDecrease(effect, nodes, ids);
  }
  if (effect.kind === "straight_movement_rider") {
    return traceStraightMovementRider(effect, nodes, ids);
  }
  if (effect.kind === "grapple_target") {
    return traceGrappleTarget(effect, nodes, ids);
  }
  if (effect.kind === "apply_condition" && "expiresAt" in effect) {
    return traceTimedCondition(effect, nodes, ids);
  }
  if (effect.kind === "apply_condition_until_long_rest_save") {
    return traceConditionUntilLongRestSave(effect, nodes, ids);
  }
  return traceDamageMovementOrScalingEffect(effect, nodes, edges, ids);
}

function traceDamageMovementOrScalingEffect(
  effect:
    | Parameters<typeof traceDamageOfChosenResistanceType>[0]
    | Parameters<typeof traceDamageWithAlternative>[0]
    | Parameters<typeof traceCreatureAttackDamage>[0]
    | Parameters<typeof traceConditionalBonusDamage>[0]
    | Parameters<typeof traceMovementSaveOrScalingEffect>[0],
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): AttackEffectEntry | null {
  if (effect.kind === "damage_with_alternative") {
    return traceDamageWithAlternative(effect, nodes, ids);
  }
  if (effect.kind === "damage_of_chosen_resistance_type") {
    return traceDamageOfChosenResistanceType(effect, nodes, ids);
  }
  if (effect.kind === "damage") {
    return traceCreatureAttackDamage(effect, nodes, edges, ids);
  }
  if (effect.kind === "conditional_bonus_damage") {
    return traceConditionalBonusDamage(effect, nodes, edges, ids);
  }
  return traceMovementSaveOrScalingEffect(effect, nodes, edges, ids);
}

function traceMovementSaveOrScalingEffect(
  effect:
    | Parameters<typeof traceForcedMovement>[0]
    | Parameters<typeof traceStartBurning>[0]
    | AttachToTargetEffect
    | Parameters<typeof traceShortLivedEffect>[0]
    | Parameters<typeof traceTargetSavingThrow>[0]
    | Parameters<typeof traceScalingAttackEffect>[0],
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): AttackEffectEntry | null {
  if (isShortLivedEffect(effect)) {
    return traceShortLivedEffect(effect, nodes, ids);
  }
  if (effect.kind === "forced_movement") {
    return traceForcedMovement(effect, nodes, ids);
  }
  if (effect.kind === "start_burning") {
    return traceStartBurning(effect, nodes, ids);
  }
  if (effect.kind === "attach_to_target") {
    return traceAttachToTarget(effect, nodes, ids);
  }
  if (effect.kind === "target_saving_throw") {
    return traceTargetSavingThrow(effect, nodes, ids);
  }
  return traceScalingAttackEffect(effect, nodes, edges, ids);
}

/** A Stat Block's printed dice, or its printed number when it has no dice. */
function describePrintedAmount(
  amount: Extract<
    CreatureAttackEffect,
    { readonly kind: "damage_with_alternative" }
  >["amount"],
): string {
  return "expr" in amount ? describeDiceAmount(amount) : String(amount.static);
}

function traceDamageOfChosenResistanceType(
  effect: Extract<
    CreatureAttackEffect,
    { readonly kind: "damage_of_chosen_resistance_type" }
  >,
  nodes: TraceNode[],
  ids: IdGen,
): AttackEffectEntry {
  const effectId = ids("eff");
  nodes.push({
    id: effectId,
    category: "effect",
    atomKind: effect.kind,
    label: `${effect.kind}\n${describePrintedAmount(effect.amount)} of the chosen Resistance's type`,
  });
  return { effectId, scalingEffect: null };
}

function traceDamageWithAlternative(
  effect: Extract<
    CreatureAttackEffect,
    { readonly kind: "damage_with_alternative" }
  >,
  nodes: TraceNode[],
  ids: IdGen,
): AttackEffectEntry {
  const effectId = ids("eff");
  const { when, amount } = effect.alternative;
  const circumstance =
    when.kind === "source_moved_straight_toward_target"
      ? `${when.kind} ${when.minimumMovementFeet}+ feet`
      : when.kind;
  nodes.push({
    id: effectId,
    category: "effect",
    atomKind: effect.kind,
    label: `${effect.kind}\n${describePrintedAmount(effect.amount)} ${effect.damageType}\nor ${describePrintedAmount(amount)} if ${circumstance}`,
  });
  return { effectId, scalingEffect: null };
}

function traceTargetSizeCondition(
  effect: Extract<
    CreatureAttackEffect,
    { readonly kind: "apply_condition_if_target_size_at_most" }
  >,
  nodes: TraceNode[],
  ids: IdGen,
): AttackEffectEntry {
  const effectId = ids("eff");
  nodes.push({
    id: effectId,
    category: "effect",
    atomKind: effect.kind,
    label: `${effect.kind}\n${effect.condition}\ntarget size <= ${effect.maxCreatureSize}`,
  });
  return { effectId, scalingEffect: null };
}

function traceTimedCondition(
  effect: Extract<
    CreatureAttackEffect,
    { readonly kind: "apply_condition"; readonly expiresAt: unknown }
  >,
  nodes: TraceNode[],
  ids: IdGen,
): AttackEffectEntry {
  const effectId = ids("eff");
  const regain =
    effect.preventsHitPointRegain === undefined
      ? ""
      : "\ncan't regain Hit Points";
  nodes.push({
    id: effectId,
    category: "effect",
    atomKind: effect.kind,
    label: `${effect.kind}\n${effect.condition}\nuntil ${effect.expiresAt.kind}${regain}`,
  });
  return { effectId, scalingEffect: null };
}

function traceConditionUntilLongRestSave(
  effect: Extract<
    CreatureAttackEffect,
    { readonly kind: "apply_condition_until_long_rest_save" }
  >,
  nodes: TraceNode[],
  ids: IdGen,
): AttackEffectEntry {
  const effectId = ids("eff");
  const { condition, savesAt, ability, dc, onFail } = effect;
  nodes.push({
    id: effectId,
    category: "effect",
    atomKind: effect.kind,
    label: [
      effect.kind,
      `${condition} until a save at ${savesAt.kind} (${ability} DC ${dc})`,
      `on failure ${hitPointMaximumDecreaseLabel(onFail.hitPointMaximumDecrease)} until ${onFail.lastsUntil}`,
    ].join("\n"),
  });
  return { effectId, scalingEffect: null };
}

function hitPointMaximumDecreaseLabel({
  expr,
}: {
  readonly expr: { readonly dice: number; readonly dieSize: number };
}): string {
  return `Hit Point maximum decreases by ${expr.dice}d${expr.dieSize}`;
}

function traceHitPointMaximumDecrease(
  effect: Extract<
    CreatureAttackEffect,
    { readonly kind: "decrease_hit_point_maximum_by_damage_taken" }
  >,
  nodes: TraceNode[],
  ids: IdGen,
): AttackEffectEntry {
  const effectId = ids("eff");
  nodes.push({
    id: effectId,
    category: "effect",
    atomKind: effect.kind,
    label: `${effect.kind}\nHit Point maximum -= ${effect.damageType === undefined ? "" : `${effect.damageType} `}damage taken`,
  });
  return { effectId, scalingEffect: null };
}

function traceStraightMovementRider(
  effect: Extract<
    CreatureAttackEffect,
    { readonly kind: "straight_movement_rider" }
  >,
  nodes: TraceNode[],
  ids: IdGen,
): AttackEffectEntry {
  const effectId = ids("eff");
  const extraDamage =
    effect.extraDamage === undefined
      ? ""
      : `\nextra ${describePrintedAmount(effect.extraDamage.amount)} ${effect.extraDamage.damageType}`;
  const grantedAttack =
    effect.grantedAttackProcedureOrdinal === undefined
      ? ""
      : `\nthen procedure ${effect.grantedAttackProcedureOrdinal} against it`;
  nodes.push({
    id: effectId,
    category: "effect",
    atomKind: effect.kind,
    label: `${effect.kind}\n${effect.condition}${extraDamage}${grantedAttack}\ntarget size <= ${effect.maxCreatureSize}, moved ${effect.minimumMovementFeet}+ feet straight toward it`,
  });
  return { effectId, scalingEffect: null };
}

type GrappleTargetEffect = Extract<
  CreatureAttackEffect,
  { readonly kind: "grapple_target" }
>;

function smotheringFacts({
  replacesHitDamage,
  sourceAttacks,
  condition,
  turnStartDamage: { amount, damageType },
}: NonNullable<GrappleTargetEffect["smothering"]>): readonly string[] {
  return [
    `replaces the hit's damage: ${replacesHitDamage}`,
    `${condition} and suffocating while grappled`,
    `takes ${describeDiceAmount(amount)} ${damageType} at each of its turn starts`,
    "grappler's damage halved, target takes the same",
    `grappler: ${sourceAttacks}`,
  ];
}

function traceGrappleTarget(
  effect: GrappleTargetEffect,
  nodes: TraceNode[],
  ids: IdGen,
): AttackEffectEntry {
  const effectId = ids("eff");
  const facts = [
    `escape DC ${effect.escapeDc}${effect.escapeCheckRollMode === undefined ? "" : ` with ${effect.escapeCheckRollMode}`}`,
    ...(effect.maxCreatureSize === undefined
      ? []
      : [`target size <= ${effect.maxCreatureSize}`]),
    `holds up to ${effect.creatureLimit}`,
    ...(effect.conditionWhileGrappled === undefined
      ? []
      : [`${effect.conditionWhileGrappled} while grappled`]),
    ...(effect.barredProcedureOrdinal === undefined
      ? []
      : [`not targetable by procedure ${effect.barredProcedureOrdinal}`]),
    ...(effect.preventsTeleportation === undefined ? [] : ["can't teleport"]),
    ...(effect.smothering === undefined
      ? []
      : smotheringFacts(effect.smothering)),
  ];
  nodes.push({
    id: effectId,
    category: "effect",
    atomKind: effect.kind,
    label: [effect.kind, ...facts].join("\n"),
  });
  return { effectId, scalingEffect: null };
}

function traceForcedMovement(
  effect: Extract<CreatureAttackEffect, { readonly kind: "forced_movement" }>,
  nodes: TraceNode[],
  ids: IdGen,
): AttackEffectEntry {
  const effectId = ids("eff");
  const facts = [
    `${effect.distance.kind} ${effect.distance.feet} feet ${effect.direction}`,
    ...(effect.maxCreatureSize === undefined
      ? []
      : [`target size <= ${effect.maxCreatureSize}`]),
  ];
  nodes.push({
    id: effectId,
    category: "effect",
    atomKind: effect.kind,
    label: [effect.kind, ...facts].join("\n"),
  });
  return { effectId, scalingEffect: null };
}

function traceStartBurning(
  effect: Extract<CreatureAttackEffect, { readonly kind: "start_burning" }>,
  nodes: TraceNode[],
  ids: IdGen,
): AttackEffectEntry {
  const effectId = ids("eff");
  nodes.push({
    id: effectId,
    category: "effect",
    atomKind: effect.kind,
    label: [
      effect.kind,
      ...(effect.creaturesAreUnaffected === undefined
        ? []
        : ["creatures: unaffected"]),
      `flammable objects: ${effect.flammableObjects}`,
    ].join("\n"),
  });
  return { effectId, scalingEffect: null };
}

type AttachToTargetEffect = Extract<
  CreatureAttackEffect,
  { readonly kind: "attach_to_target" }
>;

function whileAttachedFacts({
  sourceAttacks,
  targetCondition,
  turnStartDamage,
  halvesDamageAndTargetTakesTheSame,
  coversTarget,
  sourceMovesOnlyWithTarget,
}: AttachToTargetEffect["whileAttached"]): readonly string[] {
  return [
    `attached creature: ${sourceAttacks}`,
    ...(targetCondition === undefined ? [] : [`target: ${targetCondition}`]),
    ...(turnStartDamage === undefined
      ? []
      : [
          `target takes ${turnStartDamage.amount.expr.dice}d${turnStartDamage.amount.expr.dieSize} ${turnStartDamage.damageType} at each of the attached creature's turn starts`,
        ]),
    ...(halvesDamageAndTargetTakesTheSame === undefined
      ? []
      : ["damage halved, target takes the same"]),
    ...(coversTarget === undefined
      ? []
      : [
          `covers a target of size <= ${coversTarget.maxCreatureSize} when ${coversTarget.when}: ${coversTarget.condition}, suffocating`,
        ]),
    ...(sourceMovesOnlyWithTarget === undefined
      ? []
      : ["Speed 0, moves with the target"]),
  ];
}

function traceAttachToTarget(
  effect: AttachToTargetEffect,
  nodes: TraceNode[],
  ids: IdGen,
): AttackEffectEntry {
  const effectId = ids("eff");
  const {
    sourceMovementFeet,
    action: { actor, check },
  } = effect.detach;
  nodes.push({
    id: effectId,
    category: "effect",
    atomKind: effect.kind,
    label: [
      effect.kind,
      ...(effect.maxCreatureSize === undefined
        ? []
        : [`target size <= ${effect.maxCreatureSize}`]),
      ...whileAttachedFacts(effect.whileAttached),
      `detaches with ${sourceMovementFeet} feet of movement, or an action by ${actor}${check === undefined ? "" : ` (${check.ability} ${check.skill} DC ${check.dc})`}`,
    ].join("\n"),
  });
  return { effectId, scalingEffect: null };
}

/** What a hit does to later rolls, Reactions or Speed until a turn. */
type ShortLivedEffect = Extract<
  CreatureAttackEffect,
  {
    readonly kind:
      | "next_attack_roll_disadvantage"
      | "next_attack_roll_advantage"
      | "prevent_reactions"
      | "decrease_speed"
      | "reduce_speed_to_zero";
  }
>;

function isShortLivedEffect<Effect extends { readonly kind: string }>(
  effect: Effect,
): effect is Extract<Effect, { readonly kind: ShortLivedEffect["kind"] }> {
  return (
    effect.kind === "next_attack_roll_disadvantage" ||
    effect.kind === "next_attack_roll_advantage" ||
    effect.kind === "prevent_reactions" ||
    effect.kind === "decrease_speed" ||
    effect.kind === "reduce_speed_to_zero"
  );
}

function traceShortLivedEffect(
  effect: ShortLivedEffect,
  nodes: TraceNode[],
  ids: IdGen,
): AttackEffectEntry {
  const effectId = ids("eff");
  const facts = Match.value(effect).pipe(
    Match.discriminatorsExhaustive("kind")({
      next_attack_roll_disadvantage: () => [],
      next_attack_roll_advantage: ({ appliesTo }) => [appliesTo],
      prevent_reactions: () => [],
      decrease_speed: ({ feet }) => [`-${feet} feet`],
      reduce_speed_to_zero: () => [],
    }),
  );
  nodes.push({
    id: effectId,
    category: "effect",
    atomKind: effect.kind,
    label: [effect.kind, ...facts, `until ${effect.expiresAt.kind}`].join("\n"),
  });
  return { effectId, scalingEffect: null };
}

type TargetSavingThrowEffect = Extract<
  CreatureAttackEffect,
  { readonly kind: "target_saving_throw" }
>;

function savingThrowFailureLabel(
  failure:
    | TargetSavingThrowEffect["onFail"]
    | NonNullable<TargetSavingThrowEffect["onFailByFiveOrMore"]>,
): string {
  return Match.value(failure).pipe(
    Match.discriminatorsExhaustive("kind")({
      apply_condition: ({ condition, expiresAt }) =>
        `${condition} until ${expiresAt.kind}`,
      apply_condition_until_repeated_save: ({
        condition,
        repeatsSaveAt,
        onSecondFailure: second,
      }) =>
        `${condition} until a save at ${repeatsSaveAt.kind}, then ${second.condition} for ${durationLabel(second.duration)}`,
      apply_condition_until_end_turn_save: ({
        condition,
        repeatsSaveAt,
        duration,
        whileAffected: { turnStartDamage },
      }) =>
        `${condition} until a save at ${repeatsSaveAt.kind}, at most ${durationLabel(duration)}, with no Hit Point regain and ${turnStartDamage.damageType} damage at each turn's start`,
      apply_condition_until_timed_save: ({
        condition,
        repeatsSaveEvery,
        onSubsequentFailure,
      }) =>
        `${condition} until a save every ${durationLabel(repeatsSaveEvery)}, with a Hit Point maximum no Long Rest restores; on each later failure ${hitPointMaximumDecreaseLabel(onSubsequentFailure.hitPointMaximumDecrease)}`,
      receive_wound: ({
        wound,
        duration,
        turnStartHitPointLoss: { expr },
        stanch: { ability, skill, dc },
      }) =>
        `one ${wound} wound for ${durationLabel(duration)}, or until a spell restores Hit Points or an action stanches it (${ability} ${skill} DC ${dc}), with ${expr.dice}d${expr.dieSize} Hit Points lost at each turn's start`,
      apply_condition_for_duration: ({ condition, duration, whileAffected }) =>
        `${condition} for ${durationLabel(duration)}, with ${whileAffected.condition} until ${whileAffected.endsEarlyOn}`,
    }),
  );
}

function durationLabel(duration: {
  readonly amount: number;
  readonly unit: string;
}): string {
  return `${duration.amount} ${duration.unit}`;
}

function traceTargetSavingThrow(
  effect: TargetSavingThrowEffect,
  nodes: TraceNode[],
  ids: IdGen,
): AttackEffectEntry {
  const effectId = ids("eff");
  const unaffected = [
    ...(effect.unaffectedCreatureTypes ?? []),
    ...(effect.elvesAreUnaffected === undefined ? [] : ["elf"]),
  ];
  const facts = [
    `${effect.ability} DC ${effect.dc}`,
    ...(unaffected.length === 0
      ? []
      : [`not affected: ${unaffected.join("/")}`]),
    `on failure ${savingThrowFailureLabel(effect.onFail)}`,
    ...(effect.onFailByFiveOrMore === undefined
      ? []
      : [
          `on failure by 5 or more ${savingThrowFailureLabel(effect.onFailByFiveOrMore)}`,
        ]),
  ];
  nodes.push({
    id: effectId,
    category: "effect",
    atomKind: effect.kind,
    label: [effect.kind, ...facts].join("\n"),
  });
  return { effectId, scalingEffect: null };
}

function traceCreatureAttackDamage(
  effect: Extract<CreatureAttackEffect, { readonly kind: "damage" }>,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): AttackEffectEntry | null {
  if (effect.amount.kind === "fixed") {
    if ("expr" in effect.amount) {
      return traceScalingAttackEffect(
        traceableDamage({
          ...effect,
          amount: { kind: "fixed", expr: effect.amount.expr },
        }),
        nodes,
        edges,
        ids,
      );
    }
    const effectId = ids("dmg");
    const whenTag =
      effect.timing === undefined ? "" : ` (deferred: ${effect.timing})`;
    nodes.push({
      id: effectId,
      category: "effect",
      atomKind: effect.kind,
      label: `damage${whenTag}: ${effect.amount.static} ${describeDamageTypeRef(effect.damageType)}`,
    });
    return { effectId, scalingEffect: null };
  }
  return traceScalingAttackEffect(
    traceableDamage({ ...effect, amount: effect.amount }),
    nodes,
    edges,
    ids,
  );
}

function traceableDamage(
  effect: Omit<
    Extract<CreatureAttackEffect, { readonly kind: "damage" }>,
    "amount"
  > & {
    readonly amount: Exclude<
      Extract<CreatureAttackEffect, { readonly kind: "damage" }>["amount"],
      { readonly kind: "fixed"; readonly static: number }
    >;
  },
): AreaDirectEffectAtom {
  const amount =
    effect.amount.kind === "fixed"
      ? { kind: "fixed" as const, expr: effect.amount.expr }
      : effect.amount;
  return effect.timing === undefined
    ? { kind: effect.kind, damageType: effect.damageType, amount }
    : {
        kind: effect.kind,
        damageType: effect.damageType,
        amount,
        timing: effect.timing,
      };
}

function traceConditionalBonusDamage(
  effect: Extract<
    CreatureAttackEffect,
    { readonly kind: "conditional_bonus_damage" }
  >,
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): AttackEffectEntry | null {
  if (effect.amount.kind === "fixed" && !("expr" in effect.amount)) {
    const effectId = ids("dmg");
    const when =
      effect.when.kind === "target_creature_type"
        ? `target type: ${effect.when.types.join("/")}`
        : effect.when.kind;
    nodes.push({
      id: effectId,
      category: "effect",
      atomKind: effect.kind,
      label: `${effect.kind}\n${when}\n${effect.amount.static} ${describeDamageTypeRef(effect.damageType)}`,
    });
    return { effectId, scalingEffect: null };
  }
  const traceable: AreaDirectEffectAtom = {
    kind: effect.kind,
    when: effect.when,
    damageType: effect.damageType,
    amount:
      effect.amount.kind === "fixed"
        ? { kind: "fixed", expr: effect.amount.expr }
        : effect.amount,
  };
  return traceScalingAttackEffect(traceable, nodes, edges, ids);
}

function traceScalingAttackEffect(
  effect: Parameters<typeof traceEffectAtomScaling>[0],
  nodes: TraceNode[],
  edges: TraceEdge[],
  ids: IdGen,
): AttackEffectEntry | null {
  const effectId = traceEffectAtom(effect, nodes, ids, edges);
  return effectId === null ? null : { effectId, scalingEffect: effect };
}

export function traceCreatureSaveGate(
  ctx: CreatureCtx,
  sg: CreatureNamedSaveGate,
  idx: number,
): void {
  const resId = ctx.ids("res");
  const targetLabel =
    "area" in sg
      ? `area: ${describeAreaShapeFixed(sg.area)}`
      : `target: one creature within ${sg.target.rangeFeet} ft.`;
  ctx.nodes.push({
    id: resId,
    category: "resolution",
    atomKind: "save_gate",
    label: `save_gate [${ctx.kind} ${idx}: ${sg.name}]\n${sg.ability.toUpperCase()} save\nDC: ${describeDc(sg.dc)}\n${targetLabel}${maTag(sg.multiattackCount)}`,
  });
  ctx.edges.push({ from: ctx.procId, to: resId, relation: "grants" });
  ctx.edges.push({ from: resId, to: ctx.compId, relation: "attaches_to" });

  traceSaveBranch(
    sg.onFail,
    resId,
    ctx.compId,
    ctx.slotId,
    ctx.nodes,
    ctx.edges,
    ctx.ids,
  );
  if (sg.onSuccess.kind === "half_damage") {
    const halfId = ctx.ids("eff");
    ctx.nodes.push({
      id: halfId,
      category: "effect",
      atomKind: "half_damage",
      label: "half_damage\n(½ of onFail damage)",
    });
    ctx.edges.push({ from: resId, to: halfId, relation: "branches_on_save" });
    ctx.edges.push({ from: halfId, to: ctx.compId, relation: "attaches_to" });
  } else {
    traceSaveBranch(
      sg.onSuccess,
      resId,
      ctx.compId,
      ctx.slotId,
      ctx.nodes,
      ctx.edges,
      ctx.ids,
    );
  }
}

export function traceCreatureSupport(
  ctx: CreatureCtx,
  sp: CreatureNamedSupport,
  idx: number,
): void {
  const dirId = ctx.ids("dir");
  ctx.nodes.push({
    id: dirId,
    category: "procedure",
    atomKind: "direct_apply",
    label: `direct_apply [${ctx.kind} ${idx}: ${sp.name}]\ntarget: ${sp.target}${
      sp.rangeFeet !== undefined ? ` (${sp.rangeFeet} ft)` : ""
    }${maTag(sp.multiattackCount)}`,
  });
  ctx.edges.push({ from: ctx.procId, to: dirId, relation: "grants" });
  ctx.edges.push({ from: dirId, to: ctx.compId, relation: "attaches_to" });
  const effId = traceEffectAtom(sp.effect, ctx.nodes, ctx.ids, ctx.edges);
  if (effId !== null) {
    ctx.edges.push({ from: dirId, to: effId, relation: "grants" });
    ctx.edges.push({ from: effId, to: ctx.compId, relation: "attaches_to" });
  }
}

export function traceCreatureActionOption(
  ctx: CreatureCtx,
  option: CreatureNamedActionOption,
  idx: number,
): void {
  const optionId = ctx.ids("act");
  ctx.nodes.push({
    id: optionId,
    category: "procedure",
    atomKind: "action_option",
    label: `action_option [${ctx.kind} ${idx}: ${option.name}]\n${option.options.join(" or ")}`,
  });
  ctx.edges.push({ from: ctx.procId, to: optionId, relation: "offers" });
  ctx.edges.push({ from: optionId, to: ctx.compId, relation: "available_to" });
}

type MultiattackDispatch = CreatureNamedMultiattack["dispatches"][number];

function dispatchedActionNames(
  dispatch: MultiattackDispatch,
): readonly string[] {
  return "anyOf" in dispatch ? dispatch.anyOf : [dispatch.name];
}

function describeMultiattackCount(count: MultiattackDispatch["count"]): string {
  return count.kind === "half_spell_level"
    ? `half the spell's level (round ${count.rounding})`
    : describeStatBlockValue(count);
}

export function traceMultiattack(
  ctx: CreatureCtx,
  ma: CreatureNamedMultiattack,
  idx: number,
): void {
  const dirId = ctx.ids("dir");
  const dispatches = ma.dispatches
    .map(
      (d) =>
        `${describeMultiattackCount(d.count)}× ${dispatchedActionNames(d).join(" or ")}`,
    )
    .join(" + ");
  ctx.nodes.push({
    id: dirId,
    category: "procedure",
    atomKind: "direct_apply",
    label: `direct_apply [${ctx.kind} ${idx}: ${ma.name}]\nmultiattack: ${dispatches}`,
  });
  ctx.edges.push({ from: ctx.procId, to: dirId, relation: "grants" });
  ctx.edges.push({ from: dirId, to: ctx.compId, relation: "attaches_to" });
}

export function describeCommandCost(c: CreatureControl): string {
  switch (c.commandCost.kind) {
    case "no_action_required":
      return "no action";
    case "bonus_action":
      return "bonus action";
    case "action":
      return "action";
  }
  /* v8 ignore start -- @preserve -- command cost is a decoded tagged union exhausted above */
  {
    const _: never = c.commandCost;
    throw new Error(`unhandled command cost: ${String(_)}`);
  }
  /* v8 ignore stop -- @preserve */
}

export function describeCommandRange(c: CreatureControl): string {
  return c.commandRangeFeet === undefined
    ? "range unspecified"
    : `range ${c.commandRangeFeet} ft`;
}

export function describeStatBlockValue(v: StatBlockValue): string {
  switch (v.kind) {
    case "literal":
      return String(v.value);
    case "linear_per_level":
      return `${v.base} + ${v.perLevel}×(${v.axis}−${v.startingAtLevel})`;
    case "caster_derived":
      return v.source;
  }
  /* v8 ignore start -- @preserve -- StatBlockValue is a decoded tagged union exhausted above */
  {
    const _: never = v;
    throw new Error(`unhandled StatBlockValue: ${String(_)}`);
  }
  /* v8 ignore stop -- @preserve */
}

export function describeCreatureStatBlock(sb: CreatureStatBlock): string {
  const parts: string[] = [sb.displayName];
  parts.push(
    `size: ${typeof sb.size === "string" ? sb.size : `choice(${sb.size.label})`}`,
  );
  parts.push(
    `type: ${typeof sb.creatureType === "string" ? sb.creatureType : `choice(${sb.creatureType.label})`}`,
  );
  parts.push(`AC ${describeStatBlockValue(sb.ac)}`);
  parts.push(`HP ${describeStatBlockValue(sb.hp)}`);
  return parts.join(" / ");
}

export function describeSpawnedCreatureStatBlock(
  creature: SpawnedCreatureStatBlock,
): string {
  switch (creature.kind) {
    case "inline":
      return describeCreatureStatBlock(creature.statBlock);
    case "catalog_ref":
      return `${creature.displayName} / catalog_ref(${creature.monsterId})`;
    case "familiar_form_catalog":
      return `familiar forms / ${creature.normalForms
        .map((form) => `${form.displayName}:${form.statBlockId}`)
        .join(", ")} / ${creature.additionalNormalFormEligibility.kind}`;
  }
  /* v8 ignore start -- @preserve -- spawned-creature mechanics are decoder-narrowed to the handled creature shapes */
  {
    const _exhaustive: never = creature;
    return _exhaustive;
  }
  /* v8 ignore stop -- @preserve */
}

export function describeSpawnedCreatureDisplayName(
  creature: SpawnedCreatureStatBlock,
): string {
  switch (creature.kind) {
    case "inline":
      return creature.statBlock.displayName;
    case "catalog_ref":
      return creature.displayName;
    case "familiar_form_catalog":
      return "Familiar";
  }
  /* v8 ignore start -- @preserve -- spawned-creature mechanics are decoder-narrowed to the handled creature shapes */
  {
    const _exhaustive: never = creature;
    return _exhaustive;
  }
  /* v8 ignore stop -- @preserve */
}
