import type { ElapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import type { SupportedSpellInvocation } from "../../battle-state-execution.ts";
import type { SpellProcedureDeclaration } from "./profile.ts";
import {
  type SpellCanonicalDurationValue,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsFacts,
} from "./spell-mechanics-admission.ts";
import type { UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
type SeeInvisibleObserverSightSpellInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "seeInvisibleObserverSight";
  }
>;
type SeeInvisibleObserverSightFailedFact =
  | "level"
  | "castingTime"
  | "range"
  | "duration"
  | "phaseCount"
  | "attachment"
  | "effect"
  | "mode";
type SeeInvisibleObserverSightDuration = Extract<
  SpellProcedureMechanicsFacts["duration"],
  {
    readonly kind: "timed";
  }
> & {
  readonly value: SpellCanonicalDurationValue;
};
type SeeInvisibleObserverSightMechanicsFacts = Omit<
  SpellProcedureMechanicsFacts,
  "range" | "duration"
> & {
  readonly range: Extract<
    SpellProcedureMechanicsFacts["range"],
    {
      readonly kind: "self";
    }
  >;
  readonly duration: SeeInvisibleObserverSightDuration;
  readonly durationTicks: ElapsedTimeTicks;
};
type SeeInvisibleObserverSightAdmissionIssue = SpellProcedureAdmissionIssue<
  "seeInvisibleObserverSight",
  SeeInvisibleObserverSightFailedFact,
  UnitMechanicsPath
>;
export declare const seeInvisibleObserverSightProfile: SpellProcedureDeclaration<
  "seeInvisibleObserverSight",
  SeeInvisibleObserverSightSpellInvocation,
  SeeInvisibleObserverSightMechanicsFacts,
  SeeInvisibleObserverSightAdmissionIssue
>;
export {};
