import assert from "node:assert/strict";

import {
  parseUnitChoiceSourceKey,
  unitChoiceSourceHoleIdText,
} from "@dnd/character-creation-runtime";
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { Result } from "effect";

import { classLevelPathCreationPreferences } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import {
  levelEightMetamagicOptions,
  levelTenMetamagicOptions,
  sorcererLevelPathScenario,
} from "../../character-creation-runtime/src/sorcerer-level-path-scenario.test-support.ts";
import {
  advanceAfterRejection,
  expectMatchesDirectCreation,
  inspectCharacter,
  type AcceptanceConnection,
} from "./character-advancement-acceptance.ts";
import { unitHoleId } from "./creation-hole-ids.ts";
import {
  battleActByLabel,
  battleCombatant,
  callTool,
  createAndFinalizeWithPreferences,
  get,
  jsonObjectArrayAt,
  playSessionId,
  resultHole,
  retainAcceptancePlaySessionAccess,
  rolledDiceFill,
  singleInitialHoleOfKind,
  statBlockCombatant,
  testCharacterId,
  type CreationPreferences,
  type JsonObject,
} from "./mcp-acceptance-scenarios.ts";

type SorcererLevel = 8 | 9 | 10;

const goblinId = "goblin";
const hitPointRule = { tag: "fixedHigherLevelGain" };
const levelNinePreparedSpells = {
  gainedPreparedSpells: ["cone_of_cold", "dimension_door"],
};

export async function verifySorcererLevelProgression(
  connectToSavedPlaySessions: () => Promise<AcceptanceConnection>,
) {
  const advancedDraftId = "draft:sorcerer-advanced";
  const characterId = testCharacterId(advancedDraftId);
  const combatantId = "sorcerer-advanced";
  let connection = await connectToSavedPlaySessions();
  try {
    const playSessionAtStart = await playSessionId(connection.client);
    const created = await createAndFinalizeSorcerer(
      connection.client,
      advancedDraftId,
      8,
    );
    assert.equal(get(created, "finalization.tag"), "ready");

    await startSorcererBattle(connection.client, {
      battleId: "battle:sorcerer-level-8",
      characterId,
      combatantId,
    });
    const quickened = await castFireballWith(
      connection.client,
      "Quickened Spell",
    );
    assert.equal(sorceryPointsRemaining(quickened, combatantId), 6);
    await callTool(connection.client, "end_battle", {});
    await expectSorceryPoints(connection.client, characterId, {
      count: 8,
      expended: 2,
    });

    await advanceAfterRejection(connection.client, characterId, {
      reason: /exactly the new Metamagic option choices/u,
      rejected: {
        ...sorcererLevelTenGain(levelTenMetamagicOptions),
        preparedSpellcasting: levelNinePreparedSpells,
      },
      accepted: {
        tag: "classLevelGainWithListPreparedSpellcasting",
        classUnitId: "class_sorcerer",
        hitPointRule,
        preparedSpellcasting: levelNinePreparedSpells,
      },
    });
    await expectSorceryPoints(connection.client, characterId, {
      count: 9,
      expended: 2,
    });
    await expectMatchesDirectCreation(
      connection.client,
      characterId,
      directSorcerer(9),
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
      reason: /does not already know/u,
      rejected: sorcererLevelTenGain([
        levelEightMetamagicOptions[0],
        levelTenMetamagicOptions[0],
      ]),
      accepted: sorcererLevelTenGain(levelTenMetamagicOptions),
    });
    await expectSorceryPoints(connection.client, characterId, {
      count: 10,
      expended: 2,
    });
    await expectMatchesDirectCreation(
      connection.client,
      characterId,
      directSorcerer(10),
    );

    await startSorcererBattle(connection.client, {
      battleId: "battle:sorcerer-level-10",
      characterId,
      combatantId,
    });
    const heightened = await castFireballWith(
      connection.client,
      "Heightened Spell",
    );
    assert.equal(sorceryPointsRemaining(heightened, combatantId), 6);
    const ended = await callTool(connection.client, "end_turn", {
      actorId: combatantId,
    });
    assert.equal(get(ended, "envelope.checkpoint.currentActorId"), goblinId);
  } finally {
    await connection.close();
  }
}

function sorcererLevelTenGain(gainedOptions: readonly string[]): JsonObject {
  return {
    tag: "sorcererLevelGain",
    classUnitId: "class_sorcerer",
    hitPointRule,
    preparedSpellcasting: {
      gainedCantrips: ["ray_of_frost"],
      gainedPreparedSpells: ["hold_monster"],
    },
    metamagic: { gainedOptions },
  };
}

function directSorcerer(level: 9 | 10) {
  return {
    draftId: `draft:sorcerer-direct-${level}`,
    create: (client: Client, draftId: string) =>
      createAndFinalizeSorcerer(client, draftId, level),
  };
}

function createAndFinalizeSorcerer(
  client: Client,
  draftId: string,
  level: SorcererLevel,
) {
  return createAndFinalizeWithPreferences(
    client,
    draftId,
    sorcererCreationPreferences(level),
  );
}

