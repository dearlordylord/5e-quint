// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.passive-speed-bonus
// SRD 5.2.1 classes.md, "Level 2: Unarmored Movement": "Your speed increases
// by 10 feet while you aren't wearing armor or wielding a Shield. This bonus
// increases when you reach certain Monk levels, as shown on the Monk Features
// table." The table's "Unarmored Movement" column gives +15 ft. at level 6.
import { copiedFill } from "./shown-question.test-support.ts";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { characterDraftId } from "@dnd/character-creation-runtime";
import { describe, expect, it } from "vitest";
import { declineAttackDamageUsesAsync } from "../test-support/attack-damage-uses.ts";
import {
  acceptancePlaySessionId,
  attackRollFill,
  attackTargetFill,
  createAndFinalizeElfWizardTwo,
  createAndFinalizeOrcMonk,
  get,
  isJsonObject,
  jsonObjectArrayAt,
  rolledDiceFill,
  type JsonObject,
} from "../test-support/mcp-acceptance-scenarios.ts";
import {
  SURFACES,
  type Surface,
} from "./battle-surface-client.test-support.ts";
import { createMcpApplicationServices } from "./composition-root.ts";
import { createDndMcpProtocolServer } from "./protocol-server.ts";
import { characterIdFromDraftId } from "./session-store.ts";
import { PlayObserver, playsGoOnRecord } from "./table-plays.test-support.ts";

const MONK_DRAFT = "draft:unarmored-movement-monk";
const WIZARD_DRAFT = "draft:unarmored-movement-wizard";
const characterIdOf = (draftId: string) =>
  String(characterIdFromDraftId(characterDraftId(draftId)));

type Reply = { readonly isError: boolean; readonly payload: JsonObject };

