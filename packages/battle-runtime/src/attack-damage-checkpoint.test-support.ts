import {
  retainBattleRuntimeSession,
  restoreBattleRuntimeSession,
  type BattleRuntimeSession,
} from "./battle-runtime-context.ts";
import type { BattleState } from "./battle-state-execution.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";

export function restoredAttackDamageCheckpointForTest(
  session: BattleRuntimeSession,
  state: BattleState,
): BattleState {
  const retained = retainBattleRuntimeSession(
    battleRuntimeSessionForTest({ ...session, state }),
  );
  const encoded = JSON.stringify(retained, (_key, value: unknown) =>
    value instanceof Map
      ? { testMapEntries: [...value] }
      : value instanceof Set
        ? { testSetValues: [...value] }
        : value,
  );
  const decoded: typeof retained = JSON.parse(
    encoded,
    (_key, value: unknown) => {
      if (typeof value !== "object" || value === null) return value;
      if ("testMapEntries" in value && Array.isArray(value.testMapEntries))
        return new Map(value.testMapEntries);
      if ("testSetValues" in value && Array.isArray(value.testSetValues))
        return new Set(value.testSetValues);
      return value;
    },
  );
  return restoreBattleRuntimeSession(decoded).state;
}
