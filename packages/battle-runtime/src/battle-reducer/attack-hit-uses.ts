// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
import type {
  BattleAttackOutcomePoint,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import { openHandTechniqueHitUseEntry } from "./open-hand-technique.ts";
import { stunningStrikeHitUseEntry } from "./stunning-strike.ts";
import {
  resolveTriggeredUsesAtPoint,
  type TriggeredUseBodyResult,
  type TriggeredUseEntry,
} from "./triggered-use-stage.ts";
import {
  weaponMasteryHitUseEntries,
  weaponMasterySapOnHit,
  type WeaponMasteryUseInput,
} from "./weapon-mastery-uses.ts";

/**
 * The uses at an attack's hit point, as one stage: Stunning Strike, Open Hand
 * Technique, Push and Topple are offered with their decisions, the chosen ones
 * run in that order, and Sap, which just happens, comes last. On a miss
 * nothing is offered, so a decision or follow-up for this point is invalid.
 */
export function resolveAttackHitUses(
  input: WeaponMasteryUseInput & {
    readonly hit: boolean;
    readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
  },
): TriggeredUseBodyResult {
  const point = {
    attackRollHoleId: input.attackRollHoleId,
    outcome: "attackHit",
  } as const satisfies BattleAttackOutcomePoint;
  const result = resolveTriggeredUsesAtPoint({
    state: input.state,
    fills: input.fills,
    point,
    entries: input.hit ? attackHitUseEntries(input, point) : [],
  });
  if (result.tag !== "ok" || !input.hit) return result;
  const sapped = weaponMasterySapOnHit({ ...input, state: result.state });
  return sapped.tag === "ok"
    ? { ...sapped, shovePushes: result.shovePushes }
    : sapped;
}

function attackHitUseEntries(
  input: Parameters<typeof resolveAttackHitUses>[0],
  point: BattleAttackOutcomePoint,
): readonly TriggeredUseEntry[] {
  const classFeatureInput = {
    state: input.state,
    actorId: input.attacker.combatantId,
    targetId: input.target.combatantId,
    attack: input.attack,
    grantedBy: input.grantedBy,
    fills: input.fills,
  };
  return [
    stunningStrikeHitUseEntry(classFeatureInput, point),
    openHandTechniqueHitUseEntry(classFeatureInput, point),
    ...weaponMasteryHitUseEntries(input, point),
  ].flatMap((entry) => (entry === null ? [] : [entry]));
}
