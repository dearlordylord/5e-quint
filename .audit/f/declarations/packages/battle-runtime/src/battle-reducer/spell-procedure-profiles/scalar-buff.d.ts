import {
  armorClass,
  type ArmorClassDelta,
} from "@dnd/shared-algebras/armor-class-algebra";
import type { SpellMechanics } from "@dnd/surface/surface/types";
import {
  type NonNegativeInteger as NonNegativeIntegerType,
  type PositiveInteger as PositiveIntegerType,
  type SpellSlotLevel,
  type HP as HPType,
} from "@dnd/shared/types";
import {
  type HealingSpellActionCost,
  type SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import type { SpellProcedureDeclaration } from "./profile.ts";
import { MovementDeltaFeet, MovementFeet } from "../codec-building-blocks.ts";
import {
  type SpellCanonicalDurationValue,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsFacts,
} from "./spell-mechanics-admission.ts";
import type { UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
type ScalarBuffInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "scalarBuff";
  }
>;
type ScalarBuffMechanics =
  | Extract<
      SpellMechanics,
      {
        readonly family: "activation";
      }
    >
  | Extract<
      SpellMechanics,
      {
        readonly family: "ongoing_effect";
      }
    >;
type ScalarBuffDuration =
  | {
      readonly kind: "instantaneous";
    }
  | (Extract<
      SpellProcedureMechanicsFacts["duration"],
      {
        readonly kind: "timed";
      }
    > & {
      readonly value: SpellCanonicalDurationValue;
    })
  | (Extract<
      SpellProcedureMechanicsFacts["duration"],
      {
        readonly kind: "concentration";
      }
    > & {
      readonly upTo: SpellCanonicalDurationValue;
    });
type ScalarBuffTargetCountProjection =
  | {
      readonly kind: "fixed";
      readonly count: PositiveIntegerType;
    }
  | {
      readonly kind: "linear";
      readonly base: PositiveIntegerType;
      readonly baseLevel: SpellSlotLevel;
      readonly perSlotAboveBase: PositiveIntegerType;
    };
type ScalarBuffTargetingProjection =
  | {
      readonly kind: "self";
    }
  | {
      readonly kind: "targetList";
      readonly count: ScalarBuffTargetCountProjection;
      readonly requiredTargetDisposition: "unrestricted" | "willing";
    };
type ScalarBuffMaxHitPointProjection = {
  readonly base: HPType;
  readonly perLevel: HPType;
  readonly startingAtLevel: PositiveIntegerType;
};
type ScalarBuffDiceExprProjection = {
  readonly dice: NonNegativeIntegerType;
  readonly dieSize: PositiveIntegerType;
  readonly flat: HPType;
};
type ScalarBuffTemporaryHitPointProjection =
  | {
      readonly kind: "fixed";
      readonly expr: ScalarBuffDiceExprProjection;
    }
  | {
      readonly kind: "linear";
      readonly baseDice: NonNegativeIntegerType;
      readonly baseDieSize: PositiveIntegerType;
      readonly baseFlat: HPType;
      readonly perLevelDice: NonNegativeIntegerType;
      readonly perLevelFlat: HPType;
      readonly startingAtLevel: PositiveIntegerType;
    };
type ScalarBuffEffectProjection =
  | {
      readonly kind: "temporaryHitPoints";
      readonly amount: ScalarBuffTemporaryHitPointProjection;
    }
  | {
      readonly kind: "specialSpeedEqualTo";
      readonly speedKind: "climb" | "swim";
    }
  | {
      readonly kind: "specialSpeedFixed";
      readonly speedFeet: MovementFeet;
    }
  | {
      readonly kind: "speedDelta";
      readonly deltaFeet: MovementDeltaFeet;
    }
  | {
      readonly kind: "armorClassBonus";
      readonly bonus: ArmorClassDelta;
    }
  | {
      readonly kind: "armorClassFloor";
      readonly floor: ReturnType<typeof armorClass>;
    }
  | {
      readonly kind: "hitPointMaximumIncrease";
      readonly amount: ScalarBuffMaxHitPointProjection;
    };
type ScalarBuffNonInstantDuration = Exclude<
  ScalarBuffDuration,
  {
    readonly kind: "instantaneous";
  }
>;
type ScalarBuffNonTemporaryEffect = Exclude<
  ScalarBuffEffectProjection,
  {
    readonly kind: "temporaryHitPoints";
  }
>;
type ScalarBuffProfileShape = {
  readonly castingTime: ScalarBuffMechanics["castingTime"];
  readonly actionCost: HealingSpellActionCost;
  readonly targeting: ScalarBuffTargetingProjection;
  readonly rangeFeet: MovementFeet;
};
type ScalarBuffMechanicsFacts =
  | (Omit<SpellProcedureMechanicsFacts, "duration"> &
      ScalarBuffProfileShape & {
        readonly branchKind: "instantaneous";
        readonly duration: {
          readonly kind: "instantaneous";
        };
        readonly effect: Extract<
          ScalarBuffEffectProjection,
          {
            readonly kind: "temporaryHitPoints";
          }
        >;
      })
  | (Omit<SpellProcedureMechanicsFacts, "duration"> &
      ScalarBuffProfileShape & {
        readonly branchKind: "nonInstant";
        readonly duration: ScalarBuffNonInstantDuration;
        readonly effect: ScalarBuffNonTemporaryEffect;
      });
type ScalarBuffFailedFact =
  | "castingTime"
  | "range"
  | "duration"
  | "authoredConditionalMechanics"
  | "durationExtension"
  | "durationEnding"
  | "phaseCount"
  | "phase"
  | "attachment"
  | "initialPhase"
  | "operation"
  | "operationCount"
  | "effect"
  | "rangeOrigin"
  | "selection"
  | "typeFilter"
  | "stateFilter"
  | "visibility"
  | "creatureSizeFilter"
  | "relativePosition"
  | "objectFilter"
  | "creatureDisposition"
  | "castingRequirement"
  | "repeatsAllowed"
  | "occupantDispositionFilter"
  | "occupantPerceptionFilter"
  | "excludedAreas"
  | "unaffectedCreatures"
  | "predicate"
  | "targetLimit"
  | "usageLimit"
  | "mode";
type ScalarBuffAdmissionIssue = SpellProcedureAdmissionIssue<
  "scalarBuff",
  ScalarBuffFailedFact,
  UnitMechanicsPath
>;
export declare const scalarBuffProfile: SpellProcedureDeclaration<
  "scalarBuff",
  ScalarBuffInvocation,
  ScalarBuffMechanicsFacts,
  ScalarBuffAdmissionIssue
>;
export {};