/** A Play Session on one MCP tool surface, played one tool call at a time. */
async function tableOn(surface: Surface) {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const host = createDndMcpProtocolServer(
    createMcpApplicationServices(),
    undefined,
    { toolSurface: surface, requestIdentity: { tag: "localProcess" } },
  );
  const client = new Client({ name: "unarmored-movement", version: "0.1.0" });
  await host.server.connect(serverTransport);
  await client.connect(clientTransport);
  const playSessionId = await acceptancePlaySessionId(client);
  const plays = new PlayObserver(surface);

  const send = async (name: string, args: JsonObject): Promise<Reply> => {
    const response = await client.callTool({
      name,
      arguments: { playSessionId, ...args },
    });
    const [content] = Array.isArray(response.content) ? response.content : [];
    const payload: unknown =
      isJsonObject(content) && typeof content.text === "string"
        ? JSON.parse(content.text)
        : undefined;
    if (!isJsonObject(payload)) throw new Error(`${name}: no payload.`);
    const isError = response.isError === true;
    if (!isError) plays.answered(name, args, payload);
    return { isError, payload };
  };
  const accepted = async (name: string, args: JsonObject) => {
    const reply = await send(name, args);
    expect(reply.isError, JSON.stringify(reply.payload)).toBe(false);
    return reply.payload;
  };

  /** Opens the first act with this summary, the way the surface offers it. */
  const openAct = async (summary: string) => {
    const discovered = await accepted("discover_battle_acts", {});
    const acts = jsonObjectArrayAt(
      discovered,
      "operation.result.envelope.frontier.acts",
    );
    // The movement acts appear at most once each.
    const movement = acts
      .filter((act) => act.label === "Move" || act.label === "Dash")
      .map((act) => `${act.label}|${act.summary}`);
    expect(new Set(movement).size, movement.join("; ")).toBe(movement.length);
    const index = acts.findIndex((act) => act.summary === summary);
    const act = acts[index];
    if (!isJsonObject(act?.subject)) throw new Error(`No act: ${summary}`);
    const subject = act.subject;
    let questions = jsonObjectArrayAt(act, "initialHoles");
    let opened: JsonObject | undefined;
    if (surface === "chatgpt") {
      const [ready] = jsonObjectArrayAt(
        discovered,
        `chatGptBattleOperations.acts.${index}.readyCalls`,
      );
      if (typeof ready?.tool !== "string" || !isJsonObject(ready.arguments))
        throw new Error(`No ready call: ${summary}`);
      opened = await accepted(ready.tool, ready.arguments);
      const holes = get(opened, "operation.result.envelope.frontier.holes");
      questions = Array.isArray(holes) ? holes.filter(isJsonObject) : [];
    }
    const sendFill = async (bare: JsonObject) => {
      const fill = copiedFill(
        get(
          (await send("read_battle_state", {})).payload,
          "operation.result.envelope.frontier",
        ),
        bare,
      );
      const reply = await (surface === "chatgpt"
        ? send("provide_battle_input", { fill })
        : send("fill_battle_hole", { subject, fill }));
      const holes = get(
        reply.payload,
        "operation.result.envelope.frontier.holes",
      );
      if (
        get(reply.payload, "operation.result.result.tag") === "needsHoles" &&
        Array.isArray(holes)
      ) {
        questions = holes.filter(isJsonObject);
      }
      return reply;
    };
    return {
      subject,
      question: (kind: string) => {
        const question = questions.find((hole) => hole.kind === kind);
        if (question === undefined)
          throw new Error(`${kind} isn't asked: ${JSON.stringify(questions)}`);
        return question;
      },
      send: sendFill,
      /** Takes an act that asks nothing. */
      resolve: async () =>
        opened ?? (await accepted("resolve_battle_act", { subject })),
      answer: async (fill: JsonObject) => {
        const reply = await sendFill(fill);
        expect(reply.isError, JSON.stringify(reply.payload)).toBe(false);
        return reply.payload;
      },
    };
  };
  type OpenAct = Awaited<ReturnType<typeof openAct>>;

  /** Takes the Reaction spell that the open act's interrupt offers. */
  const castReactionSpell = async (interrupted: JsonObject, act: OpenAct) => {
    if (surface === "chatgpt") {
      const cast = jsonObjectArrayAt(
        interrupted,
        "chatGptBattleOperations.readyCalls",
      ).find((call) => call.tool === "cast_spell");
      if (!isJsonObject(cast?.arguments))
        throw new Error("No cast_spell call.");
      return accepted("cast_spell", cast.arguments);
    }
    const frontier = get(interrupted, "operation.result.envelope.frontier");
    const [offered] = isJsonObject(frontier)
      ? jsonObjectArrayAt(frontier, "choices")
      : [];
    const subject = get(offered, "choice.subject");
    if (!isJsonObject(subject)) throw new Error("No Reaction spell offered.");
    return act.answer({
      kind: "interruptDecision",
      holeId: get(frontier, "decisionHole.holeId"),
      value: {
        kind: "resolve",
        responderId: subject.reactorId,
        choice: {
          kind: "castTriggeredReactionSpell",
          procedureRef: subject.procedureRef,
          fills: [],
        },
      },
    });
  };

  const endTurn = async (actorId: string) => {
    if (surface === "regular") return accepted("end_turn", { actorId });
    const discovered = await accepted("discover_battle_acts", {});
    const [ready] = jsonObjectArrayAt(
      discovered,
      "chatGptBattleOperations.acts",
    )
      .filter((act) => act.label === "End Turn")
      .flatMap((act) => jsonObjectArrayAt(act, "readyCalls"));
    if (!isJsonObject(ready?.arguments)) throw new Error("No End Turn call.");
    return accepted("end_turn", ready.arguments);
  };

  /** Cancels the open act, when the surface holds one open. */
  const cancel = async () => {
    const read = () => accepted("read_battle_state", {});
    const cancellation = get(
      await read(),
      "operation.result.actionCancellation",
    );
    if (get(cancellation, "kind") === "available") {
      const args = get(cancellation, "arguments");
      if (!isJsonObject(args)) throw new Error("No cancellation arguments.");
      const cancelled = await accepted("cancel_battle_action", args);
      expect(get(cancelled, "operation.result.tag")).toBe(
        "battleActionCancelled",
      );
    }
    expect(get(await read(), "operation.result.envelope.frontier.kind")).toBe(
      "acts",
    );
  };

  return {
    client,
    send,
    accepted,
    openAct,
    castReactionSpell,
    endTurn,
    cancel,
    close: () => Promise.allSettled([client.close(), host.server.close()]),
  };
}

