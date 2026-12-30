import {
  elapsedTimeTicksFromHours,
  formatElapsedTimeTicks,
  formatTimeSpanDuration,
  timeSpanDuration,
} from "@dnd/shared/elapsed-time";
import { Match } from "effect";
import * as Result from "effect/Result";

import type {
  AttackOutcomeFacets,
  AttackOutcomeTrigger,
  SpellOutcomeTrigger,
  AreaOccupantDispositionFilter,
  AreaOccupantPerceptionFilter,
  AreaExclusion,
  AreaOrigin,
  AreaShapeDescriptor,
  AreaShapeSpec,
  AreaUnaffectedCreatureDesignation,
  Attachment,
  AttachmentRangeOrigin,
  Ability,
  CastingTime,
  ClassLevelChoiceCount,
  ClassFeatureMechanics,
  DamageTypeRef,
  DcSource,
  DiceAmount,
  DiceDelta,
  DiceExpr,
  DiceExprDelta,
  DurationEndTrigger,
  ShapeShiftRevertTrigger,
  EffectAtom,
  GrantedSpellDurationOverride,
  GrantedSpellTargetRestriction,
  HalfClassLevelRoundedDownHoursDurationValue,
  LinkedSpeed,
  MarkTransfer,
  ObjectFilter,
  ProficiencyGrant,
  ProficiencyGrantSubject,
  Range,
  ReactionTrigger,
  ResistanceSourceFilter,
  SavingThrowSourceFilter,
  Skill,
  SkillFilter,
  SlotScaling,
  SpellAccessMode,
  SpellMechanics,
  TargetCastingRequirement,
  TargetRelativePosition,
  TargetSelection,
  TimeSpanDurationValue,
  ThresholdTiers,
  TimedPermanentAfter,
  ToolProficiencyGrant,
  ToolProficiencyGrantSubject,
  WeaponFilter,
} from "../surface/types.ts";
import type { TraceNodeId } from "./tracer-model.ts";

export function procedureForFamily(
  f: SpellMechanics["family"],
): "activate" | "respond" | "store" {
  return Match.value(f).pipe(
    Match.when("triggered_reaction", () => "respond" as const),
    Match.when("anchored_trigger", () => "store" as const),
    Match.when("written_illusion", () => "activate" as const),
    Match.when("glyph_warding", () => "store" as const),
    Match.when("magic_circle_ward", () => "activate" as const),
    Match.when("stone_merge", () => "activate" as const),
    Match.when("ongoing_effect", () => "activate" as const),
    Match.when("modal_ongoing_effect", () => "activate" as const),
    Match.when("activation", () => "activate" as const),
    Match.when("modal_activation", () => "activate" as const),
    Match.when("passive_hit_intercept", () => "activate" as const),
    Match.when("spawned_creature", () => "activate" as const),
    Match.when("reanimated_creature", () => "activate" as const),
    Match.when("templated_multi_spawn", () => "activate" as const),
    Match.when("object_repair", () => "activate" as const),
    Match.when("minor_magic_effect_menu", () => "activate" as const),
    Match.exhaustive,
  );
}

export function procedurePrefix(k: "activate" | "respond" | "store"): string {
  switch (k) {
    case "activate":
      return "act";
    case "respond":
      return "rsp";
    case "store":
      return "sto";
  }
  /* v8 ignore start -- @preserve -- the procedure kind union is exhaustive; any other string is malformed before this formatter is called */
  {
    const _: never = k;
    throw new Error(`unhandled procedure prefix: ${String(_)}`);
  }
  /* v8 ignore stop -- @preserve */
}

/**
 * Labels a trigger as its event and the alternatives of its filter, or "any
 * attack" when it has none.
 */
export function describeAttackOutcomeTrigger(t: AttackOutcomeTrigger): string {
  const attacks =
    t.filter === undefined
      ? "any attack"
      : t.filter.anyOf.map(describeAttackOutcomeFacets).join(" or ");
  return `(${t.on}: ${attacks})`;
}

/** A Spell Outcome Trigger, as a trace label shows it. */
export function describeSpellOutcomeTrigger(t: SpellOutcomeTrigger): string {
  const spells =
    t.filter === undefined
      ? "any spell"
      : [
          t.filter.spellLevel === undefined
            ? undefined
            : `spell level ${t.filter.spellLevel}`,
          t.filter.target === undefined ? undefined : `at ${t.filter.target}`,
        ]
          .filter((part) => part !== undefined)
          .join(", ");
  return `(${t.on}: ${spells})`;
}

function describeAttackOutcomeFacets(facets: AttackOutcomeFacets): string {
  const parts = [
    facets.attackSource,
    facets.attackRange === undefined
      ? undefined
      : `${facets.attackRange} attack`,
    facets.target === undefined ? undefined : `against ${facets.target}`,
    facets.attackAbility === undefined
      ? undefined
      : `${facets.attackAbility}-based`,
    facets.turn === undefined ? undefined : `on ${facets.turn}`,
    facets.weaponMastery === undefined
      ? undefined
      : `weapon mastery ${facets.weaponMastery}`,
    ...describeAttackWeaponFacets(facets),
    facets.grantedBy === undefined
      ? undefined
      : `granted by ${facets.grantedBy}`,
  ].filter((part) => part !== undefined);
  return parts.join(", ");
}

function describeAttackWeaponFacets(
  facets: AttackOutcomeFacets,
): readonly (string | undefined)[] {
  return [
    facets.weaponCategory === undefined
      ? undefined
      : `${facets.weaponCategory} weapon`,
    facets.weaponUsage === undefined
      ? undefined
      : `${facets.weaponUsage} weapon`,
    facets.weaponProperties === undefined
      ? undefined
      : `with ${facets.weaponProperties.join(" and ")}`,
  ];
}

export function describeBonusActionTrigger(
  t: Extract<CastingTime, { kind: "bonus_action" }>["trigger"],
): string {
  return t === undefined ? "" : describeAttackOutcomeTrigger(t);
}

