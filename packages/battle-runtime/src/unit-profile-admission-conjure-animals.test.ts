// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L3-CONJURE-ANIMALS conjure_animals
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-caster-move-reposition-save-damage
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CASTER_MOVE_REPOSITION_SAVE_DAMAGE
//
// RAW: .references/srd-5.2.1/spells.md, "Conjure Animals": "You conjure nature
// spirits that appear as a Large pack of spectral, intangible animals in an
// unoccupied space you can see within range." "You have Advantage on Strength
// saving throws while you're within 5 feet of the pack, and when you move on
// your turn, you can also move the pack up to 30 feet to an unoccupied space
// you can see. Whenever the pack moves within 10 feet of a creature you can
// see and whenever a creature you can see enters a space within 10 feet of the
// pack or ends its turn there, you can force that creature to make a Dexterity
// saving throw. On a failed save, the creature takes 3d10 Slashing damage. A
// creature makes this save only once per turn." How the pack's move and its
// saves are read is ASSUMPTIONS.md A150.
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { statBlockId } from "@dnd/shared/game-facts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import type { SpellRecord } from "@dnd/surface/surface/types";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import { mediumAssassin } from "./assassin.test-support.ts";
import {
  castConfusion,
  confusionUnitId,
  turnWithRolls,
  withState,
} from "./confusion.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  BattleFillSchema,
  BattleHoleSchema,
  BattleSnapshotSchema,
} from "./battle-reducer/battle-codecs.ts";
import {
  battleResolutionHolesForTest,
  damageRollFillWithGroups,
  movementFill,
  statBlockCatalog,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { snapshotBattle } from "./battle-reducer/battle-snapshot.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { deathSavingThrowHole } from "./battle-reducer/damage-apply.ts";
import type { ObserverSightSpatialFacts } from "./battle-reducer/observer-sight.ts";
import {
  AGAINST_NONMAGICAL_EFFECT,
  savingThrowContributions,
  savingThrowRollModeFromContributions,
} from "./battle-reducer/saving-throw-modifier-collector.ts";
import { POINT_IN_PLAIN_VIEW } from "./call-lightning.test-support.ts";
import { characterRetainedSpellProcedureExecution } from "./character-execution-queries.ts";
import { battleAreaId, combatantId } from "./identity.ts";
import type {
  BattleActiveEffect,
  BattleFill,
  BattleResolutionResult,
  BattleRuntimeSession,
  BattleState,
  BattleSubject,
  CombatantId,
} from "./index.ts";
import {
  headGrowthPrevented,
  hydraStatBlock,
  withHeadGrowthPreventedBy,
} from "./multiple-heads-damage-type.test-support.ts";
import { glyphStoredSpellRelease } from "./procedure-execution/glyph-stored-spell.ts";
import {
  breakBattleConcentration,
  decodeSpellRecordForTest,
  discoverBattleActCandidates,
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

const packUnitId = "conjure_animals";
const packAreaId = battleAreaId("conjure-animals-pack");
const bystanderId = combatantId("conjure-animals-bystander");
const TARGET_HP = 100;

type SaveTrigger = "areaMovesIntoSpace" | "firstEntryOnTurn" | "turnEndInArea";
type BattleInput = Partial<Parameters<typeof spellBattle>[0]>;
type AreaFillValue = Extract<
  BattleFill,
  { readonly kind: "spellAreaChoice" }
>["value"];
type PackEffect = Extract<
  BattleActiveEffect,
  {
    readonly kind: "persistentAreaSaveDamage";
    readonly lifecycle: "casterMoveReposition";
  }
>;

const PACK_BATTLE = {
  preparedSpells: [spellRecord(packUnitId)],
  spellSlots: [
    { spellLevel: 3, count: 1 },
    { spellLevel: 5, count: 1 },
  ],
  targetHp: TARGET_HP,
  targetMaxHp: TARGET_HP,
} satisfies BattleInput;

function battle(input: BattleInput = {}): BattleRuntimeSession {
  return spellBattle({ ...PACK_BATTLE, ...input });
}

function resolved(result: BattleResolutionResult): BattleState {
  if (result.tag !== "resolved") {
    throw new Error(
      result.tag === "invalid"
        ? result.message
        : `Expected resolution, got ${JSON.stringify(battleResolutionHolesForTest(result))}.`,
    );
  }
  return result.state;
}

function visibleSpace(
  casterSightFacts: ObserverSightSpatialFacts = POINT_IN_PLAIN_VIEW,
): Extract<
  AreaFillValue,
  { readonly kind: "unoccupiedSpaceOriginEmanationArea" }
> {
  return {
    kind: "unoccupiedSpaceOriginEmanationArea",
    areaId: packAreaId,
    casterSightFacts,
  };
}

function packCast(
  session: BattleRuntimeSession,
  value: AreaFillValue = visibleSpace(),
  slotLevel: 3 | 5 = 3,
) {
  const act = spellAct({ session, spellId: packUnitId, slotLevel });
  const { holeId } = requireHole(act.initialHoles, "spellAreaChoice");
  return resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [{ kind: "spellAreaChoice", holeId, value }],
  });
}

