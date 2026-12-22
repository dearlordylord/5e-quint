// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L4-FREEDOM-OF-MOVEMENT freedom_of_movement
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-unhindered-movement
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.UNHINDERED_MOVEMENT
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import type { Condition } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import type { SpeedModifierChange } from "./active-effect/speed-modifier.ts";
import type { ConditionActiveEffect } from "./active-effect/types.ts";
import { combatantConditions } from "./battle-reducer/combatant-conditions.ts";
import { breakBattleConcentration } from "./battle-reducer/damage-apply.ts";
import {
  battleMovementPathCostFeet,
  priceBattleMovementPath,
} from "./battle-reducer/movement-path.ts";
import {
  battleMovementBudgetForActor,
  effectiveMovementSpeed,
  effectiveWalkSpeed,
} from "./battle-reducer/movement-speed.ts";
import { SpellCombiningKeySchema } from "./procedure-execution/spell-combining-key.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
  elapsedTimeTicks,
  movementDeltaFeet,
  movementFeet,
  requireResolved,
  testMovementPath,
} from "./battle-runtime.test-support.ts";
import type { BattleActiveEffectOccurrenceTemplate } from "./effect-execution-ref.ts";
import {
  freedomOfMovementUnitId,
  withGrapple,
} from "./freedom-of-movement.test-support.ts";
import {
  discoverBattleActCandidates,
  endTurn,
  resolveBattleSubject,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import { tickDurationEffects } from "./battle-reducer/turn-boundary-lifecycle.ts";
import {
  hasteUnitId,
  holdPersonUnitId,
  slowUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  knownWillingSpellTargetFill,
  knownWillingSpellTargetListFill,
  maybeSpellAct,
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { combatantId } from "./unit-profile-admission.test-support.ts";

const allyId = combatantId("unit-profile-freedom-of-movement-ally");
const escapeSubject = {
  tag: "runtimeCommand",
  actorId: spellTargetId,
  command: "escapeGrappleWithMovement",
} as const satisfies BattleSubject;

function freedomBattle(): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: [
      spellRecord(freedomOfMovementUnitId),
      spellRecord(holdPersonUnitId),
      spellRecord(slowUnitId),
      spellRecord(hasteUnitId),
    ],
    spellSlots: [
      { spellLevel: 3, count: 3 },
      { spellLevel: 4, count: 2 },
      { spellLevel: 5, count: 1 },
    ],
    extraTargetIds: [allyId],
  });
}

function withState(
  session: BattleRuntimeSession,
  state: BattleState,
): BattleRuntimeSession {
  return battleRuntimeSessionForTest({ ...session, state });
}

/** The same battle on the caster's next turn, with the Slots spent so far. */
function withFreshTurn(session: BattleRuntimeSession): BattleRuntimeSession {
  return withState(session, {
    ...session.state,
    currentTurnResources: freedomBattle().state.currentTurnResources,
  });
}

function castFreedomOfMovement(
  session: BattleRuntimeSession,
  targetId: CombatantId = spellTargetId,
): BattleRuntimeSession {
  const act = spellAct({
    session,
    spellId: freedomOfMovementUnitId,
    slotLevel: 4,
  });
  const target = requireHole(act.initialHoles, "targetChoice");
  const { state } = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        knownWillingSpellTargetFill(
          target,
          freedomOfMovementUnitId,
          spellCasterId,
          targetId,
        ),
      ],
    }),
  );
  return withState(session, state);
}

const bothFail = [spellTargetId, allyId].map((targetId) => ({
  targetId,
  succeeded: false,
  withoutRoll: true as const,
}));

/** Casts Hold Person at the target and the ally, who both fail. */
function castHoldPerson(session: BattleRuntimeSession): BattleRuntimeSession {
  const act = spellAct({ session, spellId: holdPersonUnitId, slotLevel: 3 });
  const targets = spellTargetListFill(
    requireHole(act.initialHoles, "spellTargetList"),
    spellCasterId,
    holdPersonUnitId,
    [spellTargetId, allyId],
  );
  const savingThrow = requireResultHole(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [targets],
    }),
    "savingThrowOutcome",
  );
  const { state } = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [targets, savingThrowOutcomeFill(savingThrow, bothFail)],
    }),
  );
  return withState(session, state);
}

