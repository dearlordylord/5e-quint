import assert from "node:assert/strict";
import { combatantId, snapshotBattle } from "@dnd/battle-runtime";
import { Schema } from "effect";
import { expect, test } from "vitest";
import { resolveCoreReadiedSpell } from "../../battle-runtime/src/lab1349-paid-owner/candidate-ray.ts";
import {
  accepted,
  createsCharacter,
  type CharacterWishes,
} from "./character-over-tools.test-support.ts";
import { CharacterSessionSheetProjectionSchema } from "./character-tool-output.ts";
import { createMcpApplicationServices } from "./composition-root.ts";
import {
  castsAt,
  reportsAsAsked,
} from "./damage-reaction-answers.test-support.ts";
import {
  JsonSchema,
  type Played,
} from "./damage-reaction-played.test-support.ts";
import {
  Table,
  type Answer,
  type Json,
} from "./damage-reaction-table.test-support.ts";
import { decodePlaySessionContinuation } from "./play-session-continuation-codec.ts";
import { PlaySessionIdSchema } from "./play-session.ts";
import { inSavedPlayDirectory } from "./saved-play-directory.test-support.ts";
import {
  CORE_RAY_IMPLEMENTATION,
  rayResolver,
  recordFrom,
  value,
} from "./selected-ray-mcp.test-support.ts";
import { openSqlitePlaySessionRepository } from "./sqlite-play-session-repository.ts";
import { SURFACES, type Surface } from "./surface-connection.test-support.ts";

const DRUID = combatantId("druid");
const WIZARD_A = combatantId("wizard-a");
const WIZARD_B = combatantId("wizard-b");
const FIGHTER = combatantId("fighter");
const REBUKE_FREE_CAST = {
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

const SheetOutputSchema = Schema.Struct({
  detail: Schema.Struct({
    sheetProjection: CharacterSessionSheetProjectionSchema,
  }),
});

async function characterSheet(table: Table, characterId: string) {
  const { detail } = Schema.decodeUnknownSync(SheetOutputSchema)(
    await accepted(table, "inspect_character_session", { characterId }),
  );
  return detail.sheetProjection;
}

const envelope = (played: Played) => played.operation.result.envelope;

function question(played: Played, kind: string) {
  const { frontier } = envelope(played);
  const asked = frontier.holes?.find((hole) => hole.kind === kind);
  assert(asked, `Expected ${kind}, got ${JSON.stringify(frontier)}`);
  return asked;
}

function reply(table: Table, played: Played, kind: string, answer: Answer) {
  const asked = question(played, kind);
  const response = answer(asked);
  assert(response, `No answer for ${kind}`);
  return table.answer(envelope(played).frontier.replaySubject, {
    ...response,
    kind,
    holeId: asked.holeId,
  });
}

function creature(played: Played, id: string) {
  const found = envelope(played).checkpoint.combatants.find(
    ({ combatantId }) => combatantId === id,
  );
  assert(found);
  return found;
}

const placesSpikes: Answer = (hole) =>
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

const dice = (results: readonly number[]) => ({ value: [{ results }] });
const useMovement: Answer = (hole) =>
  hole.kind === "unitFeatureDecision" &&
  hole.label === "Move with Bonus Action healing"
    ? { value: "use" }
    : undefined;

const moveThenHeal: readonly Answer[] = [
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
    return dice([2, 2]);
  },
];