/** The pack is there and it is still its caster's turn. */
function withPack(
  session: BattleRuntimeSession = battle(),
  slotLevel: 3 | 5 = 3,
): BattleState {
  return resolved(packCast(session, visibleSpace(), slotLevel));
}

function nextTurn(state: BattleState): BattleState {
  return resolved(endTurn({ state, actorId: currentActorId(state) }));
}

function packs(state: BattleState): readonly PackEffect[] {
  return requireCombatant(state, spellCasterId).activeEffects.filter(
    (effect): effect is PackEffect =>
      effect.kind === "persistentAreaSaveDamage" &&
      effect.lifecycle === "casterMoveReposition",
  );
}

function pack(state: BattleState): PackEffect {
  const [effect, ...others] = packs(state);
  if (effect === undefined) throw new Error("Expected the pack.");
  expect(others).toEqual([]);
  return effect;
}

/** The creature whose turn it is walks this far. */
function walked(state: BattleState, distanceFeet: number): BattleState {
  const subject = {
    tag: "runtimeCommand",
    actorId: currentActorId(state),
    command: "move",
  } as const;
  const hole = requireResultHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "movement",
  );
  return resolved(
    resolveBattleSubject({
      state,
      subject,
      fills: [
        movementFill(hole, { distanceFeet, provokedOpportunityAttacks: [] }),
      ],
    }),
  );
}

function packMoveSubject(state: BattleState, actorId = spellCasterId) {
  const { areaId, effectRef } = pack(state);
  return {
    tag: "runtimeCommand",
    actorId,
    command: "movableZoneReposition",
    areaId,
    effectRef,
  } as const satisfies BattleSubject;
}

function packMoveActs(state: BattleState) {
  return discoverBattleActCandidates(state).filter(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "movableZoneReposition",
  );
}

/** The caster moves the pack this far, into a space it sees. */
function packMoved(
  state: BattleState,
  moveFeet: number,
  casterSightFacts: ObserverSightSpatialFacts | null = POINT_IN_PLAIN_VIEW,
) {
  const subject = packMoveSubject(state);
  const { holeId } = requireResultHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "movableZoneRepositionMovement",
  );
  return resolveBattleSubject({
    state,
    subject,
    fills: [
      {
        kind: "movableZoneRepositionMovement",
        holeId,
        value: {
          moveFeet: movementFeet(moveFeet),
          ...(casterSightFacts === null ? {} : { casterSightFacts }),
        },
      },
    ],
  });
}

/** The pack on its caster's turn, once the caster has moved it. */
function withMovedPack(session: BattleRuntimeSession = battle()): BattleState {
  return resolved(packMoved(walked(withPack(session), 5), 30));
}

function saveSubject(
  state: BattleState,
  kind: SaveTrigger,
  actorId: CombatantId = spellTargetId,
  casterSightFacts?: ObserverSightSpatialFacts,
) {
  const { areaId, effectRef } = pack(state);
  return {
    tag: "runtimeCommand",
    actorId,
    command: "persistentAreaSaveDamageSave",
    areaMembershipTrigger: { kind, areaId, effectRef },
    ...(casterSightFacts === undefined ? {} : { casterSightFacts }),
  } as const satisfies BattleSubject;
}

/** The creature fails the save and takes the damage these dice show. */
function failedSave(
  state: BattleState,
  kind: SaveTrigger,
  dice: readonly number[],
  actorId: CombatantId = spellTargetId,
): BattleState {
  const subject = saveSubject(state, kind, actorId);
  const save = singleTargetSavingThrowOutcomeFill(
    requireResultHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "savingThrowOutcome",
    ),
    actorId,
    false,
  );
  const roll = damageRollFillWithGroups(
    requireResultHole(
      resolveBattleSubject({ state, subject, fills: [save] }),
      "rolledDice",
    ),
    [[...dice]],
  );
  return resolved(
    resolveBattleSubject({ state, subject, fills: [save, roll] }),
  );
}

function hp(state: BattleState, id: CombatantId = spellTargetId): number {
  return Number(requireCombatant(state, id).hp);
}

function packAura(state: BattleState) {
  const [aura, ...others] = snapshotBattle(state).emanationAuras;
  if (aura === undefined) throw new Error("Expected the pack's area.");
  expect(others).toEqual([]);
  return aura;
}

