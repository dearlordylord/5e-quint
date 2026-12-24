// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.ability-check-ability-substitution
// SRD 5.2.1 classes.md, "Level 3: Primal Knowledge": "while your Rage is
// active, ... whenever you make an ability check using one of the following
// skills, you can make it as a Strength check even if it normally uses a
// different ability: Acrobatics, Intimidation, Perception, Stealth, or
// Survival." "Rage": "You have Advantage on Strength checks".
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
  createAndFinalizeOrcBarbarianThree,
  get,
  isJsonObject,
  jsonObjectArrayAt,
  rolledDiceFill,
  type JsonObject,
} from "../test-support/mcp-acceptance-scenarios.ts";
import { barbarianBattle } from "../../battle-runtime/src/primal-knowledge.test-support.ts";
import { raging } from "../../battle-runtime/src/rage-strength-advantage.test-support.ts";
import {
  castOver,
  SURFACES,
  type Json,
  type Surface,
} from "./battle-surface-client.test-support.ts";
import { createMcpApplicationServices } from "./composition-root.ts";
import { createDndMcpProtocolServer } from "./protocol-server.ts";
import { characterIdFromDraftId } from "./session-store.ts";

const BARBARIAN_DRAFT = "draft:primal-knowledge-barbarian";
const WIZARD_DRAFT = "draft:primal-knowledge-wizard";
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
  const client = new Client({ name: "primal-knowledge", version: "0.1.0" });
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
    // The acts this feature touches appear once each.
    const escapes = acts
      .map((act) => `${act.label}|${act.summary}`)
      .filter((label) => label.startsWith("Escape Grapple"));
    expect(new Set(escapes).size, escapes.join("; ")).toBe(escapes.length);
    const index = acts.findIndex((act) => act.summary === summary);
    const act = acts[index];
    if (!isJsonObject(act?.subject)) throw new Error(`No act: ${summary}`);
    const subject = act.subject;
    let questions = jsonObjectArrayAt(act, "initialHoles");
    let opened: JsonObject | undefined;
    let last: JsonObject = discovered;
    if (surface === "chatgpt") {
      const [ready] = jsonObjectArrayAt(
        discovered,
        `chatGptBattleOperations.acts.${index}.readyCalls`,
      );
      if (typeof ready?.tool !== "string" || !isJsonObject(ready.arguments))
        throw new Error(`No ready call: ${summary}`);
      opened = await accepted(ready.tool, ready.arguments);
      last = opened;
      const holes = get(opened, "operation.result.envelope.frontier.holes");
      questions = Array.isArray(holes) ? holes.filter(isJsonObject) : [];
    }
    const sendFill = async (fill: JsonObject) => {
      const reply = await (surface === "chatgpt"
        ? send("provide_battle_input", { fill })
        : send("fill_battle_hole", { subject, fill }));
      last = reply.payload;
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
      opened,
      question: (kind: string) => {
        const question = questions.find((hole) => hole.kind === kind);
        if (question === undefined)
          throw new Error(`${kind} isn't asked: ${JSON.stringify(questions)}`);
        return question;
      },
      send: sendFill,
      /** The act's latest reply. */
      last: () => last,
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

  return {
    client,
    send,
    accepted,
    openAct,
    castReactionSpell,
    endTurn,
    close: () => Promise.allSettled([client.close(), host.server.close()]),
  };
}

