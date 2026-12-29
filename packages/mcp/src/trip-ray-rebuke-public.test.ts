import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Schema } from "effect";
import { expect, test } from "vitest";
import { currentInterruptCheckpoint } from "../../battle-runtime/src/battle-reducer/battle-snapshot.ts";
import { resolveCoreReadiedSpell } from "../../battle-runtime/src/lab1349-paid-owner/candidate-ray.ts";
import { EndBattleOutputSchema } from "./battle-tool-output.ts";
import {
  createMcpApplicationServices,
  createMcpPlaySessionRoot,
} from "./composition-root.ts";
import {
  attacksFrom,
  castsAt,
  failsSave,
  reportsAsAsked,
  succeedsOnSave,
} from "./damage-reaction-answers.test-support.ts";
import {
  PlayedSchema,
  TakesReactionSchema,
  type Played,
} from "./damage-reaction-played.test-support.ts";
import type { Json } from "./damage-reaction-prepared-answers.test-support.ts";
import { generatedDiceSeed } from "./dice-sampling-service.ts";
import { decodePlaySessionContinuation } from "./play-session-continuation-codec.ts";
import {
  CORE_RAY_IMPLEMENTATION,
  advanceTurn,
  connect,
  rayResolver,
  readBattle,
  recordFrom,
  value,
  type Surface,
} from "./selected-ray-mcp.test-support.ts";
import {
  createRow,
  savedSceneRecord,
} from "./selected-ray-publication.test-support.ts";
import { openSqlitePlaySessionRepository } from "./sqlite-play-session-repository.ts";
import {
  ROGUE,
  WARLOCK,
  WIZARD,
  installTripRayCharacters,
} from "./trip-ray-rebuke-public.test-support.ts";

test.each(["regular", "chatgpt"] as const)(
  "%s preserves Trip's damage response through a selected Core Ray and SQLite reopen",
  (surface) => playTripRayRebuke(surface, 0),
  90_000,
);

test.each([10, 18])(
  "regular restores Trip's damage response when the Warlock starts with %i Temporary Hit Points",
  (tempHp) => playTripRayRebuke("regular", tempHp),
  90_000,
);

function coreRayServices(reopened: boolean) {
  return createMcpApplicationServices({
    selectOfferedInterruptProcedure(subject) {
      if (
        subject.tag !== "runtimeCommand" ||
        subject.command !== "releaseReadiedSpell"
      )
        return undefined;
      assert(
        !reopened,
        "The restored Ray must retain its selected implementation",
      );
      return CORE_RAY_IMPLEMENTATION;
    },
    battleProcedureDependencies: new Map([
      [
        CORE_RAY_IMPLEMENTATION,
        rayResolver(() => false, resolveCoreReadiedSpell),
      ],
    ]),
  });
}