function nearPackReport(
  state: BattleState,
  memberIds: readonly CombatantId[],
): BattleResolutionResult {
  return resolveBattleSubject({
    state,
    subject: {
      tag: "runtimeCommand",
      actorId: currentActorId(state),
      command: "reportEmanationAuraMembers",
      originId: spellCasterId,
      auraRef: packAura(state).auraRef,
      memberIds,
    },
    fills: [],
  });
}

function saveRollMode(
  state: BattleState,
  ability: "str" | "dex",
  id: CombatantId = spellCasterId,
) {
  return savingThrowRollModeFromContributions(
    savingThrowContributions(state, requireCombatant(state, id), {
      ability,
      against: AGAINST_NONMAGICAL_EFFECT,
    }),
  );
}

type OngoingMechanics = Extract<
  SpellRecord["mechanics"],
  { readonly family: "ongoing_effect" }
>;
type OngoingOperation = OngoingMechanics["operations"][number];
// The decoder checks the changed record.
type MechanicsChange = (mechanics: OngoingMechanics) => object;

const SAVE_INDEXES = [2, 3, 4];

function changedOperations(
  indexes: readonly number[],
  change: (operation: OngoingOperation) => object,
): MechanicsChange {
  return ({ operations }) => ({
    operations: operations.map((operation, index) =>
      indexes.includes(index) ? change(operation) : operation,
    ),
  });
}

function changedEffects(
  indexes: readonly number[],
  change: object,
): MechanicsChange {
  return changedOperations(indexes, (operation) => ({
    ...operation,
    effect: { ...operation.effect, ...change },
  }));
}

function inspectionOf(change: MechanicsChange) {
  const base = spellRecord(packUnitId);
  if (base.mechanics.family !== "ongoing_effect") {
    throw new Error("Expected ongoing effect mechanics.");
  }
  return inspectRegisteredSpellMechanicsForTest(
    decodeSpellRecordForTest({
      ...base,
      id: "synthetic_pack",
      mechanics: { ...base.mechanics, ...change(base.mechanics) },
    }),
  );
}

describe("Conjure Animals cast", () => {
  test("asks for an unoccupied space within 60 feet for a Large pack", () => {
    const session = battle();
    const act = spellAct({ session, spellId: packUnitId, slotLevel: 3 });
    expect(requireHole(act.initialHoles, "spellAreaChoice").area).toStrictEqual(
      {
        kind: "unoccupiedSpaceOriginEmanation",
        occupantSize: "large",
        radiusFeet: movementFeet(10),
      },
    );
    expect(spellHoleInvocation(session, act.initialHoles)).toMatchObject({
      procedure: "persistentAreaSaveDamage",
      lifecycle: {
        kind: "casterMoveReposition",
        maxMoveFeet: movementFeet(30),
        casterSavingThrowAdvantage: {
          ability: "str",
          withinFeet: movementFeet(5),
        },
      },
      ability: "dex",
      rangeFeet: movementFeet(60),
      durationTicks: elapsedTimeTicks(100),
      damage: { damageType: "slashing" },
    });
  });

  test("puts the pack there with Concentration and without a save", () => {
    const state = withPack();
    expect(requireCombatant(state, spellCasterId).concentration).not.toBeNull();
    expect(pack(state)).toMatchObject({
      areaId: packAreaId,
      savedThisTurn: [],
      movedFeetThisTurn: 0,
      expiresAt: { kind: "concentration" },
    });
    expect(hp(state)).toBe(TARGET_HP);
  });

  test("the pack goes when Concentration ends", () => {
    const state = breakBattleConcentration(withPack(), spellCasterId);
    expect(packs(state)).toEqual([]);
    expect(snapshotBattle(state).emanationAuras).toEqual([]);
  });

  test.each<[string, AreaFillValue]>([
    [
      "a space out of sight",
      visibleSpace({ ...POINT_IN_PLAIN_VIEW, hasSightLine: false }),
    ],
    [
      "a space more than 60 feet away",
      visibleSpace({
        ...POINT_IN_PLAIN_VIEW,
        distanceFeet: movementFeet(65),
      }),
    ],
    [
      "an area around the caster",
      { kind: "selfEmanationArea", areaId: packAreaId },
    ],
  ])("refuses %s", (_name, value) => {
    expect(packCast(battle(), value)).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
    });
  });

  test("Glyph of Warding can't store it", () => {
    const session = battle();
    const act = spellAct({ session, spellId: packUnitId, slotLevel: 3 });
    const caster = requireCombatant(session.state, spellCasterId);
    if (caster.origin.kind !== "character") {
      throw new Error("Expected a character caster.");
    }
    const execution = characterRetainedSpellProcedureExecution(
      caster.origin.execution,
      act.subject.procedureRef,
    );
    if (execution === undefined) throw new Error("Expected the procedure.");
    expect(glyphStoredSpellRelease(execution)).toBeNull();
  });
});

