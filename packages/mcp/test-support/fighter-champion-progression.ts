import assert from "node:assert/strict";

import { PHASE1_WEAPON_LONGSWORD_UNIT_ID } from "@dnd/character-creation-runtime";
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";

import {
  advanceAfterRejection,
  expectMatchesDirectCreation,
  inspectCharacter,
  type AcceptanceConnection,
} from "./character-advancement-acceptance.ts";
import {
  battleActByLabel,
  battleCombatant,
  callTool,
  createAndFinalizeElfWizardFive,
  createAndFinalizeOrcFighterChampion,
  get,
  jsonObjectArrayAt,
  levelEightFighterWeaponMasteries,
  levelTenFighterWeaponMasteries,
  playSessionId,
  resultHole,
  retainAcceptancePlaySessionAccess,
  rolledDiceFill,
  singleInitialHoleOfKind,
  statBlockCombatant,
  testCharacterId,
  type JsonObject,
} from "./mcp-acceptance-scenarios.ts";

export async function verifyFighterChampionLevelProgression(
  connectToSavedPlaySessions: () => Promise<AcceptanceConnection>,
) {
  const advancedDraftId = "draft:fighter-champion-advanced";
  const characterId = testCharacterId(advancedDraftId);
  const combatantId = "fighter-advanced";
  let connection = await connectToSavedPlaySessions();
  try {
    const playSessionAtStart = await playSessionId(connection.client);
    const created = await createAndFinalizeOrcFighterChampion(
      connection.client,
      advancedDraftId,
      8,
    );
    assert.equal(get(created, "finalization.tag"), "ready");

    const levelEight = await startFighterBattle(connection.client, {
      battleId: "battle:fighter-champion-level-8",
      characterId,
      combatantId,
      others: [goblinCombatant()],
    });
    assert.equal(indomitableResourcePool(levelEight, combatantId), undefined);
    const levelEightActs = await callTool(
      connection.client,
      "discover_battle_acts",
      {},
    );
    const actionSurge = battleActByLabel(levelEightActs, "Action Surge");
    assert.ok(actionSurge, "Missing Fighter 8 Action Surge act");
    await callTool(connection.client, "resolve_battle_act", {
      subject: actionSurge.subject,
    });
    await callTool(connection.client, "end_battle", {});
    await expectOneUseExpended(
      connection.client,
      characterId,
      "fighter_action_surge",
    );

    await advanceAfterRejection(connection.client, characterId, {
      // Weapon Mastery does not grow at level 9.
      reason: /table count for the new class level/u,
      rejected: fighterWeaponMasteryLevelGain(levelTenFighterWeaponMasteries),
      accepted: {
        tag: "classLevelGain",
        classUnitId: "class_fighter",
        hitPointRule: { tag: "fixedHigherLevelGain" },
      },
    });
    await expectOneUseExpended(
      connection.client,
      characterId,
      "fighter_action_surge",
    );
    await expectMatchesDirectCreation(
      connection.client,
      characterId,
      directFighterChampion(9),
    );

    const beforeRestore = await inspectCharacter(
      connection.client,
      characterId,
    );
    await connection.close();
    connection = await connectToSavedPlaySessions();
    retainAcceptancePlaySessionAccess(connection.client, {
      playSessionId: playSessionAtStart,
    });
    assert.deepEqual(
      await inspectCharacter(connection.client, characterId),
      beforeRestore,
    );

    await advanceAfterRejection(connection.client, characterId, {
      reason: /must not duplicate/u,
      rejected: fighterWeaponMasteryLevelGain([
        ...levelEightFighterWeaponMasteries,
        PHASE1_WEAPON_LONGSWORD_UNIT_ID,
      ]),
      accepted: fighterWeaponMasteryLevelGain(levelTenFighterWeaponMasteries),
    });
    await expectOneUseExpended(
      connection.client,
      characterId,
      "fighter_action_surge",
    );
    await expectMatchesDirectCreation(
      connection.client,
      characterId,
      directFighterChampion(10),
    );

    await verifyAdvancedFighterTenBattle(connection.client, {
      characterId,
      combatantId,
    });
  } finally {
    await connection.close();
  }
}