/** Casts Slow on the target and the ally, who both fail. */
function castSlow(session: BattleRuntimeSession): BattleRuntimeSession {
  const act = spellAct({ session, spellId: slowUnitId, slotLevel: 3 });
  const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");
  const affectedTargetIds = bothFail.map(({ targetId }) => targetId);
  const { state } = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        {
          kind: "savingThrowOutcome",
          holeId: savingThrow.holeId,
          value: {
            area: {
              kind: "saveGatedTurnConstraintBundleArea",
              originAnchorId: spellCasterId,
              affectedTargetIds,
              cubeSideFeet: 40,
              affectedCreatureWitnesses: affectedTargetIds.map((targetId) => ({
                targetId,
                inCube: true,
                chosenByCaster: true,
              })),
            },
            outcomes: bothFail,
          },
        },
      ],
    }),
  );
  return withState(session, state);
}

/** Casts Haste on the target, then ends its Concentration. */
function castAndEndHaste(session: BattleRuntimeSession): BattleState {
  const act = spellAct({ session, spellId: hasteUnitId, slotLevel: 3 });
  const { state } = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        knownWillingSpellTargetFill(
          requireHole(act.initialHoles, "targetChoice"),
          hasteUnitId,
          spellCasterId,
          spellTargetId,
        ),
      ],
    }),
  );
  return breakBattleConcentration(state, spellCasterId);
}

function conditionsOf(state: BattleState, id: CombatantId) {
  return combatantConditions(state, requireCombatant(state, id));
}

function isIncapacitated(state: BattleState, id: CombatantId): boolean {
  return hasCondition(conditionsOf(state, id), "incapacitated");
}

function walkSpeed(state: BattleState, id: CombatantId): number {
  return Number(effectiveWalkSpeed(state, requireCombatant(state, id)));
}

function targetTurn(state: BattleState): BattleState {
  return requireResolved(endTurn({ state, actorId: spellCasterId })).state;
}

function canEscape(state: BattleState): boolean {
  return discoverBattleActCandidates(state).some(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "escapeGrappleWithMovement",
  );
}

/** A condition effect on the target, from a spell or from something else. */
function withConditionEffect(
  state: BattleState,
  condition: Condition,
  source: { readonly magical?: true },
  speed: ConditionActiveEffect["speed"] = null,
): BattleState {
  return battleStateWithAllocatedEffectForTest({
    state,
    ownerId: spellTargetId,
    effect: {
      kind: "condition",
      ...source,
      sourceProcedureRef: battleProcedureExecutionRefForTest(condition),
      sourceCombatantId: spellCasterId,
      conditions: [condition],
      end: { kind: "expiry" },
      turnStartDamage: null,
      turnRestriction: null,
      speed,
      expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
    },
  });
}

type SpeedChange = Exclude<SpeedModifierChange, { readonly kind: "zero" }>;

function speedChangeEffect(
  change: SpeedChange,
): BattleActiveEffectOccurrenceTemplate {
  const source = {
    kind: "speedModifier" as const,
    sourceProcedureRef: battleProcedureExecutionRefForTest("speed-change"),
    sourceCombatantId: spellCasterId,
    overlap: {
      kind: "sameSpell" as const,
      spellCombiningKey: SpellCombiningKeySchema.make("speed-change"),
    },
    expiresAt: {
      kind: "duration" as const,
      durationTicks: elapsedTimeTicks(10),
    },
  };
  // Each kind of change has its own effect type, so the union needs narrowing.
  return change.kind === "delta"
    ? { ...source, change }
    : { ...source, change };
}

function withSpellSpeedChange(
  state: BattleState,
  change: SpeedChange,
): BattleState {
  return battleStateWithAllocatedEffectForTest({
    state,
    ownerId: spellTargetId,
    effect: speedChangeEffect(change),
  });
}