async function playTripRayRebuke(surface: Surface, warlockTempHp: number) {
  const directory = await mkdtemp(join(tmpdir(), "trip-ray-rebuke-public-"));
  const path = join(directory, "play.sqlite");
  const seed = generatedDiceSeed();
  let services = coreRayServices(false);
  const root = createMcpPlaySessionRoot(services, undefined, seed);
  const { start, rogueDex } = installTripRayCharacters(root, warlockTempHp);
  const initial = savedSceneRecord(root, seed);
  const { playSessionId } = initial;
  let repository = value(
    openSqlitePlaySessionRepository(path, services),
    "open table",
  );
  let host: Awaited<ReturnType<typeof connect>> | undefined;

  async function call(name: string, args: Json = {}) {
    assert(host);
    return host.client.callTool({
      name,
      arguments: { ...args, playSessionId },
    });
  }
  async function play(name: string, args: Json = {}) {
    const response = await call(name, args);
    expect(
      response.isError,
      JSON.stringify(response.structuredContent ?? response).slice(0, 650),
    ).not.toBe(true);
    return Schema.decodeUnknownSync(PlayedSchema)(response.structuredContent);
  }
  function answer(subject: Json | undefined, fill: Json) {
    if (surface === "chatgpt") return play("provide_battle_input", { fill });
    assert(subject);
    return play("fill_battle_hole", { subject, fill });
  }
  function reply(
    played: Played,
    kind: string,
    input: (question: Json) => Json | undefined,
  ) {
    const question = ask(played, kind);
    const response = input(question);
    assert(response, `No answer for ${kind}`);
    return answer(envelope(played).frontier.replaySubject, {
      ...response,
      kind,
      holeId: question.holeId,
    });
  }
  function take(act: ReturnType<typeof offeredActs>[number]) {
    if (surface === "chatgpt") {
      const [ready] = act.readyCalls ?? [];
      assert(ready);
      return play(ready.tool, ready.arguments);
    }
    assert(act.subject);
    return play("resolve_battle_act", { subject: act.subject });
  }
  function react(
    offered: Played,
    command: string,
    responderId: string,
    fallbackSubject?: Json,
  ) {
    const { decisionHole, replaySubject, choices } = envelope(offered).frontier;
    const child = choices?.find(
      ({ choice }) => choice?.subject?.command === command,
    )?.choice?.subject;
    assert(child?.procedureRef);
    assert(decisionHole);
    expect(decisionHole.eligibleResponders).toEqual([responderId]);
    if (surface === "chatgpt") {
      const ready = offered.chatGptBattleOperations?.readyCalls?.find(
        ({ arguments: args }) =>
          Schema.is(TakesReactionSchema)(args) &&
          args.fill.value.choice.kind === command,
      );
      assert(ready, `No offered ${command} call`);
      return play(ready.tool, ready.arguments);
    }
    return answer(replaySubject ?? fallbackSubject, {
      kind: "interruptDecision",
      holeId: decisionHole.holeId,
      value: {
        kind: "resolve",
        responderId,
        choice: { kind: command, procedureRef: child.procedureRef, fills: [] },
      },
    });
  }
  function decline(
    offered: Played,
    responderId: string,
    fallbackSubject?: Json,
  ) {
    const { decisionHole, replaySubject } = envelope(offered).frontier;
    assert(decisionHole);
    expect(decisionHole.eligibleResponders).toEqual([responderId]);
    const fill = {
      kind: "interruptDecision",
      holeId: decisionHole.holeId,
      value: { kind: "decline", responderId },
    };
    return surface === "chatgpt"
      ? play("decline_reaction", { fill })
      : answer(replaySubject ?? fallbackSubject, fill);
  }
  function storedBattle() {
    const record = recordFrom(repository, playSessionId);
    const battle = value(
      decodePlaySessionContinuation(services, seed, record.continuation),
      "open the battle persisted by the last SDK call",
    ).sessionStore.battleSession;
    assert(battle);
    return battle.state;
  }

  try {
    createRow(repository, initial);
    host = await connect(surface, services, repository);
    const started = await call("start_battle", start);
    expect(started.isError, JSON.stringify(started)).not.toBe(true);
    const setup = await play("discover_battle_acts");
    const rogueHp = hp(setup, ROGUE);
    const warlockHp = hp(setup, WARLOCK);
    expect(warlockHp).toBe(19);
    expect(rogueDex).toBe(2);
    // Dagger [4] + Dex 2 + Sneak [3, 4] after Trip spends one Sneak die.
    const tripAmount = 4 + rogueDex + 3 + 4;
    const tripLoss = Math.max(0, tripAmount - warlockTempHp);
    expect(warlockHp).toBeGreaterThan(tripLoss);
    const tripDamage = {
      sourceId: ROGUE,
      targetId: WARLOCK,
      amount: tripAmount,
      hpLoss: tripLoss,
      hit: expect.objectContaining({ total: 20 }),
    };
    const ready = offeredActs(setup).find(({ summary }) =>
      summary.startsWith("Ready Ray of Frost for a failed save."),
    );
    assert(ready, "Ready Ray for a failed save was not offered");
    const readied = await take(ready);
    const prepared = storedBattle();
    expect(prepared.readiedSpells.has(WIZARD)).toBe(true);
    expect(prepared.currentTurnResources.actionTakenThisTurn).toBe(true);
    expect(prepared.combatants.get(WIZARD)?.concentration).not.toBeNull();
    const rogueTurn = await advanceTurn(
      host,
      surface,
      playSessionId,
      readied,
      WIZARD,
    );
    expect(envelope(rogueTurn).checkpoint.currentActorId).toBe(ROGUE);
    const aim = offeredActs(rogueTurn).find(
      ({ label }) => label === "Steady Aim",
    );
    assert(aim, "Steady Aim was not offered");
    const aimed = await take(aim);
    const attack = offeredActs(aimed).find(({ summary }) =>
      summary.includes("with Dagger"),
    );
    assert(attack, JSON.stringify(offeredActs(aimed)));
    const weaponTarget = attacksFrom(WARLOCK, 5, reportsAsAsked);
    const weaponHit =
      surface === "chatgpt"
        ? await reply(await take(attack), "targetChoice", weaponTarget)
        : await openingTarget(attack, weaponTarget);
    const rolled = await reply(weaponHit, "attackRoll", (hole) => {
      expect(hole.rollMode).toBe("advantage");
      expect(hole.attackBonus).toBe(5);
      return {
        value: {
          total: 20,
          d20TestRoll: {
            tag: "multiple",
            first: 15,
            second: 15,
            rollMode: "advantage",
          },
        },
      };
    });
    const sneak = await reply(rolled, "triggeredUseDecision", (hole) => {
      expect(hole.label).toContain("Sneak Attack");
      return { value: "use" };
    });
    const keptFirstRoll = await reply(sneak, "triggeredUseDecision", (hole) => {
      expect(hole.label).toContain("Savage Attacker");
      return { value: "decline" };
    });
    const trip = await reply(keptFirstRoll, "cunningStrikeOption", (hole) => {
      const options = Schema.decodeUnknownSync(
        Schema.Array(
          Schema.Struct({
            optionId: Schema.String,
            procedureRef: Schema.String,
            dieCost: Schema.Struct({
              dice: Schema.Number,
              dieSize: Schema.Number,
            }),
          }),
        ),
      )(hole.options);
      const option = options.find(({ optionId }) => optionId === "trip");
      assert(option, "Trip was not offered");
      expect(option.dieCost).toEqual({ dice: 1, dieSize: 6 });
      return {
        value: {
          kind: "use",
          option: {
            optionId: option.optionId,
            procedureRef: option.procedureRef,
          },
        },
      };
    });
    const tripSave = await reply(trip, "rolledDice", () => ({
      value: [{ results: [4] }, { results: [3, 4] }],
    }));
    expect(hp(tripSave, WARLOCK)).toBe(warlockHp);
    expect(ask(tripSave, "savingThrowOutcome")).toMatchObject({
      ability: "dex",
      dc: { kind: "fixed", dc: 13 },
      targetIds: [WARLOCK],
    });
    const failed = await reply(
      tripSave,
      "savingThrowOutcome",
      failsSave(WARLOCK),
    );
    expect(envelope(failed).frontier.decisionHole?.trigger).toBe("saveFailed");
    expect(hp(failed, WARLOCK)).toBe(warlockHp - tripLoss);
    expect(creature(failed, WARLOCK).conditions).toContain("prone");
    const rayTarget = await react(
      failed,
      "releaseReadiedSpell",
      WIZARD,
      attack.subject,
    );
    const rayAttack = await reply(
      rayTarget,
      "targetChoice",
      castsAt(
        ROGUE,
        (hole) =>
          reportsAsAsked(hole).filter(({ reactorId }) => reactorId === ROGUE),
        { distanceFeet: 30 },
      ),
    );
    const savedRay = recordFrom(repository, playSessionId);
    expect(savedRay.continuation.nodes).toContainEqual({
      kind: "scalar",
      value: CORE_RAY_IMPLEMENTATION,
    });
    const beforeReopen = storedBattle();
    expect(beforeReopen.combatants.get(WARLOCK)?.tempHp).toBe(
      Math.max(0, warlockTempHp - tripAmount),
    );
    expect(suspendedTripDamage(beforeReopen)).toEqual(tripDamage);
    await host.close();
    host = undefined;
    repository.close();
    services = coreRayServices(true);
    repository = value(
      openSqlitePlaySessionRepository(path, services),
      "reopen SQLite",
    );
    host = await connect(surface, services, repository);
    expect(recordFrom(repository, playSessionId)).toEqual(savedRay);
    const recovered = await readBattle(host.client, playSessionId);
    expect(recovered).toEqual(envelope(rayAttack));
    expect(suspendedTripDamage(storedBattle())).toEqual(tripDamage);

    const rejected = await reply(rayAttack, "attackRoll", (hole) => ({
      value: {
        ...rayRoll(hole, 14),
        d20TestRerolls: [
          { kind: "decline", effectKind: "missed_spell_attack_reroll" },
        ],
      },
    }));
    expect(rejected.operation.result.result).toMatchObject({
      tag: "invalid",
      message:
        "Seeking Spell rerolls are not available for this attack-roll owner.",
    });
    expect(envelope(rejected)).toEqual(recovered);
    const retained = recordFrom(repository, playSessionId);
    expect(retained.continuation).toEqual(savedRay.continuation);
    expect(retained.operations).toEqual(savedRay.operations);
    const correctedRoll = rayRoll(ask(rejected, "attackRoll"), 15);
    const rayHit = await reply(rejected, "attackRoll", () => ({
      value: correctedRoll,
    }));
    const uncannyDodge = envelope(rayHit).frontier;
    expect(uncannyDodge.decisionHole?.trigger).toBe("attackHit");
    expect(uncannyDodge.choices).toMatchObject([
      {
        choice: {
          modifier: {
            kind: "attackDamageReduction",
            reduction: { kind: "halfDamage" },
          },
        },
        initialHoles: [],
      },
    ]);
    expect(creature(rayHit, ROGUE).reactionAvailable).toBe(true);
    const rayDice = await decline(
      rayHit,
      ROGUE,
      envelope(rayAttack).frontier.replaySubject,
    );
    expect(creature(rayDice, ROGUE).reactionAvailable).toBe(true);
    const rayResponse = await reply(rayDice, "rolledDice", (hole) => {
      expect(hole.label).toBe("Spell damage (2d8-cold)");
      return { value: [{ results: [2, 2] }] };
    });
    const rayDamage = currentDamage(storedBattle());
    expect(rayDamage).toEqual({
      sourceId: WIZARD,
      targetId: ROGUE,
      amount: 4,
      hpLoss: 4,
      hit: expect.objectContaining({ total: correctedRoll.total }),
    });
    expect(hp(rayResponse, ROGUE)).toBe(rogueHp - 4);
    const originalResponse = await decline(
      rayResponse,
      ROGUE,
      envelope(rayAttack).frontier.replaySubject,
    );
    expect(currentDamage(storedBattle())).toEqual(tripDamage);
    expect(hp(originalResponse, WARLOCK)).toBe(warlockHp - tripLoss);
    const rebuke = await react(
      originalResponse,
      "castTriggeredReactionSpell",
      WARLOCK,
      attack.subject,
    );
    const rebukeDice = await reply(rebuke, "savingThrowOutcome", (hole) => {
      const save = succeedsOnSave(ROGUE)(hole);
      assert(save);
      return { ...save, spatialFacts: reportsAsAsked(hole) };
    });
    const rebukeResponse = await reply(rebukeDice, "rolledDice", () => ({
      value: [{ results: [4, 6] }],
    }));
    expect(currentDamage(storedBattle())).toEqual({
      sourceId: WARLOCK,
      targetId: ROGUE,
      amount: 5,
      hpLoss: 5,
    });
    const final = await decline(
      rebukeResponse,
      ROGUE,
      envelope(rebuke).frontier.replaySubject,
    );
    expect(final.operation.result.result?.tag).toBe("resolved");
    expect(hp(final, ROGUE)).toBe(rogueHp - 9);
    expect(hp(final, WARLOCK)).toBe(warlockHp - tripLoss);
    expect(creature(final, ROGUE).reactionAvailable).toBe(true);
    expect(creature(final, WARLOCK).reactionAvailable).toBe(false);
    expect(creature(final, WIZARD).reactionAvailable).toBe(false);
    const completed = storedBattle();
    expect(completed.interruptStack).toEqual([]);
    expect(completed.readiedSpells.has(WIZARD)).toBe(false);
    expect(completed.currentTurnResources.actionTakenThisTurn).toBe(true);
    expect(completed.combatants.get(WIZARD)?.concentration).toBeNull();
    for (const [id, spent] of [
      [WIZARD, 0],
      [ROGUE, 0],
      [WARLOCK, 1],
    ] as const) {
      const participant = completed.combatants.get(id);
      assert(participant?.origin.kind === "character");
      expect(
        participant.origin.spellcasting?.spellSlots.reduce(
          (total, slot) => total + slot.expended,
          0,
        ),
      ).toBe(spent);
    }
    const next = await advanceTurn(host, surface, playSessionId, final, ROGUE);
    expect(envelope(next).checkpoint.currentActorId).toBe(WARLOCK);
    expect(creature(next, WARLOCK).reactionAvailable).toBe(true);
    const ended = await call("end_battle");
    expect(ended.isError, JSON.stringify(ended)).not.toBe(true);
    const output = Schema.decodeUnknownSync(
      Schema.Struct({
        operation: Schema.Struct({ result: EndBattleOutputSchema }),
      }),
    )(ended.structuredContent).operation.result;
    expect(output.characters).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          characterId: start.initialCombatants.find(
            ({ combatantId }) => combatantId === ROGUE,
          )?.characterId,
          session: expect.objectContaining({
            tag: "available",
            hitPoints: { tag: "positive", currentHp: rogueHp - 9, tempHp: 0 },
          }),
        }),
        expect.objectContaining({
          characterId: start.initialCombatants.find(
            ({ combatantId }) => combatantId === WARLOCK,
          )?.characterId,
          session: expect.objectContaining({
            tag: "available",
            hitPoints: {
              tag: "positive",
              currentHp: warlockHp - tripLoss,
              tempHp: Math.max(0, warlockTempHp - tripAmount),
            },
            pactSlotExpenditure: { expended: 1 },
            spellSlotExpenditures: [],
          }),
        }),
      ]),
    );
  } finally {
    await host?.close();
    repository.close();
    await rm(directory, { recursive: true, force: true });
  }

  function openingTarget(
    act: ReturnType<typeof offeredActs>[number],
    input: (question: Json) => Json | undefined,
  ) {
    const target = act.initialHoles?.find(
      ({ kind }) => kind === "targetChoice",
    );
    assert(target);
    const response = input(target);
    assert(response);
    return answer(act.subject, {
      ...response,
      kind: "targetChoice",
      holeId: target.holeId,
    });
  }
}