export function describeReactionTrigger(t: ReactionTrigger): string {
  switch (t.kind) {
    case "hit_by_attack_roll":
      return `hit by attack roll${describeWeaponFilter(t.weaponFilter)}`;
    case "takes_damage_from_creature": {
      const visible = t.requiresVisibleCreature === true ? ", visible" : "";
      const range =
        t.rangeFeet === undefined ? "" : `, within ${t.rangeFeet} ft`;
      return `takes damage from creature${visible}${range}`;
    }
    case "self_or_visible_creature_falls":
      return `self or visible creature falls, within ${t.rangeFeet} ft`;
    case "targeted_by_named_spell":
      return `targeted by ${t.spellId}`;
    case "creature_casts_spell": {
      const levelTag =
        t.spellLevelAtMost === undefined
          ? ""
          : `, level <= ${t.spellLevelAtMost}`;
      const visibilityTag =
        t.requiresVisibleCaster === true ? ", visible caster" : "";
      return `creature casts spell (${t.components.join("/")}${levelTag}${visibilityTag})`;
    }
    case "spell_save_outcome": {
      const levelTag =
        t.spellLevelAtMost === undefined
          ? ""
          : `, level <= ${t.spellLevelAtMost}`;
      const schoolTag = t.spellSchool === undefined ? "" : `, ${t.spellSchool}`;
      const selfTag = t.spellTargetsOnlySelf === true ? ", self only" : "";
      const areaTag =
        t.spellHasNoAreaOfEffect === true ? ", no area of effect" : "";
      return `${t.outcome} on spell save${levelTag}${schoolTag}${selfTag}${areaTag}`;
    }
    case "any_of":
      return t.triggers.map(describeReactionTrigger).join(" OR ");
  }
  /* v8 ignore start -- @preserve -- ReactionTrigger is decoder-narrowed to the handled tags, so another tag is malformed input */
  {
    const _: never = t;
    throw new Error(`unhandled reaction trigger: ${String(_)}`);
  }
  /* v8 ignore stop -- @preserve */
}

export function describeTransferEvent(t: MarkTransfer): string {
  switch (t.onEvent.kind) {
    case "target_drops_to_0_hp":
      return "target drops to 0 HP";
  }
  /* v8 ignore start -- @preserve -- MarkTransfer events have one decoded tag; another event cannot inhabit this type */
  {
    const _: never = t.onEvent.kind;
    throw new Error(`unhandled transfer event: ${String(_)}`);
  }
  /* v8 ignore stop -- @preserve */
}

export function describeAttachmentHole(
  a: Extract<Attachment, { readonly kind: "hole" }>,
  range: Range,
): string {
  const labelPrefix = a.label !== undefined ? `hole\n${a.label}` : "hole";
  switch (a.value.kind) {
    case "self":
      return `${labelPrefix}\nself\nrange ${describeRange(range)}`;
    case "target":
      return `${labelPrefix}\ntarget\n${describeTargetSelection(a.value.selection)}\nrange ${describeAttachmentRange(range, a.value.rangeOrigin)}`;
    case "area": {
      const originLabel = describeAreaOrigin(
        a.value.origin,
        range,
        a.value.rangeOrigin,
      );
      const occupantLabel = describeAreaOccupantDispositionFilter(
        a.value.occupantDispositionFilter,
      );
      const perceptionLabel = describeAreaOccupantPerceptionFilter(
        a.value.occupantPerceptionFilter,
      );
      const exclusionLabel = describeAreaExclusions(a.value.excludedAreas);
      const unaffectedLabel = describeAreaUnaffectedCreatures(
        a.value.unaffectedCreatures,
      );
      return `${labelPrefix}\narea\n${describeAreaShape(a.value.shape)}\n${originLabel}${occupantLabel}${perceptionLabel}${exclusionLabel}${unaffectedLabel}`;
    }
    case "mark": {
      const transferLabel = a.value.transfer
        ? `\ntransfer on ${describeTransferEvent(a.value.transfer)} (${a.value.transfer.cost.kind})`
        : "";
      return `${labelPrefix}\nmark\n${describeTargetSelection(a.value.selection)}\nrange ${describeAttachmentRange(range, a.value.rangeOrigin)}${transferLabel}`;
    }
    case "object": {
      const countLabel = a.value.count === 2 ? "2 objects" : "object";
      const filterLabel = describeObjectFilter(a.value.filter);
      return `${labelPrefix}\n${countLabel}${filterLabel}\nrange ${describeAttachmentRange(range, a.value.rangeOrigin)}`;
    }
    case "held_weapon":
      return `${labelPrefix}\n${describeHeldWeaponAttachment(a.value)}`;
    case "location":
      return `${labelPrefix}\nlocation\n${a.value.description}\nrange ${describeAttachmentRange(range, a.value.rangeOrigin)}`;
    case "caster_target_bond":
      return `${labelPrefix}\n${describeCasterTargetBondAttachment(a.value, range)}`;
    case "spell_spatial_manifestation":
      return `${labelPrefix}\n${describeSpellSpatialManifestationAttachment(a.value, range)}`;
  }
  /* v8 ignore start -- @preserve -- decoded attachment-hole values are exhausted above; another tag is malformed */
  {
    const _: never = a.value;
    throw new Error(`unhandled attachment hole value: ${String(_)}`);
  }
  /* v8 ignore stop -- @preserve */
}

type SpellSpatialManifestationAttachmentDescriptionInput =
  | Extract<Attachment, { readonly kind: "spell_spatial_manifestation" }>
  | (Extract<Attachment, { readonly kind: "hole" }>["value"] & {
      readonly kind: "spell_spatial_manifestation";
    });

function spatialManifestationLines(
  manifestation: SpellSpatialManifestationAttachmentDescriptionInput["manifestation"],
): readonly string[] {
  switch (manifestation.appearance) {
    case "spectral_guardian":
      return [
        `size: ${manifestation.creatureSize}`,
        `appearance: ${manifestation.appearance}`,
        `form: ${manifestation.form}`,
        `occupancy: ${manifestation.occupancy}`,
        `durability: ${manifestation.durability}`,
        `motion: ${manifestation.motion}`,
      ];
    case "spectral_animals_pack":
      return [
        `size: ${manifestation.creatureSize}`,
        `appearance: ${manifestation.appearance}`,
        `tangibility: ${manifestation.tangibility}`,
        `form choice: ${manifestation.formChoice.chooser} ${manifestation.formChoice.domain}`,
      ];
    case "phantom_watchdog":
      return [
        `appearance: ${manifestation.appearance}`,
        `tangibility: ${manifestation.tangibility}`,
        `durability: ${manifestation.durability}`,
        `visible to: ${manifestation.visibleTo}`,
        `truesight ${manifestation.truesightFeet} ft`,
        `${manifestation.alarm.kind}: ${manifestation.alarm.minimumCreatureSize} or larger creature within ${manifestation.alarm.creatureWithinFeet} ft unless ${manifestation.alarm.unless}`,
      ];
  }
}

