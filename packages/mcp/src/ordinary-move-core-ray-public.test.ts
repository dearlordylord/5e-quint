import assert from "node:assert/strict";
import { combatantD20ProficiencyBonus, combatantId } from "@dnd/battle-runtime";
import { Schema } from "effect";
import { expect, test } from "vitest";
import { collectedArmorClass } from "../../battle-runtime/src/battle-reducer/armor-class-collector.ts";
import { resolveCoreReadiedSpell } from "../../battle-runtime/src/lab1349-paid-owner/candidate-ray.ts";
import {
  accepted,
  createsCharacter,
  type CharacterWishes,
} from "./character-over-tools.test-support.ts";
import { createMcpApplicationServices } from "./composition-root.ts";
import { castsAt } from "./damage-reaction-answers.test-support.ts";
import {
  JsonSchema,
  type Played,
} from "./damage-reaction-played.test-support.ts";
import { Table, type Answer } from "./damage-reaction-table.test-support.ts";
import { movesBy } from "./movement-answers.test-support.ts";
import { decodePlaySessionContinuation } from "./play-session-continuation-codec.ts";
import { PlaySessionIdSchema } from "./play-session.ts";
import { inSavedPlayDirectory } from "./saved-play-directory.test-support.ts";
import { connectCoreRayProcess } from "./selected-ray-core-process.test-support.ts";
import {
  CORE_RAY_IMPLEMENTATION,
  rayResolver,
  recordFrom,
  value,
} from "./selected-ray-mcp.test-support.ts";
import { openSqlitePlaySessionRepository } from "./sqlite-play-session-repository.ts";
import { SURFACES, type Surface } from "./surface-connection.test-support.ts";
import {
  DRUID,
  WIZARD_A,
  characterSheet,
  creature,
  dice,
  envelope,
  openRay,
  placesSpikes,
  question,
  rayRoll,
  rayWizard,
  reply,
  spikeDruid,
} from "./two-core-rays-public.test-support.ts";

const MOVER = combatantId("mover");
const MOVER_HP = 20;
const readyWizard: CharacterWishes = {
  ...rayWizard,
  options: [
    "background_criminal",
    "species_human",
    "two_and_one:con:int",
    "option_b",
    "ray_of_frost",
  ],
};
const moverWizard: CharacterWishes = {
  name: MOVER,
  classPath: ["class_wizard", "class_wizard", "class_wizard"],
  abilityScores: { str: 8, dex: 14, con: 13, int: 15, wis: 10, cha: 12 },
  options: [
    "background_soldier",
    "species_human",
    "two_and_one:dex:con",
    "option_b",
    "subclass_wizard_evoker",
  ],
  byQuestion: {
    "class_wizard:c:wizard_spellbook_choices": [
      "burning_hands",
      "chromatic_orb",
      "mage_armor",
      "magic_missile",
      "false_life",
      "sleep",
      "detect_magic",
      "feather_fall",
      "ray_of_enfeeblement",
      "acid_arrow",
    ],
    "wizard_evocation_savant:c:wizard_spellbook_choices": [
      "scorching_ray",
      "shatter",
    ],
  },
};

const services = createMcpApplicationServices({
  battleProcedureDependencies: new Map([
    [
      CORE_RAY_IMPLEMENTATION,
      rayResolver(() => false, resolveCoreReadiedSpell),
    ],
  ]),
});

function inspectSaved(
  path: string,
  playSessionId: typeof PlaySessionIdSchema.Type,
) {
  const reader = value(
    openSqlitePlaySessionRepository(path, services),
    "open saved ordinary Move for inspection",
  );
  try {
    return recordFrom(reader, playSessionId);
  } finally {
    reader.close();
  }
}

function savedState(record: ReturnType<typeof inspectSaved>) {
  const battle = value(
    decodePlaySessionContinuation(
      services,
      record.diceReplay.seed,
      record.continuation,
    ),
    "decode saved ordinary Move",
  ).sessionStore.battleSession;
  assert(battle);
  return battle.state;
}

const throughSpikes = movesBy(
  "areaDifficultTerrain",
  { distanceFeet: 5, difficultTerrain: "areaDifficultTerrain" },
  ({ kind, sources }) => {
    const [spikes] = Schema.decodeUnknownSync(Schema.Array(JsonSchema))(
      sources,
    );
    assert(spikes?.areaId === "spikes");
    return { kind, sources: [{ ...spikes, damageDistanceFeet: 5 }] };
  },
);

