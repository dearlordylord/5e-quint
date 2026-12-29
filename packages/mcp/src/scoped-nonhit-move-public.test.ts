import assert from "node:assert/strict";
import {
  BattlePresentedCheckpointFrontierEnvelopeSchema,
  combatantId,
  retainBattleRuntimeContinuation,
} from "@dnd/battle-runtime";
import {
  rebuildCharacterSheet,
  type CharacterSheet,
} from "@dnd/character-sheet-runtime";
import { unitId } from "@dnd/shared/game-facts";
import { Hp } from "@dnd/shared/types";
import { Result, Schema } from "effect";
import { expect, test } from "vitest";
import { resolveCoreReadiedSpell } from "../../battle-runtime/src/lab1349-paid-owner/candidate-ray.ts";
import { resolveNonHitDamage } from "../../battle-runtime/src/non-hit-damage.ts";
import {
  characterSheet as preparedSheet,
  levelFiveWizardBuild,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import {
  accepted,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import {
  createMcpApplicationServices,
  createMcpPlaySessionRoot,
  type McpPlaySessionRoot,
} from "./composition-root.ts";
import { castsAt } from "./damage-reaction-answers.test-support.ts";
import {
  JsonSchema,
  type Played,
  OtherSubjectPendingSchema,
} from "./damage-reaction-played.test-support.ts";
import { Table, type Answer } from "./damage-reaction-table.test-support.ts";
import { generatedDiceSeed } from "./dice-sampling-service.ts";
import { movesBy } from "./movement-answers.test-support.ts";
import { decodePlaySessionContinuation } from "./play-session-continuation-codec.ts";
import { inSavedPlayDirectory } from "./saved-play-directory.test-support.ts";
import {
  connect,
  CORE_RAY_IMPLEMENTATION,
  rayResolver,
  recordFrom,
  value,
} from "./selected-ray-mcp.test-support.ts";
import {
  createRow,
  savedSceneRecord,
} from "./selected-ray-publication.test-support.ts";
import { SURFACES, type Surface } from "./surface-connection.test-support.ts";
import { openSqlitePlaySessionRepository } from "./sqlite-play-session-repository.ts";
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

const MOVER = combatantId("scoped-move-mover");
const MOVE_IMPLEMENTATION = "lab1349/scoped-non-hit-move/v1";

type MoveDamageDeployment = NonNullable<
  McpPlaySessionRoot["moveDamageDeployment"]
>;

function servicesFor(moveDamageDeployment?: MoveDamageDeployment) {
  return createMcpApplicationServices({
    ...(moveDamageDeployment === undefined ? {} : { moveDamageDeployment }),
    selectOfferedInterruptProcedure(subject) {
      return subject.tag === "runtimeCommand" &&
        subject.command === "releaseReadiedSpell" &&
        subject.readiedSpellCasterId === WIZARD_A
        ? CORE_RAY_IMPLEMENTATION
        : undefined;
    },
    battleProcedureDependencies: new Map([
      [
        CORE_RAY_IMPLEMENTATION,
        rayResolver(() => false, resolveCoreReadiedSpell),
      ],
    ]),
  });
}

function observedServices(
  receipts: { amount: number; hpLoss: number }[],
  refusePreparedDamage = () => false,
) {
  return servicesFor({
    implementationId: MOVE_IMPLEMENTATION,
    dependencies: new Map([
      [
        MOVE_IMPLEMENTATION,
        (request, host) => {
          if (refusePreparedDamage()) return { tag: "rejected" };
          return resolveNonHitDamage(request, {
            ...host,
            respondToDamage(applied) {
              receipts.push(applied.receipt);
              return host.respondToDamage(applied);
            },
          });
        },
      ],
    ]),
  });
}

function installPreparedMover(root: McpPlaySessionRoot) {
  const { unitLibrary } = root;
  const mover = preparedSheet({
    characterIdText: "character:scoped-move-mover",
    combatantId: MOVER,
    initiative: 10,
    unitLibrary,
    build: levelFiveWizardBuild({ preparedSpells: [unitId("magic_missile")] }),
  });
  const moverSheet = value(
    rebuildCharacterSheet({
      characterId: mover.sheet.characterId,
      build: mover.sheet.build,
      currentHp: Hp(22),
      hitPointMaximumReduction: Hp(0),
      tempHp: Hp(4),
      conditions: [],
      companion: { tag: "none" },
      unitLibrary,
    }),
    "prepare mover at 22 HP and 4 Temporary HP",
  );
  const hasCreationHistory = (
    sheet: typeof moverSheet,
  ): sheet is CharacterSheet => sheet.build.development !== undefined;
  assert(
    hasCreationHistory(moverSheet),
    "Expected a serializable character sheet",
  );
  root.sessionStore.characters.set(moverSheet);
  return moverSheet.characterId;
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

const spikeDice: Answer = (hole) => {
  if (hole.kind !== "rolledDice") return undefined;
  expect(hole.areaMovementDistanceDamage).toMatchObject({
    sourceCombatantId: DRUID,
    targetId: MOVER,
    areaId: "spikes",
    distanceFeet: 5,
    damage: { expr: { dice: 2, dieSize: 4 }, damageType: "piercing" },
  });
  return dice([2, 2]);
};

function crossSpikes(table: Table) {
  return table.act(({ label }) => label === "Move", [throughSpikes, spikeDice]);
}

async function declineRestoredReady(
  table: Table,
  restored: Played,
  unchangedOnRefusal: () => void,
) {
  const { choices, decisionHole } = envelope(restored).frontier;
  const offeredRay = choices
    ?.map(({ choice }) => choice?.subject)
    .find(
      (subject) =>
        subject?.command === "releaseReadiedSpell" &&
        subject.readiedSpellCasterId === WIZARD_A,
    );
  assert(decisionHole && offeredRay);
  const decline = {
    kind: "interruptDecision",
    holeId: decisionHole.holeId,
    value: { kind: "decline", responderId: WIZARD_A },
  };
  const refusal = await table.call("fill_battle_hole", {
    subject: offeredRay,
    fill: decline,
  });
  expect(refusal.refused).toBe(true);
  expect(refusal.text).toContain("BATTLE_FILL_SUBJECT_MISMATCH");
  unchangedOnRefusal();
  const { pendingSubject } = Schema.decodeUnknownSync(
    OtherSubjectPendingSchema,
  )(refusal.json).operation.result.details;
  expect(pendingSubject).toMatchObject({
    tag: "runtimeCommand",
    command: "move",
    actorId: MOVER,
  });
  return table.answer(pendingSubject, decline);
}

async function assertPoisonedSecondCrossing(
  table: Table,
  withPoison: (answer: () => Promise<Played>) => Promise<Played>,
) {
  const act = (await table.acts()).find(({ label }) => label === "Move");
  assert(act?.subject);
  const movementHole = act.initialHoles?.find(
    ({ kind }) => kind === "movement",
  );
  assert(movementHole);
  const movement = throughSpikes(movementHole);
  assert(movement);
  const waiting = await table.answer(act.subject, {
    ...movement,
    kind: "movement",
    holeId: movementHole.holeId,
  });
  expect(creature(waiting, MOVER)).toMatchObject({
    hp: 22,
    movement: { spentFeet: 10 },
  });
  const refused = await withPoison(() =>
    reply(table, waiting, "rolledDice", spikeDice),
  );
  expect(refused.operation.result.result).toMatchObject({
    tag: "invalid",
    message: "The prepared Move damage application was refused.",
  });
  expect(envelope(refused)).toEqual(envelope(waiting));
  return waiting;
}

async function playScopedMove(
  surface: Surface,
  mode: "full" | "poison" | "native",
) {
  await inSavedPlayDirectory(async (path) => {
    const beforeLoad: { amount: number; hpLoss: number }[] = [];
    const producerServices =
      mode === "native" ? servicesFor() : observedServices(beforeLoad);
    const producerRepo = value(
      openSqlitePlaySessionRepository(path, producerServices),
      "open producer",
    );
    const producer = await connect(surface, producerServices, producerRepo);
    const seed = generatedDiceSeed();
    const root = createMcpPlaySessionRoot(producerServices, undefined, seed);
    const moverId = installPreparedMover(root);
    const seedRecord = savedSceneRecord(root, seed);
    const id = seedRecord.playSessionId;
    const paused = await (async () => {
      try {
        createRow(producerRepo, seedRecord);
        return await Table.throughClient(
          surface,
          producer.client,
          async (table) => {
            const { spellSlots: moverSlots } = await characterSheet(
              table,
              moverId,
            );
            expect(moverSlots).toEqual([
              { spellLevel: 1, count: 4, expended: 0 },
              { spellLevel: 2, count: 3, expended: 0 },
              { spellLevel: 3, count: 2, expended: 0 },
            ]);
            const druidId = await createsCharacter(table, spikeDruid);
            const wizardId = await createsCharacter(table, rayWizard);
            await table.played("start_battle", {
              battleId: "battle:scoped-nonhit-move-public",
              initiativeMode: "direct",
              companionAdmissions: [],
              initialCombatants: [
                { characterId: druidId, combatantId: DRUID, initiative: 20 },
                {
                  characterId: wizardId,
                  combatantId: WIZARD_A,
                  initiative: 15,
                },
                { characterId: moverId, combatantId: MOVER, initiative: 10 },
              ].map((combatant) => ({
                ...combatant,
                kind: "characterSession",
                ammunitionStocks: [],
              })),
            });
            await table.act(
              ({ label }) => label === "Spike Growth",
              [placesSpikes],
            );
            await table.endTurn();
            await table.act(
              ({ summary }) => summary === "Ready Ray of Frost for damage.",
              [],
            );
            await table.endTurn();
            const played = await crossSpikes(table);
            expect(creature(played, MOVER)).toMatchObject({
              hp: 22,
              movement: { spentFeet: 10 },
            });
            const record = recordFrom(producerRepo, id);
            const state = value(
              decodePlaySessionContinuation(
                producerServices,
                record.diceReplay.seed,
                record.continuation,
              ),
              "decode paused Move",
            ).sessionStore.battleSession?.state;
            assert(state);
            expect(state.combatants.get(MOVER)).toMatchObject({
              hp: 22,
              tempHp: 0,
            });
            expect(
              envelope(played).frontier.decisionHole?.eligibleResponders,
              "Spike Growth consumed 4 Temporary HP and should offer Ready",
            ).toEqual([WIZARD_A]);
            if (mode === "native") {
              expect(record.continuation.nodes).not.toContainEqual({
                kind: "scalar",
                value: MOVE_IMPLEMENTATION,
              });
              return null;
            }
            expect(record.continuation.nodes).toContainEqual({
              kind: "scalar",
              value: MOVE_IMPLEMENTATION,
            });
            const response = state.interruptStack.at(-1);
            expect(response).toMatchObject({
              frame: {
                trigger: "afterDamage",
                damageResult: {
                  sourceId: DRUID,
                  targetId: MOVER,
                  amount: 4,
                  hpLoss: 0,
                },
                continuation: {
                  subject: {
                    tag: "runtimeCommand",
                    command: "move",
                    actorId: MOVER,
                  },
                },
              },
            });
            expect(response).not.toHaveProperty("frame.damageResult.hit");
            expect(beforeLoad).toContainEqual({
              sourceId: DRUID,
              targetId: MOVER,
              amount: 4,
              hpLoss: 0,
            });
            return { record, played, druidId, wizardId, moverSlots };
          },
          id,
        );
      } finally {
        await producer.close();
        producerRepo.close();
      }
    })();

    if (paused === null) return;
    const missing = openSqlitePlaySessionRepository(path, servicesFor());
    if (Result.isSuccess(missing)) missing.success.close();
    assert(Result.isFailure(missing));
    expect(JSON.stringify(missing.failure)).toContain(
      "The selected Move damage dependency is unavailable",
    );

    const afterLoad: { amount: number; hpLoss: number }[] = [];
    let poison = false;
    let rejected = 0;
    const consumerServices = observedServices(afterLoad, () => {
      if (poison) rejected++;
      return poison;
    });
    const consumerRepo = value(
      openSqlitePlaySessionRepository(path, consumerServices),
      "open consumer",
    );
    const consumer = await connect(surface, consumerServices, consumerRepo);
    try {
      expect(recordFrom(consumerRepo, id)).toEqual(paused.record);
      expect(afterLoad).toContainEqual({
        sourceId: DRUID,
        targetId: MOVER,
        amount: 4,
        hpLoss: 0,
      });
      await Table.throughClient(
        surface,
        consumer.client,
        async (table) => {
          const restored = await table.played("read_battle_state", {});
          expect(envelope(restored)).toEqual(envelope(paused.played));
          const beforeRefusal = recordFrom(consumerRepo, id);
          expect(beforeRefusal.continuation).toEqual(
            paused.record.continuation,
          );
          expect(beforeRefusal.operations.json).toBe(
            paused.record.operations.json,
          );
          const declined =
            surface === "chatgpt"
              ? await table.declinesFor(restored, WIZARD_A)
              : await declineRestoredReady(table, restored, () => {
                  const refusedRecord = recordFrom(consumerRepo, id);
                  expect(refusedRecord).toEqual(beforeRefusal);
                  expect(refusedRecord.operations.json).toBe(
                    beforeRefusal.operations.json,
                  );
                });
          expect(creature(declined, WIZARD_A).reactionAvailable).toBe(true);
          expect(creature(declined, MOVER)).toMatchObject({
            hp: 22,
            movement: { spentFeet: 10 },
          });

          if (mode === "poison") {
            const waiting = await assertPoisonedSecondCrossing(
              table,
              async (answer) => {
                const beforeAnswer = recordFrom(consumerRepo, id);
                const { sessionStore } = value(
                  decodePlaySessionContinuation(
                    consumerServices,
                    beforeAnswer.diceReplay.seed,
                    beforeAnswer.continuation,
                  ),
                  "decode fresh crossing B before answering",
                );
                assert(sessionStore.battleSession);
                const { sessions, pendingReplay } = value(
                  retainBattleRuntimeContinuation(
                    sessionStore.battleSession,
                    sessionStore.getPendingBattleTransaction(),
                  ),
                  "inspect the pending crossing B",
                );
                assert(pendingReplay);
                const [move] = pendingReplay.operations;
                expect(pendingReplay.operations).toHaveLength(1);
                assert(move.kind === "ordinarySubject");
                expect(move).toMatchObject({
                  kind: "ordinarySubject",
                  moveDamageImplementationId: MOVE_IMPLEMENTATION,
                  subject: {
                    tag: "runtimeCommand",
                    command: "move",
                    actorId: MOVER,
                  },
                  fills: [{ kind: "movement" }],
                });
                const root = sessions[pendingReplay.rootSession]?.state;
                assert(root);
                expect(root.interruptStack).toEqual([]);
                expect(root.combatants.get(MOVER)).toMatchObject({
                  hp: 22,
                  tempHp: 0,
                  movementSpentFeet: 10,
                });

                poison = true;
                try {
                  const refused = await answer();
                  const afterAnswer = recordFrom(consumerRepo, id);
                  expect(afterAnswer.continuation).toEqual(
                    beforeAnswer.continuation,
                  );
                  const archived = Schema.decodeUnknownSync(
                    Schema.Array(JsonSchema),
                  );
                  const prior = archived(
                    JSON.parse(beforeAnswer.operations.json),
                  );
                  const later = archived(
                    JSON.parse(afterAnswer.operations.json),
                  );
                  expect(later.slice(0, -1)).toEqual(prior);
                  expect(later.at(-1)).toMatchObject({
                    name: "fill_battle_hole",
                    args: {
                      subject: move.subject,
                      fill: { kind: "rolledDice" },
                    },
                  });
                  return refused;
                } finally {
                  poison = false;
                }
              },
            );
            expect(rejected).toBeGreaterThan(0);
            expect(afterLoad.every(({ hpLoss }) => hpLoss === 0)).toBe(true);
            const retained = await table.played("read_battle_state", {});
            expect(creature(retained, MOVER)).toMatchObject({
              hp: 22,
              movement: { spentFeet: 10 },
            });
            expect(envelope(retained).frontier).toEqual(
              envelope(waiting).frontier,
            );
            expect(question(retained, "rolledDice")).toEqual(
              question(waiting, "rolledDice"),
            );
            return;
          }
          const second = await crossSpikes(table);
          expect(creature(second, MOVER)).toMatchObject({
            hp: 18,
            movement: { spentFeet: 20 },
          });
          expect(afterLoad).toContainEqual({
            sourceId: DRUID,
            targetId: MOVER,
            amount: 4,
            hpLoss: 4,
          });
          const ray = await openRay(table, surface, second, WIZARD_A);
          const attack = await reply(
            table,
            ray,
            "targetChoice",
            castsAt(MOVER, undefined, { distanceFeet: 30 }),
          );
          const pendingRay = recordFrom(consumerRepo, id);
          expect(pendingRay.continuation.nodes).toContainEqual({
            kind: "scalar",
            value: CORE_RAY_IMPLEMENTATION,
          });
          const hit = await reply(table, attack, "attackRoll", (hole) =>
            rayRoll(hole, 15),
          );
          const {
            envelope: { frontier: defenses },
          } = Schema.decodeUnknownSync(
            Schema.Struct({
              envelope: BattlePresentedCheckpointFrontierEnvelopeSchema,
            }),
          )(await accepted(table, "read_battle_state", {}));
          assert(defenses.kind === "interruptDecision");
          expect(defenses.decisionHole).toMatchObject({
            trigger: "attackHit",
            eligibleResponders: [MOVER],
          });
          expect(defenses.decisionHole.holeId).toBe(
            envelope(hit).frontier.decisionHole?.holeId,
          );
          expect(defenses.choices).toHaveLength(3);
          for (const offer of defenses.choices) {
            assert("subject" in offer.choice && "presentation" in offer);
            expect(offer.choice.subject).toMatchObject({
              command: "castTriggeredReactionSpell",
              reactorId: MOVER,
            });
            expect(offer.presentation).toMatchObject({
              kind: "spell",
              invocation: {
                spellId: "shield",
                procedure: "triggeredArmorDefense",
              },
            });
          }
          const cold = await table.declinesFor(hit, MOVER);
          expect(creature(cold, MOVER).reactionAvailable).toBe(true);
          expect(question(cold, "rolledDice").label).toBe(
            "Spell damage (1d8-cold)",
          );
          const returned = await reply(table, cold, "rolledDice", () =>
            dice([4]),
          );
          expect(returned.operation.result.result?.tag).toBe("resolved");
          expect(creature(returned, MOVER)).toMatchObject({
            hp: 14,
            movement: { speedFeet: 20, spentFeet: 20 },
          });
          expect(creature(returned, WIZARD_A).reactionAvailable).toBe(false);

          await table.endTurn();
          const next = await table.played("read_battle_state", {});
          expect(envelope(next).checkpoint.currentActorId).toBe(DRUID);
          await accepted(table, "end_battle", {});
          const moverAfterBattle = await characterSheet(table, moverId);
          expect(moverAfterBattle.currentHp).toBe(14);
          expect(moverAfterBattle.spellSlots).toEqual(paused.moverSlots);
          expect(
            (await characterSheet(table, paused.druidId)).spellSlots,
          ).toContainEqual({ spellLevel: 2, count: 2, expended: 1 });
          expect(
            (await characterSheet(table, paused.wizardId)).spellSlots,
          ).toEqual([{ spellLevel: 1, count: 2, expended: 0 }]);
        },
        id,
      );
    } finally {
      await consumer.close();
      consumerRepo.close();
    }
  });
}

test.each(SURFACES)(
  "%s public Move restores selected Spike Growth damage with the same SQLite deployment",
  { timeout: 200_000 },
  (surface) => playScopedMove(surface, "full"),
);

test(
  "regular rejects fresh crossing B through the recovered Move deployment",
  { timeout: 200_000 },
  () => playScopedMove("regular", "poison"),
);

test(
  "regular native Move offers Ready after Spike Growth consumes Temporary HP",
  { timeout: 200_000 },
  () => playScopedMove("regular", "native"),
);
