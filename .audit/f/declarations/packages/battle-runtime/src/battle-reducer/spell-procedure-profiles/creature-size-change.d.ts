import { movementFeet, PositiveInteger } from "@dnd/shared/types";
import type { UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
import type { Duration } from "@dnd/surface/surface/types";
import { type CreatureSizeChangeSpellInvocation } from "../../battle-state-execution.ts";
import type { SpellProcedureDeclaration } from "./profile.ts";
import {
  type SpellCanonicalDurationValue,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsFacts,
} from "./spell-mechanics-admission.ts";
type CreatureSizeChangeInvocation = CreatureSizeChangeSpellInvocation;
type CreatureSizeIncreaseInvocation = CreatureSizeChangeInvocation & {
  readonly procedure: "creatureSizeIncrease";
};
type CreatureSizeDecreaseInvocation = CreatureSizeChangeInvocation & {
  readonly procedure: "creatureSizeDecrease";
};
declare const CREATURE_SIZE_CHANGE_DURATION_MINUTES_VALUE = 1;
type CreatureSizeChangeDurationMinutes = PositiveInteger &
  typeof CREATURE_SIZE_CHANGE_DURATION_MINUTES_VALUE;
type CreatureSizeChangeDuration = Extract<
  Duration,
  {
    readonly kind: "concentration";
  }
> & {
  readonly upTo: SpellCanonicalDurationValue & {
    readonly unit: "minute";
    readonly amount: CreatureSizeChangeDurationMinutes;
  };
};
type CreatureSizeChangeDirection = "increase" | "decrease";
type CreatureSizeChangeFacts<
  Direction extends CreatureSizeChangeDirection = CreatureSizeChangeDirection,
> = SpellProcedureMechanicsFacts & {
  readonly level: 2;
  readonly duration: CreatureSizeChangeDuration;
  readonly rangeFeet: ReturnType<typeof movementFeet>;
  readonly ability: "con";
  readonly dc: {
    readonly kind: "caster_spell_save_dc";
  };
  readonly direction: Direction;
};
type CreatureSizeChangeProcedure = CreatureSizeChangeInvocation["procedure"];
declare const CREATURE_SIZE_CHANGE_FAILED_FACTS: readonly [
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
  "objectTarget",
  "modeChoice",
  "modeCount",
  "effectCount",
  "sizeChange",
  "abilityCheckRollMode",
  "savingThrowRollMode",
  "damageModifier",
];
type CreatureSizeChangeFailedFact =
  (typeof CREATURE_SIZE_CHANGE_FAILED_FACTS)[number];
type CreatureSizeChangeIssue<Procedure extends CreatureSizeChangeProcedure> =
  SpellProcedureAdmissionIssue<
    Procedure,
    CreatureSizeChangeFailedFact,
    UnitMechanicsPath
  >;
export declare const creatureSizeChangeProfile: SpellProcedureDeclaration<
  "creatureSizeIncrease",
  CreatureSizeIncreaseInvocation,
  CreatureSizeChangeFacts<"increase">,
  CreatureSizeChangeIssue<"creatureSizeIncrease">
>;
export declare const creatureSizeDecreaseProfile: SpellProcedureDeclaration<
  "creatureSizeDecrease",
  CreatureSizeDecreaseInvocation,
  CreatureSizeChangeFacts<"decrease">,
  CreatureSizeChangeIssue<"creatureSizeDecrease">
>;
export {};
