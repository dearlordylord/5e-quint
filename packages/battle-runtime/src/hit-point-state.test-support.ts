/**
 * Hit Points and Death Saving Throws of a creature, as a battle shows them and
 * as a model states them. For models that keep a creature's `vitals` and
 * `deathSavingThrows` from the shared cores.
 */
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import {
  booleanField,
  numberFromQuintInt,
  quintField,
  quintRecordField,
  quintStateRecord,
  quintVariantMappedValue,
  quintVariantTag,
  quintVariantValue,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import type { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";

export type HitPointState = {
  readonly hitPoints: number;
  readonly unconscious: boolean;
  readonly deathSaves:
    | "stable"
    | "dead"
    | { readonly successes: number; readonly failures: number };
};

export function hitPointState(
  creature: ReturnType<typeof requireCombatant>,
): HitPointState {
  const { zeroHpLifecycle } = creature;
  if (zeroHpLifecycle.policy !== "usesDeathSavingThrows")
    throw new Error("Expected a creature that makes Death Saving Throws.");
  const { deathSaves } = zeroHpLifecycle;
  return {
    hitPoints: Number(creature.hp),
    unconscious:
      combatantConditions(BATTLE_WITHOUT_AURAS, creature).unconscious === true,
    deathSaves:
      deathSaves.tag === "dying"
        ? {
            successes: Number(deathSaves.deathSaves.successes),
            failures: Number(deathSaves.deathSaves.failures),
          }
        : deathSaves.tag,
  };
}

export function quintHitPointState(
  creature: Readonly<Record<string, unknown>>,
): HitPointState {
  const vitals = quintRecordField(creature, "vitals");
  const lifecycle = quintField(creature, "deathSavingThrows");
  const tag = quintVariantTag(lifecycle, "deathSavingThrows");
  return {
    hitPoints: numberFromQuintInt(vitals["hitPoints"], "hitPoints"),
    unconscious: booleanField(vitals, "unconscious"),
    deathSaves:
      tag === "Dying"
        ? quintDeathSaves(quintStateRecord(quintVariantValue(lifecycle, tag)))
        : quintVariantMappedValue(
            lifecycle,
            "deathSavingThrows",
            { Stable: "stable", Dead: "dead" } as const,
            "Death Saving Throws",
          ),
  };
}

const quintDeathSaves = (saves: Readonly<Record<string, unknown>>) => ({
  successes: numberFromQuintInt(saves["successes"], "successes"),
  failures: numberFromQuintInt(saves["failures"], "failures"),
});