const spikeDamage: Answer = (hole) => {
  if (hole.kind !== "rolledDice") return undefined;
  expect(hole.areaMovementDistanceDamage).toMatchObject({
    targetId: MOVER,
    sourceCombatantId: DRUID,
    areaId: "spikes",
    distanceFeet: 5,
    damage: { expr: { dice: 2, dieSize: 4 }, damageType: "piercing" },
  });
  return dice([2, 2]);
};

function moveThroughSpikes(table: Table, budgetFeet: number) {
  return table.act(
    ({ label }) => label === "Move",
    [
      (hole) => {
        if (hole.kind !== "movement") return undefined;
        expect(hole.movementBudgetFeet).toBe(budgetFeet);
        // The path stays outside the listed creatures’ reach.
        return throughSpikes(hole);
      },
      spikeDamage,
    ],
  );
}

function expectMover(
  played: Played,
  hp: number,
  speedFeet: number,
  spentFeet: number,
) {
  expect(envelope(played).checkpoint.currentActorId).toBe(MOVER);
  expect(creature(played, MOVER)).toMatchObject({
    hp,
    movement: { speedFeet, spentFeet },
  });
}

async function openMoveRay(table: Table, surface: Surface, path: string) {
  const druidId = await createsCharacter(table, spikeDruid);
  const wizardId = await createsCharacter(table, readyWizard);
  const moverId = await createsCharacter(table, moverWizard);
  const moverSheet = await characterSheet(table, moverId);
  expect(moverSheet).toMatchObject({
    currentHp: MOVER_HP,
    hitPointMaximum: MOVER_HP,
  });
  const playSessionId = Schema.decodeUnknownSync(PlaySessionIdSchema)(
    table.connection.playSessionId,
  );
  await table.played("start_battle", {
    battleId: "battle:ordinary-move-core-ray-public",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      { characterId: druidId, combatantId: DRUID, initiative: 20 },
      { characterId: wizardId, combatantId: WIZARD_A, initiative: 15 },
      { characterId: moverId, combatantId: MOVER, initiative: 10 },
    ].map((combatant) => ({
      ...combatant,
      kind: "characterSession",
      ammunitionStocks: [],
    })),
  });
  const initial = savedState(inspectSaved(path, playSessionId));
  const caster = initial.combatants.get(WIZARD_A);
  assert(caster?.origin.kind === "character");
  expect(caster.origin.d20Statistics.abilityScores.int).toBe(16);
  expect(caster.origin.classLevels).toEqual([
    { className: "wizard", level: 1 },
  ]);
  expect(combatantD20ProficiencyBonus(caster)).toBe(2);
  const mover = initial.combatants.get(MOVER);
  assert(mover);
  expect(collectedArmorClass(initial, mover)).toBe(13);
  expect(mover.concentration).toBeNull();
  await table.act(({ label }) => label === "Spike Growth", [placesSpikes]);
  await table.endTurn();
  await table.act(
    ({ summary }) => summary === "Ready Ray of Frost for damage.",
    [],
  );
  await table.endTurn();
  expectMover(await table.played("read_battle_state", {}), MOVER_HP, 30, 0);

  const spike = await moveThroughSpikes(table, 30);
  expectMover(spike, 16, 30, 10);
  expect(envelope(spike).frontier.decisionHole?.eligibleResponders).toEqual([
    WIZARD_A,
  ]);
  const interrupted = savedState(inspectSaved(path, playSessionId));
  const response = interrupted.interruptStack.at(-1);
  expect(response).toMatchObject({
    kind: "interruptCheckpoint",
    frame: {
      trigger: "afterDamage",
      damageResult: { sourceId: DRUID, targetId: MOVER, amount: 4, hpLoss: 4 },
      continuation: {
        kind: "afterDamageSequence",
        subject: { tag: "runtimeCommand", command: "move", actorId: MOVER },
      },
    },
  });
  expect(response).not.toHaveProperty("frame.damageResult.hit");
  const ray = await openRay(table, surface, spike, WIZARD_A);
  const attack = await reply(
    table,
    ray,
    "targetChoice",
    castsAt(MOVER, undefined, {
      distanceFeet: 30,
    }),
  );
  expect(question(attack, "attackRoll").attackBonus).toBe(5);
  expectMover(attack, 16, 30, 10);
  return { attack, playSessionId, druidId, wizardId, moverId };
}

