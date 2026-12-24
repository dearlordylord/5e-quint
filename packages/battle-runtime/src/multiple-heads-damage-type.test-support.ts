// The type of the damage a spell deals shows in a creature whose heads stop
// growing at damage of one type (Hydra, "Multiple Heads": Fire).
import { statBlockId } from "@dnd/shared/game-facts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import type { DamageType } from "@dnd/surface/surface/types";
import { statBlockCatalog } from "./battle-runtime.test-support.ts";
import type { BattleState } from "./battle-state-execution.ts";
import type { CombatantId } from "./identity.ts";
import { battleStateWithStatBlockMechanicsForTest } from "./magic-resistance.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";

export const hydraStatBlock = assertStatBlockForTest(
  statBlockCatalog,
  statBlockId("stat_block_hydra"),
);

function hydraOrigin(state: BattleState, hydraId: CombatantId) {
  const { origin } = requireCombatant(state, hydraId);
  if (origin.kind !== "statBlock") throw new Error("Expected the Hydra.");
  return origin;
}

/** The state in which damage of this type keeps the Hydra's heads from growing. */
export function withHeadGrowthPreventedBy(
  state: BattleState,
  hydraId: CombatantId,
  growthPreventedByDamageType: DamageType,
): BattleState {
  const { multipleHeads } = hydraOrigin(state, hydraId).mechanics;
  if (multipleHeads === undefined) throw new Error("Expected its heads.");
  return battleStateWithStatBlockMechanicsForTest(state, hydraId, {
    multipleHeads: { ...multipleHeads, growthPreventedByDamageType },
  });
}

export function headGrowthPrevented(
  state: BattleState,
  hydraId: CombatantId,
): boolean {
  const heads = hydraOrigin(state, hydraId).execution.multipleHeads;
  if (heads === undefined) throw new Error("Expected its heads.");
  return heads.growthPrevented;
}
