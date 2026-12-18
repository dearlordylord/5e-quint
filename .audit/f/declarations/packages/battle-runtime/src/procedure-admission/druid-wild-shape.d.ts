import { type ClassLevel, type ReadonlyNonEmptyArray } from "@dnd/shared/types";
import { type UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
import type { AuthoredUnitSource } from "@dnd/surface/surface/types";
import type { CharacterBattleClassLevels } from "../character-class-level.ts";
import type { UnitFeatureProcedureExecution } from "../character-execution-vocabulary.ts";
import type { BattleResourcePoolExecutionRef } from "../identity.ts";
export type DruidWildShapeProcedureExecution = Extract<
  UnitFeatureProcedureExecution,
  {
    readonly kind: "druidWildShapeKnownForm";
  }
>;
export type DruidWildShapeUseCountResourceProjection = {
  readonly kind: "useCount";
  readonly cap: {
    readonly kind: "classLevelThresholdTiers";
    readonly className: "druid";
    readonly base: 2;
    readonly tiers: readonly [
      {
        readonly atLevel: 6;
        readonly value: 3;
      },
      {
        readonly atLevel: 17;
        readonly value: 4;
      },
    ];
  };
  readonly resetCadence: {
    readonly kind: "partialShortFullLong";
    readonly shortRestRefill: 1;
    readonly longRestRefillsAll: true;
  };
};
export type DruidWildShapeProcedureTemplate = {
  readonly kind: "druidWildShapeKnownForm";
  readonly activation: {
    readonly cost: "bonusAction";
    readonly duration: {
      readonly kind: "halfClassLevelRoundedDownHours";
      readonly className: "druid";
    };
    readonly target: "self";
    readonly form: "knownFormsRoster";
    readonly actionRestriction: "noSpellcasting";
    readonly temporaryHitPoints: {
      readonly kind: "classLevel";
      readonly className: "druid";
    };
  };
  readonly knownFormRoster: {
    readonly creatureType: "beast";
    readonly count: {
      readonly kind: "classLevelTotalChoices";
      readonly className: "druid";
      readonly levels: readonly [
        {
          readonly atLevel: 2;
          readonly total: 4;
        },
        {
          readonly atLevel: 4;
          readonly total: 6;
        },
        {
          readonly atLevel: 8;
          readonly total: 8;
        },
      ];
    };
    readonly maxChallengeRating: {
      readonly kind: "classLevelThresholdTiers";
      readonly className: "druid";
      readonly base: 0.25;
      readonly tiers: readonly [
        {
          readonly atLevel: 4;
          readonly value: 0.5;
        },
        {
          readonly atLevel: 8;
          readonly value: 1;
        },
      ];
    };
    readonly flySpeed: {
      readonly kind: "allowedAtClassLevel";
      readonly className: "druid";
      readonly atLevel: 8;
    };
  };
  readonly binding: {
    readonly tag: "required";
    readonly requirements: {
      readonly resource: {
        readonly kind: "sameSourceUseCountResource";
      };
      readonly classLevel: {
        readonly kind: "canonicalClassLevel";
        readonly className: "druid";
        readonly minimumLevel: 2;
      };
    };
  };
};
export declare const DRUID_WILD_SHAPE_FAILED_FACTS: readonly [
  "useCountResource",
  "resetCadence",
  "activationCost",
  "duration",
  "activationPhase",
  "transformation",
  "knownFormRoster",
  "reversion",
  "temporaryHitPoints",
];
export type DruidWildShapeFailedFact =
  (typeof DRUID_WILD_SHAPE_FAILED_FACTS)[number];
export declare const DRUID_WILD_SHAPE_EVIDENCE_CONSUMERS: readonly [
  "battleUseCountResource",
  "battleRestRecovery",
  "wildShapeActionEconomy",
  "wildShapeDuration",
  "wildShapeKnownFormRoster",
  "wildShapeReversion",
  "wildShapeTemporaryHitPoints",
];
export type DruidWildShapeEvidenceConsumer =
  (typeof DRUID_WILD_SHAPE_EVIDENCE_CONSUMERS)[number];
export type DruidWildShapeConsumedEvidence = {
  readonly mechanicsPath: UnitMechanicsPath;
  readonly consumer: DruidWildShapeEvidenceConsumer;
};
export type DruidWildShapeProcedureAdmissionIssue = {
  readonly tag: "druidWildShapeProcedureAdmissionIssue";
  readonly failedFact: DruidWildShapeFailedFact;
  readonly mechanicsPath: UnitMechanicsPath;
  readonly message: string;
};
export type AdmittedDruidWildShapeProcedure = {
  readonly resource: DruidWildShapeUseCountResourceProjection;
  readonly procedure: DruidWildShapeProcedureTemplate;
  readonly evidence: {
    readonly consumed: readonly [
      DruidWildShapeConsumedEvidence & {
        readonly consumer: "battleUseCountResource";
      },
      DruidWildShapeConsumedEvidence & {
        readonly consumer: "battleRestRecovery";
      },
      DruidWildShapeConsumedEvidence & {
        readonly consumer: "wildShapeActionEconomy";
      },
      DruidWildShapeConsumedEvidence & {
        readonly consumer: "wildShapeDuration";
      },
      DruidWildShapeConsumedEvidence & {
        readonly consumer: "wildShapeKnownFormRoster";
      },
      DruidWildShapeConsumedEvidence & {
        readonly consumer: "wildShapeReversion";
      },
      DruidWildShapeConsumedEvidence & {
        readonly consumer: "wildShapeTemporaryHitPoints";
      },
    ];
    readonly unowned: readonly [];
  };
};
export type DruidWildShapeProcedureAdmission =
  | {
      readonly tag: "notBattleOwned";
    }
  | {
      readonly tag: "admitted";
      readonly source: {
        readonly unitId: AuthoredUnitSource["id"];
      };
      readonly projection: AdmittedDruidWildShapeProcedure;
    }
  | {
      readonly tag: "rejected";
      readonly issues: ReadonlyNonEmptyArray<DruidWildShapeProcedureAdmissionIssue>;
    };
export declare function admitDruidWildShapeProcedure(
  unit: AuthoredUnitSource,
): DruidWildShapeProcedureAdmission;
export type DruidWildShapeProcedureBindingInput = {
  readonly resourcePoolRefsByUnitId: ReadonlyMap<
    AuthoredUnitSource["id"],
    BattleResourcePoolExecutionRef
  >;
  readonly classLevels: CharacterBattleClassLevels;
};
export declare const DRUID_WILD_SHAPE_BINDING_ISSUE_REASONS: readonly [
  "sameSourceResourceMissing",
  "canonicalClassLevelMissing",
];
export type DruidWildShapeBindingIssueReason =
  (typeof DRUID_WILD_SHAPE_BINDING_ISSUE_REASONS)[number];
export type DruidWildShapeProcedureBindingIssue = {
  readonly tag: "druidWildShapeProcedureBindingIssue";
  readonly reason: DruidWildShapeBindingIssueReason;
  readonly message: string;
};
export type ReadyDruidWildShapeProcedure = {
  readonly binding: "ready";
  readonly source: {
    readonly kind: "sameSourceResource";
    readonly resourcePoolRef: BattleResourcePoolExecutionRef;
  };
  readonly execution: DruidWildShapeProcedureExecution;
};
export type DruidWildShapeProcedureBinding =
  | {
      readonly tag: "bound";
      readonly procedure: ReadyDruidWildShapeProcedure;
    }
  | {
      readonly tag: "notAvailable";
      readonly reason: "belowAcquisitionLevel";
      readonly className: "druid";
      readonly minimumLevel: 2;
      readonly actualLevel: ClassLevel;
    }
  | {
      readonly tag: "rejected";
      readonly issues: ReadonlyNonEmptyArray<DruidWildShapeProcedureBindingIssue>;
    };
export type DruidWildShapeClassLevelProjection =
  | {
      readonly tag: "projected";
      readonly execution: DruidWildShapeProcedureExecution;
    }
  | {
      readonly tag: "notAvailable";
      readonly reason: "belowAcquisitionLevel";
      readonly className: "druid";
      readonly minimumLevel: 2;
      readonly actualLevel: ClassLevel;
    }
  | {
      readonly tag: "rejected";
      readonly issue: DruidWildShapeProcedureBindingIssue;
    };
export declare function projectDruidWildShapeAtClassLevels(
  admitted: AdmittedDruidWildShapeProcedure,
  classLevels: CharacterBattleClassLevels,
): DruidWildShapeClassLevelProjection;
export declare function bindDruidWildShapeProcedure(
  admitted: {
    readonly sourceUnitId: AuthoredUnitSource["id"];
    readonly projection: AdmittedDruidWildShapeProcedure;
  },
  input: DruidWildShapeProcedureBindingInput,
): DruidWildShapeProcedureBinding;