export function describeSpellSpatialManifestationAttachment(
  attachment: SpellSpatialManifestationAttachmentDescriptionInput,
  range: Range,
): string {
  return [
    "spell_spatial_manifestation",
    ...spatialManifestationLines(attachment.manifestation),
    `placement: ${attachment.placement.chooser} visible unoccupied space within ${describeAttachmentRange(range, attachment.rangeOrigin)}`,
  ].join("\n");
}

export function describeCasterTargetBondAttachment(
  attachment:
    | Extract<Attachment, { readonly kind: "caster_target_bond" }>
    | Extract<
        Extract<Attachment, { readonly kind: "hole" }>["value"],
        { readonly kind: "caster_target_bond" }
      >,
  range: Range,
): string {
  return [
    "caster_target_bond",
    `bond range: caster-target within ${attachment.range.feet} ft`,
    describeAttachmentHole(attachment.target, range),
  ].join("\n");
}

export function describeHeldWeaponAttachment(
  attachment:
    | Extract<Attachment, { readonly kind: "held_weapon" }>
    | Extract<
        Extract<Attachment, { readonly kind: "hole" }>["value"],
        { readonly kind: "held_weapon" }
      >,
): string {
  return `held_weapon\nheld by ${attachment.heldBy}\n${attachment.weaponIds.join(" or ")}`;
}

export function describeObjectFilter(f: ObjectFilter | undefined): string {
  if (f === undefined) return "";
  const parts: string[] = [];
  if (f.objectKind !== undefined) parts.push(f.objectKind);
  if (f.magicality !== undefined) parts.push(f.magicality);
  if (f.material !== undefined) parts.push(f.material);
  if (f.visibility === "caster_can_see") parts.push("caster_can_see");
  if (f.manufactured === true) parts.push("manufactured");
  if (f.maxWeightPounds !== undefined) {
    parts.push(`max_${f.maxWeightPounds}_lb`);
  }
  if (f.maxSize !== undefined) parts.push(`${f.maxSize}_or_smaller`);
  if (f.accessPreventionMeans !== undefined) {
    parts.push(`${f.accessPreventionMeans}_access_prevention`);
  }
  Match.value(f.targetRelation).pipe(
    Match.when("loose", () => {
      parts.push("loose");
    }),
    Match.when("not_worn_or_carried", () => {
      parts.push("not_worn_or_carried");
    }),
    Match.when(undefined, () => {}),
    /* v8 ignore start -- @preserve -- ObjectFilter targetRelation accepts only the two handled tags or omission */
    Match.orElse((unhandled) => {
      const _: never = unhandled;
      throw new Error(`unhandled targetRelation: ${String(_)}`);
    }),
    /* v8 ignore stop -- @preserve */
  );
  return parts.length > 0 ? `\nfilter: ${parts.join(", ")}` : "";
}

export function describeDamageTypeRef(d: DamageTypeRef): string {
  if (typeof d === "string") return d;
  if (d.kind === "all_damage_types") return "all damage types";
  if (d.kind === "hole") {
    return `${describeDamageTypeRef(d.value)}${d.label !== undefined ? ` [hole: ${d.label}]` : " [hole]"}`;
  }
  if (d.kind === "same_choice_as") return `same choice as ${d.holeId}`;
  if (d.kind === "choice_table") {
    const options = d.options
      .map((option) => `${option.displayName}: ${option.damageType}`)
      .join(" | ");
    return `${d.label} [${d.holeId}] (${options})`;
  }
  if (d.kind === "same_table_choice_as") {
    const options = d.options
      .map((option) => `${option.displayName}: ${option.damageType}`)
      .join(" | ");
    return `same table choice as ${d.holeId} (${options})`;
  }
  /* v8 ignore start -- @preserve -- the valid choice arm is directly asserted in tracer-rule-labels.test.ts, while anything after it is malformed DamageTypeRef input; V8 merges both into one aggregate branch */
  if (d.kind === "choice")
    return `${d.label} (choose: ${d.options.join(" | ")})`;
  const _: never = d;
  throw new Error(`unhandled damage type ref: ${String(_)}`);
}
/* v8 ignore stop -- @preserve */

function describeMaxCreatureSize(s: TargetSelection): string {
  return "maxCreatureSize" in s && s.maxCreatureSize !== undefined
    ? `\ncreature size: ${s.maxCreatureSize} or smaller`
    : "";
}

function describeComprehension(s: TargetSelection): string {
  return "comprehension" in s && s.comprehension !== undefined
    ? `\ncomprehension: ${s.comprehension}`
    : "";
}

export function describeTargetSelection(s: TargetSelection): string {
  const targetKinds =
    "targetKinds" in s &&
    s.targetKinds !== undefined &&
    s.targetKinds.length > 0
      ? `\ntarget: ${s.targetKinds.join("/")}`
      : "";
  const typeFilter =
    "typeFilter" in s && s.typeFilter !== undefined && s.typeFilter.length > 0
      ? `\ntype: ${s.typeFilter.join("/")}`
      : "";
  const creatureSizeFilter =
    "creatureSizeFilter" in s
      ? `\ncreature size: ${s.creatureSizeFilter.kind} ${s.creatureSizeFilter.creatureSize}`
      : "";
  const maxCreatureSize = describeMaxCreatureSize(s);
  const objectFilter =
    "objectFilter" in s ? describeObjectFilter(s.objectFilter) : "";
  const stateFilter =
    "stateFilter" in s &&
    s.stateFilter !== undefined &&
    s.stateFilter.length > 0
      ? `\nstate: ${s.stateFilter.join("/")}`
      : "";
  const disposition =
    "disposition" in s ? `\ndisposition: ${s.disposition}` : "";
  const creatureDisposition =
    "creatureDisposition" in s && s.creatureDisposition !== undefined
      ? `\ncreature disposition: ${s.creatureDisposition}`
      : "";
  const objectOrLocationMaxDimension =
    "objectOrLocationMaxDimensionFeet" in s
      ? `\nobject/location max dimension: ${s.objectOrLocationMaxDimensionFeet} ft`
      : "";
  const castingRequirement =
    "castingRequirement" in s && s.castingRequirement !== undefined
      ? `\ncasting requirement: ${describeTargetCastingRequirement(s.castingRequirement)}`
      : "";
  const relativePosition =
    "relativePosition" in s && s.relativePosition !== undefined
      ? `\nrelative: ${describeTargetRelativePosition(s.relativePosition)}`
      : "";
  const visibility =
    "visibility" in s && s.visibility !== undefined
      ? `\nvisibility: ${s.visibility}`
      : "";
  if (s.mode === "one") {
    return `one${targetKinds}${typeFilter}${creatureSizeFilter}${maxCreatureSize}${objectFilter}${stateFilter}${disposition}${creatureDisposition}${objectOrLocationMaxDimension}${castingRequirement}${relativePosition}${visibility}${describeComprehension(s)}`;
  }
  if (s.mode === "any_number")
    return `any_number${targetKinds}${typeFilter}${creatureSizeFilter}${maxCreatureSize}${objectFilter}${stateFilter}${disposition}${creatureDisposition}${objectOrLocationMaxDimension}${castingRequirement}${relativePosition}${visibility}`;
  const repeats = s.repeatsAllowed === true ? " (repeats allowed)" : "";
  return `choose_up_to: ${describeScaling(s.count)}${repeats}${targetKinds}${typeFilter}${creatureSizeFilter}${maxCreatureSize}${objectFilter}${stateFilter}${disposition}${creatureDisposition}${objectOrLocationMaxDimension}${castingRequirement}${relativePosition}${visibility}`;
}

