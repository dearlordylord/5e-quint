// KERNEL-COVERAGE: runtime-owner BATTLE.DAMAGE.SAVE_DAMAGE_REPLACEMENT
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.save-damage-replacement
//
// How much of its damage a saving throw for half damage leaves, with Evasion.
// Every route that halves damage on a successful save asks here.
// RAW: .references/srd-5.2.1/classes.md, "Evasion": "When you're subjected to
// an effect that allows you to make a Dexterity saving throw to take only half
// damage, you instead take no damage if you succeed on the saving throw and
// only half damage if you fail." monsters-A-Z.md, "Assassin", has the same
// trait. Neither works while the creature is Incapacitated.
import { Match } from "effect";
import { isIncapacitated } from "@dnd/shared-algebras/conditions-algebra";
import type { Ability } from "@dnd/surface/surface/types";
import type { SaveDamageReplacement } from "../battle-action-options.ts";
import type {
  BattleCreatureState,
  BattleState,
  SaveDamageResult,
} from "../battle-state-execution.ts";
import { characterUnitProcedureBindings } from "../character-execution-queries.ts";
import { combatantConditions } from "./combatant-conditions.ts";

function creatureSaveDamageReplacements({
  origin,
}: BattleCreatureState): readonly SaveDamageReplacement[] {
  return origin.kind === "character"
    ? characterUnitProcedureBindings(origin.execution).flatMap(
        ({ procedure }) =>
          procedure.kind === "unitFeature" &&
          procedure.execution.kind === "saveDamageReplacement"
            ? [procedure.execution]
            : [],
      )
    : origin.mechanics.saveDamageReplacements;
}

/** What a saving throw for half damage leaves the target of the damage. */
export function halfDamageSaveResult(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly ability: Ability;
  readonly savingThrowSucceeded: boolean;
}): SaveDamageResult {
  const { state, target, ability, savingThrowSucceeded } = input;
  const replacement = creatureSaveDamageReplacements(target).find(
    (candidate) => candidate.ability === ability,
  );
  if (
    replacement === undefined ||
    isIncapacitated(combatantConditions(state, target))
  ) {
    return savingThrowSucceeded ? "half" : "full";
  }
  return savingThrowSucceeded ? replacement.onSuccess : replacement.onFail;
}

export function applySaveDamageResult(
  amount: number,
  saveDamageResult: SaveDamageResult,
): number {
  return Match.value(saveDamageResult).pipe(
    Match.when("none", () => 0),
    Match.when("half", () => Math.floor(amount / 2)),
    Match.when("full", () => amount),
    Match.exhaustive,
  );
}

/** The damage a saving throw for half damage leaves the target. */
export function damageAfterHalfDamageSave(
  input: Parameters<typeof halfDamageSaveResult>[0] & {
    readonly rolledDamage: number;
  },
): number {
  return applySaveDamageResult(input.rolledDamage, halfDamageSaveResult(input));
}
