import { type ElapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { movementFeet } from "@dnd/shared/types";
import type { UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
import { type SupportedSpellInvocation } from "../../battle-state-execution.ts";
import type { SpellProcedureDeclaration } from "./profile.ts";
import {
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsFacts,
} from "./spell-mechanics-admission.ts";
declare const LIGHT_OBJECT_MAX_SIZE: "large";
type ObjectLightInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "objectLight";
  }
>;
declare const OBJECT_LIGHT_VARIANTS: readonly [
  "lightCantripObject",
  "permanentTouchedObject",
];
type ObjectLightMechanicsFacts = SpellProcedureMechanicsFacts &
  (
    | {
        readonly kind: (typeof OBJECT_LIGHT_VARIANTS)[0];
        readonly durationTicks: ElapsedTimeTicks;
        readonly maxObjectSize: typeof LIGHT_OBJECT_MAX_SIZE;
      }
    | {
        readonly kind: (typeof OBJECT_LIGHT_VARIANTS)[1];
      }
  ) & {
    readonly brightRadiusFeet: ReturnType<typeof movementFeet>;
    readonly dimAdditionalFeet: ReturnType<typeof movementFeet>;
  };
declare const OBJECT_LIGHT_FAILED_FACTS: readonly [
  "level",
  "school",
  "castingTime",
  "range",
  "components",
  "duration",
  "durationEnding",
  "phaseCount",
  "phase",
  "attachment",
  "lightEffect",
];
type ObjectLightFailedFact = (typeof OBJECT_LIGHT_FAILED_FACTS)[number];
type ObjectLightAdmissionIssue = SpellProcedureAdmissionIssue<
  "objectLight",
  ObjectLightFailedFact,
  UnitMechanicsPath
>;
export declare const objectLightProfile: SpellProcedureDeclaration<
  "objectLight",
  ObjectLightInvocation,
  ObjectLightMechanicsFacts,
  ObjectLightAdmissionIssue
>;
export {};
