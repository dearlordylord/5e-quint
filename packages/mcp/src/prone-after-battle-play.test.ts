// RAW: .references/srd-5.2.1/rules-glossary.md:1187, Prone: "spend an amount of
// movement equal to half your Speed (round down) to right yourself and thereby
// end the condition." Out of combat the character has the time to do it, so it
// leaves the battle standing (ASSUMPTIONS A187).
import { copiedFill } from "./shown-question.test-support.ts";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { characterDraftId } from "@dnd/character-creation-runtime";
import { ELAPSED_TIME_TICKS_PER_HOUR } from "@dnd/shared/elapsed-time";
import { describe, expect, it } from "vitest";
import {
  acceptancePlaySessionId,
  attackRollFill,
  attackTargetFill,
  createAndFinalizeElfWizardTwo,
  createAndFinalizeOrcBarbarianOne,
  get,
  isJsonObject,
  jsonObjectArrayAt,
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

const BARBARIAN_DRAFT = "draft:prone-barbarian";
const WIZARD_DRAFT = "draft:prone-wizard";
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
  const client = new Client({ name: "prone-after-battle", version: "0.1.0" });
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

  /** The acts on offer, with the call that takes each on this surface. */
  const offered = async () => {
    const discovered = await accepted("discover_battle_acts", {});
    return jsonObjectArrayAt(
      discovered,
      "operation.result.envelope.frontier.acts",
    ).map((act, index) => ({
      label: String(act.label),
      summary: String(act.summary),
      subject: act.subject,
      ready:
        surface === "chatgpt"
          ? jsonObjectArrayAt(
              discovered,
              `chatGptBattleOperations.acts.${index}.readyCalls`,
            )[0]
          : undefined,
    }));
  };

  /** Takes the first act with this summary, the way the surface offers it. */
  const takes = async (summary: string) => {
    const act = (await offered()).find(
      (candidate) => candidate.summary === summary,
    );
    if (act === undefined) throw new Error(`No act: ${summary}`);
    if (surface === "chatgpt") {
      if (
        typeof act.ready?.tool !== "string" ||
        !isJsonObject(act.ready.arguments)
      )
        throw new Error(`No ready call: ${summary}`);
      return accepted(act.ready.tool, act.ready.arguments);
    }
    if (!isJsonObject(act.subject)) throw new Error(`No subject: ${summary}`);
    return accepted("resolve_battle_act", { subject: act.subject });
  };

  /** Opens the first act with this summary and answers its questions. */
  const openAct = async (summary: string) => {
    const act = (await offered()).find(
      (candidate) => candidate.summary === summary,
    );
    const subject = act?.subject;
    if (!isJsonObject(subject)) throw new Error(`No act: ${summary}`);
    if (surface === "chatgpt") {
      if (
        typeof act?.ready?.tool !== "string" ||
        !isJsonObject(act.ready.arguments)
      )
        throw new Error(`No ready call: ${summary}`);
      await accepted(act.ready.tool, act.ready.arguments);
    }
    return {
      subject,
      answer: async (bare: JsonObject) => {
        const fill = copiedFill(
          get(
            (await send("read_battle_state", {})).payload,
            "operation.result.envelope.frontier",
          ),
          bare,
        );
        return accepted(
          surface === "chatgpt" ? "provide_battle_input" : "fill_battle_hole",
          surface === "chatgpt" ? { fill } : { subject, fill },
        );
      },
    };
  };

  /** Takes the Reaction spell that the open act's interrupt offers. */
  const castReactionSpell = async (
    interrupted: JsonObject,
    act: Awaited<ReturnType<typeof openAct>>,
  ) => {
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
    const [choice] = isJsonObject(frontier)
      ? jsonObjectArrayAt(frontier, "choices")
      : [];
    const subject = get(choice, "choice.subject");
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

  const endTurn = () => takes("Use End Turn.");

  const startBattle = (battleId: string) =>
    accepted("start_battle", {
      battleId,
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
          characterId: characterIdOf(BARBARIAN_DRAFT),
          combatantId: "barbarian",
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

  return {
    client,
    send,
    accepted,
    offered,
    takes,
    openAct,
    castReactionSpell,
    endTurn,
    startBattle,
    longRest: () =>
      accepted(
        surface === "chatgpt"
          ? "complete_long_rest"
          : "apply_character_session_operation",
        {
          characterId: characterIdOf(BARBARIAN_DRAFT),
          operation: {
            kind: "completeLongRest",
            timing: { tag: "noPriorLongRest" },
            restedTicks: ELAPSED_TIME_TICKS_PER_HOUR * 8,
          },
        },
      ),
    close: () => Promise.allSettled([client.close(), host.server.close()]),
  };
}

type Table = Awaited<ReturnType<typeof tableOn>>;

/** The Barbarian's conditions, as read_battle_state reports them. */
async function barbarianConditions(table: Table): Promise<unknown> {
  const state = await table.accepted("read_battle_state", {});
  return jsonObjectArrayAt(
    state,
    "operation.result.envelope.checkpoint.combatants",
  ).find((candidate) => candidate.combatantId === "barbarian")?.conditions;
}

/** The Barbarian's row in what end_battle hands back. */
const barbarianOf = (ended: JsonObject) =>
  jsonObjectArrayAt(ended, "operation.result.characters").find(
    ({ characterId }) => characterId === characterIdOf(BARBARIAN_DRAFT),
  );

const offersBarbarian = async (table: Table, label: string) =>
  (await table.offered()).some(
    (act) => act.label === label && get(act.subject, "actorId") === "barbarian",
  );

describe.each(SURFACES)("Prone after a battle on the %s surface", (surface) => {
  it("ends with the battle, and the Long Rest and the next battle find the Barbarian standing", async () => {
    const table = await tableOn(surface);
    try {
      await createAndFinalizeOrcBarbarianOne(table.client, BARBARIAN_DRAFT);
      await createAndFinalizeElfWizardTwo(table.client, WIZARD_DRAFT);
      await table.startBattle("battle:prone-first");

      // The Goblin hits the Wizard, who casts Shield as a Reaction.
      const scimitar = await table.openAct(
        "Take the Attack action with Scimitar (roll damage, roll damage).",
      );
      await scimitar.answer(attackTargetFill(scimitar.subject, "wizard"));
      const hit = await scimitar.answer(attackRollFill(14, 10));
      expect(get(hit, "operation.result.envelope.frontier.kind")).toBe(
        "interruptDecision",
      );
      const shielded = await table.castReactionSpell(hit, scimitar);
      expect(get(shielded, "operation.result.result.tag")).toBe("resolved");
      await table.endTurn();

      // The Barbarian drops Prone and is offered Stand.
      await table.takes("Use Drop Prone.");
      expect(await barbarianConditions(table)).toEqual(
        expect.arrayContaining(["prone"]),
      );
      expect(await offersBarbarian(table, "Stand")).toBe(true);
      // Shield lasts until the start of the Wizard's turn.
      await table.endTurn();
      const ended = await table.accepted("end_battle", {});
      expect(barbarianOf(ended)).toMatchObject({
        session: { conditions: [] },
      });
      expect(
        get(await table.longRest(), "operation.result.character.conditions"),
      ).toEqual([]);

      await table.startBattle("battle:prone-next");
      await table.endTurn();
      expect(await barbarianConditions(table)).toEqual([]);
      expect(await offersBarbarian(table, "Stand")).toBe(false);
      expect(await offersBarbarian(table, "Drop Prone")).toBe(true);
      await table.endTurn();
      await table.accepted("end_battle", {});
    } finally {
      await table.close();
    }
  }, 120_000);
});

playsGoOnRecord(import.meta.filename);
