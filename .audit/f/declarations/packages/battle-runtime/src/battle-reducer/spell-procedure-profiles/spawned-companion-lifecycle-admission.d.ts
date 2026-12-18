import { type SpawnedCompanionFormEligibility } from "@dnd/surface/surface/find-familiar-forms";
import type { SpawnedCompanionLifecycleExecutionFacts } from "../../character-execution.ts";
import {
  type SpellMechanicsAdmissionSource,
  type SpellProcedureAdmissionIssue,
  type StaticSpellMechanicsInspection,
} from "./spell-mechanics-admission.ts";
export type SpawnedCompanionLifecycleMechanicsFacts = {
  readonly execution: SpawnedCompanionLifecycleExecutionFacts;
  readonly eligibleForms: SpawnedCompanionFormEligibility;
};
export declare const SPAWNED_COMPANION_LIFECYCLE_FAILED_FACTS: readonly [
  "level",
  "castingTime",
  "range",
  "duration",
  "materialCost",
  "materialConsumption",
  "components",
  "control",
  "dismissalAndLifecycle",
  "creature",
];
type SpawnedCompanionLifecycleFailedFact =
  (typeof SPAWNED_COMPANION_LIFECYCLE_FAILED_FACTS)[number];
export type SpawnedCompanionLifecycleIssue = SpellProcedureAdmissionIssue<
  "spawnedCompanionLifecycle",
  SpawnedCompanionLifecycleFailedFact
>;
export declare function admitSpawnedCompanionLifecycleMechanics(
  source: SpellMechanicsAdmissionSource,
): StaticSpellMechanicsInspection<
  "spawnedCompanionLifecycle",
  SpawnedCompanionLifecycleMechanicsFacts,
  SpawnedCompanionLifecycleIssue
>;
export declare const spawnedCompanionLifecycleAdmission: {
  admitMechanics: typeof admitSpawnedCompanionLifecycleMechanics;
};
export {};
