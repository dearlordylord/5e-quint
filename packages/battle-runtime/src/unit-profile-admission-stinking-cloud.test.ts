// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L3-STINKING-CLOUD stinking_cloud
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-turn-start-poison-area
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.TURN_START_POISON_AREA
import {
  canSpendAction,
  canSpendBonusAction,
} from "@dnd/shared-algebras/action-economy-algebra";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import type { SpellRecord } from "@dnd/surface/surface/types";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { OwnedItemInstanceIdSchema } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import { combatantConditions } from "./battle-reducer/combatant-conditions.ts";
import { breakBattleConcentration } from "./battle-reducer/damage-apply.ts";
import {
  battleResolutionHolesForTest,
  characterBattleFeatureInitForTest,
  statBlockCatalog,
  testMovementPath,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import { battleAreaId } from "./identity.ts";
import type {
  BattleActiveEffect,
  BattleResolutionResult,
  BattleRuntimeSession,
  BattleState,
  BattleSubject,
} from "./index.ts";
import {
  battleObscurementZones,
  battleUnitRefWithSupportProfiles,
  decodeSpellRecordForTest,
  discoverBattleActCandidates,
  elapsedTimeTicks,
  endTurn,
  inspectRegisteredSpellMechanicsForTest,
  movementFeet,
  movementFill,
  requireCombatant,
  requireHole,
  requireResultHole,
  resolveBattleSubject,
  singleTargetSavingThrowOutcomeFill,
  spellAct,
  spellBattle,
  spellCasterId,
  spellHoleInvocation,
  spellRecord,
  spellTargetId,
} from "./unit-profile-admission.test-support.ts";

const stinkingCloudUnitId = "stinking_cloud";
const cloudAreaId = battleAreaId("stinking-cloud-area");

function battle(
  input: Omit<Parameters<typeof spellBattle>[0], "preparedSpells"> = {},
) {
  return spellBattle({
    preparedSpells: [spellRecord(stinkingCloudUnitId)],
    spellSlots: [{ spellLevel: 3, count: 1 }],
    ...input,
  });
}

function resolved(result: BattleResolutionResult) {
  if (result.tag !== "resolved") {
    throw new Error(
      result.tag === "invalid"
        ? result.message
        : `Expected resolution, got ${JSON.stringify(battleResolutionHolesForTest(result))}.`,
    );
  }
  return result;
}

function cloudCast(
  session: BattleRuntimeSession,
  areaKind:
    | "anchoredPointOriginSphereArea"
    | "anchoredPointOriginCylinderArea" = "anchoredPointOriginSphereArea",
) {
  const act = spellAct({
    session,
    spellId: stinkingCloudUnitId,
    slotLevel: 3,
  });
  const area = requireHole(act.initialHoles, "spellAreaChoice");
  return resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [
      {
        kind: "spellAreaChoice",
        holeId: area.holeId,
        value: {
          kind: areaKind,
          areaId: cloudAreaId,
          originAnchor: { kind: "tableSelectedPoint" },
        },
      },
    ],
  });
}

/** The cloud is up and the target's turn has just begun. */
function targetTurnInCloud(session: BattleRuntimeSession = battle()) {
  const cast = resolved(cloudCast(session)).state;
  return resolved(endTurn({ state: cast, actorId: spellCasterId })).state;
}

function cloudEffect(state: BattleState) {
  const effect = requireCombatant(state, spellCasterId).activeEffects.find(
    (
      candidate,
    ): candidate is Extract<
      BattleActiveEffect,
      { readonly kind: "persistentAreaSaveComposite" }
    > => candidate.kind === "persistentAreaSaveComposite",
  );
  if (effect === undefined) throw new Error("Expected an active cloud.");
  return effect;
}

function cloudSave(
  state: BattleState,
  trigger: "turnStartInArea" | "firstEntryOnTurn" = "turnStartInArea",
): BattleSubject {
  return {
    tag: "runtimeCommand",
    actorId: spellTargetId,
    command: "persistentAreaSaveCompositeSave",
    areaMembershipTrigger: {
      kind: trigger,
      areaId: cloudAreaId,
      effectRef: cloudEffect(state).effectRef,
    },
  };
}

function saveHole(state: BattleState) {
  return requireResultHole(
    resolveBattleSubject({ state, subject: cloudSave(state), fills: [] }),
    "savingThrowOutcome",
  );
}

function afterSave(state: BattleState, succeeded: boolean): BattleState {
  return resolved(
    resolveBattleSubject({
      state,
      subject: cloudSave(state),
      fills: [
        singleTargetSavingThrowOutcomeFill(
          saveHole(state),
          spellTargetId,
          succeeded,
        ),
      ],
    }),
  ).state;
}

