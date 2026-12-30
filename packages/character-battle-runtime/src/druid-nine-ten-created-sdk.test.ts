import {
  battleActSpellPresentation,
  battleActSpellSlotPresentation,
  battleActUnitPresentation,
  combatantId,
  discoverBattleActs,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
import { resolveBattleRuntimeSubject } from "@dnd/battle-runtime/consumer-protocol";
import {
  characterSheetResources,
  type CharacterSheetDruidCircleLand,
} from "@dnd/character-sheet-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { expect, test } from "vitest";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import {
  druidLevelEightKnownFormStatBlockIds,
  druidLevelPathScenario,
} from "../../character-creation-runtime/src/druid-level-path-scenario.test-support.ts";
import { settleCharacterSheetFromBattle } from "./index.ts";
import { requireResultSuccess } from "./result.test-support.ts";
import {
  areaSavingThrowOutcomeFill,
  battleSessionFromSheets,
  characterSheet,
  damageRollFillWithGroups,
  monsterBattleInput,
  requireCharacterCombatant,
  requireHoleFromList,
  spellSlotActForProcedure,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

type Land = CharacterSheetDruidCircleLand["land"];

const druidId = combatantId("combatant:created-land-druid");
const ogreId = combatantId("combatant:created-land-druid-ogre");

const createdBuilds = {
  9: createClassLevelPathBuild(druidLevelPathScenario, unitLibrary, 9),
  10: createClassLevelPathBuild(druidLevelPathScenario, unitLibrary, 10),
} as const;

function createdDruid(level: 9 | 10, land: Land) {
  return characterSheet({
    characterIdText: "character:created-land-druid",
    combatantId: druidId,
    build: createdBuilds[level],
    initiative: 20,
    druidCircleLand: { land },
    druidWildShapeKnownFormStatBlockIds: druidLevelEightKnownFormStatBlockIds,
  });
}

function ogreBattle(druid: ReturnType<typeof createdDruid>) {
  return battleSessionFromSheets({
    battleIdText: "battle:created-land-druid",
    characters: [druid],
    monsters: [
      monsterBattleInput(
        ogreId,
        10,
        srdStatBlock(statBlockId("stat_block_ogre")),
      ),
    ],
  });
}

function battleSpellIds(session: BattleRuntimeSession) {
  const spellcasting =
    session.context.characters.get(druidId)?.spellcastingPresentationSource;
  if (spellcasting === undefined)
    throw new Error("Expected Druid spellcasting.");
  return {
    prepared: spellcasting.preparedSpells.map(({ spell }) => spell.id),
    offered: new Set<string>(
      discoverBattleActs(session).flatMap((act) => {
        const spellId = battleActSpellPresentation(act)?.invocation.spellId;
        return spellId === undefined ? [] : [spellId];
      }),
    ),
  };
}

function coneOfColdSlotLevels(session: BattleRuntimeSession) {
  return discoverBattleActs(session).flatMap((act) => {
    const invocation = battleActSpellSlotPresentation(act)?.invocation;
    return act.subject.tag === "actionSpell" &&
      act.subject.mode.tag === "cast" &&
      invocation?.spellId === "cone_of_cold"
      ? [invocation.slotLevel]
      : [];
  });
}

function fifthLevelSlots(session: BattleRuntimeSession) {
  return requireCharacterCombatant(
    session.state,
    druidId,
  ).origin.spellcasting?.spellSlots.find(({ spellLevel }) => spellLevel === 5);
}

// SRD 5.2.1 Circle Spells gained at Druid level 9 (classes.md:4438, 4467,
// 4496, 4525).
test.each(
  [
    { land: "arid", circleSpell: "wall_of_stone", hasBattleProcedure: false },
    { land: "polar", circleSpell: "cone_of_cold", hasBattleProcedure: true },
    {
      land: "temperate",
      circleSpell: "tree_stride",
      hasBattleProcedure: false,
    },
    {
      land: "tropical",
      circleSpell: "insect_plague",
      hasBattleProcedure: true,
    },
  ].flatMap((row) => [9, 10].map((level) => ({ ...row, level }))) as {
    land: Land;
    circleSpell: string;
    hasBattleProcedure: boolean;
    level: 9 | 10;
  }[],
)(
  "a created $land Druid $level enters battle with $circleSpell prepared and no spell prepared twice, offered: $hasBattleProcedure",
  ({ land, circleSpell, hasBattleProcedure, level }) => {
    const spells = battleSpellIds(ogreBattle(createdDruid(level, land)));

    expect(spells.prepared).toContain(circleSpell);
    expect(new Set(spells.prepared).size).toBe(spells.prepared.length);
    expect(spells.offered.has(circleSpell)).toBe(hasBattleProcedure);
    expect(spells.offered).toContain("mass_cure_wounds");
  },
);

test("a created polar Druid 9 spends its one level 5 slot on Cone of Cold, and the settled sheet starts the next battle without it", () => {
  const druid = createdDruid(9, "polar");
  const opening = ogreBattle(druid);
  expect(fifthLevelSlots(opening)).toMatchObject({ count: 1, expended: 0 });
  expect(coneOfColdSlotLevels(opening)).toEqual([5]);

  const act = spellSlotActForProcedure(
    opening,
    "cone_of_cold",
    5,
    "saveGatedDamage",
  );
  const save = areaSavingThrowOutcomeFill(
    requireHoleFromList(act.initialHoles, "savingThrowOutcome"),
    druidId,
    [{ targetId: ogreId, succeeded: false, withoutRoll: true }],
  );
  const submit = (
    fills: Parameters<typeof resolveBattleRuntimeSubject>[0]["fills"],
  ) =>
    resolveBattleRuntimeSubject({
      session: opening,
      subject: act.subject,
      fills,
    });
  const rolled = submit([save]);
  if (rolled.tag !== "needsHoles" || rolled.envelope.frontier.kind !== "holes")
    throw new Error(`Cone of Cold damage roll: ${rolled.tag}`);
  const cast = submit([
    save,
    damageRollFillWithGroups(
      requireHoleFromList(rolled.envelope.frontier.holes, "rolledDice"),
      [[1, 1, 1, 1, 1, 1, 1, 1]],
    ),
  ]);
  if (cast.tag !== "resolved") throw new Error(`Cone of Cold: ${cast.tag}`);

  expect(
    Number(opening.state.combatants.get(ogreId)?.hp) -
      Number(cast.session.state.combatants.get(ogreId)?.hp),
  ).toBe(8);
  expect(fifthLevelSlots(cast.session)).toMatchObject({
    count: 1,
    expended: 1,
  });

  const settled = settle(druid, cast.session);
  expect(settled.spellSlotExpenditures).toEqual([
    { spellLevel: 5, expended: 1 },
  ]);
  const next = ogreBattle({ ...druid, sheet: settled });
  expect(fifthLevelSlots(next)).toMatchObject({ count: 1, expended: 1 });
  expect(coneOfColdSlotLevels(next)).toEqual([]);
});

test("a created polar Druid 10 enters battle with two level 5 slots", () => {
  expect(fifthLevelSlots(ogreBattle(createdDruid(10, "polar")))).toMatchObject({
    count: 2,
    expended: 0,
  });
});

function settle(
  druid: ReturnType<typeof createdDruid>,
  session: BattleRuntimeSession,
) {
  return requireResultSuccess(
    settleCharacterSheetFromBattle({
      sheet: druid.sheet,
      battleSession: session,
      combatantId: druidId,
      unitLibrary,
    }),
  );
}

function wildShapeUses(sheet: ReturnType<typeof settle>): unknown {
  return requireResultSuccess(characterSheetResources(sheet, unitLibrary)).find(
    (resource) =>
      resource.tag === "useCountResource" &&
      resource.unitId === unitId("druid_wild_shape"),
  );
}

function useLandsAid(session: BattleRuntimeSession, diceCount: number) {
  const act = discoverBattleActs(session).find(
    (candidate) =>
      battleActUnitPresentation(candidate)?.unitId === "druid_lands_aid",
  );
  if (act === undefined) throw new Error("Expected Land's Aid.");
  // The battle asks who is in the Sphere first (GH-1567).
  const [sphere] = act.initialHoles;
  if (sphere === undefined || !("sphereFactRequest" in sphere))
    throw new Error("Expected the Sphere membership question.");
  const inSphere: BattleFill = {
    kind: "targetSpatialFacts",
    holeId: sphere.holeId,
    spatialFacts: [
      { ...sphere.sphereFactRequest, targetIds: [ogreId, druidId] },
    ],
  };
  const asked = resolveBattleRuntimeSubject({
    session,
    subject: act.subject,
    fills: [inSphere],
  });
  if (asked.tag !== "needsHoles" || asked.envelope.frontier.kind !== "holes")
    throw new Error(`Land's Aid after the Sphere: ${asked.tag}`);
  const { holes } = asked.envelope.frontier;
  const save = requireHoleFromList(holes, "savingThrowOutcome");
  const enemyQuestion =
    "relationshipFactRequest" in save
      ? save.relationshipFactRequest
      : undefined;
  const ones = (hole: Extract<BattleHole, { kind: "rolledDice" }>) =>
    damageRollFillWithGroups(hole, [Array<number>(diceCount).fill(1)]);
  const fills: BattleFill[] = [
    inSphere,
    {
      kind: "savingThrowOutcome",
      holeId: save.holeId,
      value: {
        outcomes: [{ targetId: ogreId, succeeded: false, withoutRoll: true }],
      },
      ...(enemyQuestion?.kind === "savingThrowTargetIsEnemy"
        ? {
            relationshipFacts: [
              {
                kind: "savingThrowTargetIsEnemy",
                actorId: enemyQuestion.actorId,
                targetId: ogreId,
                targetIsEnemy: true,
              },
            ],
          }
        : {}),
    },
    {
      kind: "targetChoice",
      holeId: requireHoleFromList(holes, "targetChoice").holeId,
      value: druidId,
    },
    ...holes.flatMap((hole) =>
      hole.kind === "rolledDice" ? [ones(hole)] : [],
    ),
  ];
  return resolveBattleRuntimeSubject({ session, subject: act.subject, fills });
}

// SRD 5.2.1 Land's Aid: 2d6, and 3d6 from Druid level 10 (classes.md:4532-4534).
test.each([
  { level: 9, dice: 2 },
  { level: 10, dice: 3 },
] as const)(
  "a created Druid $level's Land's Aid rolls $dice d6 for damage and healing and spends a Wild Shape use that the settled sheet keeps",
  ({ level, dice }) => {
    const druid = createdDruid(level, "temperate");
    const opening = ogreBattle(druid);

    expect(useLandsAid(opening, dice + 1)).toMatchObject({ tag: "invalid" });
    const used = useLandsAid(opening, dice);
    if (used.tag !== "resolved") throw new Error(`Land's Aid: ${used.tag}`);
    expect(
      Number(opening.state.combatants.get(ogreId)?.hp) -
        Number(used.session.state.combatants.get(ogreId)?.hp),
    ).toBe(dice);
    expect(wildShapeUses(settle(druid, used.session))).toMatchObject({
      count: 3,
      expended: 1,
    });
  },
);