function describeTargetRelativePosition(r: TargetRelativePosition): string {
  return `within ${r.feet} ft of attachment ${r.attachmentHoleId}`;
}

function describeTargetCastingRequirement(
  requirement: TargetCastingRequirement,
): string {
  return Match.value(requirement).pipe(
    Match.when(
      { kind: "remain_within_spell_range_for_entire_casting" },
      () => "remain within spell range for entire casting",
    ),
    Match.exhaustive,
  );
}

export function describeAreaOrigin(
  o: AreaOrigin,
  range: Range,
  rangeOrigin: AttachmentRangeOrigin | undefined,
): string {
  switch (o.kind) {
    case "point_within_range":
      return `origin: point within ${describeAttachmentRange(range, rangeOrigin)}`;
    case "point_or_object_within_range":
      return `origin: point, or object ${o.objectTargetRelation.replaceAll("_", " ")}, within ${describeAttachmentRange(range, rangeOrigin)}`;
    case "visible_point_within_range":
      return `origin: visible point within ${describeAttachmentRange(range, rangeOrigin)}`;
    case "on_primary_target":
      return "origin: primary target";
    case "on_attached_creature":
      return "origin: attached creature";
    case "self":
      return "origin: caster (self)";
  }
  /* v8 ignore start -- @preserve -- AreaOrigin is a decoded tagged union exhausted above */
  {
    const _: never = o;
    throw new Error(`unhandled area origin: ${String(_)}`);
  }
  /* v8 ignore stop -- @preserve */
}

export function describeAttachmentRange(
  range: Range,
  origin: AttachmentRangeOrigin | undefined,
): string {
  const base = describeRange(range);
  return (origin ?? "caster") === "caster" ? base : `${base} from spell sensor`;
}

export function describeAreaOccupantDispositionFilter(
  filter: AreaOccupantDispositionFilter | undefined,
): string {
  switch (filter) {
    case undefined:
      return "";
    case "friendly_to_source":
      return "\naffects: friendly creatures";
    case "hostile_to_source":
      return "\naffects: hostile creatures";
  }
  /* v8 ignore start -- @preserve -- decoded disposition filters permit only the two handled values or omission */
  {
    const _: never = filter;
    throw new Error(`unhandled area occupant disposition filter: ${String(_)}`);
  }
  /* v8 ignore stop -- @preserve */
}

export function describeAreaOccupantPerceptionFilter(
  filter: AreaOccupantPerceptionFilter | undefined,
): string {
  switch (filter) {
    case undefined:
      return "";
    case "can_see_area_effect":
      return "\naffects: creatures that can see the area effect";
  }
  /* v8 ignore start -- @preserve -- decoded perception filters permit only the handled value or omission */
  {
    const _: never = filter;
    throw new Error(`unhandled area occupant perception filter: ${String(_)}`);
  }
  /* v8 ignore stop -- @preserve */
}

export function describeAreaExclusions(
  excludedAreas: AreaExclusion | undefined,
): string {
  if (excludedAreas === undefined) return "";
  return Match.value(excludedAreas).pipe(
    Match.when(
      { chooser: "caster" },
      (areaExclusion) =>
        `\nexcludes: caster-chosen ${areaExclusion.count.replaceAll("_", " ")} areas, size ${areaExclusion.size}`,
    ),
    Match.exhaustive,
  );
}

export function describeAreaUnaffectedCreatures(
  unaffectedCreatures: AreaUnaffectedCreatureDesignation | undefined,
): string {
  if (unaffectedCreatures === undefined) return "";
  return `\nunaffected: creatures the ${unaffectedCreatures.designatedBy} designates at ${unaffectedCreatures.designatedAt}`;
}

export function describeAreaShape(s: AreaShapeSpec): string {
  if (s.kind !== "choice") return describeAreaShapeFixed(s);
  return `choice of:\n  ${s.options.map(describeAreaShapeFixed).join("\n  ")}`;
}

export function describeCubeArea(sideFeet: number): string {
  return `cube ${sideFeet} ft side`;
}

export function describeAreaShapeFixed(s: AreaShapeDescriptor): string {
  return Match.value(s).pipe(
    Match.discriminatorsExhaustive("kind")({
      sphere: (shape) =>
        `sphere r=${describeAreaDimension(shape.radiusFeet)} ft`,
      circle: (shape) =>
        `circle r=${describeAreaDimension(shape.radiusFeet)} ft`,
      sphere_cluster: (shape) =>
        `${shape.count} spheres r=${describeAreaDimension(shape.radiusFeet)} ft (${shape.overlapResolution})`,
      cone: (shape) => `cone ${shape.lengthFeet} ft`,
      cube: (shape) => describeCubeArea(shape.sideFeet),
      ground_square: (shape) => `ground square ${shape.sideFeet} ft side`,
      cube_cluster: (shape) => {
        const contiguity = shape.contiguous === true ? ", contiguous" : "";
        return `up to ${shape.maxCubes} cubes (${shape.sideFeet} ft side${contiguity})`;
      },
      cylinder: (shape) =>
        `cylinder r=${describeAreaDimension(shape.radiusFeet)} ft h=${shape.heightFeet} ft`,
      emanation: (shape) =>
        `emanation r=${describeAreaDimension(shape.radiusFeet)} ft`,
      line: (shape) => `line ${shape.lengthFeet} ft × ${shape.widthFeet} ft`,
      wall_volume: (shape) =>
        `wall ${shape.maxLengthFeet} ft × ${shape.maxHeightFeet} ft × ${shape.thicknessFeet} ft`,
      wall_ring: (shape) =>
        `ringed wall ${shape.maxDiameterFeet} ft diameter × ${shape.maxHeightFeet} ft × ${shape.thicknessFeet} ft`,
    }),
  );
}

