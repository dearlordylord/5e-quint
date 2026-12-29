// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH695-SPIRIT-GUARDIANS spirit_guardians
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-spirit-guardians-moving-emanation
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.MOVING_EMANATION_SAVE_DAMAGE
//
// RAW: .references/srd-5.2.1/spells.md, "Spirit Guardians": "When you cast
// this spell, you can designate creatures to be unaffected by it. Any other
// creature's Speed is halved in the Emanation, and whenever the Emanation
// enters a creature's space and whenever a creature enters the Emanation or
// ends its turn there, the creature must make a Wisdom saving throw. On a
// failed save, the creature takes 3d8 Radiant damage (if you are good or
// neutral) or 3d8 Necrotic damage (if you are evil). On a successful save,
// the creature takes half as much damage. A creature makes this save only
// once per turn."
import { PositiveInteger } from "@dnd/shared/types";
import { openedPlay, turnEnded } from "./battle-play.test-support.ts";
import {
  feetSpent,
  thicketId,
  walks,
} from "./movement-cost-area.test-support.ts";
import { describe, expect, test } from "vitest";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type { SpellRecord } from "@dnd/surface/surface/types";
import spiritGuardiansInput from "../../surface/content/spirit_guardians.json";
import type {
  BattleActiveEffect,
  BattleMovementPathDifficultTerrain,
  BattleOriginAttachedPersistentAreaSaveDamageTrigger,
  BattleState,
} from "./battle-state-execution.ts";
import type { BattleAreaId, CombatantId } from "./identity.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  AGAINST_NONMAGICAL_EFFECT,
  savingThrowContributions,
} from "./battle-reducer/saving-throw-modifier-collector.ts";
import { withUnhinderedMovement } from "./freedom-of-movement.test-support.ts";
import {
  supportedBattleUnitRef,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { battleAreaId, combatantId } from "./identity.ts";
import { snapshotBattle } from "./battle-reducer/battle-snapshot.ts";
import { battleMovementBudgetForActor } from "./battle-reducer/movement-speed.ts";
import {
  battleMovementPathCostFeet,
  priceBattleMovementPath,
} from "./battle-reducer/movement-path.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { characterRetainedSpellProcedureExecution } from "./character-execution-queries.ts";
import { glyphStoredSpellRelease } from "./procedure-execution/glyph-stored-spell.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  damageTypeChoiceFill,
  singleTargetSavingThrowOutcomeFill,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  breakBattleConcentration,
  endTurn,
  movementFeet,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

const spiritGuardiansUnitId = "spirit_guardians";
const spiritGuardiansAreaId = battleAreaId("unit-profile-spirit-guardians");
const allyId = combatantId("unit-profile-spirit-guardians-ally");
const secondSpiritGuardiansAreaId = battleAreaId(
  "unit-profile-spirit-guardians-second",
);

type SpiritGuardiansEffect = Extract<
  BattleActiveEffect,
  {
    readonly kind: "persistentAreaSaveDamage";
    readonly lifecycle: "originAttached";
  }
>;

function spiritGuardiansSpellRecord(): SpellRecord {
  const unit = decodeUnitRecordSync(spiritGuardiansInput);
  expect(unit.kind).toBe("spell");
  return unit as SpellRecord;
}

function spiritGuardiansBattle() {
  return spellBattle({
    preparedSpells: [spiritGuardiansSpellRecord()],
    spellSlots: [
      { spellLevel: 3, count: 2 },
      { spellLevel: 4, count: 1 },
    ],
    targetHp: 40,
    targetMaxHp: 40,
    extraTargetIds: [allyId],
  });
}

function castSpiritGuardians(input?: {
  readonly session?: BattleRuntimeSession;
  readonly casterId?: CombatantId;
  readonly areaId?: BattleAreaId;
  readonly state?: BattleState;
  readonly slotLevel?: 3 | 4;
  readonly unaffectedCreatureIds?: readonly CombatantId[];
  readonly onTargetTurn?: boolean;
}) {
  const session = input?.session ?? spiritGuardiansBattle();
  const state = input?.state ?? session.state;
  const areaId = input?.areaId ?? spiritGuardiansAreaId;
  const act = spellAct({
    session: battleRuntimeSessionForTest({ ...session, state }),
    spellId: spiritGuardiansUnitId,
    slotLevel: input?.slotLevel ?? 3,
  });
  const area = requireHole(act.initialHoles, "spellAreaChoice");
  const pending = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [
      {
        kind: "spellAreaChoice",
        holeId: area.holeId,
        value: {
          kind: "casterDesignatedSelfEmanationArea",
          areaId,
          unaffectedCreatureIds: input?.unaffectedCreatureIds ?? [allyId],
        },
      },
    ],
  });
  const damageType = requireResultHole(pending, "damageTypeChoice");
  const cast = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [
      {
        kind: "spellAreaChoice",
        holeId: area.holeId,
        value: {
          kind: "casterDesignatedSelfEmanationArea",
          areaId,
          unaffectedCreatureIds: input?.unaffectedCreatureIds ?? [allyId],
        },
      },
      damageTypeChoiceFill(damageType, "radiant"),
    ],
  });
  if (cast.tag !== "resolved") {
    throw new Error(
      `Expected Spirit Guardians to resolve: ${JSON.stringify(cast)}`,
    );
  }
  return {
    session,
    act,
    area,
    state: input?.onTargetTurn === true ? endedTurn(cast.state) : cast.state,
  };
}