describe("Conjure Animals' saves", () => {
  test.each<[SaveTrigger, () => BattleState]>([
    ["areaMovesIntoSpace", withMovedPack],
    ["firstEntryOnTurn", () => nextTurn(withPack())],
    ["turnEndInArea", () => nextTurn(withPack())],
  ])("%s: a Dexterity save against 3d10 Slashing damage", (trigger, at) => {
    const state = at();
    const subject = saveSubject(state, trigger);
    const save = requireResultHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "savingThrowOutcome",
    );
    expect(save).toMatchObject({
      label: expect.stringContaining("DEX save"),
      persistentAreaSaveDamage: {
        topology: "casterMoveReposition",
        save: { ability: "dex" },
      },
    });
    const failed = failedSave(state, trigger, [10, 7, 4]);
    expect(hp(failed)).toBe(TARGET_HP - 21);
    expect(pack(failed).savedThisTurn).toEqual([spellTargetId]);
  });

  test("a success takes no damage and asks for no roll", () => {
    const state = nextTurn(withPack());
    const subject = saveSubject(state, "firstEntryOnTurn");
    const save = singleTargetSavingThrowOutcomeFill(
      requireResultHole(
        resolveBattleSubject({ state, subject, fills: [] }),
        "savingThrowOutcome",
      ),
      spellTargetId,
      true,
    );
    const after = resolved(
      resolveBattleSubject({ state, subject, fills: [save] }),
    );
    expect(hp(after)).toBe(TARGET_HP);
    expect(pack(after).savedThisTurn).toEqual([spellTargetId]);
  });

  // RAW: classes.md, "Evasion", is about a save "to take only half damage",
  // and a save against the pack is for none.
  test("Evasion leaves a failed save's damage whole", () => {
    const state = nextTurn(
      withPack(battle({ targetStatBlock: mediumAssassin })),
    );
    const failed = failedSave(state, "firstEntryOnTurn", [10, 7, 4]);
    expect(hp(state) - hp(failed)).toBe(21);
  });

  test("its damage is Slashing damage to a creature that takes it", () => {
    const state = nextTurn(
      withPack(battle({ targetStatBlock: hydraStatBlock })),
    );
    const noted = (damageType: "slashing" | "fire") =>
      headGrowthPrevented(
        failedSave(
          withHeadGrowthPreventedBy(state, spellTargetId, damageType),
          "firstEntryOnTurn",
          [10, 7, 4],
        ),
        spellTargetId,
      );
    expect(noted("slashing")).toBe(true);
    expect(noted("fire")).toBe(false);
  });

  test("a higher slot adds 1d10 per level above 3", () => {
    const state = failedSave(
      nextTurn(withPack(battle(), 5)),
      "firstEntryOnTurn",
      [10, 10, 10, 10, 10],
    );
    expect(hp(state)).toBe(TARGET_HP - 50);
  });

  test("once per turn over all three triggers, and again on the next turn", () => {
    const first = failedSave(withMovedPack(), "areaMovesIntoSpace", [1, 1, 1]);
    for (const trigger of ["areaMovesIntoSpace", "firstEntryOnTurn"] as const) {
      expect(
        resolveBattleSubject({
          state: first,
          subject: saveSubject(first, trigger),
          fills: [],
        }),
      ).toMatchObject({
        tag: "invalid",
        message: expect.stringContaining(
          "already resolved for this target this turn",
        ),
      });
    }
    const second = failedSave(nextTurn(first), "turnEndInArea", [1, 1, 1]);
    expect(hp(second)).toBe(TARGET_HP - 6);
  });

  test("one creature's save leaves another's", () => {
    const state = failedSave(
      withMovedPack(battle({ extraTargetIds: [bystanderId] })),
      "areaMovesIntoSpace",
      [1, 1, 1],
    );
    const both = failedSave(
      state,
      "areaMovesIntoSpace",
      [2, 2, 2],
      bystanderId,
    );
    expect(pack(both).savedThisTurn).toEqual([spellTargetId, bystanderId]);
  });

  test.each([
    ["the caster is Blinded", spellCasterId, "blinded"],
    ["the creature is Invisible", spellTargetId, "invisible"],
  ] as const)("none is forced when %s", (_name, creatureId, condition) => {
    const seen = withMovedPack();
    const creature = requireCombatant(seen, creatureId);
    if (creature.positiveHpUnconscious !== null) {
      throw new Error("Expected a creature that is awake.");
    }
    const state: BattleState = {
      ...seen,
      combatants: new Map(seen.combatants).set(creatureId, {
        ...creature,
        standaloneConditions: applyCondition(
          creature.standaloneConditions,
          condition,
        ),
      }),
    };
    expect(
      resolveBattleSubject({
        state,
        subject: saveSubject(state, "areaMovesIntoSpace"),
        fills: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: "The caster cannot see this area's save target.",
    });
  });

  test("reads the caster's view of the creature from the table", () => {
    const state = withMovedPack();
    const save = (casterSightFacts: ObserverSightSpatialFacts) =>
      resolveBattleSubject({
        state,
        subject: saveSubject(
          state,
          "areaMovesIntoSpace",
          spellTargetId,
          casterSightFacts,
        ),
        fills: [],
      }).tag;
    // Far from the caster is no reason to refuse: the pack is near it.
    expect(
      save({ ...POINT_IN_PLAIN_VIEW, distanceFeet: movementFeet(90) }),
    ).toBe("needsHoles");
    expect(save({ ...POINT_IN_PLAIN_VIEW, hasSightLine: false })).toBe(
      "invalid",
    );
  });

  test("only a pack moved this turn has moved near a creature", () => {
    const refusal = (state: BattleState) =>
      resolveBattleSubject({
        state,
        subject: saveSubject(state, "areaMovesIntoSpace"),
        fills: [],
      });
    for (const state of [walked(withPack(), 5), nextTurn(withMovedPack())]) {
      expect(refusal(state)).toMatchObject({
        tag: "invalid",
        message: expect.stringContaining("hasn't moved this turn"),
      });
    }
  });

  test("the pack appearing near a creature gives no save", () => {
    const state = withPack();
    const { areaId, effectRef } = pack(state);
    expect(
      resolveBattleSubject({
        state,
        subject: {
          tag: "runtimeCommand",
          actorId: spellTargetId,
          command: "persistentAreaSaveDamageSave",
          areaMembershipTrigger: { kind: "appearsInArea", areaId, effectRef },
        },
        fills: [],
      }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
  });

  test.each(["enemyFirstEntryOnTurn", "enemyTurnStartInArea"] as const)(
    "%s, a trigger of areas that affect enemies alone, gives no save",
    (kind) => {
      const state = nextTurn(withPack());
      const { areaId, effectRef } = pack(state);
      expect(
        resolveBattleSubject({
          state,
          subject: {
            tag: "runtimeCommand",
            actorId: spellTargetId,
            command: "persistentAreaSaveDamageSave",
            areaMembershipTrigger: { kind, areaId, effectRef },
          },
          fills: [],
        }),
      ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
    },
  );

  test("two packs near one creature ask it for one save, against the more recent", () => {
    const session = battle({
      extraTargetIds: [bystanderId],
      extraTargetSpellcasting: wizardSpellcasting({
        preparedSpells: [spellRecord(packUnitId)],
        spellSlots: [{ spellLevel: 3, count: 1 }],
      }),
    });
    const secondTurn = nextTurn(nextTurn(withPack(session)));
    expect(currentActorId(secondTurn)).toBe(bystanderId);
    const act = spellAct({
      session: battleRuntimeSessionForTest({ ...session, state: secondTurn }),
      spellId: packUnitId,
      slotLevel: 3,
    });
    const { holeId } = requireHole(act.initialHoles, "spellAreaChoice");
    const state = resolved(
      resolveBattleSubject({
        state: secondTurn,
        subject: act.subject,
        fills: [
          {
            kind: "spellAreaChoice",
            holeId,
            value: {
              ...visibleSpace(),
              areaId: battleAreaId("conjure-animals-second-pack"),
            },
          },
        ],
      }),
    );
    const newer = requireCombatant(state, bystanderId).activeEffects.find(
      ({ kind }) => kind === "persistentAreaSaveDamage",
    );
    if (newer === undefined) throw new Error("Expected the second pack.");
    const against = (
      holdsSaver: boolean,
      casterSightFacts?: ObserverSightSpatialFacts,
    ) =>
      resolveBattleSubject({
        state,
        subject: {
          ...saveSubject(state, "firstEntryOnTurn"),
          sameSpellAreaMembership: [
            {
              effectRef: newer.effectRef,
              holdsSaver,
              ...(casterSightFacts === undefined ? {} : { casterSightFacts }),
            },
          ],
        },
        fills: [],
      });
    expect(against(true)).toMatchObject({
      tag: "invalid",
      message: expect.stringContaining("more recent, casting of this spell"),
    });
    expect(against(false).tag).toBe("needsHoles");
    // The newer pack's caster must see the creature, however far away it is.
    const farInView = {
      ...POINT_IN_PLAIN_VIEW,
      distanceFeet: movementFeet(90),
    };
    expect(against(true, farInView)).toMatchObject({
      tag: "invalid",
      message: expect.stringContaining("more recent, casting of this spell"),
    });
    expect(against(true, { ...farInView, hasSightLine: false }).tag).toBe(
      "needsHoles",
    );
  });
});

describe("moving the pack", () => {
  test("is offered once the caster has moved on its turn, for 30 feet", () => {
    const still = withPack();
    expect(packMoveActs(still)).toEqual([]);
    const [act, ...others] = packMoveActs(walked(still, 5));
    expect(others).toEqual([]);
    expect(act).toMatchObject({
      subject: packMoveSubject(still),
      initialHoles: [
        {
          kind: "movableZoneRepositionMovement",
          movableZone: {
            areaId: packAreaId,
            maxMoveFeet: 30,
            destination: "unoccupiedSpaceCasterSees",
          },
        },
      ],
    });
  });

  test("takes no action, Bonus Action or movement", () => {
    const before = walked(withPack(), 5);
    const after = resolved(packMoved(before, 30));
    const { activeEffects: _before, ...casterBefore } = requireCombatant(
      before,
      spellCasterId,
    );
    const { activeEffects: _after, ...casterAfter } = requireCombatant(
      after,
      spellCasterId,
    );
    expect(casterAfter).toEqual(casterBefore);
    expect(after.currentTurnResources).toEqual(before.currentTurnResources);
  });

  test("shares its 30 feet over the turn's parts", () => {
    const first = resolved(packMoved(walked(withPack(), 5), 20));
    expect(pack(first).movedFeetThisTurn).toBe(20);
    expect(packMoved(first, 11)).toMatchObject({
      tag: "invalid",
      message:
        "Movable zone reposition movement distance exceeds the spell's maximum.",
    });
    const second = resolved(packMoved(first, 10));
    expect(packMoveActs(second)).toEqual([]);
    expect(
      resolveBattleSubject({
        state: second,
        subject: packMoveSubject(second),
        fills: [],
      }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
  });

  test("isn't possible on another creature's turn, and starts over on the caster's next", () => {
    const targetTurn = walked(
      nextTurn(resolved(packMoved(walked(withPack(), 5), 30))),
      5,
    );
    expect(packMoveActs(targetTurn)).toEqual([]);
    for (const [actorId, reason] of [
      [spellCasterId, "wrongActor"],
      [spellTargetId, "staleSubject"],
    ] as const) {
      expect(
        resolveBattleSubject({
          state: targetTurn,
          subject: packMoveSubject(targetTurn, actorId),
          fills: [],
        }),
      ).toMatchObject({ tag: "invalid", reason });
    }
    const casterTurn = nextTurn(targetTurn);
    expect(currentActorId(casterTurn)).toBe(spellCasterId);
    expect(pack(casterTurn).movedFeetThisTurn).toBe(0);
    expect(packMoveActs(casterTurn)).toEqual([]);
    expect(packMoveActs(walked(casterTurn, 5))).toHaveLength(1);
  });

  test.each<[string, number, ObserverSightSpatialFacts | null, string]>([
    [
      "farther than 30 feet",
      31,
      POINT_IN_PLAIN_VIEW,
      "Movable zone reposition movement distance exceeds the spell's maximum.",
    ],
    [
      "nowhere",
      0,
      POINT_IN_PLAIN_VIEW,
      "Movable zone reposition movement distance must be a positive integer.",
    ],
    [
      "without the caster's view of the space",
      30,
      null,
      "The space the area moves to must be one its caster sees: supply casterSightFacts.",
    ],
    [
      "to a space the caster can't see",
      30,
      { ...POINT_IN_PLAIN_VIEW, hasSightLine: false },
      "The caster must see the unoccupied space the pack moves to.",
    ],
  ])("refuses to move it %s", (_name, moveFeet, sight, message) => {
    expect(packMoved(walked(withPack(), 5), moveFeet, sight)).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message,
    });
  });

  test("refuses fills that aren't its one move", () => {
    const state = walked(withPack(), 5);
    const subject = packMoveSubject(state);
    const { holeId } = requireResultHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "movableZoneRepositionMovement",
    );
    const move = {
      kind: "movableZoneRepositionMovement",
      holeId,
      value: {
        moveFeet: movementFeet(10),
        casterSightFacts: POINT_IN_PLAIN_VIEW,
      },
    } as const satisfies BattleFill;
    const refusal = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state, subject, fills });
    expect(refusal([move, move])).toMatchObject({
      tag: "invalid",
      message: "Moving the pack takes one movement fill.",
    });
    const moved = resolved(refusal([move]));
    // The hole of the first part doesn't answer the next one's.
    expect(
      resolveBattleSubject({ state: moved, subject, fills: [move] }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "Movable zone reposition movement must use the selected movement hole.",
    });
  });
});

