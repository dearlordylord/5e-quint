// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.ranger-tireless
import type {
  StatBlockMechanicsPath as SurfaceStatBlockMechanicsPath,
  UnitMechanicsPath as SurfaceUnitMechanicsPath,
} from "./mechanics-graph-path.ts";
import type { ActivatedAbilityMechanics } from "./schema-nonspell.ts";
import type {
  SrdStatBlockRecord,
  StatBlockSpellInvocationDelta,
} from "./stat-block-types.ts";
import type {
  ClassFeatureRecord,
  SpeciesAncestryBenefitChoiceMechanics,
  SrdSurface,
  SrdUnitRecord,
} from "./types.ts";

export const SURFACE_MECHANICS_ADMISSION_REASONS = [
  "unsupported_mechanics",
  "ambiguous_mechanics",
  "incomplete_graph",
  "no_admitted_procedure",
] as const;

export type SurfaceMechanicsAdmissionReason =
  (typeof SURFACE_MECHANICS_ADMISSION_REASONS)[number];

/**
 * A mechanics issue returned by a static admission profile before catalog
 * installation attaches an authored-record root. Its path is relative to the
 * record's typed mechanics value rather than a persisted diagnostic path.
 */
export type UnitMechanicsAdmissionIssueDraft<
  UnitMechanicsPath extends SurfaceUnitMechanicsPath = SurfaceUnitMechanicsPath,
> = {
  readonly reason: SurfaceMechanicsAdmissionReason;
  readonly mechanicsPath: UnitMechanicsPath;
  readonly message: string;
};

export type StatBlockMechanicsAdmissionIssueDraft<
  StatBlockMechanicsPath extends SurfaceStatBlockMechanicsPath =
    SurfaceStatBlockMechanicsPath,
> = {
  readonly mechanicsPath: StatBlockMechanicsPath;
  readonly message: string;
} & (
  | {
      readonly reason: SurfaceMechanicsAdmissionReason;
      readonly unsupportedSpellInvocationDelta?: never;
    }
  | {
      readonly reason: "unsupported_mechanics";
      readonly unsupportedSpellInvocationDelta: Extract<
        StatBlockSpellInvocationDelta,
        { readonly kind: "duration_override" }
      >;
    }
);

export type UnitMechanicsAdmissionResult<
  UnitMechanicsPath extends SurfaceUnitMechanicsPath = SurfaceUnitMechanicsPath,
> =
  | { readonly tag: "admitted" }
  | {
      readonly tag: "rejected";
      readonly issues: readonly [
        UnitMechanicsAdmissionIssueDraft<UnitMechanicsPath>,
        ...UnitMechanicsAdmissionIssueDraft<UnitMechanicsPath>[],
      ];
    };

export type StatBlockMechanicsAdmissionResult<
  StatBlockMechanicsPath extends SurfaceStatBlockMechanicsPath =
    SurfaceStatBlockMechanicsPath,
> =
  | { readonly tag: "admitted" }
  | {
      readonly tag: "rejected";
      readonly issues: readonly [
        StatBlockMechanicsAdmissionIssueDraft<StatBlockMechanicsPath>,
        ...StatBlockMechanicsAdmissionIssueDraft<StatBlockMechanicsPath>[],
      ];
    };

/** Context-independent mechanics checks supplied by the owning runtimes. */
export type SurfaceMechanicsAdmission<
  UnitMechanicsPath extends SurfaceUnitMechanicsPath = SurfaceUnitMechanicsPath,
  StatBlockMechanicsPath extends SurfaceStatBlockMechanicsPath =
    SurfaceStatBlockMechanicsPath,
> = {
  readonly admitUnit: (input: {
    readonly unit: SrdUnitRecord;
    readonly surface: SrdSurface;
  }) => UnitMechanicsAdmissionResult<UnitMechanicsPath>;
  readonly admitStatBlock: (input: {
    readonly statBlock: SrdStatBlockRecord;
    readonly surface: SrdSurface;
  }) => StatBlockMechanicsAdmissionResult<StatBlockMechanicsPath>;
};

/**
 * How a battle runs a chosen Giant Ancestry benefit: after a hit, as a Reaction
 * that reduces damage, as a Reaction that deals damage back, or as a Bonus
 * Action teleport.
 */
export function giantAncestryBenefitBattleRun(
  option: SpeciesAncestryBenefitChoiceMechanics["options"][number],
): "afterHit" | "damageTaken" | "retaliation" | "teleport" {
  if ("afterHit" in option) return "afterHit";
  if ("damageTaken" in option) return "damageTaken";
  return "retaliation" in option ? "retaliation" : "teleport";
}

export function d20TestFeatureDieOwnUse(
  mechanics: ClassFeatureRecord["mechanics"],
) {
  if (
    mechanics.family !== "d20_test_feature_die" ||
    mechanics.spends.kind !== "own_use" ||
    mechanics.spends.resource.cap.kind !== "ability_modifier" ||
    mechanics.spends.resetCadence.kind !== "long_rest"
  ) {
    return undefined;
  }
  return mechanics.spends;
}

export function shortRestExhaustionActivation(
  mechanics: ClassFeatureRecord["mechanics"],
) {
  if (mechanics.family !== "composite" || mechanics.parts.length !== 2) {
    return undefined;
  }
  const activation = mechanics.parts.find(
    (part) => part.family === "activation",
  );
  if (
    activation === undefined ||
    !mechanics.parts.some(
      (part) => part.family === "rest_triggered_exhaustion_reduction",
    )
  ) {
    return undefined;
  }
  const effects = selfMagicActionEffects(activation);
  if (effects === undefined) return undefined;
  const usage = wisdomUseCountWithLongRestReset(activation);
  if (usage === undefined) return undefined;
  const grant = temporaryHitPointGrant(effects);
  if (grant === undefined) return undefined;
  return {
    resource: usage.resource,
    resetCadence: usage.resetCadence,
    dieSize: grant.dieSize,
    ability: grant.ability,
  };
}

function selfMagicActionEffects({
  activationCost,
  phases,
}: ActivatedAbilityMechanics) {
  const [phase] = phases;
  if (
    activationCost.kind !== "standard_action" ||
    activationCost.action !== "magic" ||
    phases.length !== 1 ||
    phase.kind !== "direct" ||
    phase.attachment.kind !== "self" ||
    phase.effects?.length !== 1
  ) {
    return undefined;
  }
  return phase.effects;
}

function wisdomUseCountWithLongRestReset({
  resource,
  resetCadence,
}: ActivatedAbilityMechanics) {
  if (
    resource?.kind !== "use_count" ||
    resource.cap.kind !== "ability_modifier" ||
    resource.cap.ability !== "wis" ||
    resource.cap.minimum !== 1 ||
    resetCadence?.kind !== "long_rest"
  ) {
    return undefined;
  }
  return { resource, resetCadence };
}

function temporaryHitPointGrant(
  effects: NonNullable<ReturnType<typeof selfMagicActionEffects>>,
) {
  const [effect] = effects;
  if (
    effect?.kind !== "grant_temp_hp" ||
    effect.amount.kind !== "fixed" ||
    effect.amount.expr.dice !== 1 ||
    effect.amount.expr.dieSize !== 8 ||
    effect.amount.expr.abilityModifier !== "wis"
  ) {
    return undefined;
  }
  return {
    dieSize: effect.amount.expr.dieSize,
    ability: effect.amount.expr.abilityModifier,
  };
}
