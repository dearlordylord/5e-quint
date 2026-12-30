import { Match } from "effect";
import {
  hasCondition,
  isIncapacitated,
  type ConditionState,
} from "@dnd/shared-algebras/conditions-algebra";
import type { Hp } from "@dnd/shared/types";
import {
  deathSaveStateIsDead,
  type DeathSaveRuntimeState,
} from "@dnd/shared-algebras/death-saves-algebra";

export type ZeroHpLifecycle =
  | {
      // Stat Block runtime policy. SRD Monster Death makes 0 HP terminal for
      // this battle combatant; this is not a provenance label.
      readonly policy: "diesAtZeroHp";
    }
  | {
      // Character Build runtime policy. The battle reducer owns drop-to-zero,
      // damage-at-zero, critical damage-at-zero, and massive-damage consequences.
      // Start-turn death-save rolls and post-battle durable handoff preserve
      // this lifecycle across the battle/session boundary.
      readonly policy: "usesDeathSavingThrows";
      readonly deathSaves: DeathSaveRuntimeState;
    };

export type CharacterZeroHpLifecycleInit = Extract<
  ZeroHpLifecycle,
  { readonly policy: "usesDeathSavingThrows" }
>;

type CreatureLife = {
  readonly hp: Hp;
  readonly zeroHpLifecycle: ZeroHpLifecycle;
};

export function zeroHpLifecycleIsTerminal(combatant: CreatureLife): boolean {
  return Match.value(combatant.zeroHpLifecycle).pipe(
    Match.when({ policy: "diesAtZeroHp" }, () => combatant.hp === 0),
    Match.when({ policy: "usesDeathSavingThrows" }, (lifecycle) =>
      deathSaveStateIsDead(lifecycle.deathSaves),
    ),
    Match.exhaustive,
  );
}

// A creature that dies instantly has neither Unconscious nor Incapacitated:
// "If you reach 0 Hit Points and don't die instantly, you have the Unconscious
// condition" (playing-the-game.md, "Falling Unconscious"). A rule that takes
// something from an Incapacitated or Unconscious creature takes it from a dead
// one too (ASSUMPTIONS.md A126). So Battle Runtime asks for the two conditions
// only here, and lint refuses it elsewhere (dnd/ask-for-the-dead-too).

/** Whether these conditions make the creature Incapacitated, or it is dead. */
export const incapacitatedOrDead = (
  creature: CreatureLife,
  conditions: ConditionState,
): boolean =>
  zeroHpLifecycleIsTerminal(creature) || isIncapacitated(conditions);

/** Whether the creature is Unconscious with these conditions, or dead. */
export const unconsciousOrDead = (
  creature: CreatureLife,
  conditions: ConditionState,
): boolean =>
  zeroHpLifecycleIsTerminal(creature) ||
  hasCondition(conditions, "unconscious");

/** The condition alone, for a rule that the dead don't meet or that asks for them itself. */
export const incapacitatedByCondition = (conditions: ConditionState): boolean =>
  isIncapacitated(conditions);

/**
 * The condition alone, for what the condition itself says: "Attack rolls
 * against you have Advantage", and a hit nearby "is a Critical Hit".
 */
export const unconsciousByCondition = (conditions: ConditionState): boolean =>
  hasCondition(conditions, "unconscious");
