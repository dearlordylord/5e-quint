// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L4-WALL-OF-FIRE wall_of_fire
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-wall-area-save-damage
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.WALL_AREA_SAVE_DAMAGE
import { statBlockId } from "@dnd/shared/game-facts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import type { SpellRecord } from "@dnd/surface/surface/types";
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";
import { BattleFillSchema } from "./battle-reducer/battle-codecs.ts";
import {
  battleResolutionHolesForTest,
  evasionFeature,
  concentrationSavingThrowFill,
  statBlockCatalog,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import { mediumAssassin } from "./assassin.test-support.ts";
import { battleAreaId } from "./identity.ts";
import type {
  BattleActiveEffect,
  BattleFill,
  BattleResolutionResult,
  BattleRuntimeSession,
  BattleState,
  BattleSubject,
  CombatantId,
} from "./index.ts";
import { sculptSpellsUnitRef } from "./sculpt-spells.test-support.ts";
import { damageRollFillWithGroups } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  battleObscurementZones,
  battleUnitRefWithSupportProfiles,
  decodeSpellRecordForTest,
  elapsedTimeTicks,
  endTurn,
  inspectRegisteredSpellMechanicsForTest,
  movementFeet,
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

const wallOfFireUnitId = "wall_of_fire";
const wallAreaId = battleAreaId("wall-of-fire-area");
const TARGET_HP = 100;

type AreaTrigger = "appearsInArea" | "firstEntryOnTurn" | "turnEndInArea";
type AreaFillValue = Extract<
  BattleFill,
  { readonly kind: "spellAreaChoice" }
>["value"];

const WALL: AreaFillValue = {
  kind: "anchoredPointOriginWallArea",
  areaId: wallAreaId,
  originAnchor: { kind: "tableSelectedPoint" },
};

function battle(
  input: Omit<Parameters<typeof spellBattle>[0], "preparedSpells"> = {},
) {
  return spellBattle({
    preparedSpells: [spellRecord(wallOfFireUnitId)],
    spellSlots: [
      { spellLevel: 4, count: 1 },
      { spellLevel: 5, count: 1 },
    ],
    targetHp: TARGET_HP,
    targetMaxHp: TARGET_HP,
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

function wallCast(
  session: BattleRuntimeSession,
  value: AreaFillValue = WALL,
  slotLevel: 4 | 5 = 4,
) {
  const act = spellAct({ session, spellId: wallOfFireUnitId, slotLevel });
  const { holeId } = requireHole(act.initialHoles, "spellAreaChoice");
  return resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [{ kind: "spellAreaChoice", holeId, value }],
  });
}

/** The wall is up and it is still its caster's turn. */
function withWall(session: BattleRuntimeSession = battle()): BattleState {
  return resolved(wallCast(session)).state;
}

function afterTurnOf(state: BattleState, actorId: CombatantId): BattleState {
  return resolved(endTurn({ state, actorId })).state;
}

/** The wall is up and the target's turn has begun. */
function onTargetsTurn(session: BattleRuntimeSession = battle()): BattleState {
  return afterTurnOf(withWall(session), spellCasterId);
}

function areaEffect(state: BattleState) {
  const effect = requireCombatant(state, spellCasterId).activeEffects.find(
    (
      candidate,
    ): candidate is Extract<
      BattleActiveEffect,
      { readonly kind: "persistentAreaSaveDamage" }
    > => candidate.kind === "persistentAreaSaveDamage",
  );
  if (effect === undefined) throw new Error("Expected an active wall.");
  return effect;
}

function areaTrigger(
  state: BattleState,
  kind: AreaTrigger,
  actorId: CombatantId = spellTargetId,
): BattleSubject {
  return {
    tag: "runtimeCommand",
    actorId,
    command: "persistentAreaSaveDamageSave",
    areaMembershipTrigger: {
      kind,
      areaId: wallAreaId,
      effectRef: areaEffect(state).effectRef,
    },
  };
}

/** The appearance save with its outcome given, and the damage dice if any. */
function appearance(
  state: BattleState,
  succeeded: boolean,
  dice?: readonly number[],
) {
  const subject = areaTrigger(state, "appearsInArea");
  const save = singleTargetSavingThrowOutcomeFill(
    requireResultHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "savingThrowOutcome",
    ),
    spellTargetId,
    succeeded,
  );
  const saved = resolveBattleSubject({ state, subject, fills: [save] });
  return dice === undefined
    ? saved
    : resolveBattleSubject({
        state,
        subject,
        fills: [
          save,
          damageRollFillWithGroups(requireResultHole(saved, "rolledDice"), [
            dice,
          ]),
        ],
      });
}

/** The damage without a save, with the dice given; any refusal comes back. */
function burn(
  state: BattleState,
  kind: Exclude<AreaTrigger, "appearsInArea">,
  actorId: CombatantId = spellTargetId,
  fills: readonly BattleFill[] = [],
): BattleResolutionResult {
  const subject = areaTrigger(state, kind, actorId);
  const asked = resolveBattleSubject({ state, subject, fills: [] });
  if (asked.tag !== "needsHoles") return asked;
  return resolveBattleSubject({
    state,
    subject,
    fills: [
      damageRollFillWithGroups(requireResultHole(asked, "rolledDice"), [
        FIVE_DICE,
      ]),
      ...fills,
    ],
  });
}

function hp(state: BattleState, id: CombatantId = spellTargetId): number {
  return Number(requireCombatant(state, id).hp);
}

// 5d8 = 21: an odd total, so half rounds down.
const FIVE_DICE = [5, 4, 4, 4, 4];
const FULL = 21;
const HALF = 10;
const STALE = { tag: "invalid", reason: "staleSubject" };

type OngoingMechanics = Extract<
  SpellRecord["mechanics"],
  { readonly family: "ongoing_effect" }
>;
type OngoingOperation = OngoingMechanics["operations"][number];

// The decoder checks the changed record.
type MechanicsChange = (mechanics: OngoingMechanics) => object;

function changedOperations(
  trigger: OngoingOperation["trigger"]["kind"],
  change: (operation: OngoingOperation) => object | null,
): MechanicsChange {
  return ({ operations }) => ({
    operations: operations.flatMap((operation) => {
      if (operation.trigger.kind !== trigger) return [operation];
      const changed = change(operation);
      return changed === null ? [] : [changed];
    }),
  });
}

function changedInitialPhase(change: object): MechanicsChange {
  return ({ initialPhase }) => ({
    initialPhase: { ...initialPhase, ...change },
  });
}

function admissionOf(change: MechanicsChange) {
  const base = spellRecord(wallOfFireUnitId);
  if (base.mechanics.family !== "ongoing_effect") {
    throw new Error("Expected Wall of Fire ongoing effect mechanics.");
  }
  return inspectRegisteredSpellMechanicsForTest(
    decodeSpellRecordForTest({
      ...base,
      id: "synthetic_burning_wall",
      mechanics: { ...base.mechanics, ...change(base.mechanics) },
    }),
  ).tag;
}

function withShape(
  change: (shape: Record<string, unknown>) => Record<string, unknown>,
): MechanicsChange {
  return ({ attachment }) => {
    if (
      attachment.kind !== "hole" ||
      attachment.value.kind !== "area" ||
      attachment.value.shape.kind !== "choice"
    ) {
      throw new Error("Expected a choice of wall shapes.");
    }
    const { shape } = attachment.value;
    return {
      attachment: {
        ...attachment,
        value: {
          ...attachment.value,
          shape: { ...shape, options: shape.options.map(change) },
        },
      },
    };
  };
}

describe("Wall of Fire cast", () => {
  test("asks for an opaque straight or ringed wall within 120 feet", () => {
    const session = battle();
    const act = spellAct({ session, spellId: wallOfFireUnitId, slotLevel: 4 });
    expect(requireHole(act.initialHoles, "spellAreaChoice").area).toStrictEqual(
      {
        kind: "pointOriginWall",
        maxLengthFeet: movementFeet(60),
        maxRingDiameterFeet: movementFeet(20),
        maxHeightFeet: movementFeet(20),
        thicknessFeet: movementFeet(1),
        opaque: true,
        damagingSideReachFeet: movementFeet(10),
      },
    );
    expect(spellHoleInvocation(session, act.initialHoles)).toMatchObject({
      procedure: "persistentAreaSaveDamage",
      lifecycle: { kind: "stationary" },
      hazard: { kind: "damageWithoutSaveAfterAppearance" },
      ability: "dex",
      rangeFeet: movementFeet(120),
      durationTicks: elapsedTimeTicks(10),
      damage: { expr: { dice: 5, dieSize: 8 }, damageType: "fire" },
    });
  });

  test("its area answer survives being saved and read back", () => {
    const act = spellAct({
      session: battle(),
      spellId: wallOfFireUnitId,
      slotLevel: 4,
    });
    const { holeId } = requireHole(act.initialHoles, "spellAreaChoice");
    const fill: BattleFill = { kind: "spellAreaChoice", holeId, value: WALL };
    const saved: unknown = JSON.parse(
      JSON.stringify(Schema.encodeSync(BattleFillSchema)(fill)),
    );
    expect(Schema.decodeUnknownSync(BattleFillSchema)(saved)).toEqual(fill);
  });

  test("takes the caster's Concentration, and is no zone of obscurement", () => {
    const cast = withWall();
    expect(requireCombatant(cast, spellCasterId).concentration).toMatchObject({
      effectKind: "spellEffect",
    });
    expect(battleObscurementZones(cast)).toEqual([]);
  });

  test("needs no sight of the surface: a Blinded caster can cast it", () => {
    expect(wallCast(battle({ casterConditions: ["blinded"] }))).toMatchObject({
      tag: "resolved",
    });
  });

  test("refuses an area that isn't a wall", () => {
    expect(
      wallCast(battle(), { ...WALL, kind: "anchoredPointOriginSphereArea" }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("a level 5 slot deals 6d8, on the save and without one", () => {
    const cast = resolved(wallCast(battle(), WALL, 5)).state;
    expect(requireResultHole(appearance(cast, false), "rolledDice").label).toBe(
      "appearance damage (6d8)",
    );
    const state = afterTurnOf(cast, spellCasterId);
    expect(
      requireResultHole(
        resolveBattleSubject({
          state,
          subject: areaTrigger(state, "turnEndInArea"),
          fills: [],
        }),
        "rolledDice",
      ).label,
    ).toBe("end-turn damage (6d8)");
  });
});

describe("Wall of Fire as it appears", () => {
  test("asks for a Dexterity save, then 5d8 Fire damage", () => {
    const state = withWall();
    expect(
      requireResultHole(
        resolveBattleSubject({
          state,
          subject: areaTrigger(state, "appearsInArea"),
          fills: [],
        }),
        "savingThrowOutcome",
      ),
    ).toMatchObject({ label: "appearance DEX save", ability: "dex" });
    expect(
      requireResultHole(appearance(state, false), "rolledDice"),
    ).toMatchObject({
      label: "appearance damage (5d8)",
      persistentAreaSaveDamage: { damage: { damageType: "fire" } },
    });
  });

  test.each([
    { succeeded: false, damage: FULL },
    { succeeded: true, damage: HALF },
  ])("deals $damage when the save's success is $succeeded", (scenario) => {
    const after = resolved(
      appearance(withWall(), scenario.succeeded, FIVE_DICE),
    ).state;
    expect(hp(after)).toBe(TARGET_HP - scenario.damage);
    expect(
      resolveBattleSubject({
        state: after,
        subject: areaTrigger(after, "appearsInArea"),
        fills: [],
      }),
    ).toMatchObject(STALE);
  });

  test("only happens on the turn it is cast", () => {
    const state = onTargetsTurn();
    expect(
      resolveBattleSubject({
        state,
        subject: areaTrigger(state, "appearsInArea"),
        fills: [],
      }),
    ).toMatchObject(STALE);
  });
});

describe("Wall of Fire and Evasion", () => {
  function againstRogue() {
    const unit = unitLibrary.requireUnit("rogue_evasion");
    return withWall(
      battle({
        targetClassLevels: [{ className: "rogue", level: 7 }],
        targetUnitFeatures: [evasionFeature()],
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
  }

  test("a success on the appearance save takes no damage, so none is rolled", () => {
    const saved = resolved(appearance(againstRogue(), true)).state;
    expect(hp(saved)).toBe(TARGET_HP);
    expect(areaEffect(saved)).toMatchObject({ savedThisTurn: [spellTargetId] });
  });

  test("a failure takes half", () => {
    const failed = resolved(appearance(againstRogue(), false, FIVE_DICE)).state;
    expect(hp(failed)).toBe(TARGET_HP - HALF);
  });

  test("an Assassin's trait works the same", () => {
    const state = withWall(battle({ targetStatBlock: mediumAssassin }));
    const before = hp(state);
    expect(hp(resolved(appearance(state, true)).state)).toBe(before);
    expect(hp(resolved(appearance(state, false, FIVE_DICE)).state)).toBe(
      before - HALF,
    );
  });

  test("the damage without a save is not halved", () => {
    const state = afterTurnOf(againstRogue(), spellCasterId);
    expect(hp(resolved(burn(state, "turnEndInArea")).state)).toBe(
      TARGET_HP - FULL,
    );
  });
});

test("an Evoker chooses no creature to protect from the wall yet (ASSUMPTIONS A164)", () => {
  const session = battle({
    casterClassLevels: [{ className: "wizard", level: 7 }],
    casterUnitRefs: [sculptSpellsUnitRef()],
  });
  expect(
    spellAct({
      session,
      spellId: wallOfFireUnitId,
      slotLevel: 4,
    }).initialHoles.map(({ kind }) => kind),
  ).toEqual(["spellAreaChoice"]);
  const state = withWall(session);
  const save = requireResultHole(
    resolveBattleSubject({
      state,
      subject: areaTrigger(state, "appearsInArea"),
      fills: [],
    }),
    "savingThrowOutcome",
  );
  expect(save.targetAutomaticSuccesses).toBeUndefined();
});

describe("Wall of Fire after it appeared", () => {
  test.each(["firstEntryOnTurn", "turnEndInArea"] as const)(
    "deals its damage without a save on %s",
    (kind) => {
      const state = onTargetsTurn();
      const asked = resolveBattleSubject({
        state,
        subject: areaTrigger(state, kind),
        fills: [],
      });
      if (asked.tag !== "needsHoles") throw new Error(asked.tag);
      expect(
        battleResolutionHolesForTest(asked).map(({ kind }) => kind),
      ).toEqual(["rolledDice"]);
      expect(hp(resolved(burn(state, kind)).state)).toBe(TARGET_HP - FULL);
    },
  );

  test("its Fire damage keeps a Hydra's heads from growing", () => {
    const session = battle({
      targetStatBlock: assertStatBlockForTest(
        statBlockCatalog,
        statBlockId("stat_block_hydra"),
      ),
    });
    const { origin } = requireCombatant(
      resolved(burn(onTargetsTurn(session), "firstEntryOnTurn")).state,
      spellTargetId,
    );
    expect(origin).toMatchObject({
      execution: {
        multipleHeads: { damageTakenThisTurn: FULL, growthPrevented: true },
      },
    });
  });

  test("burns a creature that enters it and ends the same turn by it twice", () => {
    const entered = resolved(burn(onTargetsTurn(), "firstEntryOnTurn")).state;
    const ended = resolved(burn(entered, "turnEndInArea")).state;
    expect(hp(ended)).toBe(TARGET_HP - 2 * FULL);
    expect(burn(ended, "firstEntryOnTurn")).toMatchObject(STALE);
    expect(burn(ended, "turnEndInArea")).toMatchObject(STALE);
  });

  test.each(["firstEntryOnTurn", "turnEndInArea"] as const)(
    "burns a creature only once a turn on %s",
    (kind) => {
      const burned = resolved(burn(onTargetsTurn(), kind)).state;
      expect(burn(burned, kind)).toMatchObject(STALE);
    },
  );

  test("burns again on a later turn", () => {
    const burned = resolved(burn(onTargetsTurn(), "firstEntryOnTurn")).state;
    const later = afterTurnOf(burned, spellTargetId);
    expect(areaEffect(later)).toMatchObject({
      damagedWithoutSaveThisTurn: { firstEntryOnTurn: [], turnEndInArea: [] },
    });
    expect(hp(resolved(burn(later, "firstEntryOnTurn")).state)).toBe(
      TARGET_HP - 2 * FULL,
    );
  });

  test("the save as it appears doesn't use up the turn's burn on entry, nor the burn the save", () => {
    const saved = resolved(appearance(withWall(), false, FIVE_DICE)).state;
    expect(hp(resolved(burn(saved, "firstEntryOnTurn")).state)).toBe(
      TARGET_HP - 2 * FULL,
    );
    const burned = resolved(burn(withWall(), "firstEntryOnTurn")).state;
    expect(hp(resolved(appearance(burned, false, FIVE_DICE)).state)).toBe(
      TARGET_HP - 2 * FULL,
    );
  });

  test("refuses a save for the damage it deals without one", () => {
    const cast = withWall();
    const save = singleTargetSavingThrowOutcomeFill(
      requireResultHole(
        resolveBattleSubject({
          state: cast,
          subject: areaTrigger(cast, "appearsInArea"),
          fills: [],
        }),
        "savingThrowOutcome",
      ),
      spellTargetId,
      true,
    );
    expect(burn(cast, "firstEntryOnTurn", spellTargetId, [save])).toMatchObject(
      { tag: "invalid", reason: "invalidFill" },
    );
  });

  test.each([true, false])(
    "can break its own caster's Concentration (kept: %s)",
    (keeps) => {
      const cast = withWall(battle({ casterHp: 50, casterMaxHp: 50 }));
      const asked = burn(cast, "turnEndInArea", spellCasterId);
      const after = resolved(
        burn(cast, "turnEndInArea", spellCasterId, [
          concentrationSavingThrowFill(
            requireResultHole(asked, "concentrationSavingThrow"),
            keeps,
          ),
        ]),
      ).state;
      expect(hp(after, spellCasterId)).toBe(50 - FULL);
      expect(
        requireCombatant(after, spellCasterId).activeEffects.some(
          ({ kind }) => kind === "persistentAreaSaveDamage",
        ),
      ).toBe(keeps);
    },
  );
});

describe("burning wall admission", () => {
  const END_TURN = "on_creature_ends_turn_within_distance_of_area";

  test("admits the shape whatever its record is called", () => {
    expect(admissionOf(() => ({}))).toBe("admitted");
  });

  test.each<[string, MechanicsChange]>([
    ["another level", () => ({ level: 5 })],
    ["another casting time", () => ({ castingTime: { kind: "bonus_action" } })],
    ["another range", () => ({ range: { kind: "point", feet: 60 } })],
    [
      "a longer duration",
      () => ({
        duration: {
          kind: "concentration",
          upTo: { unit: "minute", amount: 10 },
        },
      }),
    ],
    ["a thicker wall", withShape((shape) => ({ ...shape, thicknessFeet: 5 }))],
    [
      "a Cylinder for the ring",
      withShape((shape) =>
        shape["kind"] === "wall_ring"
          ? { kind: "cylinder", radiusFeet: 10, heightFeet: 20 }
          : shape,
      ),
    ],
    ["a Strength save as it appears", changedInitialPhase({ ability: "str" })],
    [
      "nothing on a success",
      changedInitialPhase({ onSuccess: { kind: "none" } }),
    ],
    [
      "one save a turn",
      changedInitialPhase({
        usageLimit: { kind: "once_per_turn", limitGroup: "wall_of_fire_burn" },
      }),
    ],
    ["a wall that isn't opaque", changedOperations("passive", () => null)],
    [
      "no damage on entry",
      changedOperations("on_creature_enters_area", () => null),
    ],
    ["no damage on ending a turn", changedOperations(END_TURN, () => null)],
    [
      "damage on both sides",
      changedOperations(END_TURN, (operation) => ({
        ...operation,
        trigger: { kind: END_TURN, distanceFeet: 10 },
      })),
    ],
    [
      "damage farther from its side",
      changedOperations(END_TURN, (operation) => ({
        ...operation,
        trigger: { ...operation.trigger, distanceFeet: 15 },
      })),
    ],
    [
      "another damage type on entry",
      changedOperations("on_creature_enters_area", (operation) => ({
        ...operation,
        effect: { ...operation.effect, damageType: "cold" },
      })),
    ],
    [
      "damage on every entry",
      changedOperations("on_creature_enters_area", (operation) => ({
        effect: operation.effect,
        trigger: operation.trigger,
      })),
    ],
    [
      "a limit group on entry",
      changedOperations("on_creature_enters_area", (operation) => ({
        ...operation,
        usageLimit: { kind: "once_per_turn", limitGroup: "burn" },
      })),
    ],
    [
      "a limit on ending a turn",
      changedOperations(END_TURN, (operation) => ({
        ...operation,
        usageLimit: { kind: "once_per_turn" },
      })),
    ],
    [
      "one limit for entering and ending a turn",
      ({ operations }) => ({
        operations: operations.map((operation) =>
          operation.effect.kind === "damage"
            ? {
                ...operation,
                usageLimit: { kind: "once_per_turn", limitGroup: "burn" },
              }
            : operation,
        ),
      }),
    ],
    [
      "a second operation of the same kind",
      ({ operations }) => ({ operations: [...operations, ...operations] }),
    ],
  ])("rejects %s", (_name, change) => {
    expect(admissionOf(change)).toBe("rejected");
  });
});
