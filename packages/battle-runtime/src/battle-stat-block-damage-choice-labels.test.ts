import { statBlockId } from "@dnd/shared/game-facts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { describe, expect, test } from "vitest";

import { discoverBattleActs } from "./battle-act-composition.ts";
import {
  battleId,
  characterSeed,
  startBattleSessionRight,
  statBlockCatalog,
  statBlockCreatureInit,
  testDaggerAttack,
} from "./battle-runtime.test-support.ts";

function monsterActs(slug: string) {
  const statBlock = assertStatBlockForTest(
    statBlockCatalog,
    statBlockId(`stat_block_${slug}`),
  );
  return discoverBattleActs(
    startBattleSessionRight({
      battleId: battleId(`damage-choice-labels-${slug}`),
      combatants: [
        statBlockCreatureInit({ statBlock, initiative: 20 }),
        characterSeed({ initiative: 10 }),
      ],
    }),
  );
}

describe("Stat Block damage choice descriptions", () => {
  test("real Unicorn Hooves and Radiant Horn offers distinguish rolled and listed damage", () => {
    const attacks = monsterActs("unicorn").filter(
      (act) =>
        act.subject.tag === "action" &&
        act.subject.action === "attack" &&
        act.presentation.kind === "attack" &&
        ["Hooves", "Radiant Horn"].includes(act.presentation.name),
    );
    expect(attacks.map(({ label, summary }) => ({ label, summary }))).toEqual([
      {
        label: "Attack",
        summary: "Take the Attack action with Hooves (roll damage).",
      },
      {
        label: "Attack",
        summary: "Take the Attack action with Hooves (listed damage).",
      },
      {
        label: "Attack",
        summary: "Take the Attack action with Radiant Horn (roll damage).",
      },
      {
        label: "Attack",
        summary: "Take the Attack action with Radiant Horn (listed damage).",
      },
    ]);
    expect(
      new Set(attacks.map(({ label, summary }) => `${label}: ${summary}`)).size,
    ).toBe(4);
    expect(
      attacks.map(({ subject }) =>
        "statBlockDamageSelection" in subject
          ? subject.statBlockDamageSelection?.map(({ notation }) => notation)
          : undefined,
      ),
    ).toEqual([["rolled"], ["static"], ["rolled"], ["static"]]);
  });

  test("Ogre Javelin retains melee and ranged wording alongside damage choice", () => {
    const summaries = monsterActs("ogre")
      .filter(
        ({ presentation }) =>
          presentation.kind === "attack" && presentation.name === "Javelin",
      )
      .map(({ summary }) => summary);
    expect(summaries).toEqual(
      expect.arrayContaining([
        "Take the Attack action with Javelin as a melee attack (roll damage).",
        "Take the Attack action with Javelin as a melee attack (listed damage).",
        "Take the Attack action with Javelin as a ranged attack (roll damage).",
        "Take the Attack action with Javelin as a ranged attack (listed damage).",
      ]),
    );
    expect(summaries).toHaveLength(4);
  });

  test("character melee and thrown Dagger offers keep their existing descriptions", () => {
    const acts = discoverBattleActs(
      startBattleSessionRight({
        battleId: battleId("damage-choice-labels-character"),
        combatants: [
          characterSeed({ initiative: 20, attack: testDaggerAttack() }),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      }),
    );
    const summaries = acts
      .filter(
        ({ presentation }) =>
          presentation.kind === "attack" && presentation.name === "Dagger",
      )
      .map(({ summary }) => summary);
    expect(summaries).toEqual(
      expect.arrayContaining([
        "Take the Attack action with Dagger.",
        "Take the Attack action by throwing Dagger.",
      ]),
    );
    expect(summaries.every((summary) => !summary.includes("damage)"))).toBe(
      true,
    );
  });
});
