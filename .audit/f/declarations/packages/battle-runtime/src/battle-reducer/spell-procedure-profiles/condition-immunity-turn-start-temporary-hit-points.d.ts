import { type MovementFeet as MovementFeetType } from "@dnd/shared/types";
import type { UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
import { type ConditionImmunityAndTurnStartTemporaryHitPointsSpellInvocation } from "../../battle-state-execution.ts";
import { type SaveGateTargetCountFacts } from "./_save-gate-helpers.ts";
import type { SpellProcedureDeclaration } from "./profile.ts";
import { Schema } from "effect";
import {
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsFacts,
} from "./spell-mechanics-admission.ts";
type ConditionImmunityTemporaryHitPointsInvocation = Extract<
  ConditionImmunityAndTurnStartTemporaryHitPointsSpellInvocation,
  {
    readonly procedure: "conditionImmunityAndTurnStartTemporaryHitPoints";
  }
>;
type ConditionImmunityTemporaryHitPointsMechanicsFacts =
  SpellProcedureMechanicsFacts & {
    readonly rangeFeet: MovementFeetType;
    readonly targetCount: SaveGateTargetCountFacts;
    readonly requiredTargetDisposition: "willing";
    readonly condition: "frightened";
    readonly temporaryHitPointsAmount: "spellcastingAbilityModifier";
  };
declare const CONDITION_IMMUNITY_TEMPORARY_HIT_POINTS_FAILED_FACTS: readonly [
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
  "attachment",
  "attachmentKind",
  "attachmentShape",
  "selection",
  "selectionMode",
  "selectionTargetKinds",
  "selectionDisposition",
  "targetCount",
  "rangeOrigin",
  "typeFilter",
  "stateFilter",
  "visibility",
  "creatureSizeFilter",
  "relativePosition",
  "objectFilter",
  "creatureDisposition",
  "objectOrLocationMaxDimensionFeet",
  "repeatsAllowed",
  "castingRequirement",
  "initialPhase",
  "authoredConditionalMechanics",
  "operationCount",
  "operation",
  "operationTrigger",
  "operationPredicate",
  "operationTargetLimit",
  "operationUsageLimit",
  "immunityOperation",
  "immunityEffect",
  "immunityCondition",
  "temporaryHitPointsOperation",
  "temporaryHitPointsEffect",
  "temporaryHitPointsAmount",
];
type ConditionImmunityTemporaryHitPointsFailedFact =
  (typeof CONDITION_IMMUNITY_TEMPORARY_HIT_POINTS_FAILED_FACTS)[number];
type ConditionImmunityTemporaryHitPointsAdmissionIssue =
  SpellProcedureAdmissionIssue<
    "conditionImmunityAndTurnStartTemporaryHitPoints",
    ConditionImmunityTemporaryHitPointsFailedFact,
    UnitMechanicsPath
  >;
export declare const ConditionImmunityTemplateSchema: Schema.Struct<{
  readonly effectRef: Schema.optionalKey<Schema.Never>;
  readonly kind: Schema.Literal<"conditionImmunity">;
  readonly sourceCombatantId: Schema.brand<
    Schema.brand<Schema.Trimmed, "CreatureId">,
    "CombatantId"
  >;
  readonly condition: Schema.Literal<"frightened">;
  readonly expiresAt: Schema.Codec<
    | {
        readonly kind: "startOfTurn";
        readonly combatantId: string &
          import("effect/Brand").Brand<"CreatureId"> &
          import("effect/Brand").Brand<"CombatantId">;
      }
    | {
        readonly kind: "endOfTurn";
        readonly combatantId: string &
          import("effect/Brand").Brand<"CreatureId"> &
          import("effect/Brand").Brand<"CombatantId">;
        readonly round: number &
          import("effect/Brand").Brand<"PositiveInteger"> &
          import("effect/Brand").Brand<"Round">;
      }
    | {
        readonly kind: "concentration";
        readonly combatantId: string &
          import("effect/Brand").Brand<"CreatureId"> &
          import("effect/Brand").Brand<"CombatantId">;
        readonly durationTicks?: number &
          import("effect/Brand").Brand<"ElapsedTimeTicks">;
      }
    | {
        readonly kind: "duration";
        readonly durationTicks: number &
          import("effect/Brand").Brand<"ElapsedTimeTicks">;
      }
    | {
        readonly kind: "untilDispelled";
      },
    | {
        readonly kind: "startOfTurn";
        readonly combatantId: string;
      }
    | {
        readonly kind: "endOfTurn";
        readonly combatantId: string;
        readonly round: number;
      }
    | {
        readonly kind: "concentration";
        readonly combatantId: string;
        readonly durationTicks?: number;
      }
    | {
        readonly kind: "duration";
        readonly durationTicks: number;
      }
    | {
        readonly kind: "untilDispelled";
      },
    never,
    never
  >;
}>;
export declare const TurnStartTemporaryHitPointsTemplateSchema: Schema.Struct<{
  readonly effectRef: Schema.optionalKey<Schema.Never>;
  readonly kind: Schema.Literal<"turnStartTemporaryHitPoints">;
  readonly sourceCombatantId: Schema.brand<
    Schema.brand<Schema.Trimmed, "CreatureId">,
    "CombatantId"
  >;
  readonly amount: Schema.Finite;
  readonly expiresAt: Schema.Codec<
    | {
        readonly kind: "startOfTurn";
        readonly combatantId: string &
          import("effect/Brand").Brand<"CreatureId"> &
          import("effect/Brand").Brand<"CombatantId">;
      }
    | {
        readonly kind: "endOfTurn";
        readonly combatantId: string &
          import("effect/Brand").Brand<"CreatureId"> &
          import("effect/Brand").Brand<"CombatantId">;
        readonly round: number &
          import("effect/Brand").Brand<"PositiveInteger"> &
          import("effect/Brand").Brand<"Round">;
      }
    | {
        readonly kind: "concentration";
        readonly combatantId: string &
          import("effect/Brand").Brand<"CreatureId"> &
          import("effect/Brand").Brand<"CombatantId">;
        readonly durationTicks?: number &
          import("effect/Brand").Brand<"ElapsedTimeTicks">;
      }
    | {
        readonly kind: "duration";
        readonly durationTicks: number &
          import("effect/Brand").Brand<"ElapsedTimeTicks">;
      }
    | {
        readonly kind: "untilDispelled";
      },
    | {
        readonly kind: "startOfTurn";
        readonly combatantId: string;
      }
    | {
        readonly kind: "endOfTurn";
        readonly combatantId: string;
        readonly round: number;
      }
    | {
        readonly kind: "concentration";
        readonly combatantId: string;
        readonly durationTicks?: number;
      }
    | {
        readonly kind: "duration";
        readonly durationTicks: number;
      }
    | {
        readonly kind: "untilDispelled";
      },
    never,
    never
  >;
}>;
export declare const conditionImmunityAndTurnStartTemporaryHitPointsProfile: SpellProcedureDeclaration<
  "conditionImmunityAndTurnStartTemporaryHitPoints",
  ConditionImmunityTemporaryHitPointsInvocation,
  ConditionImmunityTemporaryHitPointsMechanicsFacts,
  ConditionImmunityTemporaryHitPointsAdmissionIssue
>;
export {};
