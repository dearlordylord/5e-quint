import { MovementFeet, PositiveInteger } from "@dnd/shared/types";
import type { UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
import type { Duration } from "@dnd/surface/surface/types";
import { type ControlledVerticalSuspensionSpellInvocation } from "../../battle-state-execution.ts";
import type { SpellProcedureDeclaration } from "./profile.ts";
import {
  type SpellCanonicalDurationValue,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsFacts,
} from "./spell-mechanics-admission.ts";
type ControlledVerticalSuspensionInvocation =
  ControlledVerticalSuspensionSpellInvocation;
declare const CONTROLLED_VERTICAL_SUSPENSION_DURATION_MINUTES_VALUE = 10;
type ControlledVerticalSuspensionDurationMinutes = PositiveInteger &
  typeof CONTROLLED_VERTICAL_SUSPENSION_DURATION_MINUTES_VALUE;
type SuspensionDuration = Extract<
  Duration,
  {
    readonly kind: "concentration";
  }
> & {
  readonly upTo: SpellCanonicalDurationValue & {
    readonly unit: "minute";
    readonly amount: ControlledVerticalSuspensionDurationMinutes;
  };
};
type SuspensionFacts = SpellProcedureMechanicsFacts & {
  readonly duration: SuspensionDuration;
  readonly rangeFeet: MovementFeet;
  readonly ability: "con";
  readonly dc: {
    readonly kind: "caster_spell_save_dc";
  };
  readonly maxInitialRiseFeet: MovementFeet;
  readonly maxAltitudeChangeFeet: MovementFeet;
};
declare const SUSPENSION_FAILED_FACTS: readonly [
  "mechanics",
  "level",
  "school",
  "range",
  "components",
  "duration",
  "durationValue",
  "durationExtension",
  "durationEnding",
  "castingTime",
  "phaseCount",
  "phase",
  "saveAbility",
  "saveDc",
  "saveAppliesIf",
  "successOutcome",
  "repeatSave",
  "attachment",
  "targetSelection",
  "creatureTarget",
  "looseObjectTarget",
  "levitation",
  "initialRise",
  "suspension",
  "targetMovement",
  "casterAltitudeControl",
  "selfAltitudeControl",
  "ending",
];
type SuspensionFailedFact = (typeof SUSPENSION_FAILED_FACTS)[number];
type SuspensionIssue = SpellProcedureAdmissionIssue<
  "controlledVerticalSuspension",
  SuspensionFailedFact,
  UnitMechanicsPath
>;
export declare const controlledVerticalSuspensionProfile: SpellProcedureDeclaration<
  "controlledVerticalSuspension",
  ControlledVerticalSuspensionInvocation,
  SuspensionFacts,
  SuspensionIssue
>;
export {};