function endedTurn(state: BattleState): BattleState {
  const result = endTurn({ state, actorId: currentActorId(state) });
  if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
  return result.state;
}

// The caster's next turn, after every other creature's.
function casterNextTurn(state: BattleState): BattleState {
  let next = endedTurn(state);
  while (currentActorId(next) !== spellCasterId) next = endedTurn(next);
  return next;
}

function spiritGuardiansEffect(state: BattleState): SpiritGuardiansEffect {
  const effect = requireCombatant(state, spellCasterId).activeEffects.find(
    (candidate): candidate is SpiritGuardiansEffect =>
      candidate.kind === "persistentAreaSaveDamage" &&
      candidate.lifecycle === "originAttached",
  );
  if (effect === undefined) throw new Error("Expected Spirit Guardians.");
  return effect;
}

const MEMBERSHIP_TRIGGER_KINDS = {
  movesIntoSpace: "areaMovesIntoSpace",
  entersArea: "firstEntryOnTurn",
  endsTurnInArea: "turnEndInArea",
} as const;

function saveSubject(
  state: BattleState,
  saverId: CombatantId,
  trigger: BattleOriginAttachedPersistentAreaSaveDamageTrigger,
) {
  const effect = spiritGuardiansEffect(state);
  return {
    tag: "runtimeCommand" as const,
    actorId: saverId,
    command: "persistentAreaSaveDamageSave" as const,
    areaMembershipTrigger: {
      kind: MEMBERSHIP_TRIGGER_KINDS[trigger],
      areaId: effect.areaId,
      effectRef: effect.effectRef,
    },
  };
}

function resolveSave(input: {
  readonly state: BattleState;
  readonly saverId?: CombatantId;
  readonly trigger: BattleOriginAttachedPersistentAreaSaveDamageTrigger;
  readonly succeeded: boolean;
  readonly dice?: readonly number[];
}) {
  const saverId = input.saverId ?? spellTargetId;
  const subject = saveSubject(input.state, saverId, input.trigger);
  const needsSave = resolveBattleSubject({
    state: input.state,
    subject,
    fills: [],
  });
  const saveHole = requireResultHole(needsSave, "savingThrowOutcome");
  const saveFill = singleTargetSavingThrowOutcomeFill(
    saveHole,
    saverId,
    input.succeeded,
  );
  const needsDamage = resolveBattleSubject({
    state: input.state,
    subject,
    fills: [saveFill],
  });
  const damageHole = requireResultHole(needsDamage, "rolledDice");
  return {
    saveHole,
    damageHole,
    result: resolveBattleSubject({
      state: input.state,
      subject,
      fills: [
        saveFill,
        damageRollFillWithGroups(damageHole, [[...(input.dice ?? [6, 6, 6])]]),
      ],
    }),
  };
}

function reportMembers(
  state: BattleState,
  memberIds: readonly CombatantId[],
  originId: CombatantId = spellCasterId,
) {
  const aura = snapshotBattle(state).emanationAuras.find(
    (candidate) => candidate.originId === originId,
  );
  if (aura === undefined) throw new Error("Expected the Emanation.");
  return resolveBattleSubject({
    state,
    subject: {
      tag: "runtimeCommand",
      actorId: currentActorId(state),
      command: "reportEmanationAuraMembers",
      originId,
      auraRef: aura.auraRef,
      memberIds,
    },
    fills: [],
  });
}