export type AreaDimension = Extract<
  AreaShapeDescriptor,
  { readonly radiusFeet: unknown }
>["radiusFeet"];

export function describeAreaDimension(value: AreaDimension): string {
  if (typeof value === "number") return String(value);

  return `${value.base} + ${value.perLevel}/level above L${value.startingAtLevel}`;
}

export function describeDelta_(d: DiceExprDelta, base: DiceExpr): string {
  const parts: string[] = [];
  if (d.dice !== undefined)
    parts.push(`${d.dice}d${d.dieSize ?? base.dieSize}`);
  if (d.dieSize !== undefined && d.dice === undefined)
    parts.push(`die size ${d.dieSize}`);
  if (d.flat !== undefined) parts.push(`${d.flat} flat`);
  return parts.join(" + ");
}

export function describeModifyAcSetBase(
  effect: Extract<EffectAtom, { readonly kind: "modify_ac_set_base" }>,
): string {
  switch (effect.formula.kind) {
    case "base_plus_dex":
      return `${effect.formula.base} + DEX mod`;
    case "base_plus_dex_con":
      return `${effect.formula.base} + DEX mod + CON mod`;
    case "base_plus_dex_wis":
      return `${effect.formula.base} + DEX mod + WIS mod`;
    case "base_plus_dex_cha":
      return `${effect.formula.base} + DEX mod + CHA mod`;
  }
  /* v8 ignore start -- @preserve -- the decoded AC base formula union is exhausted above */
  {
    const _exhaustive: never = effect.formula;
    throw new Error(`unhandled AC base formula: ${String(_exhaustive)}`);
  }
  /* v8 ignore stop -- @preserve */
}

export type SurfaceChoiceCount =
  | ClassLevelChoiceCount
  | Extract<
      ClassFeatureMechanics,
      { readonly family: "feature_choice" }
    >["choiceCount"]
  | Extract<EffectAtom, { readonly kind: "grant_expertise" }>["choiceCount"];
type ExpertiseSkillSource = Extract<
  EffectAtom,
  { readonly kind: "grant_expertise" }
>["skills"];

export function describeClassLevelChoiceCount(
  choiceCount: SurfaceChoiceCount,
): string {
  return Match.value(choiceCount).pipe(
    Match.when(
      { kind: "class_level_additional_choices" },
      (count) =>
        `choose ${count.initial} at acquisition; ` +
        count.increases
          .map((increase) => `L${increase.atLevel}: +${increase.choose}`)
          .join(", "),
    ),
    Match.when(
      { kind: "class_level_total_choices" },
      (count) =>
        `choose by class level: ${count.levels
          .map((level) => `L${level.atLevel}: ${level.total}`)
          .join(", ")}`,
    ),
    Match.exhaustive,
  );
}

export function describeExpertiseSkillSource(
  skills: ExpertiseSkillSource,
): string {
  return Match.value(skills).pipe(
    Match.when(
      { kind: "owned_skill_proficiencies_without_expertise" },
      () => "owned skill proficiencies without Expertise",
    ),
    Match.when(
      { kind: "listed_owned_skill_proficiencies_without_expertise" },
      (listed) =>
        "listed owned skill proficiencies without Expertise: " +
        listed.skills.join(", "),
    ),
    Match.exhaustive,
  );
}

export function describeContainerStorage(
  storage: Extract<
    EffectAtom,
    { readonly kind: "container_storage" }
  >["storage"],
): string {
  const lines = [
    "container_storage",
    `capacity: ${storage.maxWeightPounds} lb / ${storage.maxVolumeCubicFeet} cu ft`,
  ];
  if (storage.weightOverridePounds !== undefined) {
    lines.push(`carry weight: ${storage.weightOverridePounds} lb`);
  }
  if (storage.airSupply !== undefined) {
    lines.push(`air: ${storage.airSupply.sharedMinutes} min shared`);
  }
  if (storage.extradimensional === true) {
    lines.push("extradimensional");
  }
  return lines.join("\n");
}

export function describeProficiencyGrant(grant: ProficiencyGrant): string {
  switch (grant.kind) {
    case "none":
      return "none";
    case "fixed":
      return grant.proficiencies
        .map(describeProficiencyGrantSubject)
        .join(", ");
    case "choice":
      return `choose ${grant.count}: ${grant.options
        .map(describeProficiencyGrantSubject)
        .join(", ")}`;
    case "mixed":
      return [
        grant.fixed.map(describeProficiencyGrantSubject).join(", "),
        `choose ${grant.choice.count}: ${grant.choice.options
          .map(describeProficiencyGrantSubject)
          .join(", ")}`,
      ].join("; ");
    case "mixed_choices":
      return [
        grant.fixed.map(describeProficiencyGrantSubject).join(", "),
        ...grant.choices.map(
          (choice) =>
            `choose ${choice.count} (${choice.choiceKey}): ${choice.options
              .map(describeProficiencyGrantSubject)
              .join(", ")}`,
        ),
      ].join("; ");
  }
  /* v8 ignore start -- @preserve -- ProficiencyGrant is a decoded tagged union exhausted above */
  {
    const _exhaustive: never = grant;
    return _exhaustive;
  }
  /* v8 ignore stop -- @preserve */
}

export function describeToolProficiencyGrant(
  grant: ToolProficiencyGrant,
): string {
  switch (grant.kind) {
    case "none":
      return "none";
    case "fixed":
      return grant.proficiencies
        .map(describeToolProficiencyGrantSubject)
        .join(", ");
    case "choice":
      return `choose ${grant.count}: ${grant.options
        .map(describeToolProficiencyGrantSubject)
        .join(", ")}`;
  }
  /* v8 ignore start -- @preserve -- ToolProficiencyGrant is a decoded tagged union exhausted above */
  {
    const _exhaustive: never = grant;
    return _exhaustive;
  }
  /* v8 ignore stop -- @preserve */
}

export function describeProficiencyGrantSubject(
  subject: ProficiencyGrantSubject,
): string {
  switch (subject.kind) {
    case "skill":
      return `${subject.skill} skill`;
    case "weapon_category":
      return `${subject.category} weapons`;
    case "armor_category":
      return `${subject.category} armor`;
    case "tool":
      return `${subject.toolId} tool`;
    case "tool_category":
      return `${subject.category} tools`;
  }
  /* v8 ignore start -- @preserve -- ProficiencyGrantSubject is a decoded tagged union exhausted above */
  {
    const _exhaustive: never = subject;
    return _exhaustive;
  }
  /* v8 ignore stop -- @preserve */
}