/** A walk of this many feet in one straight stretch. */
function walk(holeId: unknown, distanceFeet: number) {
  return {
    kind: "movement",
    holeId,
    value: {
      speedKind: "walk",
      path: [
        {
          distanceFeet,
          activity: "ordinary",
          difficultTerrain: "none",
          movesCloserThroughDirectionalArea: false,
          draggedGrappledTargetIds: [],
        },
      ],
      provokedOpportunityAttacks: [],
    },
  };
}

/** The fill with the table's word that the target is an enemy, if asked. */
function withEnemyFact(
  fill: JsonObject,
  question: JsonObject,
  targetId: string,
) {
  const request = question.relationshipFactRequest;
  return isJsonObject(request) && request.kind === "attackRollTargetIsEnemy"
    ? {
        ...fill,
        relationshipFacts: [
          {
            kind: "attackRollTargetIsEnemy",
            attackerId: request.attackerId,
            targetId,
            targetIsEnemy: true,
          },
        ],
      }
    : fill;
}

function movementOf(payload: JsonObject, combatantId: string) {
  return jsonObjectArrayAt(
    payload,
    "operation.result.envelope.checkpoint.combatants",
  ).find((candidate) => candidate.combatantId === combatantId)?.movement;
}

function resultTag(payload: JsonObject) {
  return get(payload, "operation.result.result.tag");
}