describe("casting Freedom of Movement", () => {
  test("frees one willing creature's movement for an hour, without Concentration", () => {
    const { state } = castFreedomOfMovement(freedomBattle());

    expect(requireCombatant(state, spellTargetId).activeEffects).toEqual([
      expect.objectContaining({
        kind: "unhinderedMovement",
        sourceCombatantId: spellCasterId,
        restraintEscapeCostFeet: 5,
        expiresAt: { kind: "duration", durationTicks: 600 },
      }),
      expect.objectContaining({
        kind: "specialSpeedGrant",
        sourceCombatantId: spellCasterId,
        speedKind: "swim",
        speed: { kind: "equalToSpeed" },
        expiresAt: { kind: "duration", durationTicks: 600 },
      }),
    ]);
    const caster = requireCombatant(state, spellCasterId);
    expect(caster.concentration).toBeNull();
    expect(state.currentTurnResources.actionResources).toEqual([]);
    expect(
      effectiveMovementSpeed(
        state,
        requireCombatant(state, spellTargetId),
        "swim",
      ),
    ).toBe(30);
  });

  test("needs a level 4 slot and a creature known to be willing", () => {
    const session = freedomBattle();
    expect(
      maybeSpellAct({
        session,
        spellId: freedomOfMovementUnitId,
        slotLevel: 3,
      }),
    ).toBeUndefined();
    const act = spellAct({
      session,
      spellId: freedomOfMovementUnitId,
      slotLevel: 4,
    });
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          spellTargetFill(
            requireHole(act.initialHoles, "targetChoice"),
            freedomOfMovementUnitId,
            spellCasterId,
            spellTargetId,
          ),
        ],
      }),
    ).toMatchObject({ tag: "invalid" });
  });

  test("a level 5 slot frees one more creature", () => {
    const session = freedomBattle();
    const act = spellAct({
      session,
      spellId: freedomOfMovementUnitId,
      slotLevel: 5,
    });
    const targets = requireHole(act.initialHoles, "spellTargetList");
    expect(targets).toMatchObject({ minTargets: 1, maxTargets: 2 });
    const { state } = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          knownWillingSpellTargetListFill(
            targets,
            spellCasterId,
            freedomOfMovementUnitId,
            [spellTargetId, spellCasterId],
          ),
        ],
      }),
    );
    for (const id of [spellTargetId, spellCasterId]) {
      expect(
        requireCombatant(state, id).activeEffects.map(({ kind }) => kind),
      ).toEqual(["unhinderedMovement", "specialSpeedGrant"]);
    }
  });

  test("a second casting on the same creature replaces the first", () => {
    const once = castFreedomOfMovement(freedomBattle());
    const twice = castFreedomOfMovement(withFreshTurn(once));
    expect(
      requireCombatant(twice.state, spellTargetId).activeEffects.map(
        ({ kind }) => kind,
      ),
    ).toEqual(["unhinderedMovement", "specialSpeedGrant"]);
  });

  test("ends after its hour", () => {
    const { state } = castFreedomOfMovement(freedomBattle());
    const ended = Array.from({ length: 600 }).reduce<BattleState>(
      (next) => ({
        ...next,
        combatants: tickDurationEffects(next.combatants).value,
      }),
      state,
    );
    expect(requireCombatant(ended, spellTargetId).activeEffects).toEqual([]);
  });
});