export function describeToolProficiencyGrantSubject(
  subject: ToolProficiencyGrantSubject,
): string {
  switch (subject.kind) {
    case "tool":
      return `${subject.toolId} tool`;
    case "tool_category":
      return `${subject.category} tool`;
  }
  /* v8 ignore start -- @preserve -- ToolProficiencyGrantSubject is a decoded tagged union exhausted above */
  {
    const _exhaustive: never = subject;
    return _exhaustive;
  }
  /* v8 ignore stop -- @preserve */
}

export function describeDc(d: DcSource): string {
  switch (d.kind) {
    case "caster_spell_save_dc":
      return "caster spell save DC";
    case "fixed":
      return `fixed DC ${d.dc}`;
    case "weapon_attack_dc":
      return `${d.base} + ability mod + PB (weapon attack)`;
    case "innate_dc":
      return `${d.base} + ${d.ability.toUpperCase()} mod + PB`;
  }
  /* v8 ignore start -- @preserve -- DcSource is a decoded tagged union exhausted above */
  {
    const _: never = d;
    throw new Error(`unhandled dc source: ${String(_)}`);
  }
  /* v8 ignore stop -- @preserve */
}

// ============================================================
// Shared helpers
// ============================================================

export type IdGen = (prefix: string) => TraceNodeId;

export function idGen(): IdGen {
  let n = 0;
  return (prefix: string) => {
    // IdGen is the tracer's branded-ID boundary; graph membership is not implied.
    return `${prefix}${++n}` as TraceNodeId;
  };
}

export function describeScaling(
  s: number | SlotScaling<number> | ThresholdTiers<number>,
): string {
  if (typeof s === "number") return `${s} (fixed)`;
  if (s.kind === "threshold_tiers") {
    const tiers = s.tiers
      .map((tier) => `${tier.value} @ ${s.axis} ${tier.atLevel}`)
      .join(", ");
    return `${s.base} base; ${tiers}`;
  }
  return `${s.base} + ${s.perSlotAboveBase} per slot above ${s.baseLevel}`;
}

// §A14: grant_speed.feet may link to another speed stat instead of a
// fixed distance. Spider Climb: Climb Speed equal to walk Speed.
export function describeLinkedSpeed(l: LinkedSpeed): string {
  switch (l.kind) {
    case "walk_speed":
      return "= walk speed";
  }
  /* v8 ignore start -- @preserve -- LinkedSpeed currently has one decoded tag, so another tag is malformed */
  {
    const _exhaustive: never = l.kind;
    throw new Error(`unhandled linked speed: ${String(_exhaustive)}`);
  }
  /* v8 ignore stop -- @preserve */
}

export function describeRange(r: Range): string {
  switch (r.kind) {
    case "self":
      return "Self";
    case "touch":
      return "Touch";
    case "unlimited":
      return "Unlimited";
    case "point":
      return `${r.feet} ft`;
  }
  /* v8 ignore start -- @preserve -- Range is a decoded tagged union exhausted above */
  {
    const _exhaustive: never = r;
    throw new Error(`unhandled range: ${String(_exhaustive)}`);
  }
  /* v8 ignore stop -- @preserve */
}

export function describeDurationValue(
  d: TimeSpanDurationValue | HalfClassLevelRoundedDownHoursDurationValue,
): string {
  if ("kind" in d) {
    return "half class level rounded down hours";
  }
  const duration = timeSpanDuration(d);
  /* v8 ignore start -- @preserve -- decoded positive integer time spans always convert; the fallback requires malformed numeric input */
  const base = Result.isSuccess(duration)
    ? formatTimeSpanDuration(duration.success)
    : `${d.amount} ${d.unit}${d.amount === 1 ? "" : "s"}`;
  /* v8 ignore stop -- @preserve */
  if (d.upcastTiers === undefined || d.upcastTiers.length === 0) return base;
  const tiers = d.upcastTiers
    .map(
      (t) =>
        `${t.amount} ${d.unit}${t.amount === 1 ? "" : "s"} @ slot ≥ ${t.atSlot}`,
    )
    .join(", ");
  return `${base}\nupcast: ${tiers}`;
}

export function formatElapsedHours(hours: number): string {
  const ticks = elapsedTimeTicksFromHours(hours);
  /* v8 ignore start -- @preserve -- callers supply decoded finite hour counts; the fallback requires malformed numeric input */
  return Result.isSuccess(ticks)
    ? formatElapsedTimeTicks(ticks.success)
    : `${hours} hour${hours === 1 ? "" : "s"}`;
  /* v8 ignore stop -- @preserve */
}

export function describeConditionChoice(
  c:
    | string
    | ReadonlyArray<string>
    | { readonly kind: "choose"; readonly from: ReadonlyArray<string> },
): string {
  if (typeof c === "string") return c;
  if (Array.isArray(c)) return `${c.join(", ")} (all)`;
  const choose = c as { kind: "choose"; from: ReadonlyArray<string> };
  return `${choose.from.join(" OR ")} (caster choice)`;
}

export function describeConditionList(
  conditions: ReadonlyArray<string>,
): string {
  return conditions.length === 1 ? conditions[0] : `[${conditions.join(", ")}]`;
}

export function describeOngoingPredicate(
  p: import("../surface/types.ts").OngoingPredicate,
): string {
  switch (p.kind) {
    case "attached_bond_within_range":
      return "attached bond within range";
    case "at_hp_threshold":
      switch (p.comparison) {
        case "lte":
          return `HP <= ${p.threshold}`;
        case "eq":
          return `HP = ${p.threshold}`;
        case "gte":
          return `HP >= ${p.threshold}`;
      }
      /* v8 ignore start -- @preserve -- the decoded HP comparison union is exhausted above */
      {
        const _exhaustive: never = p.comparison;
        throw new Error(`unhandled HP comparison: ${String(_exhaustive)}`);
      }
    /* v8 ignore stop -- @preserve */
    case "has_condition":
      return `has condition: ${p.condition}`;
    case "spell_created_held_object_active":
      return "spell-created held object active";
    case "table_witnessed_attachment_within_spell_range":
      return "table-witnessed attachment within spell range";
    case "caster_within_feet_of_attachment":
      return `caster within ${p.feet} ft of attachment`;
  }
  /* v8 ignore start -- @preserve -- OngoingPredicate is a decoded tagged union exhausted above */
  {
    const _exhaustive: never = p;
    throw new Error(`unhandled ongoing predicate: ${String(_exhaustive)}`);
  }
  /* v8 ignore stop -- @preserve */
}

