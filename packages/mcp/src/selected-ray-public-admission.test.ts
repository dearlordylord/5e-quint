import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { type BattleFill, type BattleSubject } from "@dnd/battle-runtime";
import { Schema } from "effect";
import { expect, test } from "vitest";
import { resolveCoreReadiedSpell } from "../../battle-runtime/src/lab1349-paid-owner/candidate-ray.ts";
import { EndBattleOutputSchema } from "./battle-tool-output.ts";
import {
  createMcpApplicationServices,
  createMcpPlaySessionRoot,
} from "./composition-root.ts";
import { castsAt } from "./damage-reaction-answers.test-support.ts";
import {
  PlayedSchema,
  TakesReactionSchema,
} from "./damage-reaction-played.test-support.ts";
import { generatedDiceSeed } from "./dice-sampling-service.ts";
import { decodePlaySessionContinuation } from "./play-session-continuation-codec.ts";
import { connectCoreRayProcess } from "./selected-ray-core-process.test-support.ts";
import {
  CORE_RAY_IMPLEMENTATION,
  RAY,
  RAY_IMPLEMENTATION,
  SAVE_REFUSAL,
  TARGET,
  TOUCH,
  advanceTurn,
  answerTool,
  connect,
  rayResolver,
  readBattle,
  recordFrom,
  value,
} from "./selected-ray-mcp.test-support.ts";
import {
  createRow,
  installSceneCharacters,
  savedSceneRecord,
} from "./selected-ray-publication.test-support.ts";
import { openSqlitePlaySessionRepository } from "./sqlite-play-session-repository.ts";

const PUBLIC_CASES = [
  ["regular", "failed", "native"],
  ["regular", "failed", "declined"],
  ["regular", "failed", "selected"],
  ["regular", "held", "selected"],
  ["chatgpt", "failed", "selected"],
  ["chatgpt", "held", "selected"],
  ["regular", "held", "core"],
  ["regular", "held", "core-miss"],
  ["regular", "held", "core-cold"],
  ["chatgpt", "held", "core-cold"],
] as const;

