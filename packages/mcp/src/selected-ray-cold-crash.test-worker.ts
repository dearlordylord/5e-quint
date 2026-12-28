import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { writeSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { isJSONRPCResponse } from "@modelcontextprotocol/sdk/types.js";
import { Schema } from "effect";
import type { BattleFill } from "../../battle-runtime/src/battle-state-execution.ts";
import { PlayedSchema } from "./damage-reaction-played.test-support.ts";
import { PlaySessionIdSchema } from "./play-session.ts";
import { decodePlaySessionContinuation } from "./play-session-continuation-codec.ts";
import type { RecoverablePlaySessionRecord } from "./play-session-repository.ts";
import {
  RAY,
  TARGET,
  TOUCH,
  advanceTurn,
  answerTool,
  connect,
  deployedResolver,
  dropToolReply,
  readBattle,
  recordFrom,
  value,
} from "./selected-ray-mcp.test-support.ts";
import { openSqlitePlaySessionRepository } from "./sqlite-play-session-repository.ts";

const [mode, path, id, surface, outcome] = process.argv.slice(2);
assert(path);
assert(surface === "regular" || surface === "chatgpt");
const playSessionId = Schema.decodeUnknownSync(PlaySessionIdSchema)(id);

function digest(record: RecoverablePlaySessionRecord) {
  return createHash("sha256")
    .update(JSON.stringify({ ...record, operations: record.operations.json }))
    .digest("hex");
}

function report(fields: Record<string, unknown>) {
  writeSync(1, JSON.stringify({ pid: process.pid, ...fields }) + "\n");
}

let corrected: BattleFill | undefined;
let observed = false;
const services = deployedResolver((fills) => {
  if (corrected && fills.some((fill) => isDeepStrictEqual(fill, corrected)))
    observed = true;
  return false;
});
const repository = value(
  openSqlitePlaySessionRepository(path, services),
  "open crash witness SQLite",
);
const host = await connect(surface, services, repository);

if (mode === "producer") {
  assert(outcome === "held" || outcome === "failed");
  const observer = value(
    openSqlitePlaySessionRepository(path, services),
    "open an independent SQLite connection to observe the commit",
  );
  const frontier = (await readBattle(host.client, playSessionId)).frontier;
  const reply = answerTool(
    surface,
    playSessionId,
    frontier,
    "concentrationSavingThrow",
    { succeeded: outcome === "held", withoutRoll: true },
  );
  corrected = reply.decoded;
  const before = recordFrom(observer, playSessionId);
  const dead = dropToolReply(host, reply.call.name, ({ requestId, frame }) => {
    assert(isJSONRPCResponse(frame) && frame.result.isError !== true);
    assert(observed, "the selected Ray did not evaluate the corrected answer");
    const committed = recordFrom(observer, playSessionId);
    assert.equal(committed.revision, before.revision + 1);
    assert.notEqual(digest(committed), digest(before));
    report({
      requestId,
      beforeRevision: before.revision,
      committedRevision: committed.revision,
      digest: digest(committed),
      selected: observed,
    });
    process.kill(process.pid, "SIGKILL");
    return committed;
  });
  await Promise.race([dead, host.client.callTool(reply.call)]);
  throw Error("The producer continued past the post-commit crash hook.");
}

assert.equal(mode, "consumer");
try {
  const reopened = recordFrom(repository, playSessionId);
  const pending = await readBattle(host.client, playSessionId);
  report({
    openedRevision: reopened.revision,
    digest: digest(reopened),
    subject: pending.frontier.replaySubject,
    frontier: pending.frontier.kind,
    actor: pending.checkpoint.currentActorId,
    wizardHp: pending.checkpoint.combatants.find(
      ({ combatantId }) => combatantId === TOUCH,
    )?.hp,
    targetHp: pending.checkpoint.combatants.find(
      ({ combatantId }) => combatantId === TARGET,
    )?.hp,
    damageLabel: pending.frontier.holes?.find(
      (hole) => hole.kind === "rolledDice",
    )?.label,
  });
  let advance = "";
  for await (const chunk of process.stdin) advance += String(chunk);
  assert.equal(advance, "continue\n");
  const damage = answerTool(
    surface,
    playSessionId,
    pending.frontier,
    "rolledDice",
    [{ results: [1, 2, 3] }],
  );
  const completed = await host.client.callTool(damage.call);
  assert.notEqual(completed.isError, true, JSON.stringify(completed));
  const played = Schema.decodeUnknownSync(PlayedSchema)(
    completed.structuredContent,
  );
  const stored = recordFrom(repository, playSessionId);
  const restored = value(
    decodePlaySessionContinuation(
      services,
      stored.diceReplay.seed,
      stored.continuation,
    ),
    "open the reconciled Touch world",
  );
  const world = restored.sessionStore.battleSession?.state;
  assert(world);
  const wizard = world.combatants.get(TOUCH);
  const ray = world.combatants.get(RAY);
  const target = world.combatants.get(TARGET);
  assert(wizard?.origin.kind === "character" && ray && target);
  const targetTurn = await advanceTurn(
    host,
    surface,
    playSessionId,
    played,
    TOUCH,
  );
  const rayTurn = await advanceTurn(
    host,
    surface,
    playSessionId,
    targetTurn,
    TARGET,
  );
  const wizardTurn = await advanceTurn(
    host,
    surface,
    playSessionId,
    rayTurn,
    RAY,
  );
  const discovered = await host.client.callTool({
    name: "discover_battle_acts",
    arguments: { playSessionId },
  });
  assert.notEqual(discovered.isError, true, JSON.stringify(discovered));
  const offers = Schema.decodeUnknownSync(PlayedSchema)(
    discovered.structuredContent,
  );
  const acts =
    surface === "chatgpt"
      ? offers.chatGptBattleOperations?.acts
      : offers.operation.result.envelope.frontier.acts;
  assert(acts);

  report({
    wizardHp: wizard.hp,
    targetHp: target.hp,
    concentration: wizard.concentration !== null,
    spentSlots: wizard.origin.spellcasting?.spellSlots.find(
      (pool) => pool.spellLevel === 3,
    )?.expended,
    actionSpent: world.currentTurnResources.actionTakenThisTurn,
    rayReactionAvailable: ray.reactionAvailable,
    rayReady: world.readiedSpells.has(RAY),
    speedChanges: wizard.activeEffects.flatMap((effect) =>
      effect.kind === "speedModifier" && effect.sourceCombatantId === RAY
        ? [effect.change]
        : [],
    ),
    actors: [targetTurn, rayTurn, wizardTurn].map(
      (turn) => turn.operation.result.envelope.checkpoint.currentActorId,
    ),
    repeat: acts.some((act) => act.label === "Vampiric Touch attack"),
  });
} finally {
  await host.close();
  repository.close();
}
