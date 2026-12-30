// What the models of Reactions to damage and their battles are compared by.
import {
  booleanField,
  numberFromQuintInt,
  quintField,
  quintRecordField,
  quintStateRecord,
  quintVariantTag,
  quintVariantValue,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import type { BattleCreatureState } from "./battle-state-execution.ts";

type CharacterVitals = {
  readonly hitPoints: number;
  readonly isDead: boolean;
  /** Failed Death Saving Throws, while they count. */
  readonly failures: number | null;
};

export function characterVitals({
  hp,
  zeroHpLifecycle,
}: BattleCreatureState): CharacterVitals {
  if (zeroHpLifecycle.policy !== "usesDeathSavingThrows")
    throw new Error("Expected a character.");
  const { deathSaves } = zeroHpLifecycle;
  return {
    hitPoints: Number(hp),
    isDead: deathSaves.tag === "dead",
    failures:
      deathSaves.tag === "dying"
        ? Number(deathSaves.deathSaves.failures)
        : null,
  };
}

export function quintCharacterVitals(
  creature: Readonly<Record<string, unknown>>,
): CharacterVitals {
  const vitals = quintRecordField(creature, "vitals");
  const lifecycle = quintField(creature, "deathSavingThrows");
  return {
    hitPoints: numberFromQuintInt(vitals["hitPoints"], "hitPoints"),
    isDead: booleanField(vitals, "dead"),
    failures:
      quintVariantTag(lifecycle, "deathSavingThrows") === "Dying"
        ? numberFromQuintInt(
            quintStateRecord(quintVariantValue(lifecycle, "Dying"))["failures"],
            "failures",
          )
        : null,
  };
}

/** The Hit Points a model picks for a creature, and their maximum. */
export function hitPointPair(raw: unknown): readonly [number, number] {
  if (!Array.isArray(raw) || raw.length !== 2)
    throw new Error(`Expected Hit Points: ${JSON.stringify(raw)}`);
  return [
    numberFromQuintInt(raw[0], "hit points"),
    numberFromQuintInt(raw[1], "maximum"),
  ];
}
