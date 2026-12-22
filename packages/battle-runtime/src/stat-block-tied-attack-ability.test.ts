import { srdStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import { describe, expect, test } from "vitest";

import { battleAmmunitionStock } from "./battle-ammunition.ts";
import {
  battleId,
  characterSeed,
  resolveBattleSubject,
  startBattleRight,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import {
  combatantId,
  discoverBattleActCandidates,
  initiativeScore,
  snapshotBattle,
} from "./index.ts";

const statBlockNamed = (name: string) => {
  const record = srdStatBlockCatalog
    .listStatBlocks()
    .find((entry) => entry.name === name);
  if (record === undefined) throw new Error(`Expected the SRD ${name}.`);
  return record;
};

const battleWith = (name: string) => {
  const actorId = combatantId(`tied-ability-${name}`);
  const statBlock = statBlockNamed(name);
  const ammunition = [
    ...new Set(
      (statBlock.statBlock.actions ?? []).flatMap((entry) =>
        entry.kind === "executable" &&
        entry.procedure.kind === "attack_roll" &&
        entry.procedure.attackType === "ranged" &&
        entry.procedure.ammunition !== undefined
          ? [entry.procedure.ammunition]
          : [],
      ),
    ),
  ];
  const state = startBattleRight({
    battleId: battleId(`battle-tied-ability-${name}`),
    combatants: [
      {
        combatantId: actorId,
        statBlock,
        unitCatalog: unitLibrary,
        // The Knight, Priest and Spy are "Medium or Small": the table picks.
        ...(typeof statBlock.statBlock.size === "string"
          ? {}
          : { size: "medium" as const }),
        initiative: initiativeScore(20),
        ammunitionStocks: ammunition.map((kind) =>
          battleAmmunitionStock(kind, 20),
        ),
        conditions: [],
      },
      characterSeed({ initiative: 10 }),
    ],
  });
  return { actorId, state };
};

describe("Stat Block attacks whose bonus fits several abilities", () => {
  test.each([
    ["Harpy", 1],
    ["Hobgoblin Captain", 2],
    ["Knight", 2],
    ["Manticore", 2],
    ["Priest", 2],
    ["Sahuagin Warrior", 1],
    ["Spirit Naga", 2],
  ] as const)(
    "%s offers its %i attacks and an Unarmed Strike",
    (name, attacks) => {
      const { actorId, state } = battleWith(name);
      const offered = discoverBattleActCandidates(state).filter(
        ({ subject }) =>
          subject.tag === "action" &&
          subject.action === "attack" &&
          subject.actorId === actorId &&
          subject.procedureRef !== undefined,
      );

      expect(
        new Set(
          offered.map(({ subject }) =>
            subject.tag === "action" && subject.action === "attack"
              ? subject.procedureRef
              : undefined,
          ),
        ).size,
      ).toBe(attacks + 1);
    },
  );

  test("the Priest's Multiattack pays two attacks, each Mace or Radiant Flame", () => {
    const { actorId, state } = battleWith("Priest");
    const subject = discoverBattleActCandidates(state).find(
      (act) =>
        act.subject.tag === "action" &&
        act.subject.action === "multiattack" &&
        act.subject.actorId === actorId,
    )?.subject;
    if (subject === undefined) throw new Error("Expected Multiattack.");

    const activated = resolveBattleSubject({ state, subject, fills: [] });
    if (activated.tag !== "resolved") {
      throw new Error("Expected Multiattack activation.");
    }
    const dispatches = snapshotBattle(
      activated.state,
    ).turn.actionResources.flatMap((resource) =>
      resource.source === "statBlockMultiattack" ? [resource.dispatch] : [],
    );

    expect(dispatches).toHaveLength(2);
    for (const dispatch of dispatches) {
      expect(dispatch).toMatchObject({ kind: "listedChoice" });
      expect(
        dispatch.kind === "listedChoice" ? dispatch.attackProcedureRefs : [],
      ).toHaveLength(2);
    }
  });
});
