// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.WORN_THROWN_DETONATION
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-thrown-detonation
// RAW: .references/srd-5.2.1/magic-items.md, "Necklace of Fireballs": "You can
// take a Magic action to detach a bead and throw it up to 60 feet away. When it
// reaches the end of its trajectory, the bead detonates as a level 3 Fireball
// (save DC 15). You can hurl multiple beads, or even the whole necklace, at one
// time. When you do so, increase the damage of the Fireball by 1d6 for each bead
// after the first (maximum 12d6)."
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import {
  DieRollResult,
  DifficultyClass,
  OwnedItemInstanceIdSchema,
  movementFeet,
  resourceCount,
} from "@dnd/shared/types";
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  wornItemThrownDetonation,
  type WornItem,
} from "@dnd/shared-algebras/worn-item-algebra";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";
import {
  magicSuppressionEmanationEffectTemplateForTest,
  magicSuppressionEmanationMembershipForTest,
} from "../antimagic-field.test-support.ts";
import {
  battleAreaId,
  battleId,
  battleObjectId,
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
  battleTablePositionId,
  characterSeed,
  combatantId,
  damageRollFillWithGroups,
  evasionFeature,
  findHole,
  goblinId,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  spellRecord,
  startBattleSessionRight,
  statBlockCatalog,
  statBlockCreatureInit,
  supportedBattleUnitRef,
  targetFill,
  unitFeatureDecisionFill,
  unitLibrary,
  wizardSpellcasting,
} from "../battle-runtime.test-support.ts";
import { battleRuntimeSessionWithState } from "../battle-runtime-context.ts";
import {
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
} from "../battle-runtime-transaction.ts";
import type {
  BattleFill,
  BattleHole,
  BattleState,
} from "../battle-state-execution.ts";
import { battleTable } from "../battle-table.test-support.ts";
import {
  BattleHoleSchema,
  discoverBattleActs,
  type BattleRuntimeSession,
  type CombatantId,
} from "../index.ts";
import { damageSourceFactsAsAsked } from "../damage-source-facts.test-support.ts";
import { battleStateWithMagicResistanceForTest } from "../magic-resistance.test-support.ts";
import { syntheticMarkedDamageFeature } from "../marked-secondary-damage.test-support.ts";
import { withEnclosingBarrier } from "../resilient-sphere.test-support.ts";
import { withMistCloudForm } from "../gaseous-form.test-support.ts";
import { requireCombatant } from "../unit-profile-admission-creature-fixture.test-support.ts";
import { battleStateWithGroundObjects } from "./battle-object-lifecycle.ts";
import { heldItemBattleObjectId } from "./character-effective-loadout.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";

const throwerId = combatantId("bead-thrower");
const nearId = combatantId("bead-near");
const farId = combatantId("bead-far");
const instanceId = OwnedItemInstanceIdSchema.make("necklace:worn");

type Seed = Omit<
  Partial<Parameters<typeof characterSeed>[0]>,
  "combatantId" | "selectedLoadout"
>;

const necklace = (beads: number): WornItem => ({
  instanceId,
  unitId: unitId("magic_item_necklace_of_fireballs"),
  benefits: [
    {
      kind: "thrownDetonation",
      detonation: {
        throwRangeFeet: movementFeet(60),
        radiusFeet: movementFeet(20),
        save: { ability: "dex", dc: DifficultyClass.make(15) },
        damage: {
          damageType: "fire",
          dieSize: 6,
          dice: 8,
          dicePerFurtherCharge: 1,
          maximumDice: 12,
        },
      },
      remaining: resourceCount(beads),
    },
  ],
});

function necklaceSession({
  beads = 3,
  thrower = {},
  near = {},
  statBlocks = [],
}: {
  readonly beads?: number;
  readonly thrower?: Seed;
  readonly near?: Seed;
  readonly statBlocks?: readonly Parameters<typeof statBlockCreatureInit>[0][];
} = {}): BattleRuntimeSession {
  const other = { initiative: 10, currentHp: 60, maxHp: 60 };
  return startBattleSessionRight({
    battleId: battleId("battle:necklace-of-fireballs"),
    combatants: [
      characterSeed({
        initiative: 20,
        attack: null,
        ...thrower,
        combatantId: throwerId,
        selectedLoadout: { wornItems: [necklace(beads)] },
      }),
      characterSeed({ ...other, ...near, combatantId: nearId }),
      characterSeed({ ...other, initiative: 5, combatantId: farId }),
      ...statBlocks.map(statBlockCreatureInit),
    ],
  });
}