function envelope(played: Played) {
  return played.operation.result.envelope;
}

function ask(played: Played, kind: string) {
  const { frontier } = envelope(played);
  const result = frontier.holes?.find((question) => question.kind === kind);
  assert(result, `Expected ${kind}, got ${JSON.stringify(frontier)}`);
  return result;
}

function offeredActs(played: Played) {
  return (
    played.chatGptBattleOperations?.acts ?? envelope(played).frontier.acts ?? []
  );
}

function creature(played: Played, id: string) {
  const result = envelope(played).checkpoint.combatants.find(
    ({ combatantId }) => combatantId === id,
  );
  assert(result);
  return result;
}

function hp(played: Played, id: string) {
  return creature(played, id).hp;
}

function rayRoll(hole: Json, naturalD20: number) {
  assert(typeof hole.attackBonus === "number");
  return {
    total: naturalD20 + hole.attackBonus,
    d20TestRoll: { tag: "single", naturalD20 },
  };
}

function currentDamage(
  state: Parameters<typeof currentInterruptCheckpoint>[0],
) {
  const pending = currentInterruptCheckpoint(state);
  assert(
    pending?.trigger === "afterDamage",
    "Expected a persisted after-damage Reaction",
  );
  return pending.damageResult;
}

function suspendedTripDamage(
  state: Parameters<typeof currentInterruptCheckpoint>[0],
) {
  for (const contents of state.interruptStack) {
    if (
      contents.kind !== "interruptCheckpoint" ||
      contents.frame.trigger !== "saveFailed"
    )
      continue;
    const { continuation } = contents.frame;
    assert(
      continuation.kind === "afterDamageSequenceWithPrimaryAttackFollowUp",
    );
    assert(continuation.events.length === 1);
    return continuation.events[0]?.damageResult;
  }
  throw new Error(
    "Expected Trip's retained damage response while Ray is waiting",
  );
}