describe("a Confused caster's pack", () => {
  test("moves with its caster on a turn the caster rolled to move", () => {
    const session = battle({
      targetSpellcasting: wizardSpellcasting({
        preparedSpells: [spellRecord(confusionUnitId)],
        spellSlots: [{ spellLevel: 4, count: 1 }],
      }),
    });
    const targetTurn = withState(session, nextTurn(withPack(session)));
    const confused = withState(
      session,
      castConfusion(targetTurn, { failed: [spellCasterId] }),
    );
    const { state } = turnWithRolls(confused, [1, 2]);
    expect(currentActorId(state)).toBe(spellCasterId);
    const moved = resolved(packMoved(walked(state, 5), 30));
    expect(pack(moved).movedFeetThisTurn).toBe(30);
  });
});

describe("the pack's part of the protocol", () => {
  test("its holes, fills and snapshot survive their codecs", () => {
    const state = resolved(packMoved(walked(withPack(), 5), 10));
    const encodedSnapshot = Schema.encodeSync(BattleSnapshotSchema)(
      snapshotBattle(state),
    );
    expect(encodedSnapshot.emanationAuras).toMatchObject([
      { aroundAreaId: packAreaId },
    ]);
    expect(
      Schema.decodeUnknownSync(BattleSnapshotSchema)(encodedSnapshot)
        .emanationAuras,
    ).toEqual(snapshotBattle(state).emanationAuras);

    const saveCommand = saveSubject(state, "areaMovesIntoSpace");
    const save = requireResultHole(
      resolveBattleSubject({ state, subject: saveCommand, fills: [] }),
      "savingThrowOutcome",
    );
    const damage = requireResultHole(
      resolveBattleSubject({
        state,
        subject: saveCommand,
        fills: [singleTargetSavingThrowOutcomeFill(save, spellTargetId, false)],
      }),
      "rolledDice",
    );
    const reposition = requireResultHole(
      resolveBattleSubject({
        state,
        subject: packMoveSubject(state),
        fills: [],
      }),
      "movableZoneRepositionMovement",
    );
    for (const hole of [save, damage, reposition]) {
      expect(
        Schema.decodeUnknownSync(BattleHoleSchema)(
          Schema.encodeSync(BattleHoleSchema)(hole),
        ),
      ).toEqual(hole);
    }
    const move: BattleFill = {
      kind: "movableZoneRepositionMovement",
      holeId: reposition.holeId,
      value: {
        moveFeet: movementFeet(10),
        casterSightFacts: POINT_IN_PLAIN_VIEW,
      },
    };
    expect(
      Schema.decodeUnknownSync(BattleFillSchema)(
        Schema.encodeSync(BattleFillSchema)(move),
      ),
    ).toEqual(move);
  });

  test.each([
    { id: "stat_block_rakshasa", automaticSuccesses: [spellTargetId] },
    { id: "stat_block_ogre", automaticSuccesses: undefined },
  ])(
    "the pending save of $id says whether it succeeds without rolling",
    ({ id, automaticSuccesses }) => {
      const state = nextTurn(
        withPack(
          battle({
            targetStatBlock: assertStatBlockForTest(
              statBlockCatalog,
              statBlockId(id),
            ),
          }),
        ),
      );
      const save = requireResultHole(
        resolveBattleSubject({
          state,
          subject: saveSubject(state, "firstEntryOnTurn"),
          fills: [],
        }),
        "savingThrowOutcome",
      );
      expect(save.targetAutomaticSuccesses).toEqual(automaticSuccesses);
      expect(
        Schema.decodeUnknownSync(BattleHoleSchema)(
          Schema.encodeSync(BattleHoleSchema)(save),
        ),
      ).toEqual(save);
    },
  );
});