/** What ends an effect early: a spell's own triggers, or its bearer's choice. */
type EarlyEndTrigger =
  | DurationEndTrigger
  | Extract<ShapeShiftRevertTrigger, { readonly kind: "dismissed_by_target" }>;

export function describeEarlyEnd(
  triggers: ReadonlyArray<EarlyEndTrigger> | undefined,
): string {
  if (triggers === undefined || triggers.length === 0) return "";
  const names = triggers.map(describeEarlyEndTrigger).join(", ");
  return `\nor early on: ${names}`;
}

export function describeTimedPermanentAfter(
  permanentAfter: TimedPermanentAfter | undefined,
): string {
  if (permanentAfter === undefined) return "";
  return Match.value(permanentAfter).pipe(
    Match.when(
      { kind: "repeated_casts" },
      (repeatedCasts) =>
        `\npermanent after ${repeatedCasts.count} ${repeatedCasts.cadence} casts on ${repeatedCasts.target}; ends on: ${repeatedCasts.endsOn.join(", ")}`,
    ),
    Match.exhaustive,
  );
}

const DURATION_END_TRIGGER_LABELS = {
  target_makes_attack_roll: "target_makes_attack_roll",
  target_deals_damage: "target_deals_damage",
  target_casts_spell: "target_casts_spell",
  target_dons_armor: "target_dons_armor",
  target_damaged_by_caster_or_ally: "target_damaged_by_caster_or_ally",
  target_takes_damage: "target_takes_damage",
  target_completes_suggested_activity: "target_completes_suggested_activity",
  caster_recasts_spell: "caster_recasts_spell",
  area_dispersed_by_strong_wind: "area_dispersed_by_strong_wind",
  caster_lets_go_of_attached_weapon: "caster_lets_go_of_attached_weapon",
  caster_drops_to_0_hp: "caster drops to 0 HP",
  attached_bond_exceeds_range: "attached bond exceeds range",
  spell_cast_again_on_connected_creature:
    "spell cast again on connected creature",
} as const satisfies Record<
  Exclude<
    DurationEndTrigger["kind"],
    | "spell_has_dealt_total_damage"
    | "caster_separated_from_spatial_manifestation"
  >,
  string
>;

function describeEarlyEndTrigger(trigger: EarlyEndTrigger): string {
  if (trigger.kind === "dismissed_by_target")
    return `dismissed_by_target:${trigger.action}`;
  if (trigger.kind === "spell_has_dealt_total_damage") {
    return `spell has dealt ${trigger.amount} damage`;
  }
  return trigger.kind === "caster_separated_from_spatial_manifestation"
    ? `caster and spatial manifestation more than ${trigger.beyondFeet} ft apart`
    : DURATION_END_TRIGGER_LABELS[trigger.kind];
}

export function describeSpellAccessMode(m: SpellAccessMode): string {
  if (typeof m === "string") {
    switch (m) {
      case "prepared_once_per_long_rest":
        return "prepared + 1/long rest free cast";
      case "known_once_per_long_rest":
        return "known + 1/long rest free cast";
    }
    return m;
  }
  switch (m.kind) {
    case "charge_cast": {
      const chargesAt = (k: number): number =>
        m.baseCharges + m.perLevelCharges * (k - m.minLevel);
      if (m.minLevel === m.maxLevel) {
        const n = chargesAt(m.minLevel);
        const label = n === 1 ? "1 charge" : `${n} charges`;
        return `charge_cast L${m.minLevel}, ${label} per cast`;
      }
      const lo = chargesAt(m.minLevel);
      const hi = chargesAt(m.maxLevel);
      return (
        `charge_cast L${m.minLevel}–L${m.maxLevel}, ` +
        `${lo}–${hi} charges (${m.baseCharges} + ${m.perLevelCharges}/level)`
      );
    }
  }
  /* v8 ignore start -- @preserve -- non-string SpellAccessMode has one decoded tag, so another tag is malformed */
  {
    const _exhaustive: never = m.kind;
    throw new Error(`unhandled spell access mode: ${String(_exhaustive)}`);
  }
  /* v8 ignore stop -- @preserve */
}

export function describeGrantedSpellTargetRestriction(
  restriction: GrantedSpellTargetRestriction | undefined,
): string {
  if (restriction === undefined) return "";
  switch (restriction.kind) {
    case "self_only":
      return "\ntarget: self only";
    case "visible_target_within_feet":
      return `\ntarget: visible target within ${restriction.feet} ft of ${restriction.origin === "caster" ? "caster" : "spell sensor"}`;
  }
  /* v8 ignore start -- @preserve -- GrantedSpellTargetRestriction is a decoded tagged union exhausted above */
  {
    const _exhaustive: never = restriction;
    return _exhaustive;
  }
  /* v8 ignore stop -- @preserve */
}

export function describeGrantedSpellDurationOverride(
  durationOverride: GrantedSpellDurationOverride | undefined,
): string {
  if (durationOverride === undefined) return "";
  const lines: string[] = [];
  if (durationOverride.removeConcentration === true) {
    lines.push("duration override: no concentration");
  }
  if (durationOverride.endsWhenGrantedSpellEnds !== undefined) {
    lines.push(
      `duration override: ends when ${durationOverride.endsWhenGrantedSpellEnds} ends`,
    );
  }
  return lines.length === 0 ? "" : `\n${lines.join("\n")}`;
}

export function describeGrantedSpellDcOverride(
  dcOverride: DcSource | undefined,
): string {
  return dcOverride === undefined
    ? ""
    : `\nDC override: ${describeDc(dcOverride)}`;
}

export function describeGrantedSpellAreaOverride(
  areaOverride: AreaShapeSpec | undefined,
): string {
  return areaOverride === undefined
    ? ""
    : `\narea override: ${describeAreaShape(areaOverride)}`;
}

export function describeWeaponFilter(f: WeaponFilter | undefined): string {
  if (!f) return "";
  switch (f.kind) {
    case "source_item":
      return " [source item only]";
    case "weapon_category":
      return ` [${f.category} weapons only]`;
    case "weapon_property":
      return ` [${f.property} weapons only]`;
    case "specific_item":
      return ` [item only: ${f.itemId}]`;
  }
  /* v8 ignore start -- @preserve -- WeaponFilter is a decoded tagged union exhausted above */
  {
    const _exhaustive: never = f;
    return _exhaustive;
  }
  /* v8 ignore stop -- @preserve */
}

