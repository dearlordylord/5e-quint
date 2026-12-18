import { type ElapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { MovementFeet } from "@dnd/shared/types";
import type { UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
import { type SupportedSpellInvocation } from "../../battle-state-execution.ts";
import type { SpellProcedureDeclaration } from "./profile.ts";
import {
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsFacts,
} from "./spell-mechanics-admission.ts";
type MovableLightSeparateCastInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "movableLightManifestation";
    readonly operation: "create";
    readonly form: "separateLights";
  }
>;
type MovableLightCombinedCastInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "movableLightManifestation";
    readonly operation: "create";
    readonly form: "combinedMediumForm";
  }
>;
type MovableLightRepositionInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "movableLightManifestation";
    readonly operation: "reposition";
  }
>;
type MovableLightSpellProfile = {
  readonly durationTicks: ElapsedTimeTicks;
  readonly dimRadiusFeet: MovementFeet;
  readonly rangeFeet: MovementFeet;
  readonly maxMoveFeet: MovementFeet;
  readonly spacingFeet: MovementFeet;
};
type MovableLightMechanicsFacts = SpellProcedureMechanicsFacts &
  MovableLightSpellProfile;
declare const MOVABLE_LIGHT_FAILED_FACTS: readonly [
  "mechanics",
  "level",
  "school",
  "range",
  "components",
  "duration",
  "castingTime",
  "attachment",
  "initialPhase",
  "authoredConditionalMechanics",
  "operationCount",
  "illusionOperation",
  "illuminationOperation",
  "repositionOperation",
];
type MovableLightFailedFact = (typeof MOVABLE_LIGHT_FAILED_FACTS)[number];
type MovableLightAdmissionIssue = SpellProcedureAdmissionIssue<
  "movableLightManifestation",
  MovableLightFailedFact,
  UnitMechanicsPath
>;
export declare function movableLightResolutionSubjectMatchesOperation(input: {
  readonly operation: "create" | "reposition";
  readonly subjectTag: "actionSpell" | "bonusActionSpell";
}): boolean;
export declare const movableLightManifestationProfile: SpellProcedureDeclaration<
  "movableLightManifestation",
  | MovableLightSeparateCastInvocation
  | MovableLightCombinedCastInvocation
  | MovableLightRepositionInvocation,
  MovableLightMechanicsFacts,
  MovableLightAdmissionIssue
>;
export {};