function directFighterChampion(level: 9 | 10) {
  return {
    draftId: `draft:fighter-champion-direct-${level}`,
    create: (client: Client, draftId: string) =>
      createAndFinalizeOrcFighterChampion(client, draftId, level),
  };
}

async function verifyAdvancedFighterTenBattle(
  client: Client,
  input: { readonly characterId: string; readonly combatantId: string },
) {
  const { characterId, combatantId } = input;
  const wizardDraftId = "draft:fighter-champion-fireball-wizard";
  await createAndFinalizeElfWizardFive(client, wizardDraftId);
  const started = await startFighterBattle(client, {
    battleId: "battle:fighter-champion-level-10-advanced",
    characterId,
    combatantId,
    others: [
      {
        kind: "characterSession",
        ammunitionStocks: [],
        characterId: testCharacterId(wizardDraftId),
        combatantId: "wizard",
        initiative: 12,
      },
      goblinCombatant(),
    ],
  });
  assert.equal(indomitableResourcePool(started, combatantId)?.usesRemaining, 1);

  await takeHeroicWarriorInspiration(client);
  const fighterActs = await callTool(client, "discover_battle_acts", {});
  assert.equal(
    battleActByLabel(fighterActs, "Action Surge"),
    undefined,
    "The Action Surge spent at level 8 stays spent",
  );
  await callTool(client, "end_turn", { actorId: combatantId });

  await rerollFailedSaveWithIndomitable(client, combatantId);
  await callTool(client, "end_turn", { actorId: "wizard" });
  await callTool(client, "end_turn", { actorId: "goblin" });

  // Heroic Inspiration is still held, so Heroic Warrior offers nothing more.
  const secondTurn = await callTool(client, "discover_battle_acts", {});
  assert.equal(
    get(secondTurn, "envelope.checkpoint.currentActorId"),
    combatantId,
  );
  assert.equal(battleActByLabel(secondTurn, "Start Turn"), undefined);
  const ended = await callTool(client, "end_turn", { actorId: combatantId });
  assert.equal(get(ended, "envelope.checkpoint.currentActorId"), "wizard");

  await callTool(client, "end_battle", {});
  await expectOneUseExpended(client, characterId, "fighter_indomitable");
  const nextBattle = await startFighterBattle(client, {
    battleId: "battle:fighter-champion-after-indomitable",
    characterId,
    combatantId,
    others: [goblinCombatant()],
  });
  assert.equal(
    indomitableResourcePool(nextBattle, combatantId)?.usesRemaining,
    0,
    "The Indomitable spent in the last battle stays spent",
  );
}

async function takeHeroicWarriorInspiration(client: Client) {
  const openingActs = await callTool(client, "discover_battle_acts", {});
  const startTurnAct = battleActByLabel(openingActs, "Start Turn");
  assert.ok(startTurnAct, "Missing the Heroic Warrior turn start");
  const offered = await callTool(client, "resolve_battle_act", {
    subject: startTurnAct.subject,
  });
  await callTool(client, "fill_battle_hole", {
    subject: startTurnAct.subject,
    fill: {
      kind: "turnStartHeroicInspirationChoice",
      holeId: resultHole(offered, "turnStartHeroicInspirationChoice").holeId,
      value: "giveHeroicInspiration",
    },
  });
}