/** Cancels the open act, when the surface holds one open. */
async function cancel(table: Awaited<ReturnType<typeof tableOn>>) {
  const read = () => table.accepted("read_battle_state", {});
  const cancellation = get(await read(), "operation.result.actionCancellation");
  if (get(cancellation, "kind") === "available") {
    const args = get(cancellation, "arguments");
    if (!isJsonObject(args)) throw new Error("No cancellation arguments.");
    const cancelled = await table.accepted("cancel_battle_action", args);
    expect(get(cancelled, "operation.result.tag")).toBe(
      "battleActionCancelled",
    );
  }
  expect(get(await read(), "operation.result.envelope.frontier.kind")).toBe(
    "acts",
  );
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

function combatant(payload: JsonObject, combatantId: string) {
  return jsonObjectArrayAt(
    payload,
    "operation.result.envelope.checkpoint.combatants",
  ).find((candidate) => candidate.combatantId === combatantId);
}

function resultTag(payload: JsonObject) {
  return get(payload, "operation.result.result.tag");
}

describe.each(SURFACES)("a raging Barbarian 3 on the %s surface", (surface) => {
  it("escapes a Grapple with Strength (Acrobatics) and Advantage", async () => {
    const table = await tableOn(surface);
    try {
      await createAndFinalizeOrcBarbarianThree(table.client, BARBARIAN_DRAFT);
      await createAndFinalizeElfWizardTwo(table.client, WIZARD_DRAFT);
      await table.accepted("start_battle", {
        battleId: "battle:primal-knowledge",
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

      // The Goblin grapples the Barbarian, who fails the save.
      const grapple = await table.openAct("Use Unarmed Strike (Grapple).");
      await grapple.answer({
        kind: "targetChoice",
        holeId: grapple.question("targetChoice").holeId,
        value: "barbarian",
        spatialFacts: [
          {
            kind: "grappleTargetWithinReach",
            grapplerId: "goblin",
            targetId: "barbarian",
          },
        ],
      });
      const held = await grapple.answer({
        kind: "grappleOutcome",
        holeId: grapple.question("grappleOutcome").holeId,
        value: {
          succeeded: false,
          d20TestRoll: { tag: "single", naturalD20: 3 },
        },
      });
      expect(resultTag(held)).toBe("resolved");
      await table.endTurn("goblin");

      // Before Rage, the Acrobatics escape offers nothing else.
      const calm = await table.openAct("Use Escape Grapple (Acrobatics).");
      expect(calm.question("grappleOutcome")).not.toHaveProperty(
        "abilitySubstitutions",
      );
      await cancel(table);

      const rage = await table.openAct("Use Rage.");
      expect(resultTag(await rage.resolve())).toBe("resolved");

      // Raging, the same escape lists Strength with Rage's Advantage.
      const escape = await table.openAct("Use Escape Grapple (Acrobatics).");
      const check = escape.question("grappleOutcome");
      expect(check).toMatchObject({
        label: "Escape Grapple Dexterity (Acrobatics) check (DC 9)",
        abilitySubstitutions: [{ ability: "str", rollMode: "advantage" }],
      });
      expect(check).not.toHaveProperty("rollMode");

      // Each wrong answer is refused and leaves the question open.
      const wrongAnswers: readonly JsonObject[] = [
        {
          kind: "grappleOutcome",
          holeId: check.holeId,
          value: {
            succeeded: true,
            d20TestRoll: {
              tag: "multiple",
              first: 4,
              second: 17,
              rollMode: "advantage",
            },
          },
        },
        {
          kind: "grappleOutcome",
          holeId: "battle:grapple:outcome",
          value: { succeeded: true },
        },
        {
          kind: "grappleOutcome",
          holeId: check.holeId,
          value: { succeeded: "yes" },
        },
        { kind: "abilityCheck", holeId: check.holeId, value: { total: 18 } },
      ];
      const refusals = [];
      for (const fill of wrongAnswers) {
        const reply = await escape.send(fill);
        refusals.push(
          get(reply.payload, "operation.result.result.message") ??
            get(reply.payload, "operation.result.error"),
        );
        expect(resultTag(reply.payload)).not.toBe("resolved");
      }
      expect(refusals).toEqual([
        "Escaping a grapple is an ability check; its outcome gives only succeeded.",
        "Battle fill does not match the current Hole frontier.",
        `${surface === "chatgpt" ? "provide_battle_input" : "fill_battle_hole"} expects valid arguments.`,
        "Battle fill kind does not match the current Hole.",
      ]);
      await cancel(table);

      const again = await table.openAct("Use Escape Grapple (Acrobatics).");
      const escaped = await again.answer({
        kind: "grappleOutcome",
        holeId: again.question("grappleOutcome").holeId,
        value: { succeeded: true },
      });
      expect(resultTag(escaped)).toBe("resolved");
      await table.endTurn("barbarian");
      await table.endTurn("wizard");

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
        reactionAvailable: false,
      });
      await table.endTurn("goblin");

      // Free of the Grapple, the Barbarian strikes the Goblin down.
      const longsword = await table.openAct(
        "Take the Attack action with Longsword.",
      );
      await longsword.answer(
        withEnemyFact(
          attackTargetFill(longsword.subject, "goblin"),
          longsword.question("targetChoice"),
          "goblin",
        ),
      );
      const rolled = await declineAttackDamageUsesAsync(
        await longsword.answer(
          withEnemyFact(
            attackRollFill(18, 15),
            longsword.question("attackRoll"),
            "goblin",
          ),
        ),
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

      // Shield lasts until the start of the Wizard's next turn, and the
      // battle can't end while it or the Rage lasts. The Rage ends with the
      // Barbarian's next turn, in which it doesn't attack.
      let ended = await table.endTurn("barbarian");
      const order: string[] = [];
      while (
        get(ended, "projection.battleState.currentActorId") !== "barbarian"
      ) {
        const actor = String(
          get(ended, "projection.battleState.currentActorId"),
        );
        order.push(actor);
        ended = await table.endTurn(actor);
      }
      expect(order).toEqual(["wizard"]);
      const early = await table.send("end_battle", {});
      expect(early.isError).toBe(true);
      expect(get(early.payload, "operation.result.details.code")).toBe(
        "CHARACTER_SESSION_HANDOFF_INVALID",
      );
      await table.endTurn("barbarian");
      await table.accepted("end_battle", {});
    } finally {
      await table.close();
    }
  }, 180_000);

  // No MCP input sets where a creature can Hide, so this battle is built
  // with the table's word that the Barbarian is out of enemy sight.
  it("hides with Strength (Stealth); a Poisoned Barbarian's reroll keeps the roll mode it rolled with", async () => {
    const raged = await castOver(surface, raging(barbarianBattle()), "Hide");
    try {
      expect(raged.question("abilityCheck")).toMatchObject({
        ability: "dex",
        skill: "stealth",
        abilitySubstitutions: [{ ability: "str", rollMode: "advantage" }],
      });
      expect(
        await raged.answer("abilityCheck", {
          total: 17,
          d20TestRoll: {
            tag: "multiple",
            first: 4,
            second: 14,
            rollMode: "advantage",
          },
          d20TestRerolls: [
            { kind: "decline", effectKind: "heroic_inspiration_reroll" },
          ],
        }),
      ).toMatchObject({ tag: "resolved" });
    } finally {
      await raged.close();
    }

    const poisoned = await castOver(
      surface,
      raging(barbarianBattle({ conditions: ["poisoned"] })),
      "Hide",
    );
    try {
      expect(poisoned.question("abilityCheck")).toMatchObject({
        rollMode: "disadvantage",
        abilitySubstitutions: [{ ability: "str", rollMode: "normal" }],
      });
      const reroll = (d20TestRoll: Json) => ({
        total: 6,
        d20TestRoll,
        d20TestRerolls: [
          {
            kind: "reroll",
            effectKind: "heroic_inspiration_reroll",
            replacement: {
              total: 18,
              d20TestRoll: { tag: "single", naturalD20: 15 },
            },
          },
        ],
      });
      const wrong = await poisoned.answer(
        "abilityCheck",
        reroll({
          tag: "multiple",
          first: 3,
          second: 9,
          rollMode: "disadvantage",
        }),
      );
      expect(wrong.tag).toBe("invalid");
      expect(
        await poisoned.answer(
          "abilityCheck",
          reroll({ tag: "single", naturalD20: 3 }),
        ),
      ).toMatchObject({ tag: "resolved" });
    } finally {
      await poisoned.close();
    }
  });
});