function reported(
  state: BattleState,
  memberIds: readonly CombatantId[],
  originId: CombatantId = spellCasterId,
): BattleState {
  const result = reportMembers(state, memberIds, originId);
  if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
  return result.state;
}

// A battle where the third creature has Spirit Guardians prepared too, and
// the target is a Paladin with Aura of Protection.
function sharedEmanationsBattle() {
  return spellBattle({
    preparedSpells: [spiritGuardiansSpellRecord()],
    spellSlots: [{ spellLevel: 3, count: 1 }],
    targetHp: 40,
    targetMaxHp: 40,
    targetClassLevels: [{ className: "paladin", level: 6 }],
    targetUnitRefs: [
      supportedBattleUnitRef(
        unitLibrary.requireUnit("paladin_aura_of_protection"),
      ),
    ],
    extraTargetIds: [allyId],
    extraTargetSpellcasting: wizardSpellcasting({
      preparedSpells: [spiritGuardiansSpellRecord()],
      spellSlots: [{ spellLevel: 3, count: 1 }],
    }),
  });
}

// Both casters' Spirit Guardians, each leaving the other caster unaffected.
function twoCastersSpiritGuardians() {
  const session = sharedEmanationsBattle();
  const first = castSpiritGuardians({ session });
  const allyTurn = endedTurn(endedTurn(first.state));
  const second = castSpiritGuardians({
    session,
    state: allyTurn,
    areaId: secondSpiritGuardiansAreaId,
    unaffectedCreatureIds: [spellCasterId],
  });
  return { session, state: second.state };
}

function aurasBenefiting(state: BattleState, creatureId: CombatantId) {
  return savingThrowContributions(state, requireCombatant(state, creatureId), {
    ability: "wis",
    against: AGAINST_NONMAGICAL_EFFECT,
  }).flatMap((entry) =>
    entry.role === "bonus" &&
    entry.source === "emanationAura" &&
    entry.bonus.kind === "rollModifier" &&
    entry.bonus.source === "emanationAura"
      ? [entry.bonus.sourceCombatantId]
      : [],
  );
}

function targetSpeed(state: BattleState) {
  return battleMovementBudgetForActor(state, spellTargetId).speedFeet;
}

// What a walk of this many feet in a straight line costs the target.
function targetMoveCost(
  state: BattleState,
  distanceFeet: number,
  difficultTerrain: BattleMovementPathDifficultTerrain = "none",
) {
  const priced = priceBattleMovementPath(
    state,
    requireCombatant(state, spellTargetId),
    {
      speedKind: "walk",
      path: [
        {
          distanceFeet: movementFeet(distanceFeet),
          activity: "ordinary",
          difficultTerrain,
          movesCloserThroughDirectionalArea: false,
          draggedGrappledTargetIds: [],
        },
      ],
      provokedOpportunityAttacks: [],
    },
  );
  if (priced.tag !== "ok") throw new Error(priced.message);
  return battleMovementPathCostFeet(priced);
}

