import { statBlockId } from "@dnd/shared/game-facts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { describe, expect, test } from "vitest";
import { discoverBattleActs } from "./battle-act-composition.ts";
import {
  battleId,
  fighterId,
  goblinId,
  startBattleSessionRight,
  statBlockCatalog,
  statBlockCreatureInit,
} from "./battle-runtime.test-support.ts";

function dashChoices(record: string) {
  const session = startBattleSessionRight({
    battleId: battleId(`dash-presentation-${record}`),
    combatants: [
      statBlockCreatureInit({
        combatantId: fighterId,
        initiative: 20,
        statBlock: assertStatBlockForTest(
          statBlockCatalog,
          statBlockId(record),
        ),
      }),
      statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
    ],
  });
  return discoverBattleActs(session).filter(
    (act) => act.subject.tag === "action" && act.subject.action === "dash",
  );
}

describe("Dash movement choices", () => {
  test("the Owl's walking and flying choices have distinct table text", () => {
    const choices = dashChoices("stat_block_owl");
    expect(
      choices.map((act) => ({ label: act.label, summary: act.summary })),
    ).toEqual([
      { label: "Dash", summary: "Use Dash." },
      { label: "Dash (Flying)", summary: "Dash using your flying Speed." },
    ]);
  });

  test("a creature with only walking Speed retains ordinary Dash", () => {
    expect(
      dashChoices("stat_block_goblin_warrior").map((act) => act.label),
    ).toEqual(["Dash"]);
  });

  test.each([
    [
      "stat_block_giant_spider",
      "Dash (Climbing)",
      "Dash using your climbing Speed.",
    ],
    [
      "stat_block_crocodile",
      "Dash (Swimming)",
      "Dash using your swimming Speed.",
    ],
  ])("%s names its other movement choice", (record, label, summary) => {
    expect(dashChoices(record)).toEqual(
      expect.arrayContaining([expect.objectContaining({ label, summary })]),
    );
  });
});
