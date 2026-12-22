// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-call-lightning-strikes
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CALL_LIGHTNING_STRIKES
import {
  battleAreaId,
  breakBattleConcentration,
  combatantId,
  discoverBattleActs,
  resolveBattleSubject,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  type BattleFill,
  type BattleRuntimeSession,
  type BattleState,
  type ObserverSightSpatialFacts,
} from "@dnd/battle-runtime";
import { battleRuntimeSessionForTest } from "@dnd/battle-runtime/test-support";
import {
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { movementFeet } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import { settleCharacterSheetFromBattle } from "./index.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  damageRollFillWithGroups,
  levelFiveDruidWildShapeKnownFormStatBlockIds,
  monsterBattleInput,
  requireHole,
  requireHoleFromList,
  requireResolved,
  spellSlotActForProcedure,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";
import { success } from "../../character-sheet-runtime/src/prepared-spell-rest-replacement.test-support.ts";

const druidId = combatantId("druid:call-lightning");
const skeletonId = combatantId("skeleton:call-lightning");
const STORM_AREA_ID = battleAreaId("call-lightning-sdk-storm");
// 3d10 rolled as 1s: 3, so the Skeleton survives both bolts.
const BOLT_ROLL = [[1, 1, 1]] as const;

/** Where the cloud and each bolt land: in the open and in Bright Light. */
const POINT_IN_PLAIN_VIEW: ObserverSightSpatialFacts = {
  distanceFeet: movementFeet(30),
  cover: "none",
  hasSightLine: true,
  illumination: "brightLight",
};

/** A Druid 5 who prepares Call Lightning first. */
function druidSheet() {
  const spellIds = unitLibrary
    .listUnits()
    .filter((unit) => unit.kind === "spell")
    .map((unit) => unit.id);
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:druid-call-lightning",
    unitLibrary,
    progression: testProgression(unitLibrary, unitId("class_druid"), 5),
    fixtureOptionIds: (source) =>
      source.choiceKey.includes("prepared")
        ? ["call_lightning", ...spellIds].map(creationChoiceOptionId)
        : undefined,
  });
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  if (finalized.tag !== "ready") throw new Error(JSON.stringify(finalized));
  return characterSheet({
    characterIdText: "character:druid-call-lightning",
    combatantId: druidId,
    build: finalized.build,
    initiative: 20,
    druidCircleLand: { land: "temperate" },
    druidWildShapeKnownFormStatBlockIds:
      levelFiveDruidWildShapeKnownFormStatBlockIds,
  });
}

function druidBattle(sheet: ReturnType<typeof druidSheet>) {
  return battleSessionFromSheets({
    battleIdText: "battle:druid-call-lightning",
    characters: [sheet],
    monsters: [
      monsterBattleInput(
        skeletonId,
        10,
        srdStatBlock(statBlockId("stat_block_skeleton")),
      ),
    ],
  });
}

function skeletonHp(state: BattleState): number {
  return Number(state.combatants.get(skeletonId)?.hp);
}

function boltFills(
  session: BattleRuntimeSession,
  subject: Parameters<typeof resolveBattleSubject>[0]["subject"],
  leading: readonly BattleFill[],
  saveHoleSource: Parameters<typeof requireHole>[0] | null,
  initialHoles: Parameters<typeof requireHoleFromList>[0],
) {
  const saveHole =
    saveHoleSource === null
      ? requireHoleFromList(initialHoles, "savingThrowOutcome")
      : requireHole(saveHoleSource, "savingThrowOutcome");
  // The bolt's Sphere: the table reports who is in it and the caster's view
  // of its point.
  const save: BattleFill = {
    kind: "savingThrowOutcome",
    holeId: saveHole.holeId,
    value: {
      area: {
        kind: "visiblePointSphereArea",
        originAnchorId: druidId,
        affectedTargetIds: [skeletonId],
        casterSightFacts: POINT_IN_PLAIN_VIEW,
      },
      outcomes: [{ targetId: skeletonId, succeeded: false, withoutRoll: true }],
    },
  };
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({
      state: session.state,
      subject,
      fills: [...leading, save, ...fills],
    });
  const damageHole = requireHole(resolve([]), "rolledDice");
  return { damageHole, resolve };
}

