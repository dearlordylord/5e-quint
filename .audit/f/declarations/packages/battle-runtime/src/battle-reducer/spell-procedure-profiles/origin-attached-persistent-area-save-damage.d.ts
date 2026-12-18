import { type MovementFeet as MovementFeetType } from "@dnd/shared/types";
import { type SpellMechanicsBranchPath } from "@dnd/surface/surface/spell-mechanics-path";
import type { DamageType, SpellMechanics } from "@dnd/surface/surface/types";
import type {
  OriginAttachedPersistentAreaCasterBonusAction,
  OriginAttachedPersistentAreaLifecycle,
} from "../../procedure-execution/spell-procedure-execution.ts";
import type {
  BattleResolutionResult,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import {
  type SpellProcedureDeclaration,
  type SpellProcedureProfileResolveInput,
} from "./profile.ts";
import {
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsFacts,
} from "./spell-mechanics-admission.ts";
type OriginAttachedPersistentAreaSpellInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "persistentAreaSaveDamage";
    readonly lifecycle: {
      readonly kind: "originAttached";
    };
  }
>;
type OriginAttachedPersistentAreaMechanics = Extract<
  SpellMechanics,
  {
    readonly family: "ongoing_effect";
  }
>;
type OriginAttachedPersistentAreaOperation =
  OriginAttachedPersistentAreaMechanics["operations"][number];
type OriginAttachedPersistentAreaSaveGate = Extract<
  OriginAttachedPersistentAreaOperation["effect"],
  {
    readonly kind: "save_gate";
  }
>;
type OriginAttachedPersistentAreaDamageAmount = Extract<
  OriginAttachedPersistentAreaSaveGate["onFail"],
  {
    readonly kind: "damage";
  }
>["amount"];
export declare const ORIGIN_ATTACHED_PERSISTENT_AREA_FAILED_FACTS: readonly [
  "castingTime",
  "range",
  "duration",
  "durationTicks",
  "attachment",
  "speedOperation",
  "areaEntersSpaceOperation",
  "enterOperation",
  "endTurnOperation",
  "casterBonusActionOperation",
  "operationCount",
  "oncePerTurnLimitGroup",
];
type OriginAttachedPersistentAreaFailedFact =
  (typeof ORIGIN_ATTACHED_PERSISTENT_AREA_FAILED_FACTS)[number];
type OriginAttachedPersistentAreaAdmissionIssue = SpellProcedureAdmissionIssue<
  "persistentAreaSaveDamage",
  OriginAttachedPersistentAreaFailedFact,
  SpellMechanicsBranchPath
>;
type OriginAttachedPersistentAreaDamageTypeFact =
  | {
      readonly kind: "castingChoice";
    }
  | {
      readonly kind: "fixed";
      readonly damageType: DamageType;
    };
type OriginAttachedSlotScaledDamageAmount = Extract<
  OriginAttachedPersistentAreaDamageAmount,
  {
    readonly kind: "linear_per_level";
  }
>;
type OriginAttachedPersistentAreaSaveDamage = {
  readonly amount: OriginAttachedSlotScaledDamageAmount;
  readonly damageType: OriginAttachedPersistentAreaDamageTypeFact;
};
type OriginAttachedPersistentAreaMechanicsFacts =
  SpellProcedureMechanicsFacts & {
    readonly radiusFeet: MovementFeetType;
    readonly saveDamage: OriginAttachedPersistentAreaSaveDamage;
    readonly lifecycle: OriginAttachedPersistentAreaLifecycle;
    readonly casterBonusAction: OriginAttachedPersistentAreaCasterBonusAction;
  };
export declare function resolveOriginAttachedPersistentAreaAreaHazard(
  input: SpellProcedureProfileResolveInput<OriginAttachedPersistentAreaSpellInvocation>,
): BattleResolutionResult;
export declare const originAttachedPersistentAreaSaveDamageProfile: SpellProcedureDeclaration<
  "persistentAreaSaveDamage",
  OriginAttachedPersistentAreaSpellInvocation,
  OriginAttachedPersistentAreaMechanicsFacts,
  OriginAttachedPersistentAreaAdmissionIssue
>;
export {};