describe("what magic can't do to a creature under Freedom of Movement", () => {
  test("a spell can't give it the Paralyzed condition", () => {
    const freed = castFreedomOfMovement(freedomBattle());
    const { state } = castHoldPerson(withFreshTurn(freed));

    expect(conditionsOf(state, allyId).paralyzed).toBe(true);
    expect(conditionsOf(state, spellTargetId).paralyzed).toBe(false);
    expect(isIncapacitated(state, allyId)).toBe(true);
    expect(isIncapacitated(state, spellTargetId)).toBe(false);
    expect(walkSpeed(state, spellTargetId)).toBe(30);
  });

  test("a spell's Paralyzed that it already has stops while the spell lasts", () => {
    const held = castHoldPerson(freedomBattle());
    expect(conditionsOf(held.state, spellTargetId).paralyzed).toBe(true);
    const { state } = castFreedomOfMovement(withFreshTurn(held));
    expect(conditionsOf(state, spellTargetId).paralyzed).toBe(false);
    expect(conditionsOf(state, allyId).paralyzed).toBe(true);
  });

  test("a spell's Restrained is stopped, and a nonmagical one is not", () => {
    const { state } = castFreedomOfMovement(freedomBattle());
    for (const condition of ["restrained", "paralyzed"] as const) {
      const magical = withConditionEffect(state, condition, { magical: true });
      expect(conditionsOf(magical, spellTargetId)[condition]).toBe(false);
      expect(walkSpeed(magical, spellTargetId)).toBe(30);

      const nonmagical = withConditionEffect(state, condition, {});
      expect(conditionsOf(nonmagical, spellTargetId)[condition]).toBe(true);
      expect(walkSpeed(nonmagical, spellTargetId)).toBe(0);
    }
  });

  test("a spell's other conditions stay, with the Speed 0 they bring", () => {
    const { state } = castFreedomOfMovement(freedomBattle());
    const petrified = withConditionEffect(state, "petrified", {
      magical: true,
    });
    expect(conditionsOf(petrified, spellTargetId).petrified).toBe(true);
    expect(walkSpeed(petrified, spellTargetId)).toBe(0);
  });

  test("a spell's Charmed still makes it Incapacitated, but its Speed isn't 0", () => {
    const base = freedomBattle();
    const charm = (
      state: BattleState,
      source: { readonly magical?: true } = { magical: true },
    ) =>
      withConditionEffect(state, "charmed", source, {
        kind: "zeroWhileCharmed",
      });
    const charmed = charm(base.state);
    expect(walkSpeed(charmed, spellTargetId)).toBe(0);
    const { state } = castFreedomOfMovement(base);
    const freed = charm(state);
    expect(walkSpeed(charm(state, {}), spellTargetId)).toBe(0);
    expect(conditionsOf(freed, spellTargetId).charmed).toBe(true);
    expect(isIncapacitated(freed, spellTargetId)).toBe(true);
    expect(walkSpeed(freed, spellTargetId)).toBe(30);
  });

  test("Slow doesn't halve its Speed, though its other penalties apply", () => {
    const freed = castFreedomOfMovement(freedomBattle());
    const { state } = castSlow(withFreshTurn(freed));
    expect(walkSpeed(state, allyId)).toBe(15);
    expect(walkSpeed(state, spellTargetId)).toBe(30);
    expect(
      requireCombatant(state, spellTargetId).activeEffects.map(
        ({ kind }) => kind,
      ),
    ).toContain("saveGatedTurnConstraintBundle");
  });

  test.each([
    [
      "a reduction of 10 feet",
      { kind: "delta", deltaFeet: movementDeltaFeet(-10) },
      20,
      30,
    ],
    ["a halving", { kind: "ratio", numerator: 1, denominator: 2 }, 15, 30],
    [
      "an increase of 10 feet",
      { kind: "delta", deltaFeet: movementDeltaFeet(10) },
      40,
      40,
    ],
    ["a doubling", { kind: "ratio", numerator: 2, denominator: 1 }, 60, 60],
  ] as const)(
    "a spell's Speed change: %s",
    (_label, change, unprotected, protectedSpeed) => {
      const session = freedomBattle();
      expect(
        walkSpeed(withSpellSpeedChange(session.state, change), spellTargetId),
      ).toBe(unprotected);
      expect(
        walkSpeed(
          withSpellSpeedChange(castFreedomOfMovement(session).state, change),
          spellTargetId,
        ),
      ).toBe(protectedSpeed);
    },
  );

  test("the end of Haste doesn't make its Speed 0, but still Incapacitates it", () => {
    const session = freedomBattle();
    const hasted = castAndEndHaste(session);
    expect(walkSpeed(hasted, spellTargetId)).toBe(0);
    const freed = castAndEndHaste(
      withFreshTurn(castFreedomOfMovement(session)),
    );
    expect(isIncapacitated(freed, spellTargetId)).toBe(true);
    expect(walkSpeed(freed, spellTargetId)).toBe(30);
  });

  test("a nonmagical Speed reduction stays", () => {
    const { state } = castFreedomOfMovement(freedomBattle());
    const slowed = battleStateWithAllocatedEffectForTest({
      state,
      ownerId: spellTargetId,
      effect: {
        kind: "speedModifier",
        sourceProcedureRef: battleProcedureExecutionRefForTest("mastery-slow"),
        sourceCombatantId: spellCasterId,
        change: { kind: "delta", deltaFeet: movementDeltaFeet(-10) },
        overlap: { kind: "reductionCap", feature: "weaponMasterySlow" },
        expiresAt: { kind: "startOfTurn", combatantId: spellCasterId },
      },
    });
    expect(walkSpeed(slowed, spellTargetId)).toBe(20);
  });
});

