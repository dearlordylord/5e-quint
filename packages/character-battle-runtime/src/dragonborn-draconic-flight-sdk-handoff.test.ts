// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPECIES-DRAGONBORN-FLIGHT species_dragonborn_draconic_flight
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.ongoing-feature-fly-speed-grant
import { battleCreatureStateWithKnockOutPreservedConditions } from "../../battle-runtime/src/battle-reducer/creature-hit-point-state.ts";
import { normalizeEarlyEndedOngoingFeatures } from "../../battle-runtime/src/battle-reducer/creature-state-execution.ts";
import { withEndedOngoingFeatureFlightFallCleanup } from "../../battle-runtime/src/battle-reducer/ended-ongoing-feature-flight-fall-cleanup.ts";
import { effectiveMovementSpeed } from "../../battle-runtime/src/battle-reducer/movement-speed-facts.ts";
import { needsHolesResult } from "../../battle-runtime/src/battle-reducer/needs-holes-result.ts";
import { DURABLE_CONTINUATION_CHECKPOINT_BOUNDARY } from "../../battle-runtime/src/battle-state-execution.ts";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import {
  combatantId,
  discoverBattleActs,
  resolveBattleSubject,
  resolveFlySpeedGrantEndFallCleanup,
  type BattleResolutionResult,
  type BattleState,
} from "@dnd/battle-runtime";
import { battleRuntimeSessionForTest } from "@dnd/battle-runtime/test-support";
import {
  classUnitId,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import { completeSupportedProgressionDraft } from "@dnd/character-creation-runtime/test-support";
import { describe, expect, test } from "vitest";
import {
  assumeFirstKnownWildShapeForm,
  battleSessionFromSheets,
  characterSheet,
  levelFiveDruidWildShapeKnownFormStatBlockIds,
  monsterBattleInput,
  requireCombatant,
  requireResolved,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const dragonbornId = combatantId("combatant:dragonborn-flier");

/** A real-catalog Dragonborn Fighter of `level`. */
function dragonbornSession(
  level: number,
  classUnit: "class_fighter" | "class_druid" = "class_fighter",
) {
  const draft = completeSupportedProgressionDraft({
    draftId: `draft:dragonborn-flight-${level}`,
    unitLibrary,
    speciesUnitId: unitId("species_dragonborn"),
    progression: {
      startingClass: classUnitId(unitId(classUnit)),
      advancements: Array.from({ length: level - 1 }, () => ({
        classUnitId: classUnitId(unitId(classUnit)),
        hitPointRule: { tag: "fixedHigherLevelGain" as const },
      })),
    },
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready")
    throw new Error(`Dragonborn creation: ${result.tag}`);
  return battleSessionFromSheets({
    battleIdText: `battle:dragonborn-flight-${level}`,
    characters: [
      characterSheet({
        characterIdText: `character:dragonborn-flight-${level}`,
        combatantId: dragonbornId,
        build: result.build,
        initiative: 20,
        ...(classUnit === "class_druid"
          ? {
              druidWildShapeKnownFormStatBlockIds:
                levelFiveDruidWildShapeKnownFormStatBlockIds,
              druidCircleLand: { land: "temperate" },
            }
          : {}),
      }),
    ],
    monsters: [
      monsterBattleInput(
        combatantId("opponent"),
        10,
        srdStatBlock(statBlockId("stat_block_skeleton")),
      ),
    ],
  });
}

type DragonbornSession = ReturnType<typeof dragonbornSession>;

function draconicFlightRef(session: DragonbornSession) {
  return session.context.characters
    .get(dragonbornId)
    ?.unitProcedureOwnership.find(
      (entry) => entry.unitId === "species_dragonborn_draconic_flight",
    )?.procedureRef;
}

function draconicFlightAct(session: DragonbornSession) {
  const ref = draconicFlightRef(session);
  return discoverBattleActs(session).find(
    (candidate) =>
      candidate.subject.tag === "unitFeature" &&
      candidate.subject.procedureRef === ref,
  );
}

function flySpeed(state: BattleState) {
  return Number(
    effectiveMovementSpeed(state, requireCombatant(state, dragonbornId), "fly"),
  );
}

/** The Dragonborn after taking flight with its Bonus Action. */
function flyingDragonborn(session = dragonbornSession(5)) {
  const act = draconicFlightAct(session);
  if (act === undefined) throw new Error("Missing Draconic Flight act");
  const flown = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [],
    }),
  );
  return {
    session: battleRuntimeSessionForTest({
      context: session.context,
      state: flown.state,
    }),
    flown,
  };
}

function incapacitatedDragonborn(state: BattleState): BattleState {
  const dragonborn = requireCombatant(state, dragonbornId);
  return {
    ...state,
    combatants: new Map(state.combatants).set(
      dragonbornId,
      battleCreatureStateWithKnockOutPreservedConditions(
        dragonborn,
        applyCondition(dragonborn.standaloneConditions, "incapacitated"),
      ),
    ),
  };
}

function requireState(result: BattleResolutionResult): BattleState {
  if (result.tag === "invalid") throw new Error(result.message);
  return result.state;
}

function pendingFlightCleanup(state: BattleState) {
  return state.interruptStack.filter(
    (frame) => frame.kind === "grantedFlightEndFallCleanup",
  );
}

function endOngoingFeatureAct(session: DragonbornSession) {
  return discoverBattleActs(session).find(
    (candidate) =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command === "endOngoingFeature",
  );
}

describe("Dragonborn Draconic Flight real-catalog SDK handoff", () => {
  test("a level 1 Dragonborn has no Draconic Flight", () => {
    const session = dragonbornSession(1);
    expect(draconicFlightRef(session)).toBeUndefined();
    expect(flySpeed(session.state)).toBe(0);
  });

  test("at level 5 a Bonus Action gives a Fly Speed equal to Speed", () => {
    const session = dragonbornSession(5);
    const act = draconicFlightAct(session);
    if (act === undefined) throw new Error("Missing Draconic Flight act");
    expect(flySpeed(session.state)).toBe(0);
    const flown = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [],
      }),
    );
    expect(flySpeed(flown.state)).toBe(30);
    expect(flown.state.currentTurnResources.currentHasBonusAction).toBe(false);
    expect(
      requireCombatant(flown.state, dragonbornId)
        .activeOngoingFeatureOccurrences.size,
    ).toBe(1);
  });

  test("its one use is spent until a Long Rest", () => {
    const { session } = flyingDragonborn();
    const again = draconicFlightAct(session);
    expect(again).toBeUndefined();
  });

  test("dismissing the wings takes no action and asks whether the Dragonborn falls", () => {
    const { session } = flyingDragonborn();
    const dismiss = endOngoingFeatureAct(session);
    if (dismiss === undefined) throw new Error("Missing dismissal act");
    const ended = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: dismiss.subject,
        fills: [],
      }),
    );
    expect(flySpeed(ended.state)).toBe(0);
    expect(ended.state.currentTurnResources).toEqual(
      session.state.currentTurnResources,
    );
    expect(pendingFlightCleanup(ended.state)).toEqual([
      {
        kind: "grantedFlightEndFallCleanup",
        targetId: dragonbornId,
        endedGrant: {
          kind: "ongoingFeature",
          sourceKey: draconicFlightRef(session),
        },
      },
    ]);
    const landed = resolveFlySpeedGrantEndFallCleanup({
      state: ended.state,
      targetId: dragonbornId,
      witness: { kind: "notAloft" },
    });
    expect(landed.tag).toBe("notAloft");
    expect(pendingFlightCleanup(landed.state)).toEqual([]);
    expect(
      endOngoingFeatureAct(
        battleRuntimeSessionForTest({
          context: session.context,
          state: landed.state,
        }),
      ),
    ).toBeUndefined();
  });

  test("entering Wild Shape ends Draconic Flight and asks whether the creature falls", () => {
    const { session } = flyingDragonborn(dragonbornSession(5, "class_druid"));
    const form = assumeFirstKnownWildShapeForm(
      battleRuntimeSessionForTest({
        context: session.context,
        state: {
          ...session.state,
          currentTurnResources: {
            ...session.state.currentTurnResources,
            currentHasBonusAction: true,
          },
        },
      }),
    );

    expect(
      requireCombatant(form.state, dragonbornId).activeOngoingFeatureOccurrences
        .size,
    ).toBe(0);
    expect(pendingFlightCleanup(form.state)).toEqual([
      {
        kind: "grantedFlightEndFallCleanup",
        targetId: dragonbornId,
        endedGrant: {
          kind: "ongoingFeature",
          sourceKey: draconicFlightRef(session),
        },
      },
    ]);
  });

  test("the Incapacitated condition ends the wings and asks whether the Dragonborn falls", () => {
    const { session } = flyingDragonborn();
    const incapacitated = incapacitatedDragonborn(session.state);
    const endTurn = requireResolved(
      resolveBattleSubject({
        state: incapacitated,
        subject: {
          tag: "runtimeCommand",
          command: "endTurn",
          actorId: dragonbornId,
        },
        fills: [],
      }),
    );
    expect(flySpeed(endTurn.state)).toBe(0);
    expect(pendingFlightCleanup(endTurn.state)).toMatchObject([
      { targetId: dragonbornId, endedGrant: { kind: "ongoingFeature" } },
    ]);
  });

  test("an Incapacitated Dragonborn has no Fly Speed before the wings are cleared away", () => {
    const { session } = flyingDragonborn();
    expect(flySpeed(incapacitatedDragonborn(session.state))).toBe(0);
  });

  test("wings ended by a resolution that stops at a checkpoint still ask whether the Dragonborn falls", () => {
    const { session } = flyingDragonborn();
    const incapacitated = incapacitatedDragonborn(session.state);
    const wingsGone = normalizeEarlyEndedOngoingFeatures(incapacitated);
    const hole = {
      kind: "unitFeatureDecision" as const,
      holeId: holeId("test:checkpoint-question"),
      holeInstanceKey: holeInstanceKey("test:checkpoint-question"),
      label: "A question asked at a checkpoint",
      choices: ["use", "decline"] as const,
    };
    const subject = {
      tag: "runtimeCommand" as const,
      command: "endTurn" as const,
      actorId: dragonbornId,
    };
    const atCheckpoint = withEndedOngoingFeatureFlightFallCleanup(
      incapacitated,
      needsHolesResult(
        wingsGone,
        subject,
        [hole],
        DURABLE_CONTINUATION_CHECKPOINT_BOUNDARY,
      ),
    );
    expect(pendingFlightCleanup(requireState(atCheckpoint))).toEqual([
      {
        kind: "grantedFlightEndFallCleanup",
        targetId: dragonbornId,
        endedGrant: {
          kind: "ongoingFeature",
          sourceKey: draconicFlightRef(session),
        },
      },
    ]);
    const pureQuestion = withEndedOngoingFeatureFlightFallCleanup(
      incapacitated,
      needsHolesResult(wingsGone, subject, [hole]),
    );
    expect(pendingFlightCleanup(requireState(pureQuestion))).toEqual([]);
  });
});
