import assert from "node:assert/strict";
import { combatantId } from "@dnd/battle-runtime";
import { Schema } from "effect";
import { expect } from "vitest";
import {
  accepted,
  createsCharacter,
  type CharacterWishes,
} from "./character-over-tools.test-support.ts";
import { CharacterSessionSheetProjectionSchema } from "./character-tool-output.ts";
import {
  castsAt,
  reportsAsAsked,
} from "./damage-reaction-answers.test-support.ts";
import {
  JsonSchema,
  type Played,
} from "./damage-reaction-played.test-support.ts";
import type {
  Table,
  Answer,
  Json,
} from "./damage-reaction-table.test-support.ts";
import type { Surface } from "./surface-connection.test-support.ts";

export const DRUID = combatantId("druid");
export const WIZARD_A = combatantId("wizard-a");
export const WIZARD_B = combatantId("wizard-b");
export const FIGHTER = combatantId("fighter");
export const REBUKE_FREE_CAST = {
  tag: "spellAccessFreeCast",
  sourceUnitId: "species_tiefling_fiendish_legacy",
  spellId: "hellish_rebuke",
  count: 1,
  expended: 0,
};

const characters = [
  {
    name: DRUID,
    classPath: ["class_druid", "class_druid", "class_druid"],
    abilityScores: { str: 8, dex: 13, con: 14, int: 10, wis: 15, cha: 12 },
    options: [
      "background_soldier",
      "species_human",
      "option_b",
      "subclass_druid_circle_of_the_land",
      "spike_growth",
    ],
    finalize: {
      druidCircleLand: { land: "arid" },
      druidWildShapeKnownFormStatBlockIds: [
        "stat_block_wolf",
        "stat_block_spider",
        "stat_block_baboon",
        "stat_block_rat",
      ],
    },
  },
  {
    name: WIZARD_A,
    classPath: ["class_wizard"],
    abilityScores: { str: 8, dex: 13, con: 14, int: 15, wis: 12, cha: 10 },
    options: [
      "background_soldier",
      "species_human",
      "two_and_one:int:con",
      "option_b",
      "ray_of_frost",
    ],
  },
  {
    name: FIGHTER,
    classPath: [
      "class_fighter",
      "class_fighter",
      "class_fighter",
      "class_fighter",
      "class_fighter",
    ],
    abilityScores: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 },
    options: [
      "background_soldier",
      "species_tiefling",
      "infernal",
      "cha",
      "two_and_one:str:con",
      "option_c",
      "weapon_longsword",
      "defense",
      "subclass_fighter_champion",
      "feat_ability_score_improvement",
      "ability_score:str:+2:max20",
    ],
  },
] as const satisfies readonly CharacterWishes[];

export const [spikeDruid, rayWizard] = characters;

const SheetOutputSchema = Schema.Struct({
  detail: Schema.Struct({
    sheetProjection: CharacterSessionSheetProjectionSchema,
  }),
});

export async function characterSheet(table: Table, characterId: string) {
  const { detail } = Schema.decodeUnknownSync(SheetOutputSchema)(
    await accepted(table, "inspect_character_session", { characterId }),
  );
  return detail.sheetProjection;
}

export const envelope = (played: Played) => played.operation.result.envelope;

export function question(played: Played, kind: string) {
  const { frontier } = envelope(played);
  const asked = frontier.holes?.find((hole) => hole.kind === kind);
  assert(asked, `Expected ${kind}, got ${JSON.stringify(frontier)}`);
  return asked;
}

export function reply(
  table: Table,
  played: Played,
  kind: string,
  answer: Answer,
) {
  const asked = question(played, kind);
  const response = answer(asked);
  assert(response, `No answer for ${kind}`);
  return table.answer(envelope(played).frontier.replaySubject, {
    ...response,
    kind,
    holeId: asked.holeId,
  });
}

export function creature(played: Played, id: string) {
  const found = envelope(played).checkpoint.combatants.find(
    ({ combatantId }) => combatantId === id,
  );
  assert(found);
  return found;
}

export const placesSpikes: Answer = (hole) =>
  hole.kind === "spellAreaChoice"
    ? {
        value: {
          kind: "anchoredPointOriginSphereArea",
          areaId: "spikes",
          originAnchor: { kind: "tableSelectedPoint" },
        },
      }
    : undefined;

const throughSpikes: Answer = (hole) => {
  if (hole.kind !== "movement") return undefined;
  expect(hole.movementBudgetFeet).toBe(15);
  expect(hole.opportunityAttackReactors).toEqual([]);
  const requests = Schema.decodeUnknownSync(Schema.Array(JsonSchema))(
    hole.factRequests,
  );
  const area = requests.find(({ kind }) => kind === "areaDifficultTerrain");
  assert(area);
  const sources = Schema.decodeUnknownSync(Schema.Array(JsonSchema))(
    area.sources,
  );
  const spikes = sources.find(({ areaId }) => areaId === "spikes");
  assert(spikes);
  return {
    value: {
      speedKind: "walk",
      path: [
        {
          distanceFeet: 5,
          activity: "ordinary",
          difficultTerrain: "areaDifficultTerrain",
          movesCloserThroughDirectionalArea: false,
          draggedGrappledTargetIds: [],
        },
      ],
      provokedOpportunityAttacks: [],
      areaDifficultTerrain: {
        kind: area.kind,
        sources: [{ ...spikes, damageDistanceFeet: 5 }],
      },
    },
  };
};

