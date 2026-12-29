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
  failsSave,
  reportsAsAsked,
} from "./damage-reaction-answers.test-support.ts";
import {
  JsonSchema,
  TakesReactionSchema,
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
const WIZARD = combatantId("wizard");
const FIGHTER = combatantId("fighter");
const REBUKE = "castTriggeredReactionSpell";
const REBUKE_FREE_CAST = {
  tag: "spellAccessFreeCast",
  sourceUnitId: "species_tiefling_fiendish_legacy",
  spellId: "hellish_rebuke",
  count: 1,
  expended: 0,
};

const characters: readonly CharacterWishes[] = [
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
    name: WIZARD,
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
      "species_human",
      "two_and_one:str:con",
      "option_c",
      "weapon_longsword",
      "defense",
      "subclass_fighter_champion",
      "feat_ability_score_improvement",
      "ability_score:str:+2:max20",
    ],
  },
];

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

async function startBattle(table: Table, infernal: boolean) {
  const initialCombatants = [];
  for (const base of characters) {
    const wishes =
      infernal && base.name === FIGHTER
        ? {
            ...base,
            options: [
              ...base.options.filter((option) => option !== "species_human"),
              "species_tiefling",
              "infernal",
              "cha",
            ],
          }
        : base;
    initialCombatants.push({
      kind: "characterSession",
      characterId: await createsCharacter(table, wishes),
      combatantId: wishes.name,
      initiative: 20 - initialCombatants.length * 5,
      ammunitionStocks: [],
    });
  }
  const fighter = initialCombatants.find(
    ({ combatantId }) => combatantId === FIGHTER,
  );
  const wizard = initialCombatants.find(
    ({ combatantId }) => combatantId === WIZARD,
  );
  assert(fighter && wizard);
  const sheet = await characterSheet(table, fighter.characterId);
  expect(sheet.currentHp).toBe(sheet.hitPointMaximum);
  if (infernal) {
    expect(
      sheet.resources,
      "Fighter's offered Infernal Legacy grant",
    ).toContainEqual(REBUKE_FREE_CAST);
  }
  await table.played("start_battle", {
    battleId: "battle:tactical-shift-core-ray-public",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants,
  });
  return {
    fighterCharacterId: fighter.characterId,
    wizardCharacterId: wizard.characterId,
    maxHp: sheet.hitPointMaximum,
  };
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

function openRay(table: Table, surface: Surface, offered: Played) {
  const { decisionHole, choices, replaySubject } = envelope(offered).frontier;
  assert(decisionHole);
  expect(decisionHole.trigger).toBe("afterDamage");
  expect(decisionHole.eligibleResponders).toEqual([WIZARD]);
  const ray = choices?.find(
    ({ choice }) => choice?.subject?.command === "releaseReadiedSpell",
  )?.choice?.subject;
  assert(ray?.procedureRef);
  if (surface === "chatgpt") {
    const selection = offered.chatGptBattleOperations?.readyCalls?.find(
      ({ arguments: args }) =>
        Schema.is(TakesReactionSchema)(args) &&
        args.fill.value.choice.kind === "releaseReadiedSpell",
    );
    assert(selection, "No Ready Ray release call was offered");
    return table.played(selection.tool, selection.arguments);
  }
  return table.answer(replaySubject, {
    kind: "interruptDecision",
    holeId: decisionHole.holeId,
    value: {
      kind: "resolve",
      responderId: WIZARD,
      choice: {
        kind: "releaseReadiedSpell",
        procedureRef: ray.procedureRef,
        fills: [],
      },
    },
  });
}

function rayRoll(hole: Json, naturalD20: number) {
  assert(typeof hole.attackBonus === "number");
  expect(hole.rollMode ?? "normal").toBe("normal");
  return {
    total: naturalD20 + hole.attackBonus,
    d20TestRoll: { tag: "single", naturalD20 },
  };
}

test.each(SURFACES)(
  "%s restores a readied Core Ray and returns to Tactical Shift's pending healing",
  { timeout: 90_000 },
  async (surface) => {
    await inSavedPlayDirectory((path) => playTacticalShift(surface, path));
  },
);

test.each(SURFACES)(
  "native Rebuke on %s survives reopening a selected Core Ray",
  { timeout: 90_000 },
  async (surface) => {
    await inSavedPlayDirectory((path) =>
      playTacticalShift(surface, path, true),
    );
  },
);

async function playTacticalShift(
  surface: Surface,
  path: string,
  waitAtRebuke = false,
) {
  let reopened = false;
  let rayCallsAfterReopen = 0;
  const services = createMcpApplicationServices({
    selectOfferedInterruptProcedure(subject) {
      if (
        subject.tag !== "runtimeCommand" ||
        subject.command !== "releaseReadiedSpell"
      )
        return undefined;
      expect(subject.readiedSpellCasterId).toBe(WIZARD);
      expect(reopened, "The saved call should keep the selected Ray").toBe(
        false,
      );
      return CORE_RAY_IMPLEMENTATION;
    },
    battleProcedureDependencies: new Map([
      [
        CORE_RAY_IMPLEMENTATION,
        rayResolver(() => {
          if (reopened) rayCallsAfterReopen += 1;
          return false;
        }, resolveCoreReadiedSpell),
      ],
    ]),
  });

  await Table.open(
    surface,
    async (table) => {
      const { fighterCharacterId, wizardCharacterId, maxHp } =
        await startBattle(table, waitAtRebuke);
      const playSessionId = Schema.decodeUnknownSync(PlaySessionIdSchema)(
        table.connection.playSessionId,
      );
      function savedRecord() {
        const reader = value(
          openSqlitePlaySessionRepository(path, services),
          "open saved table for inspection",
        );
        try {
          return recordFrom(reader, playSessionId);
        } finally {
          reader.close();
        }
      }
      function storedBattle(record = savedRecord()) {
        const battle = value(
          decodePlaySessionContinuation(
            services,
            record.diceReplay.seed,
            record.continuation,
          ),
          "decode saved battle",
        ).sessionStore.battleSession;
        assert(battle);
        return battle;
      }
      function windUses() {
        const { state, context } = storedBattle();
        const pool = context.characters
          .get(FIGHTER)
          ?.resourceOwnership.find(
            ({ unit }) => unit.id === "fighter_second_wind",
          );
        const fighter = state.combatants.get(FIGHTER);
        assert(pool && fighter?.origin.kind === "character");
        return fighter.origin.resources.find(
          ({ resourcePoolRef }) => resourcePoolRef === pool.resourcePoolRef,
        )?.usesRemaining;
      }

      const grown = await table.act(
        ({ label }) => label === "Spike Growth",
        [placesSpikes],
      );
      expect(envelope(grown).checkpoint.currentActorId).toBe(DRUID);
      expect(creature(grown, FIGHTER).hp).toBe(maxHp);
      expect(
        storedBattle().state.combatants.get(DRUID)?.concentration,
      ).not.toBeNull();
      await table.endTurn();
      const readied = await table.act(
        ({ summary }) => summary === "Ready Ray of Frost for damage.",
        [],
      );
      expect(envelope(readied).checkpoint.currentActorId).toBe(WIZARD);
      const held = storedBattle().state;
      expect(held.readiedSpells.has(WIZARD)).toBe(true);
      expect(held.currentTurnResources.actionTakenThisTurn).toBe(true);
      expect(held.combatants.get(WIZARD)?.concentration).not.toBeNull();
      await table.endTurn();
      expect(windUses()).toBe(3);

      // A 1 on Second Wind heals 6. After 4 Spike Growth damage and
      // 3 Ray damage, exactly one heal leaves 1 HP missing.
      const injured = await table.act(
        ({ label }) => label === "Second Wind",
        [
          (hole) =>
            hole.kind === "rolledDice" &&
            hole.areaMovementDistanceDamage === undefined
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
        ],
      );
      expect(envelope(injured).checkpoint.currentActorId).toBe(FIGHTER);
      expect(creature(injured, FIGHTER)).toMatchObject({
        hp: maxHp - 4,
        movement: { speedFeet: 30, spentFeet: 0 },
      });
      expect(windUses()).toBe(2);
      expect(
        snapshotBattle(storedBattle().state).turn.bonusActionQuotaAvailable,
      ).toBe(false);

      const released = await openRay(table, surface, injured);
      const aimed = await reply(
        table,
        released,
        "targetChoice",
        castsAt(FIGHTER, waitAtRebuke ? reportsAsAsked : undefined, {
          distanceFeet: 30,
        }),
      );
      question(aimed, "attackRoll");
      expect(creature(aimed, FIGHTER).hp).toBe(maxHp - 4);

      const savedRay = savedRecord();
      expect(savedRay.continuation.nodes).toContainEqual({
        kind: "scalar",
        value: CORE_RAY_IMPLEMENTATION,
      });
      const suspended = storedBattle(savedRay).state.interruptStack.find(
        (entry) =>
          entry.kind === "interruptCheckpoint" &&
          entry.frame.trigger === "afterDamage" &&
          entry.frame.continuation.kind === "afterDamageSequence" &&
          entry.frame.continuation.completion?.kind ===
            "bonusActionHealingMovement",
      );
      expect(suspended).toMatchObject({
        frame: {
          damageResult: {
            sourceId: DRUID,
            targetId: FIGHTER,
            amount: 4,
            hpLoss: 4,
          },
          continuation: {
            completion: {
              kind: "bonusActionHealingMovement",
              healingRoll: { kind: "rolledDice", value: [{ results: [1] }] },
            },
          },
        },
      });
      assert(suspended?.kind === "interruptCheckpoint");
      expect(suspended.frame.objectOutcomes?.movements).toEqual([
        expect.objectContaining({
          moverId: FIGHTER,
          movementCostFeet: 10,
          spendsTurnMovement: false,
          provokedOpportunityAttacks: [],
        }),
      ]);

      async function restoreRayAttackRoll() {
        reopened = true;
        await table.reopen();
        expect(savedRecord()).toEqual(savedRay);
        const recovered = await table.played("read_battle_state", {});
        expect(envelope(recovered)).toEqual(envelope(aimed));

        // A valid attack-fill shape, with an option the Wizard doesn't have.
        const rejected = await reply(
          table,
          recovered,
          "attackRoll",
          (hole) => ({
            value: {
              ...rayRoll(hole, 14),
              d20TestRerolls: [
                { kind: "decline", effectKind: "missed_spell_attack_reroll" },
              ],
            },
          }),
        );
        expect(rejected.operation.result.result).toMatchObject({
          tag: "invalid",
          message:
            "Seeking Spell rerolls are not available for this attack-roll owner.",
        });
        expect(envelope(rejected)).toEqual(envelope(recovered));
        const retained = savedRecord();
        expect(retained.continuation).toEqual(savedRay.continuation);
        expect(retained.operations).toEqual(savedRay.operations);
        expect(windUses()).toBe(2);
        const beforeCorrection = rayCallsAfterReopen;

        const damage = await reply(table, rejected, "attackRoll", (hole) => ({
          value: rayRoll(hole, 19),
        }));
        expect(rayCallsAfterReopen).toBeGreaterThan(beforeCorrection);
        return damage;
      }

      async function finishInfernalRay(damage: Played, rebuke: Played) {
        expectRebukeAfterRay(rebuke, maxHp - 7);
        expect(windUses()).toBe(2);
        const savedRebuke = savedRecord();
        expect(savedRebuke.continuation.nodes).toContainEqual({
          kind: "scalar",
          value: CORE_RAY_IMPLEMENTATION,
        });
        const rayResponse =
          storedBattle(savedRebuke).state.interruptStack.at(-1);
        expect(rayResponse).toMatchObject({
          kind: "interruptCheckpoint",
          frame: {
            trigger: "afterDamage",
            damageResult: {
              sourceId: WIZARD,
              targetId: FIGHTER,
              amount: 3,
              hpLoss: 3,
            },
            continuation: {
              kind: "resolved",
              subject: envelope(damage).frontier.replaySubject,
            },
          },
        });

        reopened = true;
        await table.reopen();
        expect(savedRecord()).toEqual(savedRebuke);
        const restored = await table.played("read_battle_state", {});
        expect(envelope(restored)).toEqual(envelope(rebuke));
        expect(rayCallsAfterReopen).toBeGreaterThan(0);

        await refuseRepeatedRayDamage(table, surface, damage);
        const retained = savedRecord();
        expect(retained.continuation).toEqual(savedRebuke.continuation);
        expect(retained.operations).toEqual(savedRebuke.operations);
        const retry = await table.played("read_battle_state", {});
        expect(envelope(retry)).toEqual(envelope(restored));
        const wizardHp = creature(retry, WIZARD).hp;
        const after = await table.react(retry, REBUKE, [
          (hole) => {
            if (hole.kind !== "savingThrowOutcome") return undefined;
            expect(hole.ability).toBe("dex");
            return failsSave(WIZARD)(hole);
          },
          (hole) => {
            if (hole.kind !== "rolledDice") return undefined;
            expect(hole.label).toBe("Spell damage (2d10-fire)");
            return dice([1, 1]);
          },
        ]);
        expect(creature(after, WIZARD).hp).toBe(wizardHp - 2);
        expect(creature(after, FIGHTER).reactionAvailable).toBe(false);
        return after;
      }

      const damage = waitAtRebuke
        ? await reply(table, aimed, "attackRoll", (hole) => ({
            value: rayRoll(hole, 19),
          }))
        : await restoreRayAttackRoll();
      expect(creature(damage, FIGHTER).hp).toBe(maxHp - 4);
      const healed = await reply(table, damage, "rolledDice", (hole) => {
        expect(hole.label).toBe("Spell damage (1d8-cold)");
        return dice([3]);
      });
      const completed = waitAtRebuke
        ? await finishInfernalRay(damage, healed)
        : healed;
      expect(completed.operation.result.result?.tag).toBe("resolved");
      expect(creature(completed, FIGHTER)).toMatchObject({
        hp: maxHp - 1,
        movement: { speedFeet: 20, spentFeet: 0 },
      });
      expect(creature(completed, WIZARD).reactionAvailable).toBe(false);
      const finished = storedBattle().state;
      expect(finished.interruptStack).toEqual([]);
      expect(snapshotBattle(finished).turn.bonusActionQuotaAvailable).toBe(
        false,
      );
      expect(windUses()).toBe(2);
      expect(finished.readiedSpells.has(WIZARD)).toBe(false);
      expect(finished.combatants.get(WIZARD)?.concentration).toBeNull();
      expect(finished.combatants.get(DRUID)?.concentration).not.toBeNull();

      await table.endTurn();
      const next = await table.played("read_battle_state", {});
      expect(envelope(next).checkpoint.currentActorId).toBe(DRUID);
      expect(creature(next, FIGHTER)).toMatchObject({
        hp: maxHp - 1,
        movement: { speedFeet: 20, spentFeet: 0 },
      });
      expect(creature(next, WIZARD).reactionAvailable).toBe(false);
      await accepted(table, "end_battle", {});
      const sheet = await characterSheet(table, fighterCharacterId);
      expect(sheet.currentHp).toBe(maxHp - 1);
      expect(sheet.resources).toContainEqual({
        tag: "useCountResource",
        unitId: "fighter_second_wind",
        count: 3,
        expended: 1,
      });
      if (waitAtRebuke) {
        expect(sheet.resources).toContainEqual({
          ...REBUKE_FREE_CAST,
          expended: 1,
        });
        const wizard = await characterSheet(table, wizardCharacterId);
        expect(wizard.currentHp).toBe(wizard.hitPointMaximum - 2);
      }
    },
    path,
    services,
  );
}

function expectRebukeAfterRay(offered: Played, hpAfterDamage: number) {
  const { checkpoint, frontier } = envelope(offered);
  expect(checkpoint.currentActorId).toBe(FIGHTER);
  expect(frontier.decisionHole).toMatchObject({
    trigger: "afterDamage",
    eligibleResponders: [FIGHTER],
  });
  expect(frontier.choices).toContainEqual(
    expect.objectContaining({
      choice: expect.objectContaining({
        subject: expect.objectContaining({
          command: REBUKE,
          reactorId: FIGHTER,
        }),
      }),
    }),
  );
  expect(creature(offered, FIGHTER)).toMatchObject({
    hp: hpAfterDamage,
    movement: { spentFeet: 0, speedFeet: 20 },
    reactionAvailable: true,
  });
}

async function refuseRepeatedRayDamage(
  table: Table,
  surface: Surface,
  damage: Played,
) {
  const fill = {
    kind: "rolledDice",
    holeId: question(damage, "rolledDice").holeId,
    ...dice([3]),
  };
  const refusal =
    surface === "chatgpt"
      ? await table.call("provide_battle_input", { fill })
      : await table.call("fill_battle_hole", {
          subject: envelope(damage).frontier.replaySubject,
          fill,
        });
  expect(refusal.refused, refusal.text).toBe(true);
  expect(refusal.text).toContain(
    surface === "chatgpt"
      ? "Select the current Reaction through its named operation tool."
      : "The pending interrupt decision requires an interrupt-decision fill.",
  );
}
