import {
  currentBattleCheckpointFrontierEnvelope,
  type BattleObjectDamageOutcome,
  type BattleObjectId,
  type BattleRuntimeResolutionResult,
  type BattleRuntimeSession,
} from "../../../packages/battle-runtime/src/index.ts";
import type { DamageAmount, Hp } from "../../../packages/shared/src/types.ts";

export function resolvedScenarioBattleFixture(
  battle: BattleRuntimeSession,
  objectDamages: readonly BattleObjectDamageOutcome[] = [],
): Extract<BattleRuntimeResolutionResult, { readonly tag: "resolved" }> {
  const envelope = currentBattleCheckpointFrontierEnvelope(battle);
  if (envelope.frontier.kind === "holes") {
    throw new Error("Resolved fixture cannot contain a Hole frontier.");
  }
  return {
    tag: "resolved",
    session: battle,
    envelope: { checkpoint: envelope.checkpoint, frontier: envelope.frontier },
    objectDamages,
  };
}

export function crystalDamageFixture(
  objectId: BattleObjectId,
  damage: DamageAmount,
  priorHitPoints: Hp,
  nextHitPoints: Hp,
): Extract<BattleObjectDamageOutcome, { readonly kind: "hitPoints" }> {
  return {
    kind: "hitPoints",
    objectId,
    components: [{ damageType: "force", rolledDamage: damage }],
    rolledDamage: damage,
    damageAfterImmunities: damage,
    damageThreshold: null,
    effectiveDamage: damage,
    priorHitPoints,
    nextHitPoints,
    destroyed: nextHitPoints === 0,
  };
}