describe.each(SURFACES)("a Monk 6 on the %s surface", (surface) => {
  it("moves 45 feet, and 90 feet with Dash, but not 50 feet without it", async () => {
    const table = await tableOn(surface);
    try {
      await createAndFinalizeOrcMonk(table.client, MONK_DRAFT, 6);
      await createAndFinalizeElfWizardTwo(table.client, WIZARD_DRAFT);
      const started = await table.accepted("start_battle", {
        battleId: "battle:unarmored-movement",
        initiativeMode: "direct",
        companionAdmissions: [],
        initialCombatants: [
          {
            kind: "statBlock",
            statBlockId: "stat_block_goblin_warrior",
            combatantId: "goblin",
            initiative: 20,
            ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
            admissionSource: { kind: "encounterParticipant" },
          },
          {
            kind: "characterSession",
            characterId: characterIdOf(MONK_DRAFT),
            combatantId: "monk",
            initiative: 15,
            ammunitionStocks: [],
          },
          {
            kind: "characterSession",
            characterId: characterIdOf(WIZARD_DRAFT),
            combatantId: "wizard",
            initiative: 10,
            ammunitionStocks: [],
          },
        ],
      });
      // An Orc's Speed is 30 feet; Unarmored Movement adds 15 at Monk 6.
      expect(movementOf(started, "monk")).toMatchObject({
        speedFeet: 45,
        remainingFeet: 45,
      });

      // The Goblin attacks the Wizard, who casts Shield as a Reaction.
      const scimitar = await table.openAct(
        "Take the Attack action with Scimitar (roll damage, roll damage).",
      );
      await scimitar.answer(attackTargetFill(scimitar.subject, "wizard"));
      const hit = await scimitar.answer(attackRollFill(14, 10));
      expect(get(hit, "operation.result.envelope.frontier.kind")).toBe(
        "interruptDecision",
      );
      const shielded = await table.castReactionSpell(hit, scimitar);
      expect(resultTag(shielded)).toBe("resolved");
      await table.endTurn("goblin");

      // 50 feet is more than the Monk's Speed, so the walk is refused.
      const move = await table.openAct("Use Move.");
      const question = move.question("movement");
      expect(question).toMatchObject({
        movementBudgetFeet: 45,
        speedKinds: [{ kind: "walk", movementBudgetFeet: 45 }],
      });
      const tooFar = await move.send(walk(question.holeId, 50));
      expect(resultTag(tooFar.payload)).not.toBe("resolved");
      expect(
        get(tooFar.payload, "operation.result.result.message") ??
          get(tooFar.payload, "operation.result.error"),
      ).toBe("Movement cost exceeds the combatant's remaining Movement.");
      await table.cancel();

      const again = await table.openAct("Use Move.");
      const walked = await again.answer(
        walk(again.question("movement").holeId, 45),
      );
      expect(resultTag(walked)).toBe("resolved");
      expect(movementOf(walked, "monk")).toMatchObject({ remainingFeet: 0 });

      // Dash gives the Monk its Speed of 45 feet again.
      const dashed = await (await table.openAct("Use Dash.")).resolve();
      expect(resultTag(dashed)).toBe("resolved");
      expect(movementOf(dashed, "monk")).toMatchObject({
        speedFeet: 45,
        remainingFeet: 45,
      });
      const further = await table.openAct("Use Move.");
      const dashWalk = await further.answer(
        walk(further.question("movement").holeId, 45),
      );
      expect(resultTag(dashWalk)).toBe("resolved");
      expect(movementOf(dashWalk, "monk")).toMatchObject({
        spentFeet: 90,
        remainingFeet: 0,
      });
      await table.endTurn("monk");
      await table.endTurn("wizard");
      await table.endTurn("goblin");

      // Next turn, the Monk strikes the Goblin down.
      const strike = await table.openAct(
        "Take the Attack action with Unarmed Strike (bludgeoning).",
      );
      await strike.answer(
        withEnemyFact(
          attackTargetFill(strike.subject, "goblin"),
          strike.question("targetChoice"),
          "goblin",
        ),
      );
      await strike.answer(
        withEnemyFact(
          attackRollFill(18, 15),
          strike.question("attackRoll"),
          "goblin",
        ),
      );
      // The hit's damage comes before the uses it offers, such as
      // Stunning Strike.
      const order = strike.question("simultaneousEffectOrder");
      const effects = Array.isArray(order.effects)
        ? order.effects.filter(isJsonObject)
        : [];
      const rolled = await declineAttackDamageUsesAsync(
        await strike.answer({
          kind: "simultaneousEffectOrder",
          holeId: order.holeId,
          value: {
            effects: [
              { kind: "attackDamage" },
              ...effects
                .filter((effect) => effect.kind === "triggeredUse")
                .map((effect) => ({
                  kind: "triggeredUse",
                  useRef: effect.useRef,
                })),
            ],
          },
        }),
        (payload) => get(payload, "operation.result.envelope.frontier.holes"),
        (fill) => strike.answer(fill),
      );
      const [damage] = jsonObjectArrayAt(
        rolled,
        "operation.result.envelope.frontier.holes",
      );
      await strike.answer(rolledDiceFill(String(damage?.holeId), [[8]]));
      const slain = await strike.answer({
        kind: "attackDamageDisposition",
        holeId: "battle:attack:damage-disposition",
        value: { kind: "ordinaryDamage" },
      });
      expect(resultTag(slain)).toBe("resolved");
      expect(
        jsonObjectArrayAt(
          slain,
          "operation.result.envelope.checkpoint.combatants",
        ).find((candidate) => candidate.combatantId === "goblin"),
      ).toMatchObject({ hp: 0 });

      // Shield lasts until the start of the Wizard's next turn.
      await table.endTurn("monk");
      await table.endTurn("wizard");
      await table.accepted("end_battle", {});
    } finally {
      await table.close();
    }
  }, 180_000);
});

playsGoOnRecord(import.meta.filename);