async function rerollFailedSaveWithIndomitable(
  client: Client,
  combatantId: string,
) {
  const wizardActs = await callTool(client, "discover_battle_acts", {});
  const fireball = battleActByLabel(wizardActs, "Fireball");
  assert.ok(fireball, "Missing Fireball act");
  const saveHole = singleInitialHoleOfKind(fireball, "savingThrowOutcome");
  const failedSave = {
    targetId: combatantId,
    succeeded: false,
    d20TestRoll: { tag: "single", naturalD20: 4 },
  };
  const fillSave = (holeId: unknown, outcome: JsonObject) =>
    callTool(client, "fill_battle_hole", {
      subject: fireball.subject,
      fill: {
        kind: "savingThrowOutcome",
        holeId,
        value: {
          area: {
            kind: "pointOriginSphereSaveDamageArea",
            originAnchor: { kind: "combatant", combatantId },
            affectedTargetIds: [combatantId],
            objectIgnitionFacts: [],
          },
          outcomes: [outcome],
        },
      },
    });
  const rerollOffered = await fillSave(saveHole.holeId, failedSave);
  assert.deepEqual(
    jsonObjectArrayAt(
      resultHole(rerollOffered, "savingThrowOutcome"),
      "failedSavingThrowRerolls",
    ).map(({ rollerId, bonus }) => ({ rollerId, bonus })),
    [{ rollerId: combatantId, bonus: 10 }],
  );
  // The save is asked again, so it has the id of its second asking.
  const askedAgain = resultHole(rerollOffered, "savingThrowOutcome");
  const rerolled = await fillSave(askedAgain.holeId, {
    ...failedSave,
    d20TestRerolls: [
      {
        kind: "reroll",
        effectKind: "failed_saving_throw_reroll",
        replacement: {
          succeeded: true,
          d20TestRoll: { tag: "single", naturalD20: 12 },
        },
      },
      { kind: "decline", effectKind: "heroic_inspiration_reroll" },
    ],
  });
  const afterDamage = await callTool(client, "fill_battle_hole", {
    subject: fireball.subject,
    fill: rolledDiceFill(resultHole(rerolled, "rolledDice").holeId, [
      [1, 1, 1, 1, 1, 1, 1, 1],
    ]),
  });
  assert.equal(get(afterDamage, "result.tag"), "resolved");
  assert.equal(
    indomitableResourcePool(afterDamage, combatantId)?.usesRemaining,
    0,
  );
}

function goblinCombatant() {
  return statBlockCombatant("goblin", "stat_block_goblin_warrior", 8, [
    { ammunition: "arrow", remaining: 20 },
  ]);
}

function startFighterBattle(
  client: Client,
  input: {
    readonly battleId: string;
    readonly characterId: string;
    readonly combatantId: string;
    readonly others: readonly unknown[];
  },
) {
  return callTool(client, "start_battle", {
    battleId: input.battleId,
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        ammunitionStocks: [],
        characterId: input.characterId,
        combatantId: input.combatantId,
        initiative: 16,
      },
      ...input.others,
    ],
  });
}

function indomitableResourcePool(payload: JsonObject, combatantId: string) {
  const combatant = battleCombatant(payload, combatantId);
  const binding = jsonObjectArrayAt(
    combatant,
    "origin.execution.procedureBindings",
  ).find(
    (candidate) =>
      get(candidate, "procedure.execution.kind") === "failedSavingThrowReroll",
  );
  if (binding === undefined) return undefined;
  return jsonObjectArrayAt(combatant, "origin.resources").find(
    (resource) =>
      resource.resourcePoolRef ===
      get(binding, "procedure.source.resourcePoolRef"),
  );
}

function fighterWeaponMasteryLevelGain(
  selectedWeaponUnitIds: readonly string[],
) {
  return {
    tag: "classLevelGainWithWeaponMasterySelection",
    classUnitId: "class_fighter",
    hitPointRule: { tag: "fixedHigherLevelGain" },
    weaponMastery: {
      featureUnitId: "fighter_weapon_mastery",
      selectedWeaponUnitIds,
    },
  };
}

async function expectOneUseExpended(
  client: Client,
  characterId: string,
  featureUnitId: "fighter_action_surge" | "fighter_indomitable",
) {
  const detail = await inspectCharacter(client, characterId);
  assert.deepEqual(
    jsonObjectArrayAt(detail, "sheetProjection.resources")
      .filter(({ unitId }) => unitId === featureUnitId)
      .map(({ expended }) => expended),
    [1],
  );
}