/** The offered throws, one for each number of beads. */
function throws(session: BattleRuntimeSession) {
  return discoverBattleActs(session).flatMap(({ subject, initialHoles }) =>
    subject.tag === "runtimeCommand" &&
    subject.command === "throwWornItemCharges"
      ? [{ subject, hole: findHole(initialHoles, "savingThrowOutcome") }]
      : [],
  );
}

function throwOf(session: BattleRuntimeSession, charges = 1) {
  const act = throws(session).find(
    ({ subject }) => Number(subject.charges) === charges,
  );
  if (act === undefined)
    throw new Error(`Expected a throw of ${charges} beads.`);
  return act;
}

type SaveFill = ReturnType<typeof savingThrowOutcomeFill>;
type Ignition = Extract<
  NonNullable<Extract<SaveFill["value"], { readonly area: object }>["area"]>,
  { readonly kind: "pointOriginSphereSaveDamageArea" }
>["objectIgnitionFacts"][number];

/** The table's creatures in the area, by whether each one saved. */
function areaFill(
  hole: BattleHole,
  saved: readonly (readonly [CombatantId, boolean])[],
  objectIgnitionFacts: readonly Ignition[] = [],
): SaveFill {
  const { value, ...fill } = savingThrowOutcomeFill(
    hole,
    saved.map(([targetId, succeeded]) => ({
      targetId,
      succeeded,
      withoutRoll: true as const,
    })),
  );
  return {
    ...fill,
    value: {
      area: {
        kind: "pointOriginSphereSaveDamageArea",
        originAnchor: { kind: "tableSelectedPoint" },
        affectedTargetIds: saved.map(([targetId]) => targetId),
        objectIgnitionFacts,
      },
      outcomes: value.outcomes,
    },
  };
}

const ones = (count: number) => [Array.from({ length: count }, () => 1)];
const sixes = (count: number) => [Array.from({ length: count }, () => 6)];

function resolve(
  session: BattleRuntimeSession,
  fills: readonly BattleFill[],
  charges = 1,
) {
  const { subject } = throwOf(session, charges);
  return resolveBattleSubject({ state: session.state, subject, fills });
}

function refusal(
  session: BattleRuntimeSession,
  fills: readonly BattleFill[],
): string | undefined {
  const result = resolve(session, fills);
  return result.tag === "invalid" ? result.message : undefined;
}

/** Throws the beads, answers the saves and the damage, and stops there. */
function thrown(
  session: BattleRuntimeSession,
  saved: Parameters<typeof areaFill>[1],
  {
    charges = 1,
    groups = ones(7 + charges),
    spatialFacts,
  }: {
    readonly charges?: number;
    readonly groups?: readonly (readonly number[])[];
    readonly spatialFacts?: SaveFill["spatialFacts"];
  } = {},
) {
  const { subject, hole } = throwOf(session, charges);
  const table = battleTable(session);
  table.answer(subject);
  const save = {
    ...areaFill(hole, saved),
    ...(spatialFacts === undefined ? {} : { spatialFacts }),
  };
  const damage = table.hole(table.answer(subject, save), "rolledDice");
  return {
    table,
    subject,
    damage,
    result: table.tryAnswer(subject, damageRollFillWithGroups(damage, groups)),
  };
}

function settledState({
  tag,
  ...result
}: ReturnType<typeof thrown>["result"]): BattleState {
  if (tag !== "settled" || !("session" in result))
    throw new Error(`Expected the throw to settle, got ${tag}.`);
  return result.session.state;
}

function damageTo(
  before: BattleRuntimeSession,
  after: BattleState,
  id: CombatantId,
) {
  return requireCombatant(before.state, id).hp - requireCombatant(after, id).hp;
}

function beadsLeft(state: BattleState) {
  const thrower = state.combatants.get(throwerId);
  if (!isCharacterBattleCreatureState(thrower))
    throw new Error("Expected the necklace's wearer.");
  const [item] = thrower.origin.selectedLoadout.wornItems ?? [];
  if (item === undefined) throw new Error("Expected the necklace.");
  return Number(wornItemThrownDetonation(item)?.remaining ?? 0);
}