describe("Spirit Guardians moving Emanation", () => {
  test("is cast as a 15-foot self Emanation with designated creatures and a damage type", () => {
    const { area, state } = castSpiritGuardians();
    expect(area).toMatchObject({
      area: { kind: "selfOriginEmanation", radiusFeet: movementFeet(15) },
    });
    expect(spiritGuardiansEffect(state)).toMatchObject({
      areaId: spiritGuardiansAreaId,
      unaffectedCreatureIds: [allyId],
      damageType: "radiant",
      savedThisTurn: [],
      expiresAt: { kind: "concentration", combatantId: spellCasterId },
    });
    expect(snapshotBattle(state).emanationAuras).toEqual([
      expect.objectContaining({
        originId: spellCasterId,
        radiusFeet: movementFeet(15),
        active: true,
        memberIds: [],
      }),
    ]);
  });

  test("the caster can't designate itself or a creature twice", () => {
    const session = spiritGuardiansBattle();
    const act = spellAct({
      session,
      spellId: spiritGuardiansUnitId,
      slotLevel: 3,
    });
    const area = requireHole(act.initialHoles, "spellAreaChoice");
    const areaFill = (unaffectedCreatureIds: readonly CombatantId[]) => ({
      kind: "spellAreaChoice" as const,
      holeId: area.holeId,
      value: {
        kind: "casterDesignatedSelfEmanationArea" as const,
        areaId: spiritGuardiansAreaId,
        unaffectedCreatureIds,
      },
    });
    const damageType = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [areaFill([])],
      }),
      "damageTypeChoice",
    );
    for (const unaffectedCreatureIds of [[spellCasterId], [allyId, allyId]]) {
      expect(
        resolveBattleSubject({
          state: session.state,
          subject: act.subject,
          fills: [
            areaFill(unaffectedCreatureIds),
            damageTypeChoiceFill(damageType, "radiant"),
          ],
        }),
      ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
    }
  });

  test.each([
    { trigger: "movesIntoSpace" as const },
    { trigger: "entersArea" as const },
    { trigger: "endsTurnInArea" as const },
  ])(
    "a creature takes the damage on a failed save when $trigger, half on a success",
    ({ trigger }) => {
      const { state } = castSpiritGuardians({
        onTargetTurn: trigger === "endsTurnInArea",
      });
      const {
        saveHole,
        damageHole,
        result: failed,
      } = resolveSave({
        state,
        trigger,
        succeeded: false,
      });
      expect(saveHole).toMatchObject({
        label: expect.stringContaining("WIS save"),
        persistentAreaSaveDamage: {
          topology: "originAttached",
          trigger,
          save: { ability: "wis" },
        },
      });
      expect(damageHole).toMatchObject({
        persistentAreaSaveDamage: {
          topology: "originAttached",
          damage: { damageType: "radiant" },
        },
      });
      if (failed.tag !== "resolved") throw new Error(JSON.stringify(failed));
      expect(Number(requireCombatant(failed.state, spellTargetId).hp)).toBe(22);
      expect(spiritGuardiansEffect(failed.state).savedThisTurn).toEqual([
        spellTargetId,
      ]);
      const { result: succeeded } = resolveSave({
        state,
        trigger,
        succeeded: true,
      });
      if (succeeded.tag !== "resolved")
        throw new Error(JSON.stringify(succeeded));
      expect(Number(requireCombatant(succeeded.state, spellTargetId).hp)).toBe(
        31,
      );
    },
  );

  test("refuses caster sight facts: its save targets needn't be seen", () => {
    const { state } = castSpiritGuardians();
    expect(
      resolveBattleSubject({
        state,
        subject: {
          ...saveSubject(state, spellTargetId, "entersArea"),
          casterSightFacts: {
            distanceFeet: movementFeet(5),
            cover: "none",
            hasSightLine: true,
            illumination: "brightLight",
          },
        },
        fills: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: expect.stringContaining(
        "Caster sight facts apply only to an area whose save targets the caster must see.",
      ),
    });
  });

  test("a creature makes the save only once per turn", () => {
    const { state } = castSpiritGuardians();
    const { result } = resolveSave({
      state,
      trigger: "movesIntoSpace",
      succeeded: true,
    });
    if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
    expect(
      resolveBattleSubject({
        state: result.state,
        subject: saveSubject(result.state, spellTargetId, "entersArea"),
        fills: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: expect.stringContaining(
        "already resolved for this target this turn",
      ),
    });
    const nextTurn = endedTurn(result.state);
    expect(spiritGuardiansEffect(nextTurn).savedThisTurn).toEqual([]);
    expect(
      resolveBattleSubject({
        state: nextTurn,
        subject: saveSubject(nextTurn, spellTargetId, "entersArea"),
        fills: [],
      }),
    ).toMatchObject({ tag: "needsHoles" });
  });

  test("Glyph of Warding can't store it: the Emanation has no caster at the glyph to move with", () => {
    const { session, act } = castSpiritGuardians();
    const caster = requireCombatant(session.state, spellCasterId);
    if (caster.origin.kind !== "character") {
      throw new Error("Expected a character caster.");
    }
    const execution = characterRetainedSpellProcedureExecution(
      caster.origin.execution,
      act.subject.procedureRef,
    );
    expect(execution).toMatchObject({
      procedure: "persistentAreaSaveDamage",
      lifecycle: { kind: "originAttached" },
    });
    if (execution === undefined) throw new Error("Expected the procedure.");
    expect(glyphStoredSpellRelease(execution)).toBeNull();
  });

  test("gives no save when it appears (ASSUMPTIONS A99)", () => {
    const { state } = castSpiritGuardians({ onTargetTurn: true });
    const effect = spiritGuardiansEffect(state);
    expect(
      resolveBattleSubject({
        state,
        subject: {
          tag: "runtimeCommand",
          actorId: spellTargetId,
          command: "persistentAreaSaveDamageSave",
          areaMembershipTrigger: {
            kind: "appearsInArea",
            areaId: effect.areaId,
            effectRef: effect.effectRef,
          },
        },
        fills: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: expect.stringContaining("no save when it appears"),
    });
  });

  test("a designated creature and the caster make no save", () => {
    const { state } = castSpiritGuardians();
    for (const saverId of [allyId, spellCasterId]) {
      expect(
        resolveBattleSubject({
          state,
          subject: saveSubject(state, saverId, "entersArea"),
          fills: [],
        }),
      ).toMatchObject({
        tag: "invalid",
        message: expect.stringContaining("leaves this creature unaffected"),
      });
    }
  });

  test("a higher slot adds 1d8 per level above 3", () => {
    const { state } = castSpiritGuardians({ slotLevel: 4 });
    const { damageHole, result } = resolveSave({
      state,
      trigger: "entersArea",
      succeeded: false,
      dice: [6, 6, 6, 6],
    });
    expect(damageHole).toMatchObject({
      persistentAreaSaveDamage: {
        damage: { expr: expect.objectContaining({ dice: 4, dieSize: 8 }) },
      },
    });
    if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
    expect(Number(requireCombatant(result.state, spellTargetId).hp)).toBe(16);
  });

  test("the save ends with the spell", () => {
    const { state } = castSpiritGuardians();
    expect(
      resolveBattleSubject({
        state: breakBattleConcentration(state, spellCasterId),
        subject: saveSubject(state, spellTargetId, "entersArea"),
        fills: [],
      }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
  });
});

describe("Spirit Guardians halves the Speed of the creatures in it", () => {
  test("each foot a reported member moves costs 2 feet, and 1 again once it leaves", () => {
    const { session, state } = castSpiritGuardians();
    expect(targetMoveCost(session.state, 10)).toBe(movementFeet(10));
    expect(targetMoveCost(state, 10)).toBe(movementFeet(10));
    const inside = reported(state, [spellTargetId]);
    expect(targetMoveCost(inside, 10)).toBe(movementFeet(20));
    expect(targetSpeed(inside)).toBe(movementFeet(30));
    expect(snapshotBattle(inside).emanationAuras).toEqual([
      expect.objectContaining({ memberIds: [spellTargetId] }),
    ]);
    expect(targetMoveCost(reported(inside, []), 10)).toBe(movementFeet(10));
  });

  test("Difficult Terrain inside costs 4 feet per foot", () => {
    const { state } = castSpiritGuardians();
    expect(
      targetMoveCost(reported(state, [spellTargetId]), 5, "tableTerrain"),
    ).toBe(movementFeet(20));
  });

  test("overgrown plants inside cost 8 feet per foot", () => {
    // ASSUMPTIONS A217: 4 feet, twice.
    const { session, state } = castSpiritGuardians();
    const inPlants = openedPlay(
      battleRuntimeSessionForTest({
        ...session,
        state: {
          ...reported(state, [spellTargetId]),
          movementCostAreas: [
            { areaId: thicketId, feetPerFoot: PositiveInteger(4) },
          ],
        },
      }),
    );
    expect(
      feetSpent(
        walks(turnEnded(inPlants), {
          path: [{ distanceFeet: 2 }],
          inside: [[thicketId, 2]],
        }),
      ),
    ).toBe(16);
  });

  test("a creature under Freedom of Movement keeps its Speed inside", () => {
    const { state } = castSpiritGuardians();
    const inside = withUnhinderedMovement(
      reported(state, [spellTargetId]),
      spellTargetId,
    );
    expect(targetMoveCost(inside, 10)).toBe(movementFeet(10));
    expect(targetMoveCost(inside, 10, "tableTerrain")).toBe(movementFeet(10));
    expect(
      battleMovementBudgetForActor(inside, spellTargetId).remainingFeet,
    ).toBe(movementFeet(30));
  });

  test("the movement a creature has left halves when it enters", () => {
    const { state } = castSpiritGuardians();
    const target = requireCombatant(state, spellTargetId);
    const moved: BattleState = {
      ...state,
      combatants: new Map(state.combatants).set(spellTargetId, {
        ...target,
        movementSpentFeet: movementFeet(20),
      }),
    };
    const inside = reported(moved, [spellTargetId]);
    expect(
      battleMovementBudgetForActor(inside, spellTargetId).remainingFeet,
    ).toBe(movementFeet(10));
    expect(targetMoveCost(inside, 5)).toBe(movementFeet(10));
  });

  test("each foot costs 1 again when the spell ends", () => {
    const { state } = castSpiritGuardians();
    const ended = breakBattleConcentration(
      reported(state, [spellTargetId]),
      spellCasterId,
    );
    expect(targetMoveCost(ended, 10)).toBe(movementFeet(10));
    expect(snapshotBattle(ended).emanationAuras).toEqual([]);
  });

  test("the table can't report the caster or a designated creature as a member", () => {
    const { state } = castSpiritGuardians();
    expect(reportMembers(state, [spellCasterId])).toMatchObject({
      tag: "invalid",
      reason: "unsupportedActOption",
    });
    expect(reportMembers(state, [allyId])).toMatchObject({
      tag: "invalid",
      reason: "unsupportedActOption",
      message: expect.stringContaining("unaffected"),
    });
  });

  test("a new casting starts with no members", () => {
    const { state } = castSpiritGuardians();
    const inside = reported(state, [spellTargetId]);
    const recast = castSpiritGuardians({ state: casterNextTurn(inside) });
    expect(snapshotBattle(recast.state).emanationAuras).toEqual([
      expect.objectContaining({ memberIds: [] }),
    ]);
    expect(targetMoveCost(recast.state, 10)).toBe(movementFeet(10));
  });

  test("two casters' Spirit Guardians don't combine: each foot still costs 2", () => {
    const { state } = twoCastersSpiritGuardians();
    expect(snapshotBattle(state).emanationAuras).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ originId: spellCasterId }),
        expect.objectContaining({ originId: allyId }),
      ]),
    );
    const inBoth = reported(
      reported(state, [spellTargetId]),
      [spellTargetId],
      allyId,
    );
    expect(targetMoveCost(inBoth, 10)).toBe(movementFeet(20));
    const inSecondOnly = reported(inBoth, []);
    expect(targetMoveCost(inSecondOnly, 10)).toBe(movementFeet(20));
    expect(targetMoveCost(reported(inSecondOnly, [], allyId), 10)).toBe(
      movementFeet(10),
    );
  });

  test("a Paladin in Spirit Guardians keeps its own aura, and its aura's members keep theirs", () => {
    const { state } = castSpiritGuardians({
      session: sharedEmanationsBattle(),
    });
    expect(aurasBenefiting(state, spellTargetId)).toEqual([spellTargetId]);
    const inBoth = reported(reported(state, [allyId], spellTargetId), [
      spellTargetId,
    ]);
    expect(targetMoveCost(inBoth, 10)).toBe(movementFeet(20));
    expect(aurasBenefiting(inBoth, spellTargetId)).toEqual([spellTargetId]);
    expect(aurasBenefiting(inBoth, allyId)).toEqual([spellTargetId]);
    expect(aurasBenefiting(inBoth, spellCasterId)).toEqual([]);
    expect(snapshotBattle(inBoth).emanationAuras).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          originId: spellCasterId,
          memberIds: [spellTargetId],
        }),
        expect.objectContaining({
          originId: spellTargetId,
          memberIds: [allyId],
        }),
      ]),
    );
  });

  test("the Emanation gives no bonus to saving throws", () => {
    const { state } = castSpiritGuardians();
    const inside = reported(state, [spellTargetId]);
    const { saveHole } = resolveSave({
      state: inside,
      trigger: "entersArea",
      succeeded: true,
    });
    expect(saveHole.targetBonuses).toEqual([]);
  });
});
test("rejects unsupported flat damage in Spirit Guardians", () => {
  const mutated = structuredClone(spiritGuardiansInput);
  let changed = 0;
  function walk(value: unknown): void {
    if (typeof value !== "object" || value === null) return;
    if (
      "kind" in value &&
      value.kind === "linear_per_level" &&
      "base" in value &&
      typeof value.base === "object" &&
      value.base !== null &&
      "dice" in value.base &&
      value.base.dice === 3
    ) {
      Object.assign(value.base, { flat: 100 });
      changed++;
    }
    for (const child of Object.values(value)) walk(child);
  }
  walk(mutated);
  expect(changed).toBeGreaterThan(0);
  const record = decodeUnitRecordSync(mutated) as SpellRecord;
  expect(() =>
    spellBattle({
      preparedSpells: [record],
      spellSlots: [{ spellLevel: 3, count: 1 }],
      targetHp: 40,
      targetMaxHp: 40,
    }),
  ).toThrow("Unsupported moving-Emanation persistent-area mechanics fact");
});
