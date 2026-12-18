import {
  type DeathSaveCount,
  type D20Roll,
  type DeathSavingThrowCount,
} from "@dnd/shared/types";
export type {
  DeathSaveCount,
  D20Roll,
  DeathSavingThrowCount,
} from "@dnd/shared/types";
export type DeathSaves = {
  readonly successes: DeathSaveCount;
  readonly failures: DeathSaveCount;
};
type DeathSavingThrowSaves = {
  readonly successes: DeathSavingThrowCount;
  readonly failures: DeathSavingThrowCount;
};
export type DeathSaveRuntimeState =
  | {
      readonly tag: "dying";
      readonly deathSaves: DeathSavingThrowSaves;
    }
  | {
      readonly tag: "stable";
    }
  | {
      readonly tag: "dead";
    };
export type DeathSavingThrowOutcome =
  | {
      readonly tag: "noHitPointRecovery";
    }
  | {
      readonly tag: "regainedHitPoint";
    };
export type DeathSavingThrowResult = {
  readonly state: DeathSaveRuntimeState;
  readonly outcome: DeathSavingThrowOutcome;
};
export declare const DEATH_SAVES_RESET: DeathSaves;
export declare function resetDeathSaveRuntimeState(): DeathSaveRuntimeState;
export declare function resetDeathSaves(): DeathSaves;
export declare function deathSaveStateIsStable(
  state: DeathSaveRuntimeState,
): boolean;
export declare function deathSaveStateIsDead(
  state: DeathSaveRuntimeState,
): boolean;
export declare function deathSaveStateSuccesses(
  state: DeathSaveRuntimeState,
): DeathSavingThrowCount;
export declare function deathSaveStateFailures(
  state: DeathSaveRuntimeState,
): DeathSaveCount;
export declare function deathSavingThrowRegainedHitPoint(
  outcome: DeathSavingThrowOutcome,
): boolean;
export declare function addDeathFailures(
  state: DeathSaveRuntimeState,
  count: DeathSaveCount,
): DeathSaveRuntimeState;
/**
 * A Death Saving Throw's roll: the d20 that stands, and what was added to it
 * (a failed saving throw reroll's bonus, an added die), or 0.
 */
export type DeathSavingThrowRoll = {
  readonly naturalD20: D20Roll;
  readonly bonus: number;
};
/** The roll of a Death Saving Throw nothing added to. */
export declare function unmodifiedDeathSavingThrowRoll(
  naturalD20: D20Roll,
): DeathSavingThrowRoll;
/**
 * The roll after another source rerolls its d20 (the natural-1 reroll, Heroic
 * Inspiration): the new d20 replaces the old one and the bonus stays
 * (ASSUMPTIONS.md A69).
 */
export declare function deathSavingThrowRollAfterD20Reroll(
  roll: DeathSavingThrowRoll,
  replacementD20: D20Roll,
): DeathSavingThrowRoll;
/**
 * The roll after a die is added to it (a Bardic Inspiration die): the number
 * rolled adds to what was added to the d20, and the d20 stays
 * (ASSUMPTIONS.md A69).
 */
export declare function deathSavingThrowRollWithAddedDie(
  roll: DeathSavingThrowRoll,
  dieRoll: number,
): DeathSavingThrowRoll;
/**
 * Whether the roll fails. The d20's face decides first: a 1 is two failures
 * and a 20 regains a Hit Point, whatever was added. On any other face the
 * total decides: 10 or higher succeeds (ASSUMPTIONS.md A69).
 */
export declare function deathSavingThrowRollFails(
  roll: DeathSavingThrowRoll,
): boolean;
export declare function resolveDeathSavingThrow(
  state: DeathSaveRuntimeState,
  roll: DeathSavingThrowRoll,
): DeathSavingThrowResult;