test("Difficult Terrain costs a freed creature nothing extra, but crawling still does", () => {
  const { state } = castFreedomOfMovement(freedomBattle());
  const cost = (id: CombatantId, activity: "ordinary" | "crawling") => {
    const priced = priceBattleMovementPath(state, requireCombatant(state, id), {
      speedKind: "walk",
      path: testMovementPath({
        distanceFeet: 10,
        activity,
        difficultTerrain: "tableTerrain",
      }),
      provokedOpportunityAttacks: [],
    });
    if (priced.tag !== "ok") throw new Error(priced.message);
    return battleMovementPathCostFeet(priced);
  };
  expect(cost(allyId, "ordinary")).toBe(20);
  expect(cost(spellTargetId, "ordinary")).toBe(10);
  expect(cost(spellTargetId, "crawling")).toBe(20);
});

describe("escaping a grapple with movement", () => {
  const grappledTurn = () =>
    targetTurn(
      withGrapple(
        castFreedomOfMovement(freedomBattle()).state,
        spellCasterId,
        spellTargetId,
      ),
    );

  test("costs 5 feet and no action, although Grappled holds Speed at 0", () => {
    const state = grappledTurn();
    expect(walkSpeed(state, spellTargetId)).toBe(0);
    expect(canEscape(state)).toBe(true);

    const escaped = requireResolved(
      resolveBattleSubject({ state, subject: escapeSubject, fills: [] }),
    ).state;
    expect(escaped.grapples).toEqual([]);
    expect(battleMovementBudgetForActor(escaped, spellTargetId)).toMatchObject({
      speedFeet: 30,
      spentFeet: 5,
      remainingFeet: 25,
    });
    expect(escaped.currentTurnResources).toEqual(state.currentTurnResources);
    expect(canEscape(escaped)).toBe(false);
  });

  test("costs 5 feet for each grappler", () => {
    const state = withGrapple(grappledTurn(), allyId, spellTargetId);
    const escape = (from: BattleState) =>
      requireResolved(
        resolveBattleSubject({
          state: from,
          subject: escapeSubject,
          fills: [],
        }),
      ).state;

    const heldByOne = escape(state);
    expect(heldByOne.grapples).toHaveLength(1);
    expect(walkSpeed(heldByOne, spellTargetId)).toBe(0);
    const free = escape(heldByOne);
    expect(free.grapples).toEqual([]);
    expect(battleMovementBudgetForActor(free, spellTargetId)).toMatchObject({
      speedFeet: 30,
      spentFeet: 10,
      remainingFeet: 20,
    });
  });

  test("needs the spell, a grapple, and the 5 feet", () => {
    const state = grappledTurn();
    const spent = (feet: number): BattleState => ({
      ...state,
      combatants: new Map(state.combatants).set(spellTargetId, {
        ...requireCombatant(state, spellTargetId),
        movementSpentFeet: movementFeet(feet),
      }),
    });
    expect(canEscape(spent(25))).toBe(true);
    for (const unavailable of [
      spent(26),
      { ...state, grapples: [] },
      targetTurn(
        withGrapple(freedomBattle().state, spellCasterId, spellTargetId),
      ),
      // Something else holds its Speed at 0 as well.
      withConditionEffect(state, "restrained", {}),
      // Command's Halt stops it moving at all.
      {
        ...state,
        currentTurnResources: {
          ...state.currentTurnResources,
          compelledHalt: { kind: "compelledHalt" as const },
        },
      },
    ]) {
      expect(canEscape(unavailable)).toBe(false);
      expect(
        resolveBattleSubject({
          state: unavailable,
          subject: escapeSubject,
          fills: [],
        }),
      ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
    }
  });
});