async function startBattle(table: Table) {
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

async function openRay(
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

const rayAtFighter = castsAt(FIGHTER, reportsAsAsked, { distanceFeet: 30 });

function rayRoll(hole: Json, naturalD20: number) {
  assert(typeof hole.attackBonus === "number");
  expect(hole.rollMode ?? "normal").toBe("normal");
  return {
    value: {
      total: naturalD20 + hole.attackBonus,
      d20TestRoll: { tag: "single", naturalD20 },
    },
  };
}

function afterRay(played: Played, hp: number) {
  expect(envelope(played).checkpoint.currentActorId).toBe(FIGHTER);
  expect(creature(played, FIGHTER)).toMatchObject({
    hp,
    movement: { speedFeet: 20, spentFeet: 0 },
    reactionAvailable: true,
  });
}

async function refuseUnaskedDamage(
  table: Table,
  surface: Surface,
  roll: Played,
  fill: Json,
) {
  const refusal =
    surface === "chatgpt"
      ? await table.call("provide_battle_input", { fill })
      : await table.call("fill_battle_hole", {
          subject: envelope(roll).frontier.replaySubject,
          fill,
        });
  expect(refusal.refused, refusal.text).toBe(true);
  expect(refusal.text).toContain("BATTLE_FILL_HOLE_MISMATCH");
}

function rebuke(played: Played) {
  const offered = envelope(played).frontier.choices?.find(
    ({ choice }) => choice?.subject?.command === "castTriggeredReactionSpell",
  );
  assert(offered, "Expected the Fighter's Hellish Rebuke offer");
  expect(offered.choice?.subject?.reactorId).toBe(FIGHTER);
  return offered;
}

test.each(SURFACES)(
  "two selected Core Rays on %s restore at the second Wizard's roll",
  { timeout: 90_000 },
  async (surface) => {
    await inSavedPlayDirectory((path) => playTwoRays(surface, path));
  },
);

async function playTwoRays(surface: Surface, path: string) {
  let reopened = false;
  const selectedCasters: string[] = [];
  const restoredResolvers = new Set<string>();
  const services = createMcpApplicationServices({
    selectOfferedInterruptProcedure(subject) {
      if (
        subject.tag !== "runtimeCommand" ||
        subject.command !== "releaseReadiedSpell"
      )
        return undefined;
      expect(reopened, "Replay must keep both offered selections").toBe(false);
      selectedCasters.push(subject.readiedSpellCasterId);
      return CORE_RAY_IMPLEMENTATION;
    },
    battleProcedureDependencies: new Map([
      [
        CORE_RAY_IMPLEMENTATION,
        rayResolver(
          () => false,
          (input, routeOptions) => {
            if (reopened)
              restoredResolvers.add(input.subject.readiedSpellCasterId);
            return resolveCoreReadiedSpell(input, routeOptions);
          },
        ),
      ],
    ]),
  });
  await Table.open(
    surface,
    async (table) => {
      const { characterId, maxHp } = await startBattle(table);
      const playSessionId = Schema.decodeUnknownSync(PlaySessionIdSchema)(
        table.connection.playSessionId,
      );
      function savedRecord() {
        const reader = value(
          openSqlitePlaySessionRepository(path, services),
          "open saved table",
        );
        try {
          return recordFrom(reader, playSessionId);
        } finally {
          reader.close();
        }
      }
      function savedBattle(record = savedRecord()) {
        const battle = value(
          decodePlaySessionContinuation(
            services,
            record.diceReplay.seed,
            record.continuation,
          ),
          "decode saved battle",
        ).sessionStore.battleSession;
        assert(battle);
        return battle.state;
      }

      await table.act(({ label }) => label === "Spike Growth", [placesSpikes]);
      await table.endTurn();
      for (const caster of [WIZARD_A, WIZARD_B]) {
        const held = await table.act(
          ({ summary }) => summary === "Ready Ray of Frost for damage.",
          [],
        );
        expect(envelope(held).checkpoint.currentActorId).toBe(caster);
        await table.endTurn();
      }
      const ready = savedBattle();
      for (const caster of [WIZARD_A, WIZARD_B]) {
        expect(ready.readiedSpells.has(caster)).toBe(true);
        expect(ready.combatants.get(caster)?.concentration).not.toBeNull();
      }
      const spike = await table.act(
        ({ label }) => label === "Second Wind",
        moveThenHeal,
      );
      expect(envelope(spike).checkpoint.currentActorId).toBe(FIGHTER);
      expect(creature(spike, FIGHTER).hp).toBe(maxHp - 4);
      expect(envelope(spike).frontier.decisionHole?.eligibleResponders).toEqual(
        expect.arrayContaining([WIZARD_A, WIZARD_B]),
      );

      // A responds to the thorns. B waits for the separate damage from A.
      const targetA = await openRay(table, surface, spike, WIZARD_A);
      const attackA = await reply(table, targetA, "targetChoice", rayAtFighter);
      const coldA = await reply(table, attackA, "attackRoll", (hole) =>
        rayRoll(hole, 19),
      );
      const coldQuestion = question(coldA, "rolledDice");
      expect(coldQuestion.label).toBe("Spell damage (1d8-cold)");
      const coldFill = {
        kind: "rolledDice",
        holeId: coldQuestion.holeId,
        ...dice([3]),
      };
      const responseA = await table.answer(
        envelope(coldA).frontier.replaySubject,
        coldFill,
      );
      afterRay(responseA, maxHp - 7);
      expect(
        envelope(responseA).frontier.decisionHole?.eligibleResponders,
      ).toEqual(expect.arrayContaining([WIZARD_B, FIGHTER]));
      const rebukeA = rebuke(responseA);

      const targetB = await openRay(table, surface, responseA, WIZARD_B);
      const attackB = await reply(table, targetB, "targetChoice", rayAtFighter);
      const attackQuestion = question(attackB, "attackRoll");
      expect(envelope(attackB).frontier.replaySubject).toMatchObject({
        command: "releaseReadiedSpell",
        readiedSpellCasterId: WIZARD_B,
      });
      afterRay(attackB, maxHp - 7);
      expect(selectedCasters).toEqual([WIZARD_A, WIZARD_B]);
      const saved = savedRecord();
      const nested = savedBattle(saved);
      const selectedReleases = nested.interruptStack.flatMap((entry) => {
        if (entry.kind !== "interruptCheckpoint") return [];
        const active = entry.frame.activeInterrupt;
        const subject = active?.subject;
        return subject?.tag === "runtimeCommand" &&
          subject.command === "releaseReadiedSpell"
          ? [
              {
                caster: subject.readiedSpellCasterId,
                route: active?.procedureRouteId,
              },
            ]
          : [];
      });
      expect(selectedReleases.map(({ caster }) => caster)).toEqual([
        WIZARD_A,
        WIZARD_B,
      ]);
      expect(selectedReleases.map(({ route }) => route)).toEqual([
        expect.any(String),
        expect.any(String),
      ]);
      expect(selectedReleases[0]?.route).not.toBe(selectedReleases[1]?.route);
      const rayDamage = {
        sourceId: WIZARD_A,
        targetId: FIGHTER,
        amount: 3,
        hpLoss: 3,
      };
      expect(nested.interruptStack.at(-1)).toMatchObject({
        kind: "interruptCheckpoint",
        frame: { trigger: "afterDamage", damageResult: rayDamage },
      });

      reopened = true;
      await table.reopen();
      expect(savedRecord()).toEqual(saved);
      const restored = await table.played("read_battle_state", {});
      expect(envelope(restored)).toEqual(envelope(attackB));
      expect(restoredResolvers).toEqual(new Set([WIZARD_A, WIZARD_B]));
      await refuseUnaskedDamage(table, surface, restored, coldFill);
      const retained = savedRecord();
      expect(retained.continuation).toEqual(saved.continuation);
      expect(retained.operations).toEqual(saved.operations);
      const retry = await table.played("read_battle_state", {});
      expect(envelope(retry)).toEqual(envelope(restored));
      expect(question(retry, "attackRoll")).toEqual(attackQuestion);

      // B's accepted natural 1 must return A's original damage offer publicly.
      const miss = await reply(table, retry, "attackRoll", (hole) =>
        rayRoll(hole, 1),
      );
      afterRay(miss, maxHp - 7);
      expect(envelope(miss).frontier.decisionHole).toMatchObject({
        holeId: envelope(responseA).frontier.decisionHole?.holeId,
        trigger: "afterDamage",
        eligibleResponders: [FIGHTER],
      });
      expect(rebuke(miss)).toEqual(rebukeA);
      expect(savedBattle().interruptStack.at(-1)).toMatchObject({
        frame: { damageResult: rayDamage },
      });
      for (const caster of [WIZARD_A, WIZARD_B])
        expect(creature(miss, caster).reactionAvailable).toBe(false);

      const healed = await table.declinesFor(miss, FIGHTER);
      expect(healed.operation.result.result?.tag).toBe("resolved");
      afterRay(healed, maxHp - 1);
      const finished = savedBattle();
      expect(finished.interruptStack).toEqual([]);
      expect(snapshotBattle(finished).turn.bonusActionQuotaAvailable).toBe(
        false,
      );
      expect(finished.combatants.get(DRUID)?.concentration).not.toBeNull();
      for (const caster of [WIZARD_A, WIZARD_B]) {
        expect(finished.readiedSpells.has(caster)).toBe(false);
        expect(finished.combatants.get(caster)?.concentration).toBeNull();
      }
      await table.endTurn();
      const next = await table.played("read_battle_state", {});
      expect(envelope(next).checkpoint.currentActorId).toBe(DRUID);
      expect(creature(next, FIGHTER).hp).toBe(maxHp - 1);
      await accepted(table, "end_battle", {});
      const sheet = await characterSheet(table, characterId);
      expect(sheet.currentHp).toBe(maxHp - 1);
      expect(sheet.resources).toContainEqual(REBUKE_FREE_CAST);
      expect(sheet.resources).toContainEqual({
        tag: "useCountResource",
        unitId: "fighter_second_wind",
        count: 3,
        expended: 1,
      });
    },
    path,
    services,
  );
}
