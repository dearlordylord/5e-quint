import assert from "node:assert/strict";
import {
  BattlePresentedCheckpointFrontierEnvelopeSchema,
  snapshotBattle,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
import { Schema } from "effect";
import { expect, test } from "vitest";
import { SHARED_HOST_TEST_TIMEOUT_MILLISECONDS } from "../../../scripts/shared-host-test-policy.mjs";
import { resolveCoreReadiedSpell } from "../../battle-runtime/src/lab1349-paid-owner/candidate-ray.ts";
import { shieldRay } from "../../battle-runtime/src/lab1349-paid-owner/rule-ray.ts";
import {
  accepted,
  createsCharacter,
  type CharacterWishes,
} from "./character-over-tools.test-support.ts";
import { CharacterSessionQueryOutputSchema } from "./character-session-query-tool-output.ts";
import { ReadyBattleInterruptCallSchema } from "./chatgpt/battle-interrupt-call-guidance.ts";
import { createMcpApplicationServices } from "./composition-root.ts";
import { castsAt } from "./damage-reaction-answers.test-support.ts";
import {
  OtherSubjectPendingSchema,
  type Played,
} from "./damage-reaction-played.test-support.ts";
import { Table, type Json } from "./damage-reaction-table.test-support.ts";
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
import {
  DRUID,
  FIGHTER,
  WIZARD_A,
  characterSheet,
  creature,
  envelope,
  movesThenHealsThroughSpikes,
  openRay,
  placesSpikes,
  question,
  rayRoll,
  rayWizard,
  reply,
  spikeDruid,
} from "./two-core-rays-public.test-support.ts";

const SHIELD = "castTriggeredReactionSpell";
const SHIELD_FREE_CAST = {
  tag: "spellAccessFreeCast",
  sourceUnitId: "feat_magic_initiate_wizard",
  spellId: "shield",
  count: 1,
  expended: 0,
} as const;
const rays = [
  {
    name: "Core",
    implementationId: CORE_RAY_IMPLEMENTATION,
    resolve: resolveCoreReadiedSpell,
  },
  { name: "rule file", ...shieldRay },
];
const SPIKE_DICE = [4, 4] as const;
const SPIKE_DAMAGE = 8;
const WIND_HEALING = 6;

const fighterWishes: CharacterWishes = {
  name: FIGHTER,
  classPath: [
    "class_fighter",
    "class_fighter",
    "class_fighter",
    "class_fighter",
    "class_fighter",
  ],
  abilityScores: { str: 15, dex: 10, con: 14, int: 13, wis: 12, cha: 8 },
  options: [
    "background_sage",
    "species_human",
    "feat_savage_attacker",
    "two_and_one:int:con",
    "option_c",
    "option_b",
    "weapon_longsword",
    "defense",
    "subclass_fighter_champion",
    "feat_ability_score_improvement",
    "ability_score:str:+2:max20",
    "shield",
  ],
};

async function startGame(table: Table, surface: Surface) {
  const druidId = await createsCharacter(table, spikeDruid, "replies");
  const wizardId = await createsCharacter(
    table,
    {
      ...rayWizard,
      options: rayWizard.options.map((option) =>
        option === "background_soldier" ? "background_sage" : option,
      ),
    },
    "replies",
  );
  const fighterId = await createsCharacter(table, fighterWishes, "replies");
  const sheet = await characterSheet(table, fighterId);
  expect(sheet.currentHp).toBe(sheet.hitPointMaximum);
  expect(sheet.resources).toContainEqual(SHIELD_FREE_CAST);
  expect(sheet.spellSlots ?? []).toEqual([]);
  const { query } = Schema.decodeUnknownSync(CharacterSessionQueryOutputSchema)(
    await accepted(
      table,
      surface === "chatgpt" ? "query_armor_class" : "query_character_session",
      { characterId: fighterId, query: { kind: "armorClass" } },
    ),
  );
  assert(query.kind === "armorClass");
  await table.played("start_battle", {
    battleId: "battle:ready-ray-shield-public",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      [DRUID, druidId],
      [WIZARD_A, wizardId],
      [FIGHTER, fighterId],
    ].map(([id, characterId], i) => ({
      kind: "characterSession",
      characterId,
      combatantId: id,
      initiative: 20 - i * 5,
      ammunitionStocks: [],
    })),
  });
  return {
    armorClass: query.projection.armorClass,
    fighterId,
    maxHp: sheet.hitPointMaximum,
  };
}