test.each(PUBLIC_CASES)(
  "%s admission of Ready Ray (save %s, route %s)",
  async (surface, outcome, route) => {
    const maintained = outcome === "held";
    const directory = await mkdtemp(join(tmpdir(), "public-ray-admission-"));
    const path = join(directory, "session.sqlite");
    const selected: BattleSubject[] = [];
    const rayAnswers: (readonly BattleFill[])[] = [];
    const cold = route === "core-cold";
    const throughCore = cold || route === "core" || route === "core-miss";
    const chosenImplementation = throughCore
      ? CORE_RAY_IMPLEMENTATION
      : RAY_IMPLEMENTATION;
    let implementationId = chosenImplementation;
    const executeRelease = throughCore ? resolveCoreReadiedSpell : undefined;
    const services = createMcpApplicationServices({
      ...(route !== "native"
        ? {
            selectOfferedInterruptProcedure(subject: BattleSubject) {
              selected.push(subject);
              return route === "declined" ? undefined : implementationId;
            },
          }
        : {}),
      battleProcedureDependencies: new Map([
        [
          chosenImplementation,
          rayResolver((fills) => {
            rayAnswers.push(fills);
            return false;
          }, executeRelease),
        ],
      ]),
    });
    const seed = generatedDiceSeed();
    const root = createMcpPlaySessionRoot(services, undefined, seed);
    const start = installSceneCharacters(root);
    const record = savedSceneRecord(root, seed);
    const { playSessionId } = record;
    const repository = value(
      openSqlitePlaySessionRepository(path, services),
      "open table",
    );
    const producer = cold
      ? await connectCoreRayProcess(surface, path, "admit")
      : undefined;
    let host: Pick<
      Awaited<ReturnType<typeof connect>>,
      "client" | "close"
    > = producer ?? (await connect(surface, services, repository));

    function call(
      name: string,
      args: Record<string, unknown> = {},
      connection = host,
    ) {
      return connection.client.callTool({
        name,
        arguments: { ...args, playSessionId },
      });
    }
    async function play(
      name: string,
      args: Record<string, unknown> = {},
      connection = host,
    ) {
      const result = await call(name, args, connection);
      expect(result.isError, JSON.stringify(result)).not.toBe(true);
      return Schema.decodeUnknownSync(PlayedSchema)(result.structuredContent);
    }
    function envelope(played: typeof PlayedSchema.Type) {
      return played.operation.result.envelope;
    }
    function asked(
      played: typeof PlayedSchema.Type,
      kind: string,
    ): Readonly<Record<string, unknown>> & { readonly holeId: string } {
      const hole = envelope(played).frontier.holes?.find(
        (candidate) => candidate.kind === kind,
      );
      assert(hole && typeof hole.holeId === "string");
      return { ...hole, holeId: hole.holeId };
    }
    function offeredActs(played: typeof PlayedSchema.Type) {
      return (
        played.chatGptBattleOperations?.acts ??
        envelope(played).frontier.acts ??
        []
      );
    }
    async function answer(
      played: typeof PlayedSchema.Type,
      kind: string,
      choice: Record<string, unknown>,
      connection = host,
    ) {
      const { replaySubject } = envelope(played).frontier;
      assert(replaySubject);
      const fill = { ...choice, kind, holeId: asked(played, kind).holeId };
      return surface === "chatgpt"
        ? play("provide_battle_input", { fill }, connection)
        : play(
            "fill_battle_hole",
            { subject: replaySubject, fill },
            connection,
          );
    }
    async function hit(
      played: typeof PlayedSchema.Type,
      connection = host,
      naturalD20 = 15,
    ) {
      const { attackBonus } = asked(played, "attackRoll");
      assert(typeof attackBonus === "number");
      return answer(
        played,
        "attackRoll",
        {
          value: {
            total: naturalD20 + attackBonus,
            d20TestRoll: { tag: "single", naturalD20 },
          },
        },
        connection,
      );
    }

    try {
      createRow(repository, record);
      const started = await call("start_battle", start);
      expect(started.isError, JSON.stringify(started)).not.toBe(true);
      const first = await play("discover_battle_acts");
      const initialHP = (actorId: string) =>
        envelope(first).checkpoint.combatants.find(
          (actor) => actor.combatantId === actorId,
        )?.hp;
      expect(initialHP(TOUCH)).toBe(18);
      expect(initialHP(TARGET)).toBe(68);
      const ready = offeredActs(first).find((act) =>
        act.summary.startsWith("Ready Ray of Frost for an attack hit."),
      );
      assert(ready);
      const [readyCall] = ready.readyCalls ?? [];
      if (surface === "chatgpt") assert(readyCall);
      else assert(ready.subject);
      const readied = readyCall
        ? await play(readyCall.tool, readyCall.arguments)
        : await play("resolve_battle_act", { subject: ready.subject });
      const touchTurn = await advanceTurn(
        host,
        surface,
        playSessionId,
        readied,
        RAY,
      );
      expect(envelope(touchTurn).checkpoint.currentActorId).toBe(TOUCH);
      const native = await play("discover_battle_acts");
      const cast = offeredActs(native).find(
        ({ label }) => label === "Vampiric Touch",
      );
      assert(cast);
      async function targetTouchWithReadyCall() {
        assert(cast);
        const [castCall] = cast.readyCalls ?? [];
        assert(castCall);
        const targeting = await play(castCall.tool, castCall.arguments);
        const touchAnswer = castsAt(TARGET, () => [], { distanceFeet: 5 })(
          asked(targeting, "targetChoice"),
        );
        assert(touchAnswer);
        return {
          castSubject: envelope(targeting).frontier.replaySubject,
          attack: await answer(targeting, "targetChoice", touchAnswer),
        };
      }
      async function targetTouchWithOfferedSubject() {
        assert(cast);
        const castSubject = cast.subject;
        const touchTarget = cast.initialHoles?.find(
          ({ kind }) => kind === "targetChoice",
        );
        assert(touchTarget && typeof touchTarget.holeId === "string");
        const touchAnswer = castsAt(TARGET, () => [], { distanceFeet: 5 })(
          touchTarget,
        );
        assert(touchAnswer);
        return {
          castSubject,
          attack: await play("fill_battle_hole", {
            subject: castSubject,
            fill: {
              kind: "targetChoice",
              holeId: touchTarget.holeId,
              ...touchAnswer,
            },
          }),
        };
      }
      const { castSubject, attack } =
        surface === "chatgpt"
          ? await targetTouchWithReadyCall()
          : await targetTouchWithOfferedSubject();
      assert(castSubject);
      const interrupted = await hit(attack);
      const offered = envelope(interrupted);
      expect(offered.frontier.kind).toBe("interruptDecision");
      const { decisionHole, replaySubject } = offered.frontier;
      const child = offered.frontier.choices?.find(
        ({ choice }) => choice?.subject?.command === "releaseReadiedSpell",
      )?.choice?.subject;
      assert(decisionHole && child, JSON.stringify(offered.frontier));
      const releaseArgs = {
        subject: replaySubject ?? castSubject,
        fill: {
          kind: "interruptDecision",
          holeId: decisionHole.holeId,
          value: {
            kind: "resolve",
            responderId: child.readiedSpellCasterId,
            choice: {
              kind: child.command,
              procedureRef: child.procedureRef,
              fills: [],
            },
          },
        },
      };

      const releaseCall = interrupted.chatGptBattleOperations?.readyCalls?.find(
        ({ tool, arguments: args }) =>
          tool === "release_readied_spell" &&
          Schema.is(TakesReactionSchema)(args),
      );
      if (surface === "chatgpt") assert(releaseCall);
      const releaseTool = releaseCall?.tool ?? "fill_battle_hole";
      const release = releaseCall?.arguments ?? releaseArgs;
      const beforeInvalid = recordFrom(repository, playSessionId);
      const rejected = await play(releaseTool, {
        ...release,
        fill: {
          ...releaseArgs.fill,
          value: {
            ...releaseArgs.fill.value,
            reactionCommand: {
              controllerId: TOUCH,
              sourceProcedureRef: child.procedureRef,
            },
          },
        },
      });
      expect(rejected.operation.result.result).toMatchObject({
        tag: "invalid",
        message: expect.stringContaining("active controller and source"),
      });
      expect(envelope(rejected)).toEqual(offered);
      const afterInvalid = recordFrom(repository, playSessionId);
      expect(afterInvalid.operations).toEqual(beforeInvalid.operations);
      expect(afterInvalid.continuation).toEqual(beforeInvalid.continuation);
      expect(afterInvalid.revision).toBe(beforeInvalid.revision + 1);
      expect(selected).toEqual([]);
      expect(rayAnswers).toEqual([]);
      if (route === "native" || route === "declined") {
        const opened = await play(releaseTool, release);
        expect(envelope(opened).frontier.replaySubject).toEqual(child);
        expect(asked(opened, "targetChoice")).toBeDefined();
        expect(selected).toEqual(route === "declined" ? [child] : []);
        expect(rayAnswers).toEqual([]);
        return;
      }

      if (!cold) {
        implementationId = "missing/release/v1";
        const beforeMissing = recordFrom(repository, playSessionId);
        const missing = await call(releaseTool, release);
        expect(missing.isError, JSON.stringify(missing)).toBe(true);
        expect(JSON.stringify(missing)).toContain(
          "selectedProcedureDependencyUnavailable",
        );
        expect(recordFrom(repository, playSessionId)).toEqual(beforeMissing);
        expect(selected).toEqual([child]);
        expect(rayAnswers).toEqual([]);
        implementationId = chosenImplementation;
        selected.length = 0;
      }
      const opened = await play(releaseTool, release);
      if (!cold) {
        expect(selected).toEqual([child]);
        expect(rayAnswers.length).toBeGreaterThan(0);
      }
      expect(envelope(opened).frontier.replaySubject).toEqual(child);
      const rayTarget = asked(opened, "targetChoice");
      const rayTargetAnswer = castsAt(TOUCH, () => [], { distanceFeet: 30 })(
        rayTarget,
      );
      assert(rayTargetAnswer);
      const rayAttack = await answer(opened, "targetChoice", rayTargetAnswer);
      expect(envelope(rayAttack).frontier.replaySubject).toEqual(child);
      const retainedAttack = recordFrom(repository, playSessionId);
      if (producer) {
        expect(retainedAttack.continuation.nodes).toContainEqual({
          kind: "scalar",
          value: CORE_RAY_IMPLEMENTATION,
        });
        await producer.kill();
        const consumer = await connectCoreRayProcess(surface, path, "restore");
        host = consumer;
        expect(consumer.pid).not.toBe(producer.pid);
        expect(recordFrom(repository, playSessionId)).toEqual(retainedAttack);
        expect(await readBattle(consumer.client, playSessionId)).toEqual(
          envelope(rayAttack),
        );
        console.info({
          surface,
          producerPid: producer.pid,
          producerSignal: "SIGKILL",
          consumerPid: consumer.pid,
          retainedRevision: retainedAttack.revision,
        });
      }

      async function resumeCoreAttack() {
        const reopened = cold
          ? host
          : await connect(
              surface,
              createMcpApplicationServices({
                selectOfferedInterruptProcedure() {
                  throw Error(
                    "Reopening an admitted Ray must preserve its procedure.",
                  );
                },
                battleProcedureDependencies: new Map([
                  [
                    chosenImplementation,
                    rayResolver(() => false, executeRelease),
                  ],
                ]),
              }),
              repository,
            );
        try {
          const { attackBonus } = asked(rayAttack, "attackRoll");
          assert(typeof attackBonus === "number");
          const refused = await answer(
            rayAttack,
            "attackRoll",
            {
              value: {
                total: 14 + attackBonus,
                d20TestRoll: { tag: "single", naturalD20: 14 },
                d20TestRerolls: [
                  { kind: "decline", effectKind: "missed_spell_attack_reroll" },
                ],
              },
            },
            reopened,
          );
          expect(refused.operation.result.result).toMatchObject({
            tag: "invalid",
            message:
              "Seeking Spell rerolls are not available for this attack-roll owner.",
          });
          expect(envelope(refused)).toEqual(envelope(rayAttack));
          const returned = recordFrom(repository, playSessionId);
          expect(returned.operations).toEqual(retainedAttack.operations);
          expect(returned.continuation).toEqual(retainedAttack.continuation);
          return await hit(refused, reopened, route === "core-miss" ? 1 : 15);
        } finally {
          if (!cold) await reopened.close();
        }
      }
      const damage = throughCore
        ? await resumeCoreAttack()
        : await hit(rayAttack);
      if (
        route === "core-miss" ||
        (throughCore && process.env.CORE_RAY_FORCE_MISS_WITNESS === "1")
      ) {
        expect(asked(damage, "rolledDice").label).toBe(
          "Spell damage (3d6-necrotic)",
        );
        expect(envelope(damage).frontier.replaySubject).toEqual(castSubject);
        expect(
          envelope(damage).frontier.holes?.map(({ kind }) => kind),
        ).toEqual(["rolledDice"]);
        expect(envelope(damage).checkpoint.combatants).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              combatantId: TOUCH,
              hp: 18,
            }),
            expect.objectContaining({ combatantId: TARGET, hp: 68 }),
            expect.objectContaining({
              combatantId: RAY,
              reactionAvailable: false,
            }),
          ]),
        );
        const afterMiss = recordFrom(repository, playSessionId);
        const missWorld = value(
          decodePlaySessionContinuation(services, seed, afterMiss.continuation),
          "reopen Touch immediately after the Ray miss",
        ).sessionStore.battleSession?.state;
        const wizard = missWorld?.combatants.get(TOUCH);
        assert(wizard?.origin.kind === "character");
        expect(wizard.concentration).not.toBeNull();
        expect(
          wizard.activeEffects.some(
            (effect) =>
              effect.kind === "speedModifier" &&
              effect.sourceCombatantId === RAY,
          ),
        ).toBe(false);
        expect(
          wizard.origin.spellcasting?.spellSlots.find(
            (slot) => slot.spellLevel === 3,
          )?.expended,
        ).toBe(1);
        const completed = await answer(damage, "rolledDice", {
          value: [{ results: [1, 2, 3] }],
        });
        expect(envelope(completed).checkpoint.combatants).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ combatantId: TOUCH, hp: 21 }),
            expect.objectContaining({ combatantId: TARGET, hp: 62 }),
          ]),
        );
        const next = await advanceTurn(
          host,
          surface,
          playSessionId,
          completed,
          TOUCH,
        );
        expect(envelope(next).checkpoint.currentActorId).toBe(TARGET);
        return;
      }
      expect(asked(damage, "rolledDice").label).toBe("Spell damage (2d8-cold)");
      expect(envelope(damage).frontier.replaySubject).toEqual(child);
      const save = await answer(damage, "rolledDice", {
        value: [{ results: [2, 2] }],
      });
      const saveHole = asked(save, "concentrationSavingThrow");
      expect(saveHole).toMatchObject({
        combatantId: TOUCH,
        dc: 10,
        damageAmount: 4,
      });
      expect(envelope(save).frontier.replaySubject).toEqual(child);
      const correction = answerTool(
        surface,
        playSessionId,
        envelope(save).frontier,
        "concentrationSavingThrow",
        { succeeded: maintained, withoutRoll: true },
      );
      const beforeStale = recordFrom(repository, playSessionId);
      const stale = await call(correction.call.name, {
        ...correction.call.arguments,
        fill: {
          ...correction.call.arguments.fill,
          holeId: asked(damage, "rolledDice").holeId,
        },
      });
      expect(stale.isError, JSON.stringify(stale)).toBe(true);
      expect(JSON.stringify(stale)).toContain("BATTLE_FILL_HOLE_MISMATCH");
      expect(recordFrom(repository, playSessionId)).toEqual(beforeStale);
      if (!cold) expect(selected).toEqual([child]);
      let poisoned = false;
      let corrected = false;
      const fresh = (allow: boolean) =>
        createMcpApplicationServices({
          selectOfferedInterruptProcedure() {
            throw Error(
              "A retained release must not ask the deployment to select again.",
            );
          },
          battleProcedureDependencies: new Map([
            [
              chosenImplementation,
              rayResolver((fills) => {
                const matched = fills.some((fill) =>
                  isDeepStrictEqual(fill, correction.decoded),
                );
                if (matched && allow) corrected = true;
                if (matched && !allow) poisoned = true;
                return matched && !allow;
              }, executeRelease),
            ],
          ]),
        });

      if (!cold) {
        const poisonHost = await connect(surface, fresh(false), repository);
        try {
          const refusal = await play(
            correction.call.name,
            correction.call.arguments,
            poisonHost,
          );
          expect(poisoned).toBe(true);
          expect(refusal.operation.result.result).toMatchObject({
            tag: "invalid",
            message: SAVE_REFUSAL,
          });
          expect(envelope(refusal).frontier).toEqual(envelope(save).frontier);
          expect(envelope(refusal).checkpoint).toEqual(
            envelope(save).checkpoint,
          );
        } finally {
          await poisonHost.close();
        }
      }

      const returnedRetry = recordFrom(repository, playSessionId);
      expect(returnedRetry.continuation).toEqual(beforeStale.continuation);
      expect(returnedRetry.operations).toEqual(beforeStale.operations);
      if (!cold) expect(returnedRetry.revision).toBe(beforeStale.revision + 1);
      const recovered = fresh(true);
      const recoveredHost = cold
        ? host
        : await connect(surface, recovered, repository);
      try {
        expect(recordFrom(repository, playSessionId)).toEqual(returnedRetry);
        const resumed = await play(
          correction.call.name,
          correction.call.arguments,
          recoveredHost,
        );
        if (!cold) expect(corrected).toBe(true);
        expect(envelope(resumed).frontier.replaySubject).toEqual(castSubject);
        expect(asked(resumed, "rolledDice").label).toBe(
          "Spell damage (3d6-necrotic)",
        );
        expect(envelope(resumed).checkpoint.combatants).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ combatantId: TOUCH, hp: 14 }),
            expect.objectContaining({ combatantId: TARGET, hp: 68 }),
          ]),
        );
        const complete = await answer(
          resumed,
          "rolledDice",
          { value: [{ results: [1, 2, 3] }] },
          recoveredHost,
        );
        expect(envelope(complete).checkpoint.combatants).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ combatantId: TOUCH, hp: 17 }),
            expect.objectContaining({ combatantId: TARGET, hp: 62 }),
            expect.objectContaining({
              combatantId: RAY,
              reactionAvailable: false,
            }),
          ]),
        );
        const saved = recordFrom(repository, playSessionId);
        const world = value(
          decodePlaySessionContinuation(recovered, seed, saved.continuation),
          "open completed Touch",
        ).sessionStore.battleSession?.state;
        const wizard = world?.combatants.get(TOUCH);
        assert(world && wizard?.origin.kind === "character");
        expect(wizard.concentration !== null).toBe(maintained);
        expect(
          wizard.origin.spellcasting?.spellSlots.find(
            (slot) => slot.spellLevel === 3,
          )?.expended,
        ).toBe(1);
        expect(world.currentTurnResources.actionTakenThisTurn).toBe(true);
        expect(world.readiedSpells.has(RAY)).toBe(false);
        const ray = world.combatants.get(RAY);
        assert(ray?.origin.kind === "character" && ray.origin.spellcasting);
        expect(ray.concentration).toBeNull();
        expect(
          ray.origin.spellcasting.spellSlots.every(
            ({ expended }) => expended === 0,
          ),
        ).toBe(true);
        expect(
          wizard.activeEffects.filter(
            (effect) =>
              effect.kind === "speedModifier" &&
              effect.sourceCombatantId === RAY,
          ),
        ).toMatchObject([{ change: { kind: "delta", deltaFeet: -10 } }]);
        const ogreTurn = await advanceTurn(
          recoveredHost,
          surface,
          playSessionId,
          complete,
          TOUCH,
        );
        const rayTurn = await advanceTurn(
          recoveredHost,
          surface,
          playSessionId,
          ogreTurn,
          TARGET,
        );
        const wizardTurn = await advanceTurn(
          recoveredHost,
          surface,
          playSessionId,
          rayTurn,
          RAY,
        );
        expect(
          [ogreTurn, rayTurn, wizardTurn].map(
            (turn) => envelope(turn).checkpoint.currentActorId,
          ),
        ).toEqual([TARGET, RAY, TOUCH]);
        const offeredAgain = await play(
          "discover_battle_acts",
          {},
          recoveredHost,
        );
        expect(
          offeredActs(offeredAgain).some(
            ({ label }) => label === "Vampiric Touch attack",
          ),
        ).toBe(maintained);
        const ended = await call("end_battle", {}, recoveredHost);
        expect(ended.isError, JSON.stringify(ended)).not.toBe(true);
        const endOutput = Schema.decodeUnknownSync(
          Schema.Struct({
            operation: Schema.Struct({ result: EndBattleOutputSchema }),
          }),
        )(ended.structuredContent).operation.result;
        const characterId = (combatantId: string) => {
          const admission = start.initialCombatants.find(
            (combatant) => combatant.combatantId === combatantId,
          );
          assert(admission && "characterId" in admission);
          return admission.characterId;
        };
        expect(endOutput.characters).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              characterId: characterId(TOUCH),
              session: expect.objectContaining({
                tag: "available",
                hitPoints: { tag: "positive", currentHp: 17, tempHp: 0 },
                spellSlotExpenditures: expect.arrayContaining([
                  expect.objectContaining({ spellLevel: 3, expended: 1 }),
                ]),
              }),
            }),
            expect.objectContaining({
              characterId: characterId(RAY),
              session: expect.objectContaining({
                tag: "available",
                hitPoints: {
                  tag: "positive",
                  currentHp: initialHP(RAY),
                  tempHp: 0,
                },
              }),
            }),
          ]),
        );
        const afterEnd = recordFrom(repository, playSessionId);
        const endedRoot = value(
          decodePlaySessionContinuation(recovered, seed, afterEnd.continuation),
          "open the ended battle",
        );
        expect(endedRoot.sessionStore.battleState.tag).toBe("none");
      } finally {
        if (!cold) await recoveredHost.close();
      }
    } finally {
      await host.close();
      repository.close();
      await rm(directory, { recursive: true, force: true });
    }
  },
  240_000,
);
