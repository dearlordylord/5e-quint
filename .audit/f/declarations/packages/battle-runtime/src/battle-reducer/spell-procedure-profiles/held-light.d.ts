import type { MovementFeet as MovementFeetType } from "@dnd/shared/types";
import { type SupportedSpellInvocation } from "../../battle-state-execution.ts";
import type { SpellProcedureDeclaration } from "./profile.ts";
import type { DiceAmount } from "@dnd/surface/surface/types";
import {
  type SpellCanonicalDurationValue,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsFacts,
} from "./spell-mechanics-admission.ts";
import type { UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
type HeldLightInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "heldLight";
  }
>;
type HeldLightDamageAmount =
  | Extract<
      DiceAmount,
      {
        readonly kind: "fixed";
      }
    >
  | (Extract<
      DiceAmount,
      {
        readonly kind: "threshold_tiers";
      }
    > & {
      readonly axis: "character";
    });
type HeldLightDuration = Extract<
  SpellProcedureMechanicsFacts["duration"],
  {
    readonly kind: "timed";
  }
> & {
  readonly value: SpellCanonicalDurationValue;
};
type HeldLightMechanicsFacts = Omit<
  SpellProcedureMechanicsFacts,
  "range" | "duration"
> & {
  readonly range: Extract<
    SpellProcedureMechanicsFacts["range"],
    {
      readonly kind: "self";
    }
  >;
  readonly duration: HeldLightDuration;
  readonly light: {
    readonly brightRadiusFeet: MovementFeetType;
    readonly dimAdditionalFeet: MovementFeetType;
  };
  readonly hurl: {
    readonly damageAmount: HeldLightDamageAmount;
  };
};
type HeldLightFailedFact =
  | "level"
  | "castingTime"
  | "range"
  | "duration"
  | "durationExtension"
  | "durationEnding"
  | "initialPhase"
  | "authoredConditionalMechanics"
  | "attachment"
  | "predicate"
  | "targetLimit"
  | "usageLimit"
  | "laterTurnsOnly"
  | "timing"
  | "operation"
  | "operationCount"
  | "light"
  | "hurl";
type HeldLightAdmissionIssue = SpellProcedureAdmissionIssue<
  "heldLight",
  HeldLightFailedFact,
  UnitMechanicsPath
>;
export declare const heldLightProfile: SpellProcedureDeclaration<
  "heldLight",
  HeldLightInvocation,
  HeldLightMechanicsFacts,
  HeldLightAdmissionIssue
>;
export {};