describe("Advantage on Strength saves near the pack", () => {
  test("shows the area within 5 feet of the pack", () => {
    expect(packAura(withPack())).toMatchObject({
      originId: spellCasterId,
      aroundAreaId: packAreaId,
      radiusFeet: 5,
    });
  });

  test("is the caster's while the table reports it there", () => {
    const state = withPack();
    expect(saveRollMode(state, "str")).toBeUndefined();
    const near = resolved(nearPackReport(state, [spellCasterId]));
    expect(saveRollMode(near, "str")).toBe("advantage");
    expect(saveRollMode(near, "dex")).toBeUndefined();
    expect(saveRollMode(near, "str", spellTargetId)).toBeUndefined();
    expect(
      deathSavingThrowHole(near, requireCombatant(near, spellCasterId)),
    ).toEqual(
      deathSavingThrowHole(state, requireCombatant(state, spellCasterId)),
    );
    const away = resolved(nearPackReport(near, []));
    expect(saveRollMode(away, "str")).toBeUndefined();
  });

  test("stays as reported while the pack moves, until the table reports again", () => {
    const near = resolved(nearPackReport(withPack(), [spellCasterId]));
    const moved = resolved(packMoved(walked(near, 5), 30));
    expect(saveRollMode(moved, "str")).toBe("advantage");
    const away = resolved(nearPackReport(moved, []));
    expect(saveRollMode(away, "str")).toBeUndefined();
  });

  test("starts anew with a new casting", () => {
    const session = battle();
    const near = resolved(nearPackReport(withPack(session), [spellCasterId]));
    const later = nextTurn(nextTurn(near));
    const recast = withPack(
      battleRuntimeSessionForTest({ ...session, state: later }),
      5,
    );
    expect(pack(recast).effectRef).not.toBe(pack(near).effectRef);
    expect(saveRollMode(recast, "str")).toBeUndefined();
  });

  test("is nobody else's", () => {
    expect(
      nearPackReport(withPack(), [spellCasterId, spellTargetId]),
    ).toMatchObject({
      tag: "invalid",
      message: "This spell's area affects its caster alone: report no other.",
    });
  });
});