async function playThroughRayRoll(
  table: Table,
  surface: Surface,
  maxHp: number,
  armorClass: number,
) {
  await table.act(({ label }) => label === "Spike Growth", [placesSpikes]);
  await table.endTurn();
  const held = await table.act(
    ({ summary }) => summary === "Ready Ray of Frost for damage.",
    [],
  );
  expect(envelope(held).checkpoint.currentActorId).toBe(WIZARD_A);
  await table.endTurn();
  const spike = await table.act(
    ({ label }) => label === "Second Wind",
    movesThenHealsThroughSpikes(SPIKE_DICE),
  );
  expect(envelope(spike).checkpoint.currentActorId).toBe(FIGHTER);
  expect(creature(spike, FIGHTER).hp).toBe(maxHp - SPIKE_DAMAGE);
  const released = await openRay(table, surface, spike, WIZARD_A);
  const rolling = await reply(
    table,
    released,
    "targetChoice",
    castsAt(FIGHTER, undefined, { distanceFeet: 30 }),
  );
  const rollHole = question(rolling, "attackRoll");
  assert(typeof rollHole.attackBonus === "number");
  const naturalD20 = armorClass + 1 - rollHole.attackBonus;
  expect(naturalD20).toBeGreaterThan(1);
  expect(naturalD20).toBeLessThan(20);
  const raySubject = envelope(rolling).frontier.replaySubject;
  assert(raySubject);
  const roll = {
    kind: "attackRoll",
    holeId: rollHole.holeId,
    ...rayRoll(rollHole, naturalD20),
  };
  const offered = await table.answer(raySubject, roll);
  expect(envelope(offered).frontier.decisionHole).toMatchObject({
    trigger: "attackHit",
    eligibleResponders: [FIGHTER],
  });
  return { offered, raySubject, roll };
}

const PublicEnvelopeSchema = Schema.Struct({
  envelope: BattlePresentedCheckpointFrontierEnvelopeSchema,
});

async function publicBattle(table: Table) {
  return Schema.decodeUnknownSync(PublicEnvelopeSchema)(
    await accepted(table, "read_battle_state", {}),
  ).envelope;
}

async function shieldOffer(table: Table) {
  const { frontier, checkpoint } = await publicBattle(table);
  assert(frontier.kind === "interruptDecision");
  expect(frontier.decisionHole).toMatchObject({
    trigger: "attackHit",
    eligibleResponders: [FIGHTER],
  });
  const [offer, ...others] = frontier.choices;
  expect(others).toEqual([]);
  assert("subject" in offer.choice);
  assert(offer.choice.subject.command === SHIELD);
  assert("presentation" in offer);
  expect(offer.presentation).toMatchObject({
    kind: "spell",
    procedureRef: offer.choice.subject.procedureRef,
    invocation: {
      tag: "spellAccessFreeCast",
      spellId: "shield",
      procedure: "triggeredArmorDefense",
    },
  });
  expect(offer.choice.subject.reactorId).toBe(FIGHTER);
  return {
    checkpoint,
    hole: frontier.decisionHole,
    subject: offer.choice.subject,
  };
}

async function refuseOldRayRoll(
  table: Table,
  surface: Surface,
  raySubject: Json,
  fill: Json,
) {
  const refusal =
    surface === "chatgpt"
      ? await table.call("provide_battle_input", { fill })
      : await table.call("fill_battle_hole", { subject: raySubject, fill });
  expect(refusal.refused, refusal.text).toBe(true);
  expect(refusal.text).toContain(
    surface === "chatgpt"
      ? "Select the current Reaction through its named operation tool."
      : "The pending interrupt decision requires an interrupt-decision fill.",
  );
  if (surface === "regular")
    return Schema.decodeUnknownSync(OtherSubjectPendingSchema)(refusal.json)
      .operation.result.details.pendingSubject;
  return undefined;
}

async function takeFreeShield(
  table: Table,
  surface: Surface,
  offered: Played,
  current: Awaited<ReturnType<typeof shieldOffer>>,
  pendingSubject: Json | undefined,
) {
  const fill = {
    kind: "interruptDecision",
    holeId: current.hole.holeId,
    value: {
      kind: "resolve",
      responderId: FIGHTER,
      choice: {
        kind: SHIELD,
        procedureRef: current.subject.procedureRef,
        fills: [],
      },
    },
  };
  if (surface === "regular") {
    assert(pendingSubject, "The refusal should identify the pending subject");
    return table.answer(pendingSubject, fill);
  }
  const ready = offered.chatGptBattleOperations?.readyCalls?.find(
    (call) =>
      Schema.is(ReadyBattleInterruptCallSchema)(call) &&
      call.tool === "cast_spell" &&
      call.arguments.fill.value.kind === "resolve" &&
      call.arguments.fill.value.choice.kind === SHIELD &&
      call.arguments.fill.value.choice.procedureRef ===
        current.subject.procedureRef,
  );
  assert(ready, "No call was offered for this free Shield");
  expect(ready.arguments.fill).toEqual(fill);
  return table.played(ready.tool, ready.arguments);
}