function isPoisoned(state: BattleState): boolean {
  return hasCondition(
    combatantConditions(state, requireCombatant(state, spellTargetId)),
    "poisoned",
  );
}

/** What the creature whose turn it is can still pay for. */
function turnPayments({ currentTurnResources }: BattleState) {
  return {
    action: canSpendAction(currentTurnResources, "dash"),
    bonusAction: canSpendBonusAction(currentTurnResources),
  };
}

const BOTH = { action: true, bonusAction: true };
const NEITHER = { action: false, bonusAction: false };

function offeredActionTags(state: BattleState): ReadonlySet<string> {
  return new Set(
    discoverBattleActCandidates(state).map(({ subject }) => subject.tag),
  );
}

function dash(state: BattleState) {
  return resolveBattleSubject({
    state,
    subject: {
      tag: "action",
      actorId: spellTargetId,
      action: "dash",
      speedKind: "walk",
    },
    fills: [],
  });
}

function dispersal(state: BattleState) {
  return discoverBattleActCandidates(state).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "endPersistentAreaTraitForEnvironment" &&
      subject.areaId === cloudAreaId,
  );
}

type OngoingMechanics = Extract<
  SpellRecord["mechanics"],
  { readonly family: "ongoing_effect" }
>;

// The decoder checks the changed record.
type MechanicsChange = (mechanics: OngoingMechanics) => object;

function admissionOf(change: MechanicsChange) {
  const base = spellRecord(stinkingCloudUnitId);
  if (base.mechanics.family !== "ongoing_effect") {
    throw new Error("Expected Stinking Cloud ongoing effect mechanics.");
  }
  return inspectRegisteredSpellMechanicsForTest(
    decodeSpellRecordForTest({
      ...base,
      id: "synthetic_turn_start_poison_area",
      mechanics: { ...base.mechanics, ...change(base.mechanics) },
    }),
  ).tag;
}