describe("Conjure Animals' admission", () => {
  test("goes by the record's shape, whatever it is called", () => {
    expect(inspectionOf(() => ({})).tag).toBe("admitted");
  });

  test.each<[string, string, MechanicsChange]>([
    [
      "a Bonus Action casting",
      "castingTime",
      () => ({ castingTime: { kind: "bonus_action" } }),
    ],
    ["a touch range", "range", () => ({ range: { kind: "touch" } })],
    [
      "a duration without Concentration",
      "duration",
      () => ({
        duration: { kind: "timed", value: { unit: "minute", amount: 10 } },
      }),
    ],
    [
      "a Medium pack",
      "attachment",
      ({ attachment }) => {
        if (
          attachment.kind !== "hole" ||
          attachment.value.kind !== "spell_spatial_manifestation"
        ) {
          throw new Error("Expected the pack's manifestation.");
        }
        const { manifestation } = attachment.value;
        return {
          attachment: {
            ...attachment,
            value: {
              ...attachment.value,
              manifestation: { ...manifestation, creatureSize: "medium" },
            },
          },
        };
      },
    ],
    [
      "Advantage on two abilities' saves",
      "casterAdvantageOperation",
      changedEffects([0], { saveAbilityFilter: ["str", "con"] }),
    ],
    [
      "Advantage on every save",
      "casterAdvantageOperation",
      changedOperations([0], (operation) => {
        const { saveAbilityFilter: _any, ...effect } =
          operation.effect as OngoingOperation["effect"] & {
            readonly saveAbilityFilter?: unknown;
          };
        return { ...operation, effect };
      }),
    ],
    [
      "Disadvantage",
      "casterAdvantageOperation",
      changedEffects([0], { mode: "disadvantage" }),
    ],
    [
      "Advantage on ability checks",
      "casterAdvantageOperation",
      changedEffects([0], { on: ["ability_check"] }),
    ],
    [
      "Advantage anywhere",
      "casterAdvantageOperation",
      changedOperations([0], ({ effect, trigger }) => ({ effect, trigger })),
    ],
    [
      "a move limited to once per turn",
      "packMoveOperation",
      changedOperations([1], (operation) => ({
        ...operation,
        usageLimit: { kind: "once_per_turn" },
      })),
    ],
    [
      "a Wisdom save",
      "packMovesNearOperation",
      changedEffects(SAVE_INDEXES, { ability: "wis" }),
    ],
    [
      "half damage on a success",
      "packMovesNearOperation",
      changedEffects(SAVE_INDEXES, { onSuccess: { kind: "half_damage" } }),
    ],
    [
      "damage that no slot raises",
      "packMovesNearOperation",
      changedEffects(SAVE_INDEXES, {
        onFail: {
          kind: "damage",
          damageType: "slashing",
          amount: { kind: "fixed", expr: { dice: 3, dieSize: 10 } },
        },
      }),
    ],
    [
      "saves for creatures out of sight",
      "enterOperation",
      changedOperations([3], (operation) => {
        const { requiresVisibleCreature: _seen, ...trigger } =
          operation.trigger as OngoingOperation["trigger"] & {
            readonly requiresVisibleCreature?: boolean;
          };
        return { ...operation, trigger };
      }),
    ],
    [
      "different distances",
      "endTurnOperation",
      changedOperations([4], (operation) => ({
        ...operation,
        trigger: { ...operation.trigger, distanceFeet: 15 },
      })),
    ],
    [
      "a limit for each trigger",
      "oncePerTurnLimitGroup",
      changedOperations(SAVE_INDEXES, (operation) => ({
        ...operation,
        usageLimit: { kind: "once_per_turn" },
      })),
    ],
    [
      "a sixth operation",
      "operationCount",
      ({ operations }) => ({ operations: [...operations, operations[0]] }),
    ],
  ])("refuses %s", (_name, failedFact, change) => {
    const inspection = inspectionOf(change);
    expect(inspection.tag).toBe("rejected");
    expect(JSON.stringify(inspection)).toContain(
      `Unsupported caster-moved persistent-area mechanics fact: ${failedFact}.`,
    );
  });
});