function withCombatant(
  session: BattleRuntimeSession,
  id: CombatantId,
  changes: object,
) {
  return battleRuntimeSessionWithState(session, {
    ...session.state,
    combatants: new Map(session.state.combatants).set(id, {
      ...requireCombatant(session.state, id),
      ...changes,
    }),
  });
}

function withEffect(
  session: BattleRuntimeSession,
  ownerId: CombatantId,
  effect: Parameters<typeof battleStateWithAllocatedEffectForTest>[0]["effect"],
) {
  return battleRuntimeSessionWithState(
    session,
    battleStateWithAllocatedEffectForTest({
      state: session.state,
      ownerId,
      effect,
    }),
  );
}

function withAntimagicField(session: BattleRuntimeSession, id: CombatantId) {
  return withEffect(
    session,
    id,
    magicSuppressionEmanationEffectTemplateForTest({
      areaId: battleAreaId("necklace:antimagic"),
      aura: magicSuppressionEmanationMembershipForTest({
        sourceCombatantId: id,
        originIncluded: true,
        nonOriginCombatantIds: [],
      }),
    }),
  );
}

describe("a Necklace of Fireballs", () => {
  test("offers a throw of each number of beads, with a DC 15 Dexterity save in a 20-foot Sphere", () => {
    const offered = throws(necklaceSession());
    expect(offered.map(({ subject }) => subject.charges)).toEqual([1, 2, 3]);
    for (const { hole } of offered)
      expect(hole).toMatchObject({
        ability: "dex",
        dc: { kind: "fixed", dc: 15 },
        targetIds: [throwerId, nearId, farId],
        areaInput: {
          kind: "pointOriginSphereSaveDamageArea",
          rangeFeet: 60,
          radiusFeet: 20,
        },
      });
    expect(new Set(offered.map(({ hole }) => hole.holeId)).size).toBe(3);
  });

  test("names its record and the number of beads in each act", () => {
    const acts = discoverBattleActs(necklaceSession()).filter(
      ({ subject }) =>
        subject.tag === "runtimeCommand" &&
        subject.command === "throwWornItemCharges",
    );
    expect(acts.map(({ summary }) => summary)).toEqual([
      "Throw 1 charge from necklace:worn.",
      "Throw 2 charges from necklace:worn.",
      "Throw 3 charges from necklace:worn.",
    ]);
    for (const { presentation } of acts)
      expect(presentation).toMatchObject({
        kind: "unit",
        unitId: "magic_item_necklace_of_fireballs",
      });
  });

  test("deals 8d6 Fire damage, half to a creature that saves, for a bead and the Magic action", () => {
    const session = necklaceSession();
    const { damage, result } = thrown(
      session,
      [
        [nearId, false],
        [farId, true],
      ],
      { groups: [[6, 5, 4, 3, 2, 1, 1, 1]] },
    );
    expect(damage.label).toBe("Thrown item charges damage (8d6 fire)");
    const state = settledState(result);
    expect(damageTo(session, state, nearId)).toBe(23);
    expect(damageTo(session, state, farId)).toBe(11);
    expect(damageTo(session, state, throwerId)).toBe(0);
    expect(beadsLeft(state)).toBe(2);
    expect(throws(battleRuntimeSessionWithState(session, state))).toEqual([]);
    const nextTurn = battleRuntimeSessionWithState(session, {
      ...state,
      currentTurnResources: session.state.currentTurnResources,
    });
    expect(throws(nextTurn)).toHaveLength(2);
  });

  test.each([
    { charges: 2, dice: 9 },
    { charges: 5, dice: 12 },
    { charges: 9, dice: 12 },
  ])("$charges beads thrown together deal $dice d6", ({ charges, dice }) => {
    const session = necklaceSession({ beads: 9 });
    const saved = [[nearId, false]] as const;
    const state = settledState(
      thrown(session, saved, { charges, groups: ones(dice) }).result,
    );
    expect(damageTo(session, state, nearId)).toBe(dice);
    expect(beadsLeft(state)).toBe(9 - charges);
    expect(
      thrown(session, saved, { charges, groups: ones(dice + 1) }).result.tag,
    ).toBe("invalid");
  });

  test("detonates where nobody stands, and sets only loose flammable objects on fire", () => {
    const session = necklaceSession();
    const { subject, hole } = throwOf(session);
    const curtain = battleObjectId("curtain");
    const result = resolveBattleSubject({
      state: session.state,
      subject,
      fills: [
        areaFill(
          hole,
          [],
          [
            { objectId: curtain, disposition: { kind: "flammableUnattended" } },
            {
              objectId: battleObjectId("statue"),
              disposition: { kind: "notFlammable" },
            },
            {
              objectId: battleObjectId("cloak"),
              disposition: { kind: "wornOrCarried" },
            },
          ],
        ),
      ],
    });
    if (result.tag !== "resolved") throw new Error("Expected it to resolve.");
    expect(result.objectIgnitions).toEqual([
      expect.objectContaining({
        kind: "startsBurning",
        objectId: curtain,
        sourceCombatantId: throwerId,
      }),
    ]);
    expect(beadsLeft(result.state)).toBe(2);
    expect(
      refusal(session, [areaFill(hole, []), ...[areaFill(hole, [])]]),
    ).toBe("The answer does not settle the offered damage lifecycle.");
  });

  test("needs an action, a bead, its wearer's turn and no magic suppression", () => {
    const session = necklaceSession();
    const { subject } = throwOf(session);
    const stale = (at: BattleRuntimeSession, charges = subject.charges) => {
      const result = resolveBattleSubject({
        state: at.state,
        subject: { ...subject, charges },
        fills: [],
      });
      return result.tag === "invalid" ? result.reason : result.tag;
    };
    expect(stale(session)).toBe("needsHoles");
    expect(stale(session, resourceCount(4))).toBe("staleSubject");
    for (const unavailable of [
      withAntimagicField(session, throwerId),
      withCombatant(session, throwerId, {
        standaloneConditions: applyCondition(
          requireCombatant(session.state, throwerId).standaloneConditions,
          "incapacitated",
        ),
      }),
    ]) {
      expect(throws(unavailable)).toEqual([]);
      expect(stale(unavailable)).toBe("staleSubject");
    }
    expect(throws(necklaceSession({ beads: 0 }))).toEqual([]);
    const notTheirTurn = necklaceSession({ thrower: { initiative: 1 } });
    expect(throws(notTheirTurn)).toEqual([]);
  });

  test("can't be thrown once it lies on the ground", () => {
    const session = necklaceSession();
    const thrower = requireCombatant(session.state, throwerId);
    if (!isCharacterBattleCreatureState(thrower))
      throw new Error("Expected a character.");
    const placed = battleStateWithGroundObjects(session.state, [
      {
        actorId: throwerId,
        objectId: heldItemBattleObjectId(
          thrower.origin.execution.scopeRef,
          instanceId,
        ),
        positionId: battleTablePositionId("necklace-ground"),
        source: { kind: "attackWeaponChange" },
      },
    ]);
    if (placed.tag !== "applied") throw new Error("Expected it to fall.");
    expect(
      throws(battleRuntimeSessionWithState(session, placed.state)),
    ).toEqual([]);
  });

  test("doesn't reach a creature inside an Antimagic Field", () => {
    const session = withAntimagicField(necklaceSession(), nearId);
    const { hole } = throwOf(session);
    expect(hole).toMatchObject({ targetIds: [throwerId, farId] });
    expect(refusal(session, [areaFill(hole, [[nearId, false]])])).toBe(
      "Name each creature in the area once, from the creatures the hole lists.",
    );
  });

  // spells.md, "Resilient Sphere": "Nothing ... can pass through the barrier, in
  // or out".
  test.each([
    { enclosed: "a creature", id: nearId, reached: [throwerId, farId] },
    { enclosed: "the thrower", id: throwerId, reached: [throwerId] },
  ])("doesn't pass the barrier around $enclosed", ({ id, reached }) => {
    const free = necklaceSession({ thrower: { currentHp: 60, maxHp: 60 } });
    const session = battleRuntimeSessionWithState(
      free,
      withEnclosingBarrier(free.state, id),
    );
    const { hole } = throwOf(session);
    expect(hole).toMatchObject({ targetIds: reached });
    expect(refusal(session, [areaFill(hole, [[nearId, false]])])).toBe(
      "Nothing passes the barrier around a creature to target or affect another.",
    );
    const after = settledState(
      thrown(session, [[throwerId, true]], { groups: sixes(8) }).result,
    );
    expect(damageTo(session, after, throwerId)).toBe(24);
  });

  // spells.md, "Gaseous Form": the target "can't talk or manipulate objects".
  test("can't be thrown by a creature in Gaseous Form", () => {
    const free = necklaceSession();
    const { subject } = throwOf(free);
    const state = withMistCloudForm(free.state, throwerId);
    expect(throws(battleRuntimeSessionWithState(free, state))).toEqual([]);
    expect(resolveBattleSubject({ state, subject, fills: [] }).tag).toBe(
      "invalid",
    );
  });
});

