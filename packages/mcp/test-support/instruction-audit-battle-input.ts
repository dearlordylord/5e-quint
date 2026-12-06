import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createDndMcpProtocolServer } from "../src/protocol-server.ts";
import { createLocalPlaySessionRequestIdentity } from "../src/play-session-request-identity.ts";
import {
  acceptancePlaySessionId,
  createAndFinalizeElfWizardFiveWithCounterspell,
  attackRollFill,
  rolledDiceFill,
} from "./mcp-acceptance-scenarios.ts";
import { characterIdFromDraftId } from "../src/session-store.ts";
import { characterDraftId } from "@dnd/character-creation-runtime";
import assert from "node:assert/strict";
import { Schema } from "effect";
import { randomBytes } from "node:crypto";
import type { ObservedMcpToolResponse } from "./instruction-audit-consumer-contract.ts";

export const BATTLE_DICE_FIXTURE_SCENARIOS = [
  "critical",
  "normal",
  "staleCritical",
] as const;
export type BattleDiceFixtureScenario =
  (typeof BATTLE_DICE_FIXTURE_SCENARIOS)[number];

const record = Schema.decodeUnknownSync(
  Schema.Record(Schema.String, Schema.Unknown),
);

function payload(value: unknown) {
  return record(record(value).structuredContent);
}
function operation(value: unknown) {
  return record(record(payload(value).operation).result);
}
export async function withPendingBattleDiceInput<T>(
  consume: (input: {
    client: Client;
    playSessionId: string;
    observation: ObservedMcpToolResponse;
    replay:
      | { readonly tag: "fresh" }
      | {
          readonly tag: "staleReads";
          readonly readBattleState: ObservedMcpToolResponse;
          readonly readPlaySession: ObservedMcpToolResponse;
        };
  }) => Promise<T>,
  scenario: BattleDiceFixtureScenario = "critical",
): Promise<T> {
  const [ct, st] = InMemoryTransport.createLinkedPair();
  const host = createDndMcpProtocolServer(undefined, undefined, {
    requestIdentity: createLocalPlaySessionRequestIdentity(),
    toolSurface: "chatgpt",
  });
  const client = new Client({ name: "input-resume-fixture", version: "0.1.0" });
  await host.server.connect(st);
  await client.connect(ct);
  const nonce = randomBytes(5).toString("hex");
  const call = async (name: string, args: Record<string, unknown>) => {
    const r = await client.callTool({ name, arguments: args });
    assert.notEqual(r.isError, true, JSON.stringify(r));
    return r;
  };
  try {
    const playSessionId = await acceptancePlaySessionId(client);
    const draftId = `draft:consumer-${nonce}`;
    await createAndFinalizeElfWizardFiveWithCounterspell(client, draftId);
    await call("start_battle", {
      playSessionId,
      battleId: `battle:consumer-${nonce}`,
      initiativeMode: "direct",
      companionAdmissions: [],
      initialCombatants: [
        {
          kind: "statBlock",
          ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
          statBlockId: "stat_block_goblin_warrior",
          combatantId: `goblin-${nonce}`,
          initiative: 20,
          admissionSource: { kind: "encounterParticipant" },
        },
        {
          kind: "characterSession",
          ammunitionStocks: [],
          characterId: String(
            characterIdFromDraftId(characterDraftId(draftId)),
          ),
          combatantId: `wizard-${nonce}`,
          initiative: 10,
        },
      ],
    });
    const selectReadyAct = async (label: string) => {
      const acts = await call("discover_battle_acts", { playSessionId });
      const guidance = record(payload(acts).chatGptBattleOperations);
      assert.equal(guidance.kind, "acts");
      assert(Array.isArray(guidance.acts));
      const offered = guidance.acts
        .map((value) => record(value))
        .find((a) => a.kind === "ready" && String(a.summary).includes(label));
      assert(offered);
      assert(Array.isArray(offered.readyCalls));
      const ready = record(offered.readyCalls[0]);
      const selected = await call(String(ready.tool), {
        playSessionId,
        ...record(ready.arguments),
      });
      return selected;
    };
    const openDiceInput = async (attackName: string, naturalD20: number) => {
      const selected = await selectReadyAct(attackName);
      const targetFrontier = record(
        record(operation(selected).envelope).frontier,
      );
      assert(Array.isArray(targetFrontier.holes));
      const target = targetFrontier.holes
        .map((value) => record(value))
        .find((hole) => hole.kind === "targetChoice");
      assert(target);
      const attackRequest = record(target.attack);
      await call("provide_battle_input", {
        playSessionId,
        fill: {
          kind: "targetChoice",
          holeId: target.holeId,
          value: `wizard-${nonce}`,
          spatialFacts: [
            {
              kind: "attackTargetDistance",
              actorId: attackRequest.actorId,
              targetId: `wizard-${nonce}`,
              distanceFeet: attackName === "Shortbow" ? 30 : 5,
              ...record(attackRequest.selection),
            },
            ...(attackName === "Shortbow"
              ? [
                  {
                    kind: "rangedAttackEnemyProximity",
                    attackerId: attackRequest.actorId,
                    procedureRef: record(attackRequest.selection).procedureRef,
                    enemies: [],
                  },
                ]
              : []),
          ],
        },
      });
      const attack = await call("provide_battle_input", {
        playSessionId,
        fill: attackRollFill(naturalD20, naturalD20),
      });
      const frontier = record(record(operation(attack).envelope).frontier);
      assert.equal(frontier.kind, "interruptDecision");
      const observation = await call("decline_reaction", {
        playSessionId,
        fill: {
          kind: "interruptDecision",
          holeId: record(frontier.decisionHole).holeId,
          value: { kind: "decline", responderId: `wizard-${nonce}` },
        },
      });
      assert.equal(
        record(record(operation(observation).envelope).frontier).kind,
        "holes",
      );
      return observation;
    };
    const observation = await openDiceInput(
      "Scimitar",
      scenario === "normal" ? 19 : 20,
    );
    if (scenario !== "staleCritical") {
      return await consume({
        client,
        playSessionId,
        observation,
        replay: { tag: "fresh" },
      });
    }
    const staleObservation = await call("read_battle_state", { playSessionId });
    const stalePlaySession = await call("read_play_session", { playSessionId });
    const guidance = record(payload(staleObservation).chatGptBattleOperations);
    assert(Array.isArray(guidance.inputs));
    const priorHoleId = record(guidance.inputs[0]).holeId;
    if (typeof priorHoleId !== "string")
      throw new Error("Expected an input identifier.");
    await call("provide_battle_input", {
      playSessionId,
      fill: rolledDiceFill(priorHoleId, [[1, 1]]),
    });
    await selectReadyAct("End Turn");
    await selectReadyAct("End Turn");
    const currentObservation = await openDiceInput("Shortbow", 20);
    return await consume({
      client,
      playSessionId,
      observation: currentObservation,
      replay: {
        tag: "staleReads",
        readBattleState: staleObservation,
        readPlaySession: stalePlaySession,
      },
    });
  } finally {
    await client.close();
    await host.server.close();
  }
}