async function finishMoveRay(
  table: Table,
  path: string,
  opened: Awaited<ReturnType<typeof openMoveRay>>,
) {
  const { attack, playSessionId, druidId, wizardId, moverId } = opened;
  const restored = await table.played("read_battle_state", {});
  expect(envelope(restored)).toEqual(envelope(attack));
  const beforeRefusal = inspectSaved(path, playSessionId);
  const refused = await reply(table, restored, "attackRoll", (hole) => ({
    value: {
      ...rayRoll(hole, 10).value,
      d20TestRerolls: [
        { kind: "decline", effectKind: "missed_spell_attack_reroll" },
      ],
    },
  }));
  expect(refused.operation.result.result).toMatchObject({
    tag: "invalid",
    message:
      "Seeking Spell rerolls are not available for this attack-roll owner.",
  });
  expect(envelope(refused)).toEqual(envelope(restored));
  const afterRefusal = inspectSaved(path, playSessionId);
  expect(afterRefusal.continuation).toEqual(beforeRefusal.continuation);
  expect(afterRefusal.operations).toEqual(beforeRefusal.operations);
  const cold = await reply(table, refused, "attackRoll", (hole) =>
    rayRoll(hole, 10),
  );
  expect(question(cold, "rolledDice").label).toBe("Spell damage (1d8-cold)");
  expectMover(cold, 16, 30, 10);
  const returned = await reply(table, cold, "rolledDice", () => dice([3]));
  expect(returned.operation.result.result?.tag).toBe("resolved");
  expectMover(returned, 13, 20, 10);
  const done = savedState(inspectSaved(path, playSessionId));
  expect(done.interruptStack).toEqual([]);
  expect(done.readiedSpells.has(WIZARD_A)).toBe(false);
  expect(done.combatants.get(WIZARD_A)).toMatchObject({
    reactionAvailable: false,
    concentration: null,
  });
  expect(done.combatants.get(DRUID)?.concentration).not.toBeNull();

  const second = await moveThroughSpikes(table, 10);
  expect(second.operation.result.result?.tag).toBe("resolved");
  expectMover(second, 9, 20, 20);
  expect(creature(second, WIZARD_A).reactionAvailable).toBe(false);
  await table.endTurn();
  const next = await table.played("read_battle_state", {});
  expect(envelope(next).checkpoint.currentActorId).toBe(DRUID);
  expect(creature(next, MOVER)).toMatchObject({
    hp: 9,
    movement: { speedFeet: 20 },
  });
  await accepted(table, "end_battle", {});
  expect((await characterSheet(table, moverId)).currentHp).toBe(9);
  expect((await characterSheet(table, druidId)).spellSlots).toEqual([
    { spellLevel: 1, count: 4, expended: 0 },
    { spellLevel: 2, count: 2, expended: 1 },
  ]);
  expect((await characterSheet(table, wizardId)).spellSlots).toEqual([
    { spellLevel: 1, count: 2, expended: 0 },
  ]);
}

test.each(SURFACES)(
  "ordinary Move on %s returns from a selected Ready Ray restored in a new process",
  { timeout: 200_000 },
  async (surface) => {
    await inSavedPlayDirectory(async (path) => {
      const producer = await connectCoreRayProcess(surface, path, "admit");
      let killed = false;
      try {
        const opened = await Table.throughClient(
          surface,
          producer.client,
          (table) => openMoveRay(table, surface, path),
        );
        const retained = inspectSaved(path, opened.playSessionId);
        expect(retained.continuation.nodes).toContainEqual({
          kind: "scalar",
          value: CORE_RAY_IMPLEMENTATION,
        });
        await producer.kill();
        killed = true;
        const consumer = await connectCoreRayProcess(surface, path, "restore");
        try {
          expect(consumer.pid).not.toBe(producer.pid);
          expect(inspectSaved(path, opened.playSessionId)).toEqual(retained);
          await Table.throughClient(
            surface,
            consumer.client,
            (table) => finishMoveRay(table, path, opened),
            opened.playSessionId,
          );
        } finally {
          await consumer.close();
        }
      } finally {
        if (!killed) await producer.close();
      }
    });
  },
);