test("Magic Resistance gives Advantage on the detonation's save", () => {
  const session = necklaceSession({ statBlocks: [{ initiative: 1 }] });
  const resistant = battleRuntimeSessionWithState(
    session,
    battleStateWithMagicResistanceForTest(session.state, goblinId),
  );
  expect(throwOf(resistant).hole).toMatchObject({
    targetRollModes: [{ targetId: goblinId, rollMode: "advantage" }],
  });
});

// monsters-A-Z.md, "Rakshasa", Greater Magic Resistance: "The rakshasa
// automatically succeeds on saving throws against spells and other magical
// effects".
test("a Rakshasa in the battle leaves a question that a host can read", () => {
  const session = necklaceSession({
    statBlocks: [
      {
        initiative: 1,
        statBlock: assertStatBlockForTest(
          statBlockCatalog,
          statBlockId("stat_block_rakshasa"),
        ),
      },
    ],
  });
  const { hole } = throwOf(session);
  expect(hole).toMatchObject({ targetAutomaticSuccesses: [goblinId] });
  expect(
    Schema.encodeUnknownSync(BattleHoleSchema, { onExcessProperty: "error" })(
      hole,
    ),
  ).toMatchObject({ targetAutomaticSuccesses: [goblinId] });
});

// classes.md, "Evasion": "When you're subjected to an effect that allows you to
// make a Dexterity saving throw to take only half damage, you instead take no
// damage if you succeed on the saving throw and only half damage if you fail."
test("Evasion leaves half the damage after a failed save and none after a success", () => {
  const session = necklaceSession({
    near: { unitFeatures: [evasionFeature()] },
  });
  for (const [succeeded, damage] of [
    [false, 24],
    [true, 0],
  ] as const) {
    const { result } = thrown(
      session,
      [
        [nearId, succeeded],
        [farId, false],
      ],
      { groups: sixes(8) },
    );
    const state = settledState(result);
    expect(damageTo(session, state, nearId)).toBe(damage);
    expect(damageTo(session, state, farId)).toBe(48);
  }
});

