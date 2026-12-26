import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { doesNotSeeTheCasting } from "./cancelled-battle-action.test-support.ts";
import { createsCaster } from "./created-casters.test-support.ts";
import {
  JsonSchema,
  PlayedSchema,
  type Played,
} from "./damage-reaction-played.test-support.ts";
import {
  ifAsked,
  SURFACES,
  Table,
  type Answer,
} from "./damage-reaction-table.test-support.ts";
import { castsSpell } from "./impossible-spell-battle.test-support.ts";
import { placesForce } from "./nowhere-to-go-battle.test-support.ts";

const CASTER = "cleric";
const TARGET = "wizard";
const POSITION = "force-by-the-wizard";
const ForceTargetSchema = Schema.Struct({
  targetSpatialFactRequest: JsonSchema,
});
const RollSchema = Schema.Struct({
  attackBonus: Schema.Number,
  rollMode: Schema.optionalKey(Schema.String),
});
const CancellationSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      actionCancellation: Schema.Struct({
        kind: Schema.Literal("available"),
        tool: Schema.Literal("cancel_battle_action"),
        arguments: JsonSchema,
      }),
    }),
  }),
});

const choosesForceTarget: Answer = (hole) => {
  if (hole.kind !== "targetChoice") return undefined;
  const { targetSpatialFactRequest } =
    Schema.decodeUnknownSync(ForceTargetSchema)(hole);
  expect(targetSpatialFactRequest.kind).toBe(
    "spatialMeleeSpellAttackProxyTargetWithinReach",
  );
  return {
    value: TARGET,
    spatialFacts: [
      {
        ...targetSpatialFactRequest,
        targetId: TARGET,
        forcePositionId: POSITION,
      },
    ],
  };
};

const hp = (played: Played) => {
  const target = played.operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId }) => combatantId === TARGET,
  );
  if (target === undefined)
    throw new Error("Expected the Wizard at the table.");
  return target.hp;
};

async function startsBattle(table: Table) {
  await createsCaster(table, "cleric", {
    name: CASTER,
    alsoPrefers: ["spiritual_weapon"],
  });
  await createsCaster(table, "wizard9", {
    name: TARGET,
    alsoPrefers: ["shield"],
  });
  const { refused, text } = await table.call("start_battle", {
    battleId: "battle:spiritual-weapon-critical",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [CASTER, TARGET].map((id, index) => ({
      kind: "characterSession",
      characterId: `character:draft%3A${id}`,
      combatantId: id,
      initiative: 20 - index,
      ammunitionStocks: [],
    })),
  });
  expect(refused, text).toBe(false);
}

// Offered slot casts are ordered from the lowest slot, as withLevelTwoSlot.
function castsWithSlot(level: 2 | 4) {
  let slot = 1;
  return (act: { readonly summary: string }) =>
    castsSpell("Spiritual Weapon")(act) && ++slot === level;
}

