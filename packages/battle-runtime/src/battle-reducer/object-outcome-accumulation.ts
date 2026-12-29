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
  | "objectDamages"
  | "objectIgnitions"
  | "droppedObjects"
  | "shovePushes"
  | "movements"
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
  const previous: Partial<BattleObjectOutcomeAccumulation> = current ?? {};
  const objectDamages = appendNonEmpty(
    previous.objectDamages,
    source.objectDamages,
  );
  const objectIgnitions = appendNonEmpty(
    previous.objectIgnitions,
    source.objectIgnitions,
  );
  const droppedObjects = appendKnownCollection(
    previous.droppedObjects,
    source.droppedObjects,
  );
  const shovePushes = appendNonEmpty(previous.shovePushes, source.shovePushes);
  const movements = appendNonEmpty(previous.movements, source.movements);
  const outcomes = {
    ...optionalProperty("objectDamages", objectDamages),
    ...optionalProperty("objectIgnitions", objectIgnitions),
    ...optionalProperty("droppedObjects", droppedObjects),
    ...optionalProperty("shovePushes", shovePushes),
    ...optionalProperty("movements", movements),
  };
  if (objectDamages !== undefined) return { ...outcomes, objectDamages };
  if (objectIgnitions !== undefined) return { ...outcomes, objectIgnitions };
  if (droppedObjects !== undefined) return { ...outcomes, droppedObjects };
  if (shovePushes !== undefined) return { ...outcomes, shovePushes };
  return movements === undefined ? undefined : { ...outcomes, movements };
}

/** Put outcomes kept from earlier work before the ones the result reports. */
export function mergeObjectOutcomeResult(
  result: ResolvedBattleResult,
  accumulated: BattleObjectOutcomeAccumulation | undefined,
): ResolvedBattleResult {
  const outcomes = appendObjectOutcomeAccumulation(accumulated, result);
  return outcomes === undefined ? result : { ...result, ...outcomes };
}