describe("what a detonation refuses", () => {
  const NOT_SAVES =
    "The saving throws do not answer this thrown item's detonation.";
  const LISTED =
    "Name each creature in the area once, from the creatures the hole lists.";
  const ONE_SAVE = "Every creature in the area makes one saving throw.";

  test("an area that isn't settled by one save for each creature", () => {
    const session = necklaceSession();
    const { hole } = throwOf(session);
    const saved = areaFill(hole, [[nearId, false]]);
    if (!("area" in saved.value)) throw new Error("Expected an area.");
    const { area, outcomes } = saved.value;
    if (area.kind !== "pointOriginSphereSaveDamageArea")
      throw new Error("Expected a Sphere.");
    const withValue = (value: object) => [
      { ...saved, value: { ...saved.value, ...value } },
    ];
    expect(
      refusal(session, [
        {
          kind: "rolledDice",
          holeId: hole.holeId,
          value: [{ results: [DieRollResult(6)] }],
        },
      ]),
    ).toBe(NOT_SAVES);
    expect(
      refusal(session, [areaFill(throwOf(session, 2).hole, [[nearId, false]])]),
    ).toBe(NOT_SAVES);
    expect(refusal(session, [{ ...saved, value: { outcomes } }])).toBe(
      "A thrown item's detonation needs the facts of its area around a point.",
    );
    expect(
      refusal(session, [areaFill(hole, [[combatantId("nobody"), false]])]),
    ).toBe(LISTED);
    expect(
      refusal(
        session,
        withValue({ area: { ...area, affectedTargetIds: [nearId, nearId] } }),
      ),
    ).toBe(LISTED);
    for (const other of [
      [],
      [...outcomes, ...outcomes],
      outcomes.map((outcome) => ({ ...outcome, targetId: farId })),
    ])
      expect(refusal(session, withValue({ outcomes: other }))).toBe(ONE_SAVE);
    const curtain = {
      objectId: battleObjectId("curtain"),
      disposition: { kind: "flammableUnattended" },
    };
    expect(
      refusal(
        session,
        withValue({
          area: { ...area, objectIgnitionFacts: [curtain, curtain] },
        }),
      ),
    ).toMatch(/must not duplicate objects/);
  });

  test("a roll that isn't the detonation's damage", () => {
    const session = necklaceSession();
    const { hole } = throwOf(session);
    const save = areaFill(hole, [[nearId, false]]);
    const { damage } = thrown(session, [[nearId, false]]);
    const roll = damageRollFillWithGroups(damage, ones(8));
    const ROLL = "Roll only the damage of the thrown item's detonation.";
    expect(refusal(session, [save, save])).toBe(ROLL);
    expect(refusal(session, [save, { ...roll, holeId: hole.holeId }])).toBe(
      ROLL,
    );
    expect(
      refusal(session, [save, damageRollFillWithGroups(damage, ones(7))]),
    ).toBe("filled dice count does not match current phase");
    expect(refusal(session, [save, roll, roll])).toBe(
      "The answer does not settle the offered damage lifecycle.",
    );
  });
});

