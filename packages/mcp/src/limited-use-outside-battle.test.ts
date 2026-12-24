// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.class-feature-use-count-resource
// SRD 5.2.1 classes.md, Rage: "You can enter it as a Bonus Action if you
// aren't wearing Heavy armor." No battle is needed, so a Barbarian can spend a
// Rage at the table, and the next battle starts with the uses that are left.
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
  createAndFinalizeOrcBarbarianOne,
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

const BARBARIAN_DRAFT = "draft:limited-use-barbarian";
const WIZARD_DRAFT = "draft:limited-use-wizard";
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
  const client = new Client({ name: "limited-use", version: "0.1.0" });
  await host.server.connect(serverTransport);
  await client.connect(clientTransport);
  const playSessionId = await acceptancePlaySessionId(client);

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
    return { isError: response.isError === true, payload };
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
    const index = acts.findIndex((act) => act.summary === summary);
    const subject = acts[index]?.subject;
    if (!isJsonObject(subject)) throw new Error(`No act: ${summary}`);
    if (surface === "chatgpt") {
      const [ready] = jsonObjectArrayAt(
        discovered,
        `chatGptBattleOperations.acts.${index}.readyCalls`,
      );
      if (typeof ready?.tool !== "string" || !isJsonObject(ready.arguments))
        throw new Error(`No ready call: ${summary}`);
      await accepted(ready.tool, ready.arguments);
    }
    const sendFill = (fill: JsonObject) =>
      surface === "chatgpt"
        ? send("provide_battle_input", { fill })
        : send("fill_battle_hole", { subject, fill });
    return {
      subject,
      send: sendFill,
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

  return {
    client,
    accepted,
    openAct,
    castReactionSpell,
    endTurn,
    spendLimitedUse: (unitId: string) =>
      send(
        surface === "chatgpt"
          ? "spend_limited_use"
          : "apply_character_session_operation",
        {
          characterId: characterIdOf(BARBARIAN_DRAFT),
          operation: { kind: "spendLimitedUse", unitId },
        },
      ),
    close: () => Promise.allSettled([client.close(), host.server.close()]),
  };
}

function combatant(payload: JsonObject, combatantId: string) {
  return jsonObjectArrayAt(
    payload,
    "operation.result.envelope.checkpoint.combatants",
  ).find((candidate) => candidate.combatantId === combatantId);
}

function resultTag(payload: JsonObject) {
  return get(payload, "operation.result.result.tag");
}

