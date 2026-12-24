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
  type BattleState,
  type CombatantId,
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
        // The Knight and Priest are "Medium or Small": the table picks.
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
  return { actorId, state, statBlock };
};

const attackBindings = ({
  state,
  actorId,
  statBlock,
}: ReturnType<typeof battleWith>) => {
  const combatant = state.combatants.get(actorId);
  if (combatant?.origin.kind !== "statBlock") {
    throw new Error("Expected a Stat Block combatant.");
  }
  const names = new Map(
    (statBlock.statBlock.actions ?? []).flatMap((entry) =>
      entry.kind === "executable"
        ? [[entry.procedureOrdinal, entry.procedure.name] as const]
        : [],
    ),
  );
  return new Map(
    combatant.origin.execution.procedureBindings.flatMap((binding) =>
      binding.procedure.kind === "attack" &&
      binding.procedure.section === "actions"
        ? [
            [
              names.get(binding.procedure.procedureOrdinal),
              {
                ref: binding.procedureRef,
                ability: binding.procedure.attack.attackAbility,
              },
            ] as const,
          ]
        : [],
    ),
  );
};

const unarmedStrikeRef = (state: BattleState, actorId: CombatantId) => {
  const combatant = state.combatants.get(actorId);
  if (combatant?.origin.kind !== "statBlock") {
    throw new Error("Expected a Stat Block combatant.");
  }
  return combatant.origin.execution.procedureBindings.find(
    (binding) => binding.procedure.kind === "unarmedStrike",
  )?.procedureRef;
};

describe("Stat Block attacks whose bonus fits several abilities", () => {
  test.each([
    ["Harpy", { Claw: "str" }],
    // Force Bolt and Rotting Touch fit Constitution alone.
    ["Stone Golem", { Slam: "str", "Force Bolt": "con" }],
    ["Violet Fungus", { "Rotting Touch": "con" }],
    ["Hobgoblin Captain", { Greatsword: "str", Longbow: "dex" }],
    ["Knight", { Greatsword: "str", "Heavy Crossbow": "dex" }],
    ["Manticore", { Rend: "str", "Tail Spike": "dex" }],
    ["Priest", { Mace: "str", "Radiant Flame": "wis" }],
    ["Sahuagin Warrior", { Claw: "str" }],
    ["Spirit Naga", { Bite: "str", "Necrotic Ray": "dex" }],
  ] as const)(
    "%s offers its attacks with the ruled abilities",
    (name, abilities) => {
      const battle = battleWith(name);
      const { actorId, state } = battle;
      const bindings = attackBindings(battle);
      const offered = discoverBattleActCandidates(state).flatMap(
        ({ subject }) =>
          subject.tag === "action" &&
          subject.action === "attack" &&
          subject.actorId === actorId &&
          subject.procedureRef !== undefined
            ? [subject.procedureRef]
            : [],
      );

      expect(
        Object.fromEntries(
          [...bindings].map(([attack, { ability }]) => [attack, ability]),
        ),
      ).toEqual(abilities);
      expect(new Set(offered)).toEqual(
        new Set([
          ...[...bindings.values()].map(({ ref }) => ref),
          unarmedStrikeRef(state, actorId),
        ]),
      );
    },
  );

  test("the Priest's Multiattack pays two attacks, each Mace or Radiant Flame", () => {
    const battle = battleWith("Priest");
    const { actorId, state } = battle;
    const bindings = attackBindings(battle);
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
    const choice = {
      kind: "listedChoice",
      attackProcedureRefs: [
        bindings.get("Mace")?.ref,
        bindings.get("Radiant Flame")?.ref,
      ],
    };

    expect(
      snapshotBattle(activated.state).turn.actionResources.flatMap(
        (resource) =>
          resource.source === "statBlockMultiattack" ? [resource.dispatch] : [],
      ),
    ).toEqual([choice, choice]);
  });
});
