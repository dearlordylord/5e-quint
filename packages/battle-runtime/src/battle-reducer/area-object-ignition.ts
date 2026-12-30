// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.WORN_THROWN_DETONATION
import type {
  BattleAreaDamageObjectIgnitionFact,
  BattleObjectIgnitionOutcome,
} from "../battle-state-execution.ts";

/** Why the table's facts can't say which objects an area sets on fire. */
export function objectIgnitionFactsIssue(
  facts: readonly BattleAreaDamageObjectIgnitionFact[],
): string | null {
  const objectIds = new Set(facts.map(({ objectId }) => objectId));
  return objectIds.size === facts.length
    ? null
    : "object-igniting spherical burst object ignition facts must not duplicate objects.";
}

/** SRD: flammable objects in the area that aren't being worn or carried burn. */
export function objectIgnitionOutcomes(
  facts: readonly BattleAreaDamageObjectIgnitionFact[],
  source: Pick<
    BattleObjectIgnitionOutcome,
    "sourceCombatantId" | "sourceProcedureRef"
  >,
): readonly BattleObjectIgnitionOutcome[] {
  return facts.flatMap(({ objectId, disposition }) =>
    disposition.kind === "flammableUnattended"
      ? [{ kind: "startsBurning" as const, objectId, ...source }]
      : [],
  );
}