const concentrating = {
  concentration: {
    effectKind: "spellEffect",
    sourceProcedureRef: battleProcedureExecutionRefForTest("held-spell"),
  },
};

describe("what the detonation's damage asks", () => {
  test("each concentrating creature saves for its own share of the damage", () => {
    const session = withCombatant(
      withCombatant(necklaceSession(), nearId, concentrating),
      farId,
      concentrating,
    );
    const { table, subject, damage } = thrown(session, [
      [nearId, false],
      [farId, true],
    ]);
    const concentration = (
      frontier: ReturnType<typeof table.answer>,
      succeeded: boolean,
    ) => {
      const hole = table.hole(frontier, "concentrationSavingThrow");
      return {
        hole,
        fill: {
          kind: "concentrationSavingThrow",
          holeId: hole.holeId,
          value: { succeeded, withoutRoll: true },
        } as const,
      };
    };
    // 8d6 of 6 is 48, a DC of 24 for the near creature and 12 for the far one.
    const first = concentration(
      table.answer(subject, damageRollFillWithGroups(damage, sixes(8))),
      false,
    );
    expect(first.hole).toMatchObject({ combatantId: nearId, dc: 24 });
    const second = concentration(table.answer(subject, first.fill), true);
    expect(second.hole).toMatchObject({ combatantId: farId, dc: 12 });
    const state = settledState(table.tryAnswer(subject, second.fill));
    expect(requireCombatant(state, nearId).concentration).toBeNull();
    expect(requireCombatant(state, farId).concentration).not.toBeNull();
  });

  test("the thrower's penalty comes off the one roll, and a creature's own reduction off its share", () => {
    const reduced = withEffect(
      withEffect(necklaceSession(), throwerId, {
        kind: "sourceDamageRollPenalty",
        sourceProcedureRef: battleProcedureExecutionRefForTest("enfeebled"),
        sourceCombatantId: farId,
        amount: { dice: 1, dieSize: 8 },
        expiresAt: { kind: "untilDispelled" },
      }),
      nearId,
      {
        kind: "spellDamageReduction",
        sourceProcedureRef: battleProcedureExecutionRefForTest("resistance"),
        sourceCombatantId: farId,
        damageType: "fire",
        amount: { dice: 1, dieSize: 4 },
        usedThisTurn: false,
        expiresAt: { kind: "untilDispelled" },
      },
    );
    const { table, subject, damage } = thrown(reduced, [
      [nearId, false],
      [farId, true],
    ]);
    const penalty = table.hole(
      table.answer(subject, damageRollFillWithGroups(damage, sixes(8))),
      "rolledDice",
    );
    // Too many dice, then the right roll.
    expect(
      table.tryAnswer(subject, damageRollFillWithGroups(penalty, [[8, 8]])).tag,
    ).toBe("invalid");
    const reduction = table.hole(
      table.answer(subject, damageRollFillWithGroups(penalty, [[8]])),
      "rolledDice",
    );
    const state = settledState(
      table.tryAnswer(subject, damageRollFillWithGroups(reduction, [[4]])),
    );
    expect(damageTo(reduced, state, nearId)).toBe(36);
    expect(damageTo(reduced, state, farId)).toBe(20);
  });

  test("a creature that would fall can use what keeps it up", () => {
    const relentlessEndurance = unitLibrary.requireUnit(
      "orc_relentless_endurance",
    );
    const session = necklaceSession({
      near: {
        currentHp: 5,
        maxHp: 60,
        resources: [{ unit: relentlessEndurance }],
        characterUnitRefs: [supportedBattleUnitRef(relentlessEndurance)],
      },
    });
    const { table, subject, damage } = thrown(session, [[nearId, false]]);
    const disposition = table.hole(
      table.answer(subject, damageRollFillWithGroups(damage, ones(8))),
      "attackDamageDisposition",
    );
    const replacement = disposition.choices.find(
      ({ kind }) => kind === "zeroHitPointReplacement",
    );
    if (replacement === undefined) throw new Error("Expected the choice.");
    const answered = (value: typeof replacement) =>
      table.tryAnswer(subject, {
        kind: "attackDamageDisposition",
        holeId: disposition.holeId,
        value,
      });
    expect(
      requireCombatant(settledState(answered(replacement)), nearId).hp,
    ).toBe(1);
    const fallen = settledState(
      answered({ kind: "ordinaryDamage" } as typeof replacement),
    );
    expect(requireCombatant(fallen, nearId).hp).toBe(0);
  });

  test("a familiar that a mark's extra damage already took out takes nothing more", () => {
    const familiarId = combatantId("bead-familiar");
    const opening = necklaceSession({
      thrower: {
        classLevels: [{ className: "ranger", level: 11 }],
        characterUnitRefs: [syntheticMarkedDamageFeature()],
        spellcasting: {
          ...wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("hunters_mark")],
          }),
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "ranger",
            abilityModifier: 3,
          },
        },
      },
      statBlocks: [
        {
          combatantId: familiarId,
          initiative: 1,
          currentHp: 1,
          statBlock: assertStatBlockForTest(
            statBlockCatalog,
            statBlockId("stat_block_bat"),
          ),
        },
      ],
    });
    const cast = discoverBattleActs(opening).find(
      ({ subject }) => subject.tag === "bonusActionSpell",
    );
    if (cast === undefined) throw new Error("Expected the Ranger's mark.");
    const marked = resolveBattleSubject({
      state: opening.state,
      subject: cast.subject,
      fills: [targetFill(findHole(cast.initialHoles, "targetChoice"), nearId)],
    });
    if (marked.tag !== "resolved") throw new Error("Expected the mark.");
    const session = battleRuntimeSessionWithState(opening, {
      ...marked.state,
      companions: new Map([
        [
          farId,
          {
            status: "present",
            formAccess: "spawnedCompanion",
            ownerId: farId,
            identity: { tag: "battleOnly" },
            protocol: { tag: "ordinaryFamiliarLikeOneAtATime" },
            creatureTypeOverride: "fey",
            combatantId: familiarId,
            placement: { kind: "unoccupiedSpaceWithinSpellRange" },
          },
        ],
      ]),
    });
    const { table, subject, damage } = thrown(session, [
      [nearId, false],
      [familiarId, false],
      [farId, false],
    ]);
    const decision = table.hole(
      table.answer(subject, damageRollFillWithGroups(damage, ones(8))),
      "unitFeatureDecision",
    );
    const choice = table.hole(
      table.answer(subject, unitFeatureDecisionFill(decision, "use")),
      "targetChoice",
    );
    const request = choice.visibleSecondaryDamageTargetRequest;
    if (request === undefined)
      throw new Error("Expected a question about the second creature.");
    const { rangeFromOriginalTargetFeet, ...asked } = request;
    const extra = table.hole(
      table.answer(
        subject,
        targetFill(choice, familiarId, [
          {
            ...asked,
            targetId: familiarId,
            distanceFromOriginalTargetFeet: rangeFromOriginalTargetFeet,
          },
        ]),
      ),
      "rolledDice",
    );
    const state = settledState(
      table.tryAnswer(subject, damageRollFillWithGroups(extra, [[6]])),
    );
    expect(state.combatants.has(familiarId)).toBe(false);
    expect(damageTo(session, state, nearId)).toBe(8);
    expect(damageTo(session, state, farId)).toBe(8);
  });

  /** The near creature has Hellish Rebuke ready, and the hole asks about it. */
  function rebukeBattle() {
    const session = necklaceSession({
      near: {
        attack: null,
        spellcasting: wizardSpellcasting({
          cantrips: [],
          preparedSpells: [spellRecord("hellish_rebuke")],
        }),
      },
    });
    const { hole } = throwOf(session);
    const thrower = (seen: boolean) =>
      damageSourceFactsAsAsked(hole, {
        nearSourceId: throwerId,
        reactorIds: [nearId],
        reactorSeesSource: seen,
      });
    return { session, hole, thrower };
  }

  test("Hellish Rebuke answers only a thrower that the table reports as near and seen", () => {
    const { session, hole, thrower } = rebukeBattle();
    for (const spatialFacts of [[], thrower(false)])
      settledState(thrown(session, [[nearId, false]], { spatialFacts }).result);
    expect(
      refusal(session, [
        {
          ...areaFill(hole, [[nearId, false]]),
          spatialFacts: [...thrower(false), ...thrower(true)],
        },
      ]),
    ).toContain("at most one witness");
  });

  test("a creature it damages can answer with Hellish Rebuke", () => {
    const { session, hole, thrower } = rebukeBattle();
    expect(hole).toMatchObject({
      damageTakenReactionRequests: [
        {
          reactorId: nearId,
          damageSourceId: throwerId,
          rangeFeet: movementFeet(60),
          requiresVisibleSource: true,
        },
      ],
    });
    const { table, result } = thrown(session, [[nearId, false]], {
      spatialFacts: thrower(true),
    });
    if (
      result.tag !== "needsHoles" ||
      result.resolution.envelope.frontier.kind !== "interruptDecision"
    )
      throw new Error("Expected the damaged creature's Reaction.");
    expect(table.state()).toBe(session.state);
    const { decisionHole } = result.resolution.envelope.frontier;
    expect(decisionHole).toMatchObject({
      trigger: "afterDamage",
      eligibleResponders: [nearId],
    });
    // The damage is dealt and the bead is gone before the Reaction.
    const { state } = result.resolution.session;
    expect(damageTo(session, state, nearId)).toBe(8);
    expect(beadsLeft(state)).toBe(2);
    const declined = settleBattleRuntimeTransaction({
      session: result.resolution.session,
      transaction: result.transaction,
      operation: {
        kind: "interruptDecision",
        fill: {
          kind: "interruptDecision",
          holeId: decisionHole.holeId,
          value: { kind: "decline", responderId: nearId },
        },
      },
    });
    if (declined.tag !== "settled")
      throw new Error(`Expected the refusal to settle, got ${declined.tag}.`);
    expect(damageTo(session, declined.session.state, nearId)).toBe(8);
    expect(beadsLeft(declined.session.state)).toBe(2);
  });
});

test("a saved battle needs the necklace's own procedure", () => {
  const session = necklaceSession();
  const saved = Result.getOrThrow(
    retainBattleRuntimeContinuation(session, null),
  );
  const restore = (state: BattleState) =>
    restoreBattleRuntimeContinuation({
      ...saved,
      sessions: saved.sessions.map((entry) => ({ ...entry, state })),
    });
  expect(Result.isSuccess(restore(session.state))).toBe(true);

  const thrower = requireCombatant(session.state, throwerId);
  if (!isCharacterBattleCreatureState(thrower))
    throw new Error("Expected a character.");
  const { execution } = thrower.origin;
  const without = withCombatant(session, throwerId, {
    origin: {
      ...thrower.origin,
      execution: {
        ...execution,
        procedureBindings: execution.procedureBindings.filter(
          ({ procedure }) => procedure.kind !== "wornChargedItem",
        ),
      },
    },
  });
  expect(restore(without.state)).toMatchObject({
    failure: "Saved Battle held or worn item has no procedure of its own.",
  });
  expect(throws(without)).toEqual([]);
});
