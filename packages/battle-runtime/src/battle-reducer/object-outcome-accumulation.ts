import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type {
  BattleObjectOutcomeAccumulation,
  BattleResolutionResult,
} from "../battle-state-execution.ts";
import { optionalProperty } from "../optional-property.ts";

type ResolvedBattleResult = Extract<
  BattleResolutionResult,
  { readonly tag: "resolved" }
>;

type ObjectOutcomeSource = Pick<
  ResolvedBattleResult,
  "objectDamages" | "objectIgnitions" | "droppedObjects" | "shovePushes"
>;

function appendNonEmpty<T>(
  current: ReadonlyNonEmptyArray<T> | undefined,
  additions: readonly T[] | undefined,
): ReadonlyNonEmptyArray<T> | undefined {
  const candidates = additions ?? [];
  if (candidates.length === 0) {
    return current;
  }
  const [first, ...rest] = candidates;
  return current === undefined ? [first, ...rest] : [...current, ...candidates];
}

function appendKnownCollection<T>(
  current: readonly T[] | undefined,
  additions: readonly T[] | undefined,
): readonly T[] | undefined {
  if (additions === undefined || additions.length === 0) {
    return current ?? additions;
  }
  return current === undefined ? additions : [...current, ...additions];
}

export function appendObjectOutcomeAccumulation(
  current: BattleObjectOutcomeAccumulation | undefined,
  source: ObjectOutcomeSource,
): BattleObjectOutcomeAccumulation | undefined {
  const objectDamages = appendNonEmpty(
    current?.objectDamages,
    source.objectDamages,
  );
  const objectIgnitions = appendNonEmpty(
    current?.objectIgnitions,
    source.objectIgnitions,
  );
  const droppedObjects = appendKnownCollection(
    current?.droppedObjects,
    source.droppedObjects,
  );
  const shovePushes = appendNonEmpty(current?.shovePushes, source.shovePushes);
  const optionalOutcomes = {
    ...optionalProperty("objectIgnitions", objectIgnitions),
    ...optionalProperty("droppedObjects", droppedObjects),
    ...optionalProperty("shovePushes", shovePushes),
  };
  if (objectDamages !== undefined) {
    return { ...optionalOutcomes, objectDamages };
  }
  if (objectIgnitions !== undefined) {
    return { ...optionalOutcomes, objectIgnitions };
  }
  return accumulationWithoutObjectDamage(droppedObjects, shovePushes);
}

function accumulationWithoutObjectDamage(
  droppedObjects: BattleObjectOutcomeAccumulation["droppedObjects"],
  shovePushes: BattleObjectOutcomeAccumulation["shovePushes"],
): BattleObjectOutcomeAccumulation | undefined {
  if (shovePushes !== undefined) {
    return {
      ...optionalProperty("droppedObjects", droppedObjects),
      shovePushes,
    };
  }
  return droppedObjects === undefined ? undefined : { droppedObjects };
}

/** Put outcomes kept from earlier work before the ones the result reports. */
export function mergeObjectOutcomeResult(
  result: ResolvedBattleResult,
  accumulated: BattleObjectOutcomeAccumulation | undefined,
): ResolvedBattleResult {
  const outcomes = appendObjectOutcomeAccumulation(accumulated, result);
  return outcomes === undefined ? result : { ...result, ...outcomes };
}
