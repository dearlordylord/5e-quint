import type {
  StatBlockSpellInvocationDelta,
  StatBlockSpellInvocationDeltas,
} from "@dnd/surface/surface/types";
import { Match } from "effect";

type DeltaOfKind<Kind extends StatBlockSpellInvocationDelta["kind"]> = Extract<
  StatBlockSpellInvocationDelta,
  { readonly kind: Kind }
>;

export type StatBlockSpellInvocationDeltaMissingOwner =
  | {
      readonly kind: "missingTransformationFormCreatureTypeLimitOwner";
      readonly delta: DeltaOfKind<"transformation_form_creature_type_limit">;
    }
  | {
      readonly kind: "missingTemporaryHitPointsOwner";
      readonly delta: DeltaOfKind<"temporary_hit_points">;
    }
  | {
      readonly kind: "missingConcentrationRequirementOwner";
      readonly delta: DeltaOfKind<"concentration_requirement">;
    }
  | {
      readonly kind: "missingEffectTerminationOwner";
      readonly delta: DeltaOfKind<"effect_termination">;
    }
  | {
      readonly kind: "missingCreatedSubstanceSubstitutionOwner";
      readonly delta: DeltaOfKind<"created_substance_substitution">;
    }
  | {
      readonly kind: "missingDurationOverrideOwner";
      readonly delta: DeltaOfKind<"duration_override">;
    }
  | {
      readonly kind: "missingTargetLimitOwner";
      readonly delta: DeltaOfKind<"target_limit">;
    }
  | {
      readonly kind: "missingMovementTraceSuppressionOwner";
      readonly delta: DeltaOfKind<"movement_trace_suppression">;
    }
  | {
      readonly kind: "missingAppearanceOptionsOwner";
      readonly delta: DeltaOfKind<"appearance_options">;
    }
  | {
      readonly kind: "missingApplicationTimingOwner";
      readonly delta: DeltaOfKind<"application_timing">;
    };

type StatBlockSpellInvocationDeltaAdmission =
  | StatBlockSpellInvocationDeltaMissingOwner
  | {
      readonly kind: "armorClassAlreadyIncludesEffect";
      readonly delta: DeltaOfKind<"armor_class_already_includes_effect">;
    };

export function admitStatBlockSpellInvocationDelta(
  delta: StatBlockSpellInvocationDelta,
): StatBlockSpellInvocationDeltaAdmission {
  return Match.value(delta).pipe(
    Match.when(
      { kind: "transformation_form_creature_type_limit" },
      (narrowed) => ({
        kind: "missingTransformationFormCreatureTypeLimitOwner" as const,
        delta: narrowed,
      }),
    ),
    Match.when({ kind: "temporary_hit_points" }, (narrowed) => ({
      kind: "missingTemporaryHitPointsOwner" as const,
      delta: narrowed,
    })),
    Match.when({ kind: "concentration_requirement" }, (narrowed) => ({
      kind: "missingConcentrationRequirementOwner" as const,
      delta: narrowed,
    })),
    Match.when({ kind: "effect_termination" }, (narrowed) => ({
      kind: "missingEffectTerminationOwner" as const,
      delta: narrowed,
    })),
    Match.when({ kind: "created_substance_substitution" }, (narrowed) => ({
      kind: "missingCreatedSubstanceSubstitutionOwner" as const,
      delta: narrowed,
    })),
    Match.when({ kind: "duration_override" }, (narrowed) => ({
      kind: "missingDurationOverrideOwner" as const,
      delta: narrowed,
    })),
    Match.when({ kind: "target_limit" }, (narrowed) => ({
      kind: "missingTargetLimitOwner" as const,
      delta: narrowed,
    })),
    Match.when({ kind: "movement_trace_suppression" }, (narrowed) => ({
      kind: "missingMovementTraceSuppressionOwner" as const,
      delta: narrowed,
    })),
    Match.when({ kind: "appearance_options" }, (narrowed) => ({
      kind: "missingAppearanceOptionsOwner" as const,
      delta: narrowed,
    })),
    Match.when({ kind: "armor_class_already_includes_effect" }, (narrowed) => ({
      kind: "armorClassAlreadyIncludesEffect" as const,
      delta: narrowed,
    })),
    Match.when({ kind: "application_timing" }, (narrowed) => ({
      kind: "missingApplicationTimingOwner" as const,
      delta: narrowed,
    })),
    Match.exhaustive,
  );
}

export function isArmorClassIncludedSpellInvocation(
  deltas: StatBlockSpellInvocationDeltas,
): boolean {
  return (
    deltas.length === 1 &&
    admitStatBlockSpellInvocationDelta(deltas[0]).kind ===
      "armorClassAlreadyIncludesEffect"
  );
}