describe("Stinking Cloud cast", () => {
  test("asks for a 20-foot Sphere within 90 feet", () => {
    const session = battle();
    const act = spellAct({
      session,
      spellId: stinkingCloudUnitId,
      slotLevel: 3,
    });
    expect(requireHole(act.initialHoles, "spellAreaChoice").area).toStrictEqual(
      {
        kind: "pointOriginSphere",
        radiusFeet: movementFeet(20),
      },
    );
    expect(spellHoleInvocation(session, act.initialHoles)).toMatchObject({
      procedure: "persistentAreaSaveComposite",
      hazard: {
        kind: "poisonedWithoutActions",
        environmentalEnd: "strongWind",
      },
      ability: "con",
      rangeFeet: movementFeet(90),
      durationTicks: elapsedTimeTicks(10),
    });
  });

  test("puts up a Heavily Obscured cloud on the caster's Concentration", () => {
    const cast = resolved(cloudCast(battle())).state;
    expect(requireCombatant(cast, spellCasterId).concentration).toMatchObject({
      effectKind: "spellEffect",
    });
    expect(battleObscurementZones(cast)).toEqual([
      expect.objectContaining({
        sourceCombatantId: spellCasterId,
        obscurement: "heavilyObscured",
        area: {
          kind: "pointOriginSphere",
          areaId: cloudAreaId,
          radiusFeet: movementFeet(20),
        },
      }),
    ]);
  });

  test("takes no Cylinder", () => {
    expect(
      cloudCast(battle(), "anchoredPointOriginCylinderArea"),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });
});

describe("Stinking Cloud start-of-turn save", () => {
  test("is a Constitution save against the caster's spell save DC", () => {
    const state = targetTurnInCloud();
    expect(saveHole(state)).toMatchObject({
      label: "Start-turn CON save",
      ability: "con",
      targetRollModes: [],
    });
  });

  test("failing it leaves the creature its movement but no action or Bonus Action", () => {
    const before = targetTurnInCloud();
    expect(turnPayments(before)).toEqual(BOTH);
    expect(offeredActionTags(before)).toContain("action");
    expect(dash(before).tag).toBe("resolved");

    const failed = afterSave(before, false);
    expect(isPoisoned(failed)).toBe(true);
    expect(turnPayments(failed)).toEqual(NEITHER);
    expect(offeredActionTags(failed)).not.toContain("action");
    expect(dash(failed)).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
    });

    const move: BattleSubject = {
      tag: "runtimeCommand",
      actorId: spellTargetId,
      command: "move",
    };
    const moved = resolved(
      resolveBattleSubject({
        state: failed,
        subject: move,
        fills: [
          movementFill(
            requireResultHole(
              resolveBattleSubject({ state: failed, subject: move, fills: [] }),
              "movement",
            ),
            { distanceFeet: 30, provokedOpportunityAttacks: [] },
          ),
        ],
      }),
    ).state;
    expect(requireCombatant(moved, spellTargetId).movementSpentFeet).toBe(
      movementFeet(30),
    );
    expect(turnPayments(moved)).toEqual(NEITHER);
  });

  test("a failed save lasts until the end of that turn", () => {
    const failed = afterSave(targetTurnInCloud(), false);
    const casterTurn = resolved(
      endTurn({ state: failed, actorId: spellTargetId }),
    ).state;
    expect(isPoisoned(casterTurn)).toBe(false);
    expect(turnPayments(casterTurn)).toEqual(BOTH);

    const nextTargetTurn = resolved(
      endTurn({ state: casterTurn, actorId: spellCasterId }),
    ).state;
    expect(turnPayments(nextTargetTurn)).toEqual(BOTH);
    expect(isPoisoned(afterSave(nextTargetTurn, false))).toBe(true);
  });

  test("a successful save changes nothing and isn't asked for again that turn", () => {
    const saved = afterSave(targetTurnInCloud(), true);
    expect(isPoisoned(saved)).toBe(false);
    expect(turnPayments(saved)).toEqual(BOTH);
    expect(
      resolveBattleSubject({
        state: saved,
        subject: cloudSave(saved),
        fills: [],
      }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
  });

  test("entering the cloud asks for no save", () => {
    const state = targetTurnInCloud();
    expect(
      resolveBattleSubject({
        state,
        subject: cloudSave(state, "firstEntryOnTurn"),
        fills: [],
      }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
  });

  test("the cloud isn't Difficult Terrain", () => {
    const state = targetTurnInCloud();
    const move: BattleSubject = {
      tag: "runtimeCommand",
      actorId: spellTargetId,
      command: "move",
    };
    const movement = requireResultHole(
      resolveBattleSubject({ state, subject: move, fills: [] }),
      "movement",
    );
    const { effectRef, sourceProcedureRef } = cloudEffect(state);
    expect(
      resolveBattleSubject({
        state,
        subject: move,
        fills: [
          movementFill(movement, {
            path: testMovementPath({
              distanceFeet: 5,
              difficultTerrain: "areaDifficultTerrain",
            }),
            provokedOpportunityAttacks: [],
            areaDifficultTerrain: {
              kind: "areaDifficultTerrain",
              sources: [
                {
                  kind: "persistentAreaSaveComposite",
                  effectRef,
                  sourceCombatantId: spellCasterId,
                  sourceProcedureRef,
                  areaId: cloudAreaId,
                },
              ],
            },
          }),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Area Difficult Terrain movement fact does not match an active Difficult Terrain area.",
    });
  });

  test("a creature immune to the Poisoned condition keeps its actions", () => {
    const failed = afterSave(
      targetTurnInCloud(
        battle({
          targetStatBlock: assertStatBlockForTest(
            statBlockCatalog,
            statBlockId("stat_block_skeleton"),
          ),
        }),
      ),
      false,
    );
    expect(isPoisoned(failed)).toBe(false);
    expect(turnPayments(failed)).toEqual(BOTH);
  });

  test("Magic Resistance applies to the cloud's later saving throw", () => {
    const state = targetTurnInCloud(
      battle({
        targetStatBlock: assertStatBlockForTest(
          statBlockCatalog,
          statBlockId("stat_block_satyr"),
        ),
      }),
    );
    expect(saveHole(state).targetRollModes).toContainEqual(
      expect.objectContaining({
        targetId: spellTargetId,
        rollMode: "advantage",
      }),
    );
  });

  test("worn Poisoned immunity prevents the condition and action bar after a failed save", () => {
    const state = targetTurnInCloud(
      battle({
        targetSelectedLoadout: {
          wornItems: [
            {
              instanceId: OwnedItemInstanceIdSchema.make("cloud-periapt"),
              unitId: unitId("magic_item_periapt_of_proof_against_poison"),
              benefits: [{ kind: "conditionImmunity", condition: "poisoned" }],
            },
          ],
        },
      }),
    );
    const failed = afterSave(state, false);
    expect(isPoisoned(failed)).toBe(false);
    expect(turnPayments(failed)).toEqual(BOTH);
  });

  test("a trait against the Poisoned condition gives its Advantage", () => {
    const unit = unitLibrary.requireUnit("dwarf_dwarven_resilience");
    const state = targetTurnInCloud(
      battle({
        targetUnitFeatures: [characterBattleFeatureInitForTest(unit)],
        targetUnitRefs: [
          Result.getOrThrow(
            battleUnitRefWithSupportProfiles({
              unitRef: { unitId: unit.id },
              unit,
            }),
          ),
        ],
      }),
    );
    expect(saveHole(state).targetRollModes).toEqual([
      expect.objectContaining({
        targetId: spellTargetId,
        rollMode: "advantage",
      }),
    ]);
  });

  test("the unspent action comes back once the condition is gone", () => {
    const failed = afterSave(targetTurnInCloud(), false);
    const target = requireCombatant(failed, spellTargetId);
    const cured: BattleState = {
      ...failed,
      combatants: new Map(failed.combatants).set(spellTargetId, {
        ...target,
        activeEffects: target.activeEffects.filter(
          ({ kind }) => kind !== "condition",
        ),
      }),
    };
    const move: BattleSubject = {
      tag: "runtimeCommand",
      actorId: spellTargetId,
      command: "move",
    };
    const moved = resolved(
      resolveBattleSubject({
        state: cured,
        subject: move,
        fills: [
          movementFill(
            requireResultHole(
              resolveBattleSubject({ state: cured, subject: move, fills: [] }),
              "movement",
            ),
            { distanceFeet: 5, provokedOpportunityAttacks: [] },
          ),
        ],
      }),
    ).state;
    expect(turnPayments(moved)).toEqual(BOTH);
  });
});

describe("Stinking Cloud end", () => {
  test("a strong wind disperses it and ends the Concentration", () => {
    const state = targetTurnInCloud();
    const act = dispersal(state);
    if (act === undefined) throw new Error("Expected the dispersal act.");
    const dispersed = resolved(
      resolveBattleSubject({ state, subject: act.subject, fills: [] }),
    ).state;
    expect(requireCombatant(dispersed, spellCasterId)).toMatchObject({
      activeEffects: [],
      concentration: null,
    });
    expect(battleObscurementZones(dispersed)).toEqual([]);
  });

  test("the turn's Poisoned condition stays when the Concentration ends", () => {
    const ended = breakBattleConcentration(
      afterSave(targetTurnInCloud(), false),
      spellCasterId,
    );
    expect(battleObscurementZones(ended)).toEqual([]);
    expect(isPoisoned(ended)).toBe(true);
    expect(
      isPoisoned(
        resolved(endTurn({ state: ended, actorId: spellTargetId })).state,
      ),
    ).toBe(false);
  });
});

describe("turn-start poison area admission", () => {
  test("admits the shape whatever its record is called", () => {
    expect(admissionOf(() => ({}))).toBe("admitted");
  });

  test.each<[string, MechanicsChange]>([
    ["another level", () => ({ level: 4 })],
    ["another range", () => ({ range: { kind: "point", feet: 60 } })],
    [
      "no end by strong wind",
      () => ({
        duration: {
          kind: "concentration",
          upTo: { unit: "minute", amount: 1 },
        },
      }),
    ],
    [
      "a longer duration",
      ({ duration }) => ({
        duration:
          duration.kind === "concentration"
            ? { ...duration, upTo: { unit: "minute", amount: 10 } }
            : duration,
      }),
    ],
    [
      "no obscurement",
      ({ operations }) => ({
        operations: operations.filter(
          ({ trigger }) => trigger.kind !== "passive",
        ),
      }),
    ],
    [
      "a save on entry",
      ({ operations }) => ({
        operations: operations.map((operation) =>
          operation.trigger.kind === "passive"
            ? operation
            : { ...operation, trigger: { kind: "on_creature_enters_area" } },
        ),
      }),
    ],
    [
      "a second operation of the same kind",
      ({ operations }) => ({ operations: [...operations, ...operations] }),
    ],
    [
      "an action bar without the Bonus Action",
      ({ operations }) => ({
        operations: operations.map((operation) =>
          operation.effect.kind === "save_gate" &&
          operation.effect.onFail.kind === "composite"
            ? {
                ...operation,
                effect: {
                  ...operation.effect,
                  onFail: {
                    ...operation.effect.onFail,
                    effects: operation.effect.onFail.effects.map((effect) =>
                      effect.kind === "restrict_action_usage"
                        ? { ...effect, actions: ["action"] }
                        : effect,
                    ),
                  },
                },
              }
            : operation,
        ),
      }),
    ],
  ])("rejects %s", (_name, change) => {
    expect(admissionOf(change)).toBe("rejected");
  });
});