export function describeSkillFilter(f: SkillFilter | undefined): string {
  if (!f) return "";
  switch (f.kind) {
    case "fixed":
      return ` [${f.skills.join(", ")} only]`;
    case "choice":
      return ` [choice: ${f.options.join(", ")}]`;
  }
  /* v8 ignore start -- @preserve -- SkillFilter is a decoded tagged union exhausted above */
  {
    const _exhaustive: never = f;
    return _exhaustive;
  }
  /* v8 ignore stop -- @preserve */
}

export function describeResistanceSourceFilter(
  f: ResistanceSourceFilter | undefined,
): string {
  if (!f) return "";
  const magicality = f.magicality === undefined ? "" : `, ${f.magicality} only`;
  const weapon = describeWeaponFilter(f.weaponFilter);
  return `\nfrom: attacks${weapon}${magicality}`;
}

export function describeSavingThrowSourceFilter(
  f: SavingThrowSourceFilter | undefined,
): string {
  if (!f) return "";
  return "\nsource: spells or other magical effects";
}

export function describeCriticalRangeAttackFilter(
  filter: "weapon_or_unarmed_strike",
): string {
  /* v8 ignore start -- @preserve -- the parameter type admits only the handled literal; the false arm requires malformed input */
  return filter === "weapon_or_unarmed_strike"
    ? "weapons and Unarmed Strikes"
    : (filter satisfies never);
  /* v8 ignore stop -- @preserve */
}

export function describeDelta(d: DiceDelta): string {
  switch (d.kind) {
    case "fixed_number":
      return `${d.sign}${d.amount}`;
    case "fixed_dice":
      // dieSize=1 collapses to a flat bonus (N × 1 = N).
      if (d.dieSize === 1) return `${d.sign}${d.dice}`;
      return `${d.sign}${d.dice}d${d.dieSize}`;
    case "proficiency_bonus":
      return d.scale === "half" ? `${d.sign}½ PB` : `${d.sign}PB`;
    case "ability_modifier":
      return `${d.sign}${d.ability.toUpperCase()} mod${d.minimum === undefined ? "" : ` (min ${d.minimum})`}`;
    case "threshold_tiers":
      return `${d.sign}${d.base} (${d.axis} tiers ${d.tiers
        .map((t) => `L${t.atLevel}:${t.value}`)
        .join(", ")})`;
    case "magic_item_rarity_bonus":
      return `${d.sign}bonus by item rarity (${Object.entries(d.byRarity)
        .map(([rarity, bonus]) => `${rarity}=${bonus}`)
        .join(", ")})`;
  }
  /* v8 ignore start -- @preserve -- DiceDelta is a decoded tagged union exhausted above */
  {
    const _exhaustive: never = d;
    return _exhaustive;
  }
  /* v8 ignore stop -- @preserve */
}

export function describeSignedNumber(value: number): string {
  return value >= 0 ? `+${value}` : String(value);
}

export function capitalizeWords(value: string): string {
  return value.replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

export function describeAbilityCheck(
  ability: Ability | "caster_spellcasting_ability",
  skill: Skill | undefined,
): string {
  const abilityLabel =
    ability === "caster_spellcasting_ability"
      ? "SPELLCASTING"
      : ability.toUpperCase();
  return skill === undefined ? abilityLabel : `${abilityLabel} (${skill})`;
}

export function describeAbilityScoreBounds(
  minimum: number | undefined,
  maximum: number | undefined,
): string {
  return describeNumericBounds(minimum, maximum);
}

export function describeNumericBounds(
  minimum: number | undefined,
  maximum: number | undefined,
): string {
  const parts: string[] = [];
  if (minimum !== undefined) parts.push(`min ${minimum}`);
  if (maximum !== undefined) parts.push(`max ${maximum}`);
  return parts.length === 0 ? "" : `\n${parts.join(", ")}`;
}

export function describeDiceAmount(a: DiceAmount): string {
  switch (a.kind) {
    case "fixed":
      return describeExpr(a.expr);
    case "threshold_tiers":
      return `${describeExpr(a.base)} (tiered by ${a.axis} level)`;
    case "linear_per_level":
      return `${describeExpr(a.base)} (linear per ${a.axis} level)`;
    case "threshold_tiers_exploding_max_die":
      return (
        `${a.baseDice}d${a.dieSize} (tiered by ${a.axis} level; ` +
        `d${a.dieSize} explodes up to spellcasting ability modifier extra dice)`
      );
    case "resource_spent":
      return "= charges spent (player choice)";
    case "proficiency_bonus":
      return "= proficiency bonus";
    case "resource_spent_linear": {
      const maxText =
        a.maximum === undefined ? "" : `, max ${describeExpr(a.maximum)}`;
      return (
        `${describeExpr(a.base)} + ` +
        `${describeDelta_(a.perResource, a.base)} per resource spent${maxText}`
      );
    }
    case "linked": {
      const scale = a.link.scale === "half" ? "half " : "";
      const source =
        a.link.kind === "damage_taken" ? "damage taken" : "damage dealt";
      return `= ${scale}${source}`;
    }
  }
  /* v8 ignore start -- @preserve -- DiceAmount is a decoded tagged union exhausted above */
  {
    const _exhaustive: never = a;
    throw new Error(`unhandled dice amount: ${String(_exhaustive)}`);
  }
  /* v8 ignore stop -- @preserve */
}

export function describeExpr(e: DiceExpr): string {
  const hasDice = e.dice > 0;
  const flat =
    e.flat !== undefined && e.flat !== 0
      ? hasDice
        ? `+${e.flat}`
        : `${e.flat}`
      : "";
  const modLabel =
    e.spellcastingMod === true
      ? "spellcasting mod"
      : e.abilityModifier !== undefined
        ? `${e.abilityModifier.toUpperCase()} mod`
        : "";
  const mod =
    modLabel === "" ? "" : hasDice || flat ? `+${modLabel}` : modLabel;
  const diceStr = hasDice ? `${e.dice}d${e.dieSize}` : "";
  return `${diceStr}${flat}${mod}` || "0";
}

export function describeRandomTableRoll(roll: {
  die: number;
  modifier?: number;
}): string {
  const modifier =
    roll.modifier === undefined || roll.modifier === 0
      ? ""
      : roll.modifier > 0
        ? `+${roll.modifier}`
        : `${roll.modifier}`;
  return `d${roll.die}${modifier}`;
}

export function describeRandomTableOutcomeRange(outcome: {
  min: number;
  max: number;
}): string {
  return outcome.min === outcome.max
    ? `${outcome.min}`
    : `${outcome.min}-${outcome.max}`;
}
