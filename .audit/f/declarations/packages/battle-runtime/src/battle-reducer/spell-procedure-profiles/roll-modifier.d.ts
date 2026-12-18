import {
  type PositiveInteger as PositiveIntegerType,
  type MovementFeet as MovementFeetType,
  type SpellSlotLevel,
} from "@dnd/shared/types";
import type { Ability, DcSource } from "@dnd/surface/surface/types";
import {
  type BattleD20RollModifierSkillFilter,
  type SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import { rollModifierDelta } from "../spells-profiles-support.ts";
import type { SpellProcedureDeclaration } from "./profile.ts";
import { type BattleD20RollModifierKind } from "../domain-constants.ts";
import {
  type SpellCanonicalDurationValue,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsFacts,
} from "./spell-mechanics-admission.ts";
import type { UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
type RollModifierInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "rollModifier";
  }
>;
type RollModifierNumericDelta = Exclude<
  ReturnType<typeof rollModifierDelta>,
  null
>;
type RollModifierTargetCountProjection =
  | {
      readonly kind: "allLegalTargets";
    }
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
type RollModifierTargetingProjection =
  | {
      readonly kind: "selfAndChosenLegalTargets";
    }
  | {
      readonly kind: "targetList";
      readonly count: RollModifierTargetCountProjection;
      readonly requiredTargetDisposition: "unrestricted" | "willing";
    };
type RollModifierNumericEffectProjection = {
  readonly on: readonly BattleD20RollModifierKind[];
  readonly delta: RollModifierNumericDelta;
  readonly skillFilter: BattleD20RollModifierSkillFilter;
};
type RollModifierAbilityCheckEffectProjection = {
  readonly abilityChoices: readonly Ability[];
  readonly abilityChoiceApplication: "single" | "perTarget";
};
type RollModifierProfileShape =
  | {
      readonly kind: "numeric";
      readonly targeting: RollModifierTargetingProjection;
      readonly effect: RollModifierNumericEffectProjection;
      readonly saveGate: {
        readonly ability: Ability;
        readonly dc: DcSource;
      } | null;
      readonly rangeFeet: MovementFeetType;
    }
  | {
      readonly kind: "abilityCheck";
      readonly targeting: RollModifierTargetingProjection;
      readonly effect: RollModifierAbilityCheckEffectProjection;
      readonly saveGate: null;
      readonly rangeFeet: MovementFeetType;
    };
type RollModifierDuration =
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
type RollModifierMechanicsFacts = Omit<
  SpellProcedureMechanicsFacts,
  "duration"
> & {
  readonly range: SpellProcedureMechanicsFacts["range"];
  readonly duration: RollModifierDuration;
} & RollModifierProfileShape;
type RollModifierFailedFact =
  | "castingTime"
  | "range"
  | "duration"
  | "authoredConditionalMechanics"
  | "durationExtension"
  | "durationEnding"
  | "initialPhase"
  | "phaseCount"
  | "attachment"
  | "saveGate"
  | "operation"
  | "operationCount"
  | "effect"
  | "weaponFilter"
  | "abilityFilter"
  | "count"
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
  | "repeatSaves"
  | "autoSuccessIfCasterSlotGte"
  | "autoSuccessIfTarget"
  | "saveAppliesIf"
  | "mode";
type RollModifierAdmissionIssue = SpellProcedureAdmissionIssue<
  "rollModifier",
  RollModifierFailedFact,
  UnitMechanicsPath
>;
export declare const rollModifierProfile: SpellProcedureDeclaration<
  "rollModifier",
  RollModifierInvocation,
  RollModifierMechanicsFacts,
  RollModifierAdmissionIssue
>;
export {};
