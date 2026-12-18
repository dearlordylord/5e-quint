import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog";
import type {
  StatBlockRecord,
  StatBlockProcedureOrdinal,
} from "@dnd/surface/surface/types";
import {
  type StatBlockSpellcastingGroupOrdinal,
  type StatBlockSpellcastingInvocationOrdinal,
} from "./identity.ts";
import { type StatBlockSpellDefinitionJoin } from "./procedure-admission/stat-block-spell-definition.ts";
export type StatBlockSpellInvocationAdmissionCandidate = {
  readonly procedureOrdinal: StatBlockProcedureOrdinal;
  readonly groupOrdinal: StatBlockSpellcastingGroupOrdinal;
  readonly invocationOrdinal: StatBlockSpellcastingInvocationOrdinal;
  readonly definitionJoin: StatBlockSpellDefinitionJoin;
};
export type StatBlockSpellInvocationAdmissionPlan =
  readonly StatBlockSpellInvocationAdmissionCandidate[];
/** Transient authored admission plan; neither this plan nor its catalog is stored. */
export declare function statBlockSpellInvocationAdmissionPlan(
  record: StatBlockRecord,
  unitCatalog: UnitCatalog,
): StatBlockSpellInvocationAdmissionPlan;
