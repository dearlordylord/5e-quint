import type { AdmittedSpellFacts } from "./profile.ts";
import {
  PositiveInteger,
  type MovementFeet,
  type ReadonlyNonEmptyArray,
  type SpellSlotLevel,
} from "@dnd/shared/types";
import {
  type DamageType,
  type DiceAmount,
  type DiceExpr,
} from "@dnd/surface/surface/types";
import {
  type MarkedDamageRiderCastAbilityCheckBehavior,
  type MarkedDamageRiderRetargetTiming,
  type SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import type { SpellProcedureDeclaration } from "./profile.ts";
import {
  type SpellMechanicsAdmissionSource,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";
import { type SpellMechanicsBranchPath } from "@dnd/surface/surface/spell-mechanics-path";
import type { SpellDefinitionRuleFacts } from "../../procedure-execution/spell-rule-facts.ts";
type MarkedDamageRiderInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "markedDamageRider";
  }
>;
type MarkedDamageRiderDurationTier = {
  readonly atSlot: SpellSlotLevel;
  readonly amount: PositiveInteger;
};
type MarkedDamageRiderDurationFacts = {
  readonly unit: "hour";
  readonly amount: PositiveInteger;
  readonly upcastTiers: ReadonlyNonEmptyArray<MarkedDamageRiderDurationTier>;
};
type MarkedDamageRiderFindingDurationFacts = Omit<
  MarkedDamageRiderDurationFacts,
  "upcastTiers"
> & {
  readonly upcastTiers: readonly [
    MarkedDamageRiderDurationTier,
    MarkedDamageRiderDurationTier,
  ];
};
type MarkedDamageRiderChosenAbilityDurationFacts = Omit<
  MarkedDamageRiderDurationFacts,
  "upcastTiers"
> & {
  readonly upcastTiers: readonly [
    MarkedDamageRiderDurationTier,
    MarkedDamageRiderDurationTier,
    MarkedDamageRiderDurationTier,
  ];
};
type MarkedDamageRiderFixedDamageAmount = Extract<
  DiceAmount,
  {
    readonly kind: "fixed";
  }
>;
type MarkedDamageRiderDamageAmount = MarkedDamageRiderFixedDamageAmount & {
  readonly expr: DiceExpr & {
    readonly dice: 1;
    readonly dieSize: 6;
    readonly flat?: undefined;
    readonly spellcastingMod?: undefined;
    readonly abilityModifier?: undefined;
  };
};
type MarkedDamageRiderDamageType = Extract<DamageType, "force" | "necrotic">;
type MarkedDamageRiderFindingBehavior = Extract<
  MarkedDamageRiderCastAbilityCheckBehavior,
  {
    readonly kind: "findingAdvantage";
  }
>;
type MarkedDamageRiderChosenAbilityBehavior = Extract<
  MarkedDamageRiderCastAbilityCheckBehavior,
  {
    readonly kind: "chosenAbilityDisadvantage";
  }
>;
type MarkedDamageRiderCommonMechanicsFacts = SpellDefinitionRuleFacts & {
  readonly rangeFeet: MovementFeet;
  readonly damageAmount: MarkedDamageRiderDamageAmount;
};
type MarkedDamageRiderMechanicsFacts =
  | (MarkedDamageRiderCommonMechanicsFacts & {
      readonly durationFacts: MarkedDamageRiderFindingDurationFacts;
      readonly damageType: Extract<MarkedDamageRiderDamageType, "force">;
      readonly abilityCheckBehavior: MarkedDamageRiderFindingBehavior;
      readonly retargetTiming: Extract<
        MarkedDamageRiderRetargetTiming,
        "sameTurn"
      >;
    })
  | (MarkedDamageRiderCommonMechanicsFacts & {
      readonly durationFacts: MarkedDamageRiderChosenAbilityDurationFacts;
      readonly damageType: Extract<MarkedDamageRiderDamageType, "necrotic">;
      readonly abilityCheckBehavior: MarkedDamageRiderChosenAbilityBehavior;
      readonly retargetTiming: Extract<
        MarkedDamageRiderRetargetTiming,
        "laterTurn"
      >;
    });
declare const MARKED_DAMAGE_RIDER_FAILED_FACTS: readonly [
  "level",
  "school",
  "range",
  "components",
  "duration",
  "durationValue",
  "durationExtension",
  "durationEnding",
  "castingTime",
  "attachment",
  "operationCount",
  "operations",
  "damageEffect",
  "damageAmount",
  "abilityEffect",
  "abilityScope",
];
type MarkedDamageRiderFailedFact =
  (typeof MARKED_DAMAGE_RIDER_FAILED_FACTS)[number];
type MarkedDamageRiderMechanicsIssue = {
  readonly failedFact: MarkedDamageRiderFailedFact;
  readonly mechanicsPath: SpellMechanicsBranchPath;
};
type MarkedDamageRiderMechanicsInspection = SpellProcedureMechanicsInspection<
  "markedDamageRider",
  MarkedDamageRiderMechanicsFacts,
  MarkedDamageRiderInvocation,
  ReturnType<typeof markedDamageRiderIssueResult>
>;
declare function markedDamageRiderIssueResult(
  issue: MarkedDamageRiderMechanicsIssue,
): {
  tag: "spellProcedureAdmissionIssue";
  procedure: "markedDamageRider";
  failedFact:
    | "abilityEffect"
    | "abilityScope"
    | "attachment"
    | "castingTime"
    | "components"
    | "damageAmount"
    | "damageEffect"
    | "duration"
    | "durationEnding"
    | "durationExtension"
    | "durationValue"
    | "level"
    | "operationCount"
    | "operations"
    | "range"
    | "school";
  mechanicsPath: SpellMechanicsBranchPath;
  message: string;
};
declare function admitMarkedDamageRiderMechanics(
  source: SpellMechanicsAdmissionSource,
): MarkedDamageRiderMechanicsInspection;
export declare const markedDamageRiderProfile: SpellProcedureDeclaration<
  "markedDamageRider",
  MarkedDamageRiderInvocation,
  AdmittedSpellFacts<typeof admitMarkedDamageRiderMechanics>
>;
export {};