function usesLeft({ state, context }: BattleRuntimeSession, unitId: string) {
  const owner = context.characters
    .get(FIGHTER)
    ?.resourceOwnership.find(({ unit }) => unit.id === unitId);
  const fighter = state.combatants.get(FIGHTER);
  assert(owner && fighter?.origin.kind === "character");
  return fighter.origin.resources.find(
    ({ resourcePoolRef }) => resourcePoolRef === owner.resourcePoolRef,
  )?.usesRemaining;
}

function expectSuspendedTacticalShift(session: BattleRuntimeSession) {
  const pendingDamage = session.state.interruptStack.filter(
    (entry) =>
      entry.kind === "interruptCheckpoint" &&
      entry.frame.trigger === "afterDamage",
  );
  expect(pendingDamage).toEqual([
    expect.objectContaining({
      frame: expect.objectContaining({
        damageResult: {
          sourceId: DRUID,
          targetId: FIGHTER,
          amount: SPIKE_DAMAGE,
          hpLoss: SPIKE_DAMAGE,
        },
        continuation: expect.objectContaining({
          kind: "afterDamageSequence",
          completion: expect.objectContaining({
            kind: "bonusActionHealingMovement",
            healingRoll: expect.objectContaining({
              kind: "rolledDice",
              holeId: expect.any(String),
              value: [{ results: [1] }],
            }),
          }),
        }),
      }),
    }),
  ]);
  const [checkpoint] = pendingDamage;
  assert(checkpoint?.kind === "interruptCheckpoint");
  expect(checkpoint.frame.objectOutcomes?.movements).toEqual([
    expect.objectContaining({
      moverId: FIGHTER,
      movementCostFeet: 10,
      spendsTurnMovement: false,
      provokedOpportunityAttacks: [],
    }),
  ]);
  expect(usesLeft(session, "fighter_second_wind")).toBe(2);
  expect(usesLeft(session, SHIELD_FREE_CAST.sourceUnitId)).toBe(1);
}

