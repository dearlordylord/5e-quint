import type {
  StatBlockMechanicsPath as SurfaceStatBlockMechanicsPath,
  UnitMechanicsPath as SurfaceUnitMechanicsPath,
} from "./mechanics-graph-path.ts";
import type {
  SrdStatBlockRecord,
  StatBlockSpellInvocationDelta,
} from "./stat-block-types.ts";
import type { ClassFeatureRecord, SrdSurface, SrdUnitRecord } from "./types.ts";
export declare const SURFACE_MECHANICS_ADMISSION_REASONS: readonly [
  "unsupported_mechanics",
  "ambiguous_mechanics",
  "incomplete_graph",
  "no_admitted_procedure",
];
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
        {
          readonly kind: "duration_override";
        }
      >;
    }
);
export type UnitMechanicsAdmissionResult<
  UnitMechanicsPath extends SurfaceUnitMechanicsPath = SurfaceUnitMechanicsPath,
> =
  | {
      readonly tag: "admitted";
    }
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
  | {
      readonly tag: "admitted";
    }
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
export declare function d20TestFeatureDieOwnUse(
  mechanics: ClassFeatureRecord["mechanics"],
):
  | {
      readonly kind: "own_use";
      readonly resource: {
        readonly kind: "use_count";
        readonly cap:
          | {
              readonly kind: "fixed";
              readonly uses: number;
            }
          | {
              readonly kind: "threshold_tiers";
              readonly axis:
                | "character"
                | "class"
                | "proficiency_bonus"
                | "slot"
                | "subclass";
              readonly base: number;
              readonly tiers: readonly [
                {
                  readonly atLevel: number;
                  readonly value: number;
                },
                ...{
                  readonly atLevel: number;
                  readonly value: number;
                }[],
              ];
            }
          | {
              readonly kind: "linear_per_level";
              readonly axis:
                | "character"
                | "class"
                | "proficiency_bonus"
                | "slot"
                | "subclass";
              readonly base: number;
              readonly perLevel: number;
              readonly startingAtLevel: number;
            }
          | {
              readonly kind: "proficiency_bonus";
            }
          | {
              readonly kind: "ability_modifier";
              readonly ability: "cha" | "con" | "dex" | "int" | "str" | "wis";
              readonly minimum?: number;
            }
          | {
              readonly kind: "unlimited";
            };
      };
      readonly resetCadence:
        | {
            readonly kind: "short_or_long_rest";
          }
        | {
            readonly kind: "long_rest";
          }
        | {
            readonly kind: "short_rest";
          }
        | {
            readonly kind: "partial_short_full_long";
            readonly shortRestRefill: number;
          };
    }
  | undefined;
export declare function shortRestExhaustionActivation(
  mechanics: ClassFeatureRecord["mechanics"],
):
  | {
      resource: {
        readonly kind: "use_count";
        readonly cap:
          | {
              readonly kind: "fixed";
              readonly uses: number;
            }
          | {
              readonly kind: "threshold_tiers";
              readonly axis:
                | "character"
                | "class"
                | "proficiency_bonus"
                | "slot"
                | "subclass";
              readonly base: number;
              readonly tiers: readonly [
                {
                  readonly atLevel: number;
                  readonly value: number;
                },
                ...{
                  readonly atLevel: number;
                  readonly value: number;
                }[],
              ];
            }
          | {
              readonly kind: "linear_per_level";
              readonly axis:
                | "character"
                | "class"
                | "proficiency_bonus"
                | "slot"
                | "subclass";
              readonly base: number;
              readonly perLevel: number;
              readonly startingAtLevel: number;
            }
          | {
              readonly kind: "proficiency_bonus";
            }
          | {
              readonly kind: "ability_modifier";
              readonly ability: "cha" | "con" | "dex" | "int" | "str" | "wis";
              readonly minimum?: number;
            }
          | {
              readonly kind: "unlimited";
            };
      };
      resetCadence: {
        readonly kind: "long_rest";
      };
      dieSize: number;
      ability: "wis";
    }
  | undefined;