function sorcererCreationPreferences(
  level: SorcererLevel,
): CreationPreferences {
  const classDecisions = Object.entries(
    classLevelPathCreationPreferences(sorcererLevelPathScenario, level),
  ).map(([sourceKey, optionIds]) => [
    unitChoiceSourceHoleIdText(
      Result.getOrThrow(parseUnitChoiceSourceKey(sourceKey)),
    ),
    optionIds,
  ]);
  const choices: Readonly<Record<string, readonly string[]>> = {
    "cc:draft:draft.background": ["background_soldier"],
    "cc:draft:draft.species": ["species_orc"],
    "cc:draft:draft.languages": ["Dwarvish", "Goblin"],
    "cc:draft:draft.alignment": ["lawful_good"],
    [unitHoleId("class_sorcerer", "class_equipment_choice")]: ["option_b"],
    [unitHoleId("class_sorcerer", "equipment_purchase")]: ["weapon_dagger"],
    [unitHoleId("background_soldier", "background_ability_score_increase")]: [
      "two_and_one:str:con",
    ],
    [unitHoleId("background_soldier", "background_tool_choice")]: [
      "tool_dice_set",
    ],
    [unitHoleId("background_soldier", "background_equipment_choice")]: [
      "option_b",
    ],
    ...Object.fromEntries(classDecisions),
  };
  return {
    classPath: [
      "class_sorcerer",
      ...Array.from({ length: level - 1 }, () => "class_sorcerer"),
    ],
    abilityScores: sorcererLevelPathScenario.standardArrayAssignment,
    unsupportedHoleMessage: `Unsupported Sorcerer ${level} creation hole kind`,
    optionIdsForReturnedHole: (holeId) => choices[holeId],
  };
}

function startSorcererBattle(
  client: Client,
  input: {
    readonly battleId: string;
    readonly characterId: string;
    readonly combatantId: string;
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
      statBlockCombatant(goblinId, "stat_block_goblin_warrior", 8, [
        { ammunition: "arrow", remaining: 20 },
      ]),
    ],
  });
}

async function castFireballWith(
  client: Client,
  metamagic: "Quickened Spell" | "Heightened Spell",
) {
  const acts = await callTool(client, "discover_battle_acts", {});
  const fireball = battleActByLabel(acts, `Fireball — ${metamagic}`);
  assert.ok(fireball, `Missing Fireball with ${metamagic}`);
  const fill = (value: JsonObject) =>
    callTool(client, "fill_battle_hole", {
      subject: fireball.subject,
      fill: value,
    });
  const saveHole: JsonObject =
    metamagic === "Heightened Spell"
      ? resultHole(
          await fill({
            kind: "targetChoice",
            holeId: singleInitialHoleOfKind(fireball, "targetChoice").holeId,
            value: goblinId,
          }),
          "savingThrowOutcome",
        )
      : singleInitialHoleOfKind(fireball, "savingThrowOutcome");
  const rollMode = metamagic === "Heightened Spell" ? "disadvantage" : "normal";
  assert.deepEqual(
    jsonObjectArrayAt(saveHole, "targetRollModes").filter(
      ({ targetId }) => targetId === goblinId,
    ),
    rollMode === "normal" ? [] : [{ targetId: goblinId, rollMode }],
  );
  const saved = await fill({
    kind: "savingThrowOutcome",
    holeId: saveHole.holeId,
    value: {
      area: {
        kind: "pointOriginSphereSaveDamageArea",
        originAnchor: { kind: "combatant", combatantId: goblinId },
        affectedTargetIds: [goblinId],
        objectIgnitionFacts: [],
      },
      outcomes: [
        {
          targetId: goblinId,
          succeeded: false,
          d20TestRoll:
            rollMode === "normal"
              ? { tag: "single", naturalD20: 3 }
              : { tag: "multiple", first: 15, second: 3, rollMode },
        },
      ],
    },
  });
  const resolved = await fill(
    rolledDiceFill(resultHole(saved, "rolledDice").holeId, [
      [1, 1, 1, 1, 1, 1, 1, 1],
    ]),
  );
  assert.equal(get(resolved, "result.tag"), "resolved");
  return resolved;
}

function sorceryPointsRemaining(payload: JsonObject, combatantId: string) {
  return jsonObjectArrayAt(
    battleCombatant(payload, combatantId),
    "origin.resources",
  ).find((resource) => "pointsRemaining" in resource)?.pointsRemaining;
}

async function expectSorceryPoints(
  client: Client,
  characterId: string,
  expected: { readonly count: number; readonly expended: number },
) {
  const detail = await inspectCharacter(client, characterId);
  assert.deepEqual(
    jsonObjectArrayAt(detail, "sheetProjection.resources")
      .filter(({ unitId }) => unitId === "sorcerer_font_of_magic")
      .map(({ count, expended }) => ({ count, expended })),
    [expected],
  );
}