/** Casts Call Lightning at the Skeleton, which fails its save. */
function castCallLightning(session: BattleRuntimeSession): BattleState {
  const act = spellSlotActForProcedure(
    session,
    "call_lightning",
    3,
    "repeatableAreaSaveDamage",
  );
  const areaFill: BattleFill = {
    kind: "spellAreaChoice",
    holeId: requireHoleFromList(act.initialHoles, "spellAreaChoice").holeId,
    value: {
      kind: "unanchoredPointOriginCylinderArea",
      areaId: STORM_AREA_ID,
      casterSightFacts: POINT_IN_PLAIN_VIEW,
    },
  };
  const { damageHole, resolve } = boltFills(
    session,
    act.subject,
    [areaFill],
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [areaFill],
    }),
    act.initialHoles,
  );
  // A Druid has no spell damage roll modifier to offer.
  expect("spellDamageRollAbilityModifiers" in damageHole).toBe(false);
  return requireResolved(
    resolve([damageRollFillWithGroups(damageHole, BOLT_ROLL)]),
  ).state;
}

function endTurn(session: BattleRuntimeSession): BattleRuntimeSession {
  const act = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" && subject.command === "endTurn",
  );
  if (act === undefined) throw new Error("Expected to end the turn.");
  return battleRuntimeSessionForTest({
    context: session.context,
    state: requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [],
      }),
    ).state,
  });
}

/** A later bolt with the granted Magic action. */
function callBolt(session: BattleRuntimeSession): BattleState {
  const act = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "grantedAreaSaveDamageAction" &&
      subject.actorId === druidId,
  );
  if (act === undefined) throw new Error("Expected the bolt action.");
  const { damageHole, resolve } = boltFills(
    session,
    act.subject,
    [],
    null,
    act.initialHoles,
  );
  return requireResolved(
    resolve([damageRollFillWithGroups(damageHole, BOLT_ROLL)]),
  ).state;
}

describe("Druid Call Lightning through Character Creation and battle", () => {
  test("calls a bolt at casting and another on a later turn after a save and restore, spending one slot", () => {
    const sheet = druidSheet();
    const session = druidBattle(sheet);
    const cast = castCallLightning(session);
    expect(skeletonHp(cast)).toBe(skeletonHp(session.state) - 3);
    // The Druid's turn ends, then the Skeleton's.
    const next = endTurn(
      endTurn(
        battleRuntimeSessionForTest({ context: session.context, state: cast }),
      ),
    );
    const restored = Result.getOrThrow(
      restoreBattleRuntimeContinuation(
        Result.getOrThrow(retainBattleRuntimeContinuation(next, null)),
      ),
    ).session;
    const struck = callBolt(restored);
    expect(skeletonHp(struck)).toBe(skeletonHp(cast) - 3);
    // Concentration ends, and with it the storm's granted bolt.
    const ended = breakBattleConcentration(struck, druidId);
    expect(
      discoverBattleActs(
        battleRuntimeSessionForTest({
          context: restored.context,
          state: ended,
        }),
      ).some(
        ({ subject }) =>
          subject.tag === "runtimeCommand" &&
          subject.command === "grantedAreaSaveDamageAction",
      ),
    ).toBe(false);
    const settled = success(
      settleCharacterSheetFromBattle({
        battleSession: battleRuntimeSessionForTest({
          state: ended,
          context: restored.context,
        }),
        combatantId: druidId,
        sheet: sheet.sheet,
        unitLibrary,
      }),
    );
    expect(
      (settled.spellSlotExpenditures ?? []).filter(
        (expenditure) => expenditure.spellLevel === 3,
      ),
    ).toEqual([expect.objectContaining({ spellLevel: 3, expended: 1 })]);
  });
});