export const dice = (results: readonly number[]) => ({ value: [{ results }] });
const useMovement: Answer = (hole) =>
  hole.kind === "unitFeatureDecision" &&
  hole.label === "Move with Bonus Action healing"
    ? { value: "use" }
    : undefined;

export const movesThenHealsThroughSpikes = (
  spikeDamage: readonly [number, number],
): readonly Answer[] => [
  (hole) =>
    hole.kind === "rolledDice" && hole.areaMovementDistanceDamage === undefined
      ? dice([1])
      : undefined,
  useMovement,
  (hole) => {
    if (
      hole.kind !== "unitFeatureDecision" ||
      !Array.isArray(hole.choices) ||
      !hole.choices.includes("moveFirst")
    )
      return undefined;
    expect(hole.choices).toEqual(["healFirst", "moveFirst"]);
    return { value: "moveFirst" };
  },
  throughSpikes,
  (hole) => {
    if (
      hole.kind !== "rolledDice" ||
      hole.areaMovementDistanceDamage === undefined
    )
      return undefined;
    expect(hole.areaMovementDistanceDamage).toMatchObject({
      targetId: FIGHTER,
      sourceCombatantId: DRUID,
      areaId: "spikes",
      distanceFeet: 5,
      damage: { expr: { dice: 2, dieSize: 4 }, damageType: "piercing" },
    });
    return dice(spikeDamage);
  },
];

export const moveThenHeal = movesThenHealsThroughSpikes([2, 2]);

export async function startBattle(table: Table) {
  const [druid, wizard, fighter] = characters;
  const initialCombatants = [];
  for (const wishes of [
    druid,
    wizard,
    { ...wizard, name: WIZARD_B },
    fighter,
  ]) {
    initialCombatants.push({
      kind: "characterSession",
      characterId: await createsCharacter(table, wishes),
      combatantId: wishes.name,
      initiative: 20 - initialCombatants.length * 5,
      ammunitionStocks: [],
    });
  }
  const fighterCharacter = initialCombatants.find(
    ({ combatantId }) => combatantId === FIGHTER,
  );
  assert(fighterCharacter);
  const { characterId } = fighterCharacter;
  const sheet = await characterSheet(table, characterId);
  expect(sheet.currentHp).toBe(sheet.hitPointMaximum);
  expect(sheet.resources).toContainEqual(REBUKE_FREE_CAST);
  await table.played("start_battle", {
    battleId: "battle:two-core-rays-public",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants,
  });
  return { characterId, maxHp: sheet.hitPointMaximum };
}

const ReadyRayCallSchema = Schema.Struct({
  fill: Schema.Struct({
    value: Schema.Struct({
      responderId: Schema.String,
      choice: Schema.Struct({ kind: Schema.Literal("releaseReadiedSpell") }),
    }),
  }),
});

export async function openRay(
  table: Table,
  surface: Surface,
  offered: Played,
  caster: string,
) {
  const { decisionHole, choices, replaySubject } = envelope(offered).frontier;
  assert(decisionHole, "Expected a Ready release offer after damage");
  expect(decisionHole.trigger).toBe("afterDamage");
  expect(decisionHole.eligibleResponders).toContain(caster);
  const subject = choices
    ?.map(({ choice }) => choice?.subject)
    .find(
      (choice) =>
        choice?.command === "releaseReadiedSpell" &&
        choice.readiedSpellCasterId === caster,
    );
  assert(subject?.procedureRef, `No Ready Ray choice for ${caster}`);
  if (surface === "chatgpt") {
    const ready = offered.chatGptBattleOperations?.readyCalls?.find(
      ({ arguments: args }) =>
        Schema.is(ReadyRayCallSchema)(args) &&
        args.fill.value.responderId === caster,
    );
    assert(ready, `No Ready Ray call for ${caster}`);
    return table.played(ready.tool, ready.arguments);
  }
  return table.answer(replaySubject, {
    kind: "interruptDecision",
    holeId: decisionHole.holeId,
    value: {
      kind: "resolve",
      responderId: caster,
      choice: {
        kind: "releaseReadiedSpell",
        procedureRef: subject.procedureRef,
        fills: [],
      },
    },
  });
}

export const rayAtFighter = castsAt(FIGHTER, reportsAsAsked, {
  distanceFeet: 30,
});

export function rayRoll(hole: Json, naturalD20: number) {
  assert(typeof hole.attackBonus === "number");
  expect(hole.rollMode ?? "normal").toBe("normal");
  return {
    value: {
      total: naturalD20 + hole.attackBonus,
      d20TestRoll: { tag: "single", naturalD20 },
    },
  };
}

export function afterRay(played: Played, hp: number) {
  expect(envelope(played).checkpoint.currentActorId).toBe(FIGHTER);
  expect(creature(played, FIGHTER)).toMatchObject({
    hp,
    movement: { speedFeet: 20, spentFeet: 0 },
    reactionAvailable: true,
  });
}

export function rebuke(played: Played) {
  const offered = envelope(played).frontier.choices?.find(
    ({ choice }) => choice?.subject?.command === "castTriggeredReactionSpell",
  );
  assert(offered, "Expected the Fighter's Hellish Rebuke offer");
  expect(offered.choice?.subject?.reactorId).toBe(FIGHTER);
  return offered;
}
