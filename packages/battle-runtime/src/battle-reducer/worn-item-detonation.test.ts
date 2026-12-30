// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.WORN_THROWN_DETONATION
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-thrown-detonation
// RAW: .references/srd-5.2.1/magic-items.md, "Necklace of Fireballs": "You can
// take a Magic action to detach a bead and throw it up to 60 feet away. When it
// reaches the end of its trajectory, the bead detonates as a level 3 Fireball
// (save DC 15). You can hurl multiple beads, or even the whole necklace, at one
// time. When you do so, increase the damage of the Fireball by 1d6 for each bead
// after the first (maximum 12d6)."
import { statBlockId } from "@dnd/shared/game-facts";
import { DieRollResult, movementFeet, resourceCount } from "@dnd/shared/types";
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";
import {
  battleObjectId,
  battleProcedureExecutionRefForTest,
  battleTablePositionId,
  combatantId,
  damageRollFillWithGroups,
  evasionFeature,
  findHole,
  goblinId,
  rageResource,
  resolveBattleSubject,
  spellRecord,
  statBlockCatalog,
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
import type { BattleFill, BattleState } from "../battle-state-execution.ts";
import { begun, openedPlay, turnEnded } from "../battle-play.test-support.ts";
import { battleTable } from "../battle-table.test-support.ts";
import {
  discoverBattleActs,
  type BattleRuntimeSession,
  type CombatantId,
} from "../index.ts";
import { damageSourceFactsAsAsked } from "../damage-source-facts.test-support.ts";
import { battleStateWithMagicResistanceForTest } from "../magic-resistance.test-support.ts";
import { syntheticMarkedDamageFeature } from "../marked-secondary-damage.test-support.ts";
import { withEnclosingBarrier } from "../resilient-sphere.test-support.ts";
import { withMistCloudForm } from "../gaseous-form.test-support.ts";
import {
  formOf,
  polymorphBattle,
  polymorphed,
  untilTurnOf,
} from "../polymorph.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "../unit-profile-admission-catalog.test-support.ts";
import { requireCombatant } from "../unit-profile-admission-creature-fixture.test-support.ts";
import { BattleHoleSchema } from "./battle-codecs.ts";
import { battleStateWithGroundObjects } from "./battle-object-lifecycle.ts";
import { heldItemBattleObjectId } from "./character-effective-loadout.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";
import {
  throwerId,
  nearId,
  farId,
  instanceId,
  necklace,
  necklaceSession,
  throws,
  throwOf,
  areaFill,
  damageTo,
  beadsLeft,
  withEffect,
  withAntimagicField,
  type SaveFill,
} from "./worn-item-detonation.test-support.ts";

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

const settledState = (result: ReturnType<typeof thrown>["result"]) =>
  settledSession(result).state;

function settledSession({
  tag,
  ...result
}: ReturnType<typeof thrown>["result"]): BattleRuntimeSession {
  if (tag !== "settled" || !("session" in result))
    throw new Error(`Expected the throw to settle, got ${tag}.`);
  return result.session;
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

  // spells.md, "Polymorph": "The target's gear melds into the new form. The
  // creature can't use or otherwise benefit from any of that equipment."
  test("can't be thrown in Polymorph's form, which keeps the beads that are left", () => {
    const opening = polymorphBattle({
      selectedLoadout: { wornItems: [necklace(3)] },
    });
    const once = settledSession(
      thrown(opening, [[spellTargetId, false]]).result,
    );
    const shifted = polymorphed(
      untilTurnOf(once, spellCasterId),
      "stat_block_ape",
      spellCasterId,
    );
    expect(formOf(shifted, spellCasterId)).toBe("stat_block_ape");
    const nextTurn = untilTurnOf(shifted, spellCasterId);
    expect(throws(nextTurn)).toEqual([]);
    expect(beadsLeft(nextTurn.state, spellCasterId)).toBe(2);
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
  const { value, ...fill } = areaFill(hole, [[goblinId, false]]);
  const rolled = value.outcomes.map(({ targetId, succeeded }) => ({
    targetId,
    succeeded,
    d20TestRoll: { tag: "single" as const, naturalD20: DieRollResult(3) },
  }));
  expect(
    refusal(session, [
      { ...fill, value: { ...value, outcomes: rolled } } as SaveFill,
    ]),
  ).toContain("automatically succeeds on this saving throw");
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
    const ROLL = "Roll only the damage of the item's area.";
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

  // playing-the-game.md, "Damage against Multiple Targets": "roll the damage once
  // for all the targets". Everybody takes it at once (ASSUMPTIONS A169).
  test("a protection that lapses with one creature's Concentration still counts for another", () => {
    const { effectKind: _spell, ...held } = concentrating.concentration;
    const session = withEffect(
      withCombatant(necklaceSession(), nearId, concentrating),
      farId,
      {
        ...held,
        kind: "damageResistance",
        sourceCombatantId: nearId,
        damageType: "fire",
        expiresAt: { kind: "concentration", combatantId: nearId },
      },
    );
    const { table, subject, damage } = thrown(session, [
      [nearId, false],
      [farId, false],
    ]);
    const save = table.hole(
      table.answer(subject, damageRollFillWithGroups(damage, sixes(8))),
      "concentrationSavingThrow",
    );
    const state = settledState(
      table.tryAnswer(subject, {
        kind: "concentrationSavingThrow",
        holeId: save.holeId,
        value: { succeeded: false, withoutRoll: true },
      }),
    );
    expect(requireCombatant(state, farId).activeEffects).toEqual([]);
    expect(damageTo(session, state, nearId)).toBe(48);
    expect(damageTo(session, state, farId)).toBe(24);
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
    expect(requireCombatant(state, nearId).activeEffects).toMatchObject([
      { kind: "spellDamageReduction", usedThisTurn: true },
    ]);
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

// classes.md, "Rage": "you can extend the Rage for another round by doing one of
// the following", "Force an enemy to make a saving throw."
test("a throw that forces an enemy's save keeps a Rage going", () => {
  let play = openedPlay(
    necklaceSession({
      thrower: {
        classLevels: [{ className: "barbarian", level: 1 }],
        resources: [rageResource()],
        characterUnitRefs: [
          supportedBattleUnitRef(unitLibrary.requireUnit("barbarian_rage")),
        ],
      },
    }),
  );
  const rage = discoverBattleActs(play.session).find(
    ({ subject }) => subject.tag === "unitFeature",
  );
  if (rage === undefined) throw new Error("Expected Rage.");
  play = begun(play, rage);
  do play = turnEnded(play);
  while (currentActorId(play.session.state) !== throwerId);
  const { session } = play;

  const { hole } = throwOf(session);
  expect(hole).toMatchObject({
    relationshipFactRequest: {
      kind: "savingThrowTargetIsEnemy",
      actorId: throwerId,
    },
  });
  const saved = [
    [nearId, false],
    [farId, true],
  ] as const;
  const { relationshipFacts, ...unrelated } = areaFill(hole, saved);
  expect(relationshipFacts).toHaveLength(2);
  expect(refusal(session, [unrelated])).toBe(
    "Relationship facts must answer the saving throw's request.",
  );
  const rageEnds = ({ combatants }: BattleState) =>
    [
      ...(combatants.get(throwerId)?.activeOngoingFeatureOccurrences.values() ??
        []),
    ].map(
      (occurrence) =>
        occurrence.kind === "roundExtended" && occurrence.expiresAt,
    );
  const ending = (round: number) => [{ combatantId: throwerId, round }];
  expect(rageEnds(session.state)).toMatchObject(ending(2));
  const after = settledState(thrown(session, saved).result);
  expect(rageEnds(after)).toMatchObject(ending(3));
  expect(beadsLeft(after)).toBe(2);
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