async function criticalAttack(
  table: Table,
  match: Parameters<Table["act"]>[0],
  level: 2 | 4,
  surface: (typeof SURFACES)[number],
  shield: boolean,
) {
  const before = await table.played("read_battle_state", {});
  let modifier: number | undefined;
  const critical: Answer = (hole) => {
    if (hole.kind !== "attackRoll") return undefined;
    const { attackBonus, rollMode } =
      Schema.decodeUnknownSync(RollSchema)(hole);
    // The real Cleric9 has Proficiency Bonus4; the rest is its casting ability.
    modifier = attackBonus - 4;
    return {
      value: {
        total: 20 + attackBonus,
        d20TestRoll:
          rollMode === "advantage" || rollMode === "disadvantage"
            ? { tag: "multiple", first: 20, second: 20, rollMode }
            : { tag: "single", naturalD20: 20 },
      },
    };
  };
  const answers = [
    ifAsked(doesNotSeeTheCasting),
    placesForce(POSITION),
    choosesForceTarget,
    critical,
  ];
  const offered = await table.act(match, answers);
  expect(offered.operation.result.result?.tag).toBe("needsHoles");
  expect(offered.operation.result.envelope.frontier.kind).toBe(
    "interruptDecision",
  );
  expect(offered.operation.result.envelope.frontier.decisionHole).toMatchObject(
    {
      trigger: "attackHit",
      eligibleResponders: [TARGET],
    },
  );
  expect(
    offered.operation.result.envelope.frontier.choices?.some(
      ({ choice }) =>
        choice?.subject?.command === "castTriggeredReactionSpell" &&
        choice.subject.reactorId === TARGET,
    ),
  ).toBe(true);
  expect(hp(offered)).toBe(hp(before));
  let played: Played;
  if (shield) {
    // Shield is legal against a critical hit; its AC bonus cannot stop the20.
    await expect(
      table.react(offered, "castTriggeredReactionSpell", []),
    ).rejects.toThrow("Nobody answers");
    played = await table.played("read_battle_state", {});
    expect(
      played.operation.result.envelope.checkpoint.combatants.find(
        ({ combatantId }) => combatantId === TARGET,
      )?.reactionAvailable,
    ).toBe(false);
  } else {
    await expect(table.passes(offered, [])).rejects.toThrow("Nobody answers");
    played = await table.played("read_battle_state", {});
    expect(
      played.operation.result.envelope.checkpoint.combatants.find(
        ({ combatantId }) => combatantId === TARGET,
      ),
    ).toEqual(
      before.operation.result.envelope.checkpoint.combatants.find(
        ({ combatantId }) => combatantId === TARGET,
      ),
    );
  }
  expect(hp(played)).toBe(hp(before));
  const { holes, replaySubject } = played.operation.result.envelope.frontier;
  const hole = holes?.find(({ kind }) => kind === "rolledDice");
  if (hole === undefined)
    throw new Error("Expected the offered critical damage roll.");
  const dice = 2 * (level - 1); // spells.md:5164-5177; critical rule doubles dice.
  expect(hole.critical).toBe(true);
  expect(hole.label).toContain(`${dice}d8`);
  for (const results of [
    Array<number>(dice - 1).fill(1),
    [9, ...Array<number>(dice - 1).fill(1)],
  ]) {
    const refused = await table.call(
      surface === "chatgpt" ? "provide_battle_input" : "fill_battle_hole",
      {
        ...(surface === "regular" ? { subject: replaySubject } : {}),
        fill: { kind: "rolledDice", holeId: hole.holeId, value: [{ results }] },
      },
    );
    if (!refused.refused)
      expect(
        Schema.decodeUnknownSync(PlayedSchema)(refused.json).operation.result
          .result?.tag,
      ).toBe("invalid");
    expect(
      (await table.played("read_battle_state", {})).operation.result.envelope
        .checkpoint.combatants,
    ).toEqual(played.operation.result.envelope.checkpoint.combatants);
  }
  const resolved = await table.answer(replaySubject, {
    kind: "rolledDice",
    holeId: hole.holeId,
    value: [{ results: Array<number>(dice).fill(1) }],
  });
  expect(resolved.operation.result.result?.tag).toBe("resolved");
  if (modifier === undefined)
    throw new Error("Expected the offered spell attack roll.");
  expect(hp(before) - hp(resolved)).toBe(dice + modifier);
}

describe.each(SURFACES)("Spiritual Weapon criticals on %s", (surface) => {
  it.each([2, 4] as const)(
    "casts and later attacks with a level%s slot",
    async (level) => {
      await Table.open(surface, async (table) => {
        await startsBattle(table);
        const beforeCast = await table.played("read_battle_state", {});
        await expect(
          table.act(castsWithSlot(level), [
            ifAsked(doesNotSeeTheCasting),
            placesForce(POSITION),
          ]),
        ).rejects.toThrow("Nobody answers");
        const { actionCancellation } = Schema.decodeUnknownSync(
          CancellationSchema,
        )((await table.call("read_battle_state", {})).json).operation.result;
        const cancelled = await table.call(
          actionCancellation.tool,
          actionCancellation.arguments,
        );
        expect(cancelled.refused).toBe(false);
        expect(
          (await table.played("read_battle_state", {})).operation.result
            .envelope.checkpoint.combatants,
        ).toEqual(beforeCast.operation.result.envelope.checkpoint.combatants);
        await table.endTurn();
        await table.endTurn();
        await criticalAttack(table, castsWithSlot(level), level, surface, true);
        await table.endTurn();
        await table.endTurn();
        await criticalAttack(
          table,
          ({ label }) => label === "Spiritual Weapon attack",
          level,
          surface,
          false,
        );
        await table.goesOn();
      });
    },
  );
});