async function playShield(
  surface: Surface,
  path: string,
  ray: (typeof rays)[number],
) {
  let reopened = false;
  let selections = 0;
  let restoredRayCalls = 0;
  const services = createMcpApplicationServices({
    selectOfferedInterruptProcedure(subject) {
      if (
        subject.tag !== "runtimeCommand" ||
        subject.command !== "releaseReadiedSpell"
      )
        return undefined;
      expect(subject.readiedSpellCasterId).toBe(WIZARD_A);
      expect(reopened, "Restoration should use the original selection").toBe(
        false,
      );
      selections += 1;
      return ray.implementationId;
    },
    battleProcedureDependencies: new Map([
      [
        ray.implementationId,
        rayResolver(
          () => false,
          (input, routeOptions) => {
            if (reopened) restoredRayCalls += 1;
            return ray.resolve(input, routeOptions);
          },
        ),
      ],
    ]),
  });

  await Table.open(
    surface,
    async (table) => {
      const { armorClass, fighterId, maxHp } = await startGame(table, surface);
      const playSessionId = Schema.decodeUnknownSync(PlaySessionIdSchema)(
        table.connection.playSessionId,
      );
      function savedRecord() {
        const reader = value(
          openSqlitePlaySessionRepository(path, services),
          "open saved Play Session",
        );
        try {
          return recordFrom(reader, playSessionId);
        } finally {
          reader.close();
        }
      }
      function storedBattle(record = savedRecord()) {
        const { sessionStore } = value(
          decodePlaySessionContinuation(
            services,
            record.diceReplay.seed,
            record.continuation,
          ),
          "decode saved battle",
        );
        assert(sessionStore.battleSession);
        return sessionStore.battleSession;
      }

      const { offered, raySubject, roll } = await playThroughRayRoll(
        table,
        surface,
        maxHp,
        armorClass,
      );
      const shield = await shieldOffer(table);
      expect(
        shield.checkpoint.combatants.find(
          ({ combatantId }) => combatantId === FIGHTER,
        ),
      ).toMatchObject({
        hp: maxHp - SPIKE_DAMAGE,
        armorClass,
        reactionAvailable: true,
        movement: { speedFeet: 30, spentFeet: 0 },
      });
      expect(selections).toBe(1);
      const saved = savedRecord();
      expect(saved.continuation.nodes).toContainEqual({
        kind: "scalar",
        value: ray.implementationId,
      });
      expectSuspendedTacticalShift(storedBattle(saved));

      reopened = true;
      await table.reopen();
      expect(savedRecord()).toEqual(saved);
      const restored = await table.played("read_battle_state", {});
      expect(envelope(restored)).toEqual(envelope(offered));
      expect(await shieldOffer(table)).toEqual(shield);
      const beforeRefusal = savedRecord();
      const pendingSubject = await refuseOldRayRoll(
        table,
        surface,
        raySubject,
        roll,
      );
      const afterRefusal = savedRecord();
      expect(afterRefusal.revision).toBe(beforeRefusal.revision);
      expect(afterRefusal.continuation).toEqual(beforeRefusal.continuation);
      expect(afterRefusal.operations).toEqual(beforeRefusal.operations);
      const retry = await table.played("read_battle_state", {});
      expect(envelope(retry)).toEqual(envelope(restored));
      const retryShield = await shieldOffer(table);
      expect(retryShield).toEqual(shield);

      const beforeShield = restoredRayCalls;
      const finished = await takeFreeShield(
        table,
        surface,
        retry,
        retryShield,
        pendingSubject,
      );
      expect(restoredRayCalls).toBeGreaterThan(beforeShield);
      expect(savedRecord().operations).toHaveLength(
        afterRefusal.operations.length + 1,
      );
      expect(finished.operation.result.result?.tag).toBe("resolved");
      expect(envelope(finished).frontier.kind).toBe("acts");
      expect(envelope(finished).checkpoint.currentActorId).toBe(FIGHTER);
      const remainingHp = maxHp - SPIKE_DAMAGE + WIND_HEALING;
      expect(creature(finished, FIGHTER)).toMatchObject({
        hp: remainingHp,
        reactionAvailable: false,
        movement: { speedFeet: 30, spentFeet: 0 },
      });
      const afterShield = await publicBattle(table);
      expect(
        afterShield.checkpoint.combatants.find(
          ({ combatantId }) => combatantId === FIGHTER,
        )?.armorClass,
      ).toBe(armorClass + 5);
      const finalBattle = storedBattle();
      const { state } = finalBattle;
      expect(usesLeft(finalBattle, SHIELD_FREE_CAST.sourceUnitId)).toBe(0);
      expect(usesLeft(finalBattle, "fighter_second_wind")).toBe(2);
      expect(snapshotBattle(state).turn.bonusActionQuotaAvailable).toBe(false);
      expect(state.currentTurnResources.spellSlotUsesThisTurn).toEqual([]);
      expect(state.interruptStack).toEqual([]);
      expect(state.readiedSpells.has(WIZARD_A)).toBe(false);
      expect(state.combatants.get(WIZARD_A)).toMatchObject({
        reactionAvailable: false,
        concentration: null,
      });
      expect(state.combatants.get(DRUID)?.concentration).not.toBeNull();

      await table.endTurn();
      const next = await table.played("read_battle_state", {});
      expect(envelope(next).checkpoint.currentActorId).toBe(DRUID);
      expect(creature(next, FIGHTER).hp).toBe(remainingHp);
      await accepted(table, "end_battle", {});
      const sheet = await characterSheet(table, fighterId);
      expect(sheet.currentHp).toBe(remainingHp);
      expect(sheet.spellSlots ?? []).toEqual([]);
      expect(sheet.resources).toContainEqual({
        ...SHIELD_FREE_CAST,
        expended: 1,
      });
      expect(sheet.resources).toContainEqual({
        tag: "useCountResource",
        unitId: "fighter_second_wind",
        count: 3,
        expended: 1,
      });
    },
    path,
    services,
  );
}

test.each(
  SURFACES.flatMap((surface) =>
    rays.map((ray) => ({ surface, ray, name: ray.name })),
  ),
)(
  "$surface restores free Shield against a $name Ready Ray and finishes Tactical Shift",
  { timeout: SHARED_HOST_TEST_TIMEOUT_MILLISECONDS },
  async ({ surface, ray }) => {
    await inSavedPlayDirectory((path) => playShield(surface, path, ray));
  },
);
