import { statBlockId } from "@dnd/shared/game-facts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import type { StatBlockRecord } from "@dnd/surface/surface/types";
import { statBlockCatalog } from "./battle-runtime.test-support.ts";

const authoredAssassin = assertStatBlockForTest(
  statBlockCatalog,
  statBlockId("stat_block_assassin"),
);

const { bonusActions: _cunningAction, ...withoutCunningAction } =
  authoredAssassin.statBlock;

/**
 * An Assassin of the size the table chose from Medium or Small, without its
 * Cunning Action, which doesn't run in a battle yet.
 */
export const mediumAssassin: StatBlockRecord = {
  ...authoredAssassin,
  statBlock: { ...withoutCunningAction, size: "medium" },
};
