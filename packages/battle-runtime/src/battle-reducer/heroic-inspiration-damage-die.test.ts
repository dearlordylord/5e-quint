// KERNEL-COVERAGE: parity-witness BATTLE.DAMAGE.HEROIC_INSPIRATION_WEAPON_DAMAGE_DIE
import { HEROIC_INSPIRATION_AVAILABLE } from "@dnd/shared/game-facts";
import { DieRollResult, Index } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import {
  battleId,
  characterSeed,
  fighterAttackSubject,
  fighterId,
  holeId,
  startBattleRight,
  statBlockCreatureInit,
} from "../battle-runtime.test-support.ts";
import {
  resolveHeroicInspirationWeaponDamage,
  retainAcceptedHeroicInspirationDamageReroll,
} from "./heroic-inspiration-weapon-damage.ts";
import { replaceHeroicInspirationDamageDie } from "./heroic-inspiration-damage-die.ts";
import type { AttackDamageComponent } from "./statblock-attacks.ts";

const components: readonly AttackDamageComponent[] = [
  { damageType: "piercing", expr: { dice: 2, dieSize: 6 } },
  { damageType: "radiant", expr: { dice: 1, dieSize: 6 } },
  { damageType: "fire", expr: { dice: 1, dieSize: 8 } },
];

const groups = [[5, 4], [6], [7]].map((results) => ({
  results: results.map(DieRollResult),
}));

function replace(groupIndex: number, dieIndex: number, replacement: number) {
  return replaceHeroicInspirationDamageDie({
    components,
    groups,
    position: { groupIndex: Index(groupIndex), dieIndex: Index(dieIndex) },
    replacement: DieRollResult(replacement),
  });
}

describe("Heroic Inspiration damage die replacement", () => {
  test("uses a lower face and preserves other dice in separate same-sized damage groups", () => {
    const result = replace(0, 1, 2);
    expect(result).toEqual({
      tag: "accepted",
      groups: [{ results: [5, 2] }, { results: [6] }, { results: [7] }],
    });
    expect(groups[0]?.results).toEqual([5, 4]);
    if (result.tag === "accepted") {
      expect(result.groups[1]).toBe(groups[1]);
      expect(result.groups[2]).toBe(groups[2]);
    }
  });

  test("accepts a reroll that produces the original face", () => {
    expect(replace(0, 1, 4)).toEqual({ tag: "accepted", groups });
  });

  test("rejects a position outside the admitted groups or their dice", () => {
    expect(replace(3, 0, 4)).toEqual({ tag: "invalidDiePosition" });
    expect(replace(1, 1, 4)).toEqual({ tag: "invalidDiePosition" });
  });

  test("checks the replacement against the sides of the selected group", () => {
    expect(replace(1, 0, 8)).toEqual({
      tag: "invalidReplacementFace",
      reason: "filled die roll 8 is outside d6",
    });
    expect(replace(2, 0, 8)).toEqual({
      tag: "accepted",
      groups: [{ results: [5, 4] }, { results: [6] }, { results: [8] }],
    });
  });
});

function attackDamageFixture() {
  const state = startBattleRight({
    battleId: battleId("heroic-inspiration-damage-roll-replay"),
    combatants: [
      characterSeed({
        initiative: 20,
        heroicInspiration: HEROIC_INSPIRATION_AVAILABLE,
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
  const subject = fighterAttackSubject(state);
  const input = {
    state,
    subject,
    attackerId: fighterId,
    components: [{ damageType: "slashing", expr: { dice: 1, dieSize: 8 } }],
    roll: {
      kind: "rolledDice",
      holeId: holeId("primary-weapon-damage"),
      value: [{ results: [DieRollResult(4)] }],
    },
    fills: [],
  } as const satisfies Parameters<
    typeof resolveHeroicInspirationWeaponDamage
  >[0];
  const offered = resolveHeroicInspirationWeaponDamage(input);
  if (
    offered.tag !== "needsHole" ||
    offered.hole.kind !== "heroicInspirationDamageDieDecision"
  )
    throw new Error("Expected a damage die decision.");
  const [{ groupIndex, dieIndex }] = offered.hole.dice;
  const decision = {
    kind: offered.hole.kind,
    holeId: offered.hole.holeId,
    value: { kind: "reroll", position: { groupIndex, dieIndex } },
  } as const;
  const selected = resolveHeroicInspirationWeaponDamage({
    ...input,
    fills: [decision],
  });
  if (
    selected.tag !== "needsHole" ||
    selected.hole.kind !== "heroicInspirationDamageDieReplacement"
  )
    throw new Error("Expected a replacement die.");
  const replacement = {
    kind: selected.hole.kind,
    holeId: selected.hole.holeId,
    value: DieRollResult(1),
  };
  return { input, decision, replacement };
}

test("a damage reroll requires its decision and the selected die's replacement", () => {
  const { input, decision, replacement } = attackDamageFixture();
  const resolve = (
    ...fills: Parameters<
      typeof resolveHeroicInspirationWeaponDamage
    >[0]["fills"]
  ) => resolveHeroicInspirationWeaponDamage({ ...input, fills });

  expect(resolve(replacement)).toEqual({
    tag: "invalid",
    message:
      "Resolve this attack's Heroic Inspiration damage die decision first.",
  });
  expect(
    resolve({ ...decision, value: { kind: "keep" } }, replacement),
  ).toEqual({
    tag: "invalid",
    message: "Keeping the damage roll cannot accept a replacement die.",
  });
  expect(
    resolve(decision, { ...replacement, holeId: holeId("another-die") }),
  ).toEqual({
    tag: "invalid",
    message: "The replacement must answer the selected damage die's hole.",
  });
});

test("an accepted damage reroll replays the same face without spending again", () => {
  const { input, decision, replacement } = attackDamageFixture();
  const paid = resolveHeroicInspirationWeaponDamage({
    ...input,
    fills: [decision, replacement],
  });
  if (paid.tag !== "ready")
    throw new Error("Expected the damage reroll to settle.");
  const retained = retainAcceptedHeroicInspirationDamageReroll(
    input.state,
    paid.state,
    input.subject,
  );
  expect(retained).toEqual(paid.state);
  expect(
    retainAcceptedHeroicInspirationDamageReroll(
      retained,
      retained,
      input.subject,
    ),
  ).toBe(retained);

  const replay = (face: number) =>
    resolveHeroicInspirationWeaponDamage({
      ...input,
      state: retained,
      fills: [decision, { ...replacement, value: DieRollResult(face) }],
    });
  const unchanged = replay(1);
  if (unchanged.tag !== "ready")
    throw new Error("Expected the same accepted reroll.");
  expect(unchanged.state).toBe(retained);
  expect(unchanged.roll.value).toEqual([{ results: [1] }]);
  expect(replay(2)).toEqual({
    tag: "invalid",
    message:
      "This attack already spent Heroic Inspiration on a different damage die.",
  });
});