describe.each(SURFACES)("a limited use on the %s surface", (surface) => {
  it("is spent outside a battle, and the next battle starts with what is left", async () => {
    const table = await tableOn(surface);
    try {
      await createAndFinalizeOrcBarbarianOne(table.client, BARBARIAN_DRAFT);
      await createAndFinalizeElfWizardTwo(table.client, WIZARD_DRAFT);

      // A level 1 Barbarian has 2 Rages; a third is refused.
      for (const expended of [1, 2]) {
        const spent = await table.spendLimitedUse("barbarian_rage");
        expect(spent.isError).toBe(false);
        expect(get(spent.payload, "operation.result")).toMatchObject({
          result: { tag: "limitedUseSpent", unitId: "barbarian_rage" },
          character: {
            resourceExpenditures: [
              { tag: "useCountResource", unitId: "barbarian_rage", expended },
            ],
          },
        });
      }
      const refused = await table.spendLimitedUse("barbarian_rage");
      expect(refused.isError).toBe(true);
      expect(get(refused.payload, "operation.result.details")).toMatchObject({
        code: "CHARACTER_SESSION_OPERATION_INVALID",
        operationKind: "spendLimitedUse",
        message: "Rage has no remaining uses.",
        recovery: { tag: "characterSessionUnchanged" },
      });

      // Adrenaline Rush grants Temporary Hit Points equal to the Proficiency
      // Bonus, which the sheet keeps.
      const rushed = await table.spendLimitedUse("orc_adrenaline_rush");
      expect(rushed.isError).toBe(false);
      expect(get(rushed.payload, "operation.result.character")).toMatchObject({
        hitPoints: { tempHp: 2 },
      });

      const started = await table.accepted("start_battle", {
        battleId: "battle:limited-use",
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
      // Rage, Adrenaline Rush and Relentless Endurance, in that order.
      const barbarian = combatant(started, "barbarian");
      expect(barbarian).toMatchObject({ tempHp: 2 });
      expect(
        jsonObjectArrayAt(barbarian ?? {}, "origin.resources").map(
          ({ usesRemaining }) => usesRemaining,
        ),
      ).toEqual([0, 1, 1]);

      // The Goblin hits the Wizard, who casts Shield as a Reaction.
      const scimitar = await table.openAct(
        "Take the Attack action with Scimitar.",
      );
      await scimitar.answer(attackTargetFill(scimitar.subject, "wizard"));
      const hit = await scimitar.answer(attackRollFill(14, 10));
      expect(get(hit, "operation.result.envelope.frontier.kind")).toBe(
        "interruptDecision",
      );
      const shielded = await table.castReactionSpell(hit, scimitar);
      expect(resultTag(shielded)).toBe("resolved");
      expect(combatant(shielded, "wizard")).toMatchObject({
        hp: 14,
        reactionAvailable: false,
      });
      await table.endTurn("goblin");

      // With no Rage left, the Barbarian is offered no Rage.
      const offered = jsonObjectArrayAt(
        await table.accepted("discover_battle_acts", {}),
        "operation.result.envelope.frontier.acts",
      ).map(({ summary }) => summary);
      expect(offered).not.toContain("Use Rage.");
      expect(offered).toContain("Dash as a Bonus Action.");

      // A target that is not in the battle is refused, and the same question
      // then takes a real one.
      const longsword = await table.openAct(
        "Take the Attack action with Longsword.",
      );
      const wrong = await longsword.send(
        attackTargetFill(longsword.subject, "nobody"),
      );
      expect(wrong.isError).toBe(false);
      expect(get(wrong.payload, "operation.result.result")).toEqual({
        tag: "invalid",
        reason: "invalidFill",
        message: "Attack target must be another combatant in this battle.",
      });
      expect(combatant(wrong.payload, "goblin")).toMatchObject({ hp: 10 });
      await longsword.answer(attackTargetFill(longsword.subject, "goblin"));
      const rolled = await declineAttackDamageUsesAsync(
        await longsword.answer(attackRollFill(18, 15)),
        (payload) => get(payload, "operation.result.envelope.frontier.holes"),
        (fill) => longsword.answer(fill),
      );
      const [damage] = jsonObjectArrayAt(
        rolled,
        "operation.result.envelope.frontier.holes",
      );
      await longsword.answer(rolledDiceFill(String(damage?.holeId), [[8]]));
      const slain = await longsword.answer({
        kind: "attackDamageDisposition",
        holeId: "battle:attack:damage-disposition",
        value: { kind: "ordinaryDamage" },
      });
      expect(resultTag(slain)).toBe("resolved");
      expect(combatant(slain, "goblin")).toMatchObject({ hp: 0 });

      // Shield lasts until the start of the Wizard's next turn.
      await table.endTurn("barbarian");
      await table.accepted("end_battle", {});

      const listed = await table.accepted("list_characters", {});
      expect(
        jsonObjectArrayAt(listed, "operation.result.characters").find(
          ({ characterId }) => characterId === characterIdOf(BARBARIAN_DRAFT),
        ),
      ).toMatchObject({
        hitPoints: { state: { tempHp: 2 } },
        resources: [
          { unitId: "barbarian_rage", count: 2, expended: 2 },
          { unitId: "orc_adrenaline_rush", count: 2, expended: 1 },
          { unitId: "orc_relentless_endurance", count: 1, expended: 0 },
        ],
      });
    } finally {
      await table.close();
    }
  }, 120_000);
});
