// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L4-GUARDIAN-OF-FAITH guardian_of_faith
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-spatial-manifestation-save-damage
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SPATIAL_MANIFESTATION_SAVE_DAMAGE
//
// RAW: .references/srd-5.2.1/spells.md, "Guardian of Faith": "A Large spectral
// guardian appears and hovers for the duration in an unoccupied space that you
// can see within range." "Any enemy that moves to a space within 10 feet of the
// guardian for the first time on a turn or starts its turn there makes a
// Dexterity saving throw, taking 20 Radiant damage on a failed save or half as
// much damage on a successful one. The guardian vanishes when it has dealt a
// total of 60 damage." How the saves and the total are read is ASSUMPTIONS.md
// A146.
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import type { SpellRecord } from "@dnd/surface/surface/types";
import { decodeCreatureImmunityDeclarationSync } from "@dnd/surface/surface/schema";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { statBlockId } from "@dnd/shared/game-facts";
import { NonNegativeInteger } from "@dnd/shared/types";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import { mediumAssassin } from "./assassin.test-support.ts";
import {
  BattleFillSchema,
  BattleHoleSchema,
} from "./battle-reducer/battle-codecs.ts";
import {
  CURSE_DIE,
  curseRidersOf,
  cursedBattle,
  damageRollWithCurses,
} from "./bestow-curse-damage.test-support.ts";
import {
  battleFrontierInterruptDecisionForState,
  battleResolutionHolesForTest,
  applyIsolatedHpDamageForTest,
  concentrationSavingThrowFill,
  interruptDecisionFill,
  statBlockCatalog,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { SPELL_CAST_REACTION_FACTS_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import type { ObserverSightSpatialFacts } from "./battle-reducer/observer-sight.ts";
import { POINT_IN_PLAIN_VIEW } from "./call-lightning.test-support.ts";
import { characterRetainedSpellProcedureExecution } from "./character-execution-queries.ts";
import { glyphStoredSpellRelease } from "./procedure-execution/glyph-stored-spell.ts";
import { battleAreaId, combatantId } from "./identity.ts";
import {
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionOperation,
} from "./index.ts";
import type {
  BattleActiveEffect,
  BattleFill,
  BattleHole,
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
import {
  counterspellSeesCasterFact,
  spellBattleWithTargetReadiedRay,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  decodeSpellRecordForTest,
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

const guardianUnitId = "guardian_of_faith";
const guardianAreaId = battleAreaId("guardian-of-faith-area");
const bystanderId = combatantId("guardian-of-faith-bystander");
const TARGET_HP = 100;

type SaveTrigger = "enemyFirstEntryOnTurn" | "enemyTurnStartInArea";
type BattleInput = Partial<Parameters<typeof spellBattle>[0]>;
type AreaFillValue = Extract<
  BattleFill,
  { readonly kind: "spellAreaChoice" }
>["value"];
type GuardianEffect = Extract<
  BattleActiveEffect,
  {
    readonly kind: "persistentAreaSaveDamage";
    readonly lifecycle: "spatialManifestation";
  }
>;

const GUARDIAN_BATTLE = {
  preparedSpells: [spellRecord(guardianUnitId)],
  spellSlots: [
    { spellLevel: 4, count: 1 },
    { spellLevel: 5, count: 1 },
  ],
  targetHp: TARGET_HP,
  targetMaxHp: TARGET_HP,
} satisfies BattleInput;

function battle(input: BattleInput = {}): BattleRuntimeSession {
  return spellBattle({ ...GUARDIAN_BATTLE, ...input });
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

function visibleSpace(
  casterSightFacts: ObserverSightSpatialFacts = POINT_IN_PLAIN_VIEW,
  areaId = guardianAreaId,
): AreaFillValue {
  return {
    kind: "unoccupiedSpaceOriginEmanationArea",
    areaId,
    casterSightFacts,
  };
}

function guardianCast(
  session: BattleRuntimeSession,
  {
    value = visibleSpace(),
    slotLevel = 4,
    fills = [],
  }: {
    readonly value?: AreaFillValue;
    readonly slotLevel?: 4 | 5;
    readonly fills?: readonly BattleFill[];
  } = {},
) {
  const act = spellAct({ session, spellId: guardianUnitId, slotLevel });
  const { holeId } = requireHole(act.initialHoles, "spellAreaChoice");
  return resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [{ kind: "spellAreaChoice", holeId, value }, ...fills],
  });
}

/** The guardian is there and it is still its caster's turn. */
function withGuardian(
  session: BattleRuntimeSession = battle(),
  slotLevel: 4 | 5 = 4,
): BattleState {
  return resolved(guardianCast(session, { slotLevel })).state;
}

function afterTurnOf(state: BattleState, actorId: CombatantId): BattleState {
  return resolved(endTurn({ state, actorId })).state;
}

function nextTurn(state: BattleState): BattleState {
  return afterTurnOf(state, currentActorId(state));
}

function guardians(
  state: BattleState,
  casterId: CombatantId = spellCasterId,
): readonly GuardianEffect[] {
  return requireCombatant(state, casterId).activeEffects.filter(
    (effect): effect is GuardianEffect =>
      effect.kind === "persistentAreaSaveDamage" &&
      effect.lifecycle === "spatialManifestation",
  );
}

function guardian(
  state: BattleState,
  casterId: CombatantId = spellCasterId,
): GuardianEffect {
  const [effect, ...others] = guardians(state, casterId);
  if (effect === undefined) throw new Error("Expected the guardian.");
  expect(others).toEqual([]);
  return effect;
}

function saveSubject(
  state: BattleState,
  kind: SaveTrigger,
  actorId: CombatantId = spellTargetId,
  casterId: CombatantId = spellCasterId,
) {
  const { areaId, effectRef } = guardian(state, casterId);
  return {
    tag: "runtimeCommand",
    actorId,
    command: "persistentAreaSaveDamageSave",
    areaMembershipTrigger: { kind, areaId, effectRef },
  } as const satisfies BattleSubject;
}

/** The save's result once its outcome is given, and what any more fills do. */
function saved(
  state: BattleState,
  subject: ReturnType<typeof saveSubject>,
  succeeded: boolean,
) {
  const save = singleTargetSavingThrowOutcomeFill(
    requireResultHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "savingThrowOutcome",
    ),
    subject.actorId,
    succeeded,
  );
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state, subject, fills: [save, ...fills] });
  return { resolve, result: resolve([]) };
}

/** An enemy enters the area and saves, or doesn't. */
function entered(
  state: BattleState,
  succeeded = false,
  actorId: CombatantId = spellTargetId,
): BattleState {
  return resolved(
    saved(
      state,
      saveSubject(state, "enemyFirstEntryOnTurn", actorId),
      succeeded,
    ).result,
  ).state;
}

function hp(state: BattleState, id: CombatantId = spellTargetId): number {
  return Number(requireCombatant(state, id).hp);
}

/** The guardian having dealt this much already. */
function havingDealt(state: BattleState, damageDealt: number): BattleState {
  const caster = requireCombatant(state, spellCasterId);
  const { effectRef } = guardian(state);
  return {
    ...state,
    combatants: new Map(state.combatants).set(spellCasterId, {
      ...caster,
      activeEffects: caster.activeEffects.map((effect) =>
        effect.kind === "persistentAreaSaveDamage" &&
        effect.lifecycle === "spatialManifestation" &&
        effect.effectRef === effectRef
          ? { ...effect, damageDealt: NonNegativeInteger(damageDealt) }
          : effect,
      ),
    }),
  };
}

const statBlockOf = (id: string) =>
  assertStatBlockForTest(statBlockCatalog, statBlockId(id));

const RADIANT_DEFENSES = {
  "no defense": {},
  resistance: { resistances: { kind: "fixed", damageTypes: ["radiant"] } },
  vulnerability: {
    vulnerabilities: { kind: "fixed", damageTypes: ["radiant"] },
  },
  immunity: {
    immunities: decodeCreatureImmunityDeclarationSync({
      damageTypes: ["radiant"],
    }),
  },
} as const;

/** An Ogre, which has 68 Hit Points and none of these defenses of its own. */
function radiantDefense(defense: keyof typeof RADIANT_DEFENSES) {
  const target = statBlockOf("stat_block_ogre");
  return {
    ...target,
    statBlock: { ...target.statBlock, ...RADIANT_DEFENSES[defense] },
  };
}

type OngoingMechanics = Extract<
  SpellRecord["mechanics"],
  { readonly family: "ongoing_effect" }
>;
type OngoingOperation = OngoingMechanics["operations"][number];
// The decoder checks the changed record.
type MechanicsChange = (mechanics: OngoingMechanics) => object;

function changedOperations(
  change: (operation: OngoingOperation, index: number) => object,
): MechanicsChange {
  return ({ operations }) => ({ operations: operations.map(change) });
}

function changedSaves(change: object): MechanicsChange {
  return changedOperations((operation) => ({
    ...operation,
    effect: { ...operation.effect, ...change },
  }));
}

function inspectionOf(change: MechanicsChange) {
  const base = spellRecord(guardianUnitId);
  if (base.mechanics.family !== "ongoing_effect") {
    throw new Error("Expected ongoing effect mechanics.");
  }
  return inspectRegisteredSpellMechanicsForTest(
    decodeSpellRecordForTest({
      ...base,
      id: "synthetic_manifestation",
      mechanics: { ...base.mechanics, ...change(base.mechanics) },
    }),
  );
}

describe("Guardian of Faith cast", () => {
  test("asks for an unoccupied space within 30 feet for a Large guardian", () => {
    const session = battle();
    const act = spellAct({ session, spellId: guardianUnitId, slotLevel: 4 });
    expect(requireHole(act.initialHoles, "spellAreaChoice").area).toStrictEqual(
      {
        kind: "unoccupiedSpaceOriginEmanation",
        occupantSize: "large",
        radiusFeet: movementFeet(10),
      },
    );
    expect(spellHoleInvocation(session, act.initialHoles)).toMatchObject({
      procedure: "persistentAreaSaveDamage",
      lifecycle: { kind: "spatialManifestation", endsAfterTotalDamage: 60 },
      ability: "dex",
      rangeFeet: movementFeet(30),
      durationTicks: elapsedTimeTicks(8 * 600),
      damage: { amount: 20, damageType: "radiant" },
    });
  });

  test("puts the guardian there without Concentration or a save", () => {
    const state = withGuardian();
    expect(requireCombatant(state, spellCasterId).concentration).toBeNull();
    expect(guardian(state)).toMatchObject({
      areaId: guardianAreaId,
      savedThisTurn: [],
      damageDealt: 0,
      expiresAt: {
        kind: "duration",
        durationTicks: elapsedTimeTicks(8 * 600),
      },
    });
    expect(hp(state)).toBe(TARGET_HP);
  });

  test.each<[string, AreaFillValue]>([
    [
      "a space out of sight",
      visibleSpace({ ...POINT_IN_PLAIN_VIEW, hasSightLine: false }),
    ],
    [
      "a space more than 30 feet away",
      visibleSpace({
        ...POINT_IN_PLAIN_VIEW,
        distanceFeet: movementFeet(35),
      }),
    ],
    [
      "an area around the caster",
      { kind: "selfEmanationArea", areaId: guardianAreaId },
    ],
  ])("refuses %s", (_name, value) => {
    expect(guardianCast(battle(), { value })).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
    });
  });

  test("a Blinded caster sees no space to put it in", () => {
    expect(
      guardianCast(battle({ casterConditions: ["blinded"] })),
    ).toMatchObject({
      tag: "invalid",
      message:
        "The caster must see the unoccupied space the manifestation appears in.",
    });
  });

  test("a higher-level slot changes nothing", () => {
    const state = entered(withGuardian(battle(), 5));
    expect(hp(state)).toBe(TARGET_HP - 20);
    expect(guardian(state).damageDealt).toBe(20);
  });

  test("a creature that sees the casting can answer it with Counterspell", () => {
    const session = battle({
      targetSpellcasting: wizardSpellcasting({
        cantrips: [],
        preparedSpells: [spellRecord("counterspell")],
        spellSlots: [{ spellLevel: 3, count: 1 }],
      }),
    });
    const result = guardianCast(session, {
      fills: [
        {
          kind: "targetSpatialFacts",
          holeId: SPELL_CAST_REACTION_FACTS_HOLE_ID,
          spatialFacts: [counterspellSeesCasterFact(session)],
        },
      ],
    });
    if (result.tag !== "needsHoles") throw new Error(result.tag);
    expect(battleFrontierInterruptDecisionForState(result.state)?.trigger).toBe(
      "spellCast",
    );
    expect(guardians(result.state)).toEqual([]);
  });

  test("Glyph of Warding can't store it", () => {
    const session = battle();
    const act = spellAct({ session, spellId: guardianUnitId, slotLevel: 4 });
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

describe("Guardian of Faith's saves", () => {
  test.each<SaveTrigger>(["enemyFirstEntryOnTurn", "enemyTurnStartInArea"])(
    "%s: a Dexterity save, then 20 Radiant damage or half with nothing to roll",
    (trigger) => {
      const state = nextTurn(withGuardian());
      const subject = saveSubject(state, trigger);
      expect(
        requireResultHole(
          resolveBattleSubject({ state, subject, fills: [] }),
          "savingThrowOutcome",
        ),
      ).toMatchObject({
        label: expect.stringContaining("DEX save"),
        persistentAreaSaveDamage: {
          topology: "spatialManifestation",
          save: { ability: "dex" },
        },
      });
      const failed = resolved(saved(state, subject, false).result).state;
      expect(hp(failed)).toBe(TARGET_HP - 20);
      expect(guardian(failed)).toMatchObject({
        damageDealt: 20,
        savedThisTurn: [spellTargetId],
      });
      const succeeded = resolved(saved(state, subject, true).result).state;
      expect(hp(succeeded)).toBe(TARGET_HP - 10);
      expect(guardian(succeeded).damageDealt).toBe(10);
    },
  );

  test("an enemy moved in on another creature's turn saves, but doesn't start a turn there", () => {
    const state = withGuardian();
    expect(currentActorId(state)).toBe(spellCasterId);
    expect(hp(entered(state))).toBe(TARGET_HP - 20);
    expect(
      resolveBattleSubject({
        state,
        subject: saveSubject(state, "enemyTurnStartInArea"),
        fills: [],
      }),
    ).toMatchObject({ tag: "invalid" });
  });

  test("a creature that saved as its turn started doesn't save for coming back that turn", () => {
    const state = nextTurn(withGuardian());
    const started = resolved(
      saved(state, saveSubject(state, "enemyTurnStartInArea"), true).result,
    ).state;
    expect(
      resolveBattleSubject({
        state: started,
        subject: saveSubject(started, "enemyFirstEntryOnTurn"),
        fills: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: expect.stringContaining(
        "already resolved for this target this turn",
      ),
    });
  });

  test("the save on another creature's turn leaves the one on its own", () => {
    const pushedIn = entered(withGuardian());
    const ownTurn = nextTurn(pushedIn);
    expect(currentActorId(ownTurn)).toBe(spellTargetId);
    expect(guardian(ownTurn)).toMatchObject({
      savedThisTurn: [],
      damageDealt: 20,
    });
    const started = resolved(
      saved(ownTurn, saveSubject(ownTurn, "enemyTurnStartInArea"), false)
        .result,
    ).state;
    expect(hp(started)).toBe(TARGET_HP - 40);
  });

  test("its caster is no enemy of it", () => {
    const state = withGuardian();
    expect(
      resolveBattleSubject({
        state,
        subject: saveSubject(state, "enemyFirstEntryOnTurn", spellCasterId),
        fills: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: expect.stringContaining("affects its caster's enemies"),
    });
  });

  test.each([
    "appearsInArea",
    "areaMovesIntoSpace",
    "firstEntryOnTurn",
    "turnEndInArea",
  ] as const)(
    "%s, a trigger of areas that affect any creature, gives no save",
    (kind) => {
      const state = nextTurn(withGuardian());
      const { areaId, effectRef } = guardian(state);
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
      ).toMatchObject({
        tag: "invalid",
        reason: "staleSubject",
        message: expect.stringContaining("affects its caster's enemies alone"),
      });
    },
  );

  // The target holds a Readied Ray of Frost, so it concentrates.
  test.each([
    { concentrates: true, concentration: "kept" },
    { concentrates: false, concentration: "lost" },
  ])(
    "a failed save waits for a Reaction, then asks for a Constitution save: Concentration $concentration",
    ({ concentrates }) => {
      const session = spellBattleWithTargetReadiedRay(GUARDIAN_BATTLE);
      const state = withGuardian(session);
      const subject = saveSubject(state, "enemyFirstEntryOnTurn");
      const save = singleTargetSavingThrowOutcomeFill(
        requireResultHole(
          resolveBattleSubject({ state, subject, fills: [] }),
          "savingThrowOutcome",
        ),
        spellTargetId,
        false,
      );
      const windows: string[] = [];
      let latest = settleBattleRuntimeTransaction({
        session: battleRuntimeSessionForTest({ ...session, state }),
        transaction: null,
        operation: { kind: "ordinarySubject", subject, fills: [save] },
      });
      while (latest.tag === "needsHoles") {
        const {
          envelope: { frontier },
          session: asked,
        } = latest.resolution;
        const operation: BattleRuntimeTransactionOperation =
          frontier.kind === "interruptDecision"
            ? {
                kind: "interruptDecision",
                fill: interruptDecisionFill(frontier.decisionHole, {
                  kind: "decline",
                  responderId: spellTargetId,
                }),
              }
            : {
                kind: "ordinarySubject",
                subject: frontier.replaySubject,
                fills: [
                  concentrationSavingThrowFill(frontier.holes[0], concentrates),
                ],
              };
        windows.push(
          frontier.kind === "interruptDecision"
            ? frontier.decisionHole.trigger
            : frontier.holes[0].kind,
        );
        latest = settleBattleRuntimeTransaction({
          session: asked,
          transaction: latest.transaction,
          operation,
        });
      }
      expect(windows).toEqual(["saveFailed", "concentrationSavingThrow"]);
      expect(latest.tag).toBe("settled");
      const after = latest.resolution.session.state;
      expect(hp(after)).toBe(TARGET_HP - 20);
      expect(guardian(after)).toMatchObject({
        damageDealt: 20,
        savedThisTurn: [spellTargetId],
      });
      expect(after.readiedSpells.has(spellTargetId)).toBe(concentrates);
    },
  );
});

describe("Guardian of Faith against creatures with traits", () => {
  test.each([
    { outcome: "success", succeeded: true, damage: 0 },
    { outcome: "failure", succeeded: false, damage: 10 },
  ])(
    "Evasion leaves $damage of its 20 damage on a $outcome, and that counts",
    ({ succeeded, damage }) => {
      const state = withGuardian(battle({ targetStatBlock: mediumAssassin }));
      const after = entered(state, succeeded);
      expect(hp(state) - hp(after)).toBe(damage);
      expect(guardian(after).damageDealt).toBe(damage);
    },
  );

  test("its damage is Radiant damage to a creature that takes it", () => {
    const state = withGuardian(battle({ targetStatBlock: hydraStatBlock }));
    const noted = (damageType: "radiant" | "fire") =>
      headGrowthPrevented(
        entered(withHeadGrowthPreventedBy(state, spellTargetId, damageType)),
        spellTargetId,
      );
    expect(noted("radiant")).toBe(true);
    expect(noted("fire")).toBe(false);
  });
});

describe("Guardian of Faith vanishes at 60 damage", () => {
  test("after three failed saves", () => {
    const first = entered(withGuardian());
    const second = entered(nextTurn(first));
    expect(guardian(second).damageDealt).toBe(40);
    const third = entered(nextTurn(second));
    expect(hp(third)).toBe(TARGET_HP - 60);
    expect(guardians(third)).toEqual([]);
  });

  test("the damage that takes it past 60 is dealt in full", () => {
    const state = entered(havingDealt(withGuardian(), 50));
    expect(hp(state)).toBe(TARGET_HP - 20);
    expect(guardians(state)).toEqual([]);
  });

  test("not a point short of it", () => {
    const state = entered(havingDealt(withGuardian(), 49), true);
    expect(guardian(state).damageDealt).toBe(59);
  });

  // The total once rose by what the creature lost: 10 with Resistance, 40 with
  // Vulnerability, nothing with Immunity.
  describe.each([
    { defense: "no defense", lost: 20 },
    { defense: "resistance", lost: 10 },
    { defense: "vulnerability", lost: 40 },
    { defense: "immunity", lost: 0 },
  ] as const)(
    "a creature with $defense against it, which loses $lost",
    (row) => {
      const { defense, lost } = row;
      const base = withGuardian(
        battle({ targetStatBlock: radiantDefense(defense) }),
      );

      test("now counts the 20 damage dealt to it, not the damage it loses", () => {
        const state = entered(base);
        expect(hp(base) - hp(state)).toBe(lost);
        expect(guardian(state)).toMatchObject({
          damageDealt: 20,
          savedThisTurn: [spellTargetId],
        });
        expect(guardian(entered(base, true)).damageDealt).toBe(10);
      });

      test("ends the guardian with the save that brings 40 dealt to 60", () => {
        const state = entered(havingDealt(base, 40));
        expect(hp(base) - hp(state)).toBe(lost);
        expect(guardians(state)).toEqual([]);
        expect(guardians(entered(havingDealt(base, 39)))).toHaveLength(1);
      });
    },
  );

  test("three failed saves of an Immune creature end it, and cost no Hit Points", () => {
    const base = withGuardian(
      battle({ targetStatBlock: radiantDefense("immunity") }),
    );
    const second = entered(nextTurn(entered(base)));
    expect(guardian(second).damageDealt).toBe(40);
    const third = entered(nextTurn(second));
    expect(guardians(third)).toEqual([]);
    expect(hp(third)).toBe(hp(base));
  });

  test("damage its Temporary Hit Points absorb or that is left over counts", () => {
    const base = withGuardian(battle({ targetHp: 5 }));
    const target = requireCombatant(base, spellTargetId);
    const state = entered({
      ...base,
      combatants: new Map(base.combatants).set(spellTargetId, {
        ...target,
        tempHp: (Number(target.tempHp) + 6) as typeof target.tempHp,
      }),
    });
    expect(hp(state)).toBe(0);
    expect(guardian(state).damageDealt).toBe(20);
  });

  test("the caster's Bestow Curse adds its die to the damage, not to the total", () => {
    const session = cursedBattle("damage", {
      preparedSpells: [spellRecord(guardianUnitId)],
    });
    const base = withGuardian(session);
    for (const { succeeded, own } of [
      { succeeded: false, own: 20 },
      { succeeded: true, own: 10 },
    ]) {
      const { resolve, result } = saved(
        base,
        saveSubject(base, "enemyFirstEntryOnTurn"),
        succeeded,
      );
      const hole = requireResultHole(result, "rolledDice");
      expect(curseRidersOf(hole)).toHaveLength(1);
      const state = resolved(resolve([damageRollWithCurses(hole, [])])).state;
      expect(hp(base) - hp(state)).toBe(own + CURSE_DIE);
      expect(guardian(state).damageDealt).toBe(own);
    }
    const plain = withGuardian(
      cursedBattle("wisdom", { preparedSpells: [spellRecord(guardianUnitId)] }),
    );
    expect(hp(plain) - hp(entered(plain))).toBe(20);
  });
});

describe("the guardian's part of the protocol", () => {
  const roundTrip = (hole: BattleHole) =>
    Schema.decodeUnknownSync(BattleHoleSchema)(
      Schema.encodeSync(BattleHoleSchema)(hole),
    );

  test("its holes and fill survive their codecs", () => {
    const session = cursedBattle("damage", {
      preparedSpells: [spellRecord(guardianUnitId)],
    });
    const { initialHoles } = spellAct({
      session,
      spellId: guardianUnitId,
      slotLevel: 4,
    });
    const area = requireHole(initialHoles, "spellAreaChoice");
    const state = withGuardian(session);
    const subject = saveSubject(state, "enemyFirstEntryOnTurn");
    const save = requireResultHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "savingThrowOutcome",
    );
    const curseRoll = requireResultHole(
      saved(state, subject, false).result,
      "rolledDice",
    );
    expect(curseRidersOf(curseRoll)).toHaveLength(1);
    for (const hole of [area, save, curseRoll]) {
      expect(roundTrip(hole)).toEqual(hole);
    }
    const place: BattleFill = {
      kind: "spellAreaChoice",
      holeId: area.holeId,
      value: visibleSpace(),
    };
    expect(
      Schema.decodeUnknownSync(BattleFillSchema)(
        Schema.encodeSync(BattleFillSchema)(place),
      ),
    ).toEqual(place);
  });

  test.each([
    { id: "stat_block_rakshasa", automaticSuccesses: [spellTargetId] },
    { id: "stat_block_ogre", automaticSuccesses: undefined },
  ])(
    "the pending save of $id says whether it succeeds without rolling",
    ({ id, automaticSuccesses }) => {
      const state = withGuardian(
        battle({
          targetStatBlock: statBlockOf(id),
        }),
      );
      const save = requireResultHole(
        resolveBattleSubject({
          state,
          subject: saveSubject(state, "enemyFirstEntryOnTurn"),
          fills: [],
        }),
        "savingThrowOutcome",
      );
      expect(save.targetAutomaticSuccesses).toEqual(automaticSuccesses);
      expect(roundTrip(save)).toEqual(save);
    },
  );
});

describe("Guardian of Faith ends", () => {
  test("a caster at 0 Hit Points leaves it standing", () => {
    const base = withGuardian(battle({ casterHp: 10, casterMaxHp: 10 }));
    const caster = requireCombatant(base, spellCasterId);
    const state: BattleState = {
      ...base,
      combatants: new Map(base.combatants).set(
        spellCasterId,
        applyIsolatedHpDamageForTest(caster, 10, {
          deathFailuresAtZeroHp: 1,
        }),
      ),
    };
    expect(hp(state, spellCasterId)).toBe(0);
    expect(hp(entered(state))).toBe(TARGET_HP - 20);
  });

  test("when its 8 hours are up", () => {
    const base = withGuardian();
    const caster = requireCombatant(base, spellCasterId);
    const lastRound: BattleState = {
      ...base,
      combatants: new Map(base.combatants).set(spellCasterId, {
        ...caster,
        activeEffects: caster.activeEffects.map((effect) =>
          effect.kind === "persistentAreaSaveDamage" &&
          effect.lifecycle === "spatialManifestation"
            ? {
                ...effect,
                expiresAt: {
                  kind: "duration" as const,
                  durationTicks: elapsedTimeTicks(1),
                },
              }
            : effect,
        ),
      }),
    };
    expect(guardians(nextTurn(nextTurn(lastRound)))).toEqual([]);
    expect(guardians(nextTurn(nextTurn(base)))).toHaveLength(1);
  });
});

describe("a caster's second guardian", () => {
  const caster = battle();
  const later = nextTurn(nextTurn(withGuardian(caster)));
  const second = (areaId: typeof guardianAreaId) =>
    guardianCast(battleRuntimeSessionForTest({ ...caster, state: later }), {
      slotLevel: 5,
      value: visibleSpace(POINT_IN_PLAIN_VIEW, areaId),
    });

  test("stands beside the first", () => {
    const state = resolved(
      second(battleAreaId("guardian-of-faith-second-area")),
    ).state;
    expect(guardians(state)).toHaveLength(2);
  });

  test("can't take the area id of the first", () => {
    expect(second(guardianAreaId)).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "Another manifestation of the caster already has this area id.",
    });
  });
});

describe("two guardians near one creature", () => {
  test("ask it for one save, against the more recent", () => {
    const session = battle({
      extraTargetIds: [bystanderId],
      extraTargetSpellcasting: wizardSpellcasting({
        preparedSpells: [spellRecord(guardianUnitId)],
        spellSlots: [{ spellLevel: 4, count: 1 }],
      }),
    });
    const secondTurn = nextTurn(nextTurn(withGuardian(session)));
    expect(currentActorId(secondTurn)).toBe(bystanderId);
    const secondArea = battleAreaId("guardian-of-faith-second-area");
    const act = spellAct({
      session: battleRuntimeSessionForTest({ ...session, state: secondTurn }),
      spellId: guardianUnitId,
      slotLevel: 4,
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
            value: visibleSpace(POINT_IN_PLAIN_VIEW, secondArea),
          },
        ],
      }),
    ).state;
    const against = (casterId: CombatantId, holdsSaver: boolean) => {
      const other = casterId === spellCasterId ? bystanderId : spellCasterId;
      return resolveBattleSubject({
        state,
        subject: {
          ...saveSubject(
            state,
            "enemyFirstEntryOnTurn",
            spellTargetId,
            casterId,
          ),
          sameSpellAreaMembership: [
            { effectRef: guardian(state, other).effectRef, holdsSaver },
          ],
        },
        fills: [],
      });
    };
    expect(against(bystanderId, true).tag).toBe("needsHoles");
    expect(against(spellCasterId, true)).toMatchObject({
      tag: "invalid",
      message: expect.stringContaining("more recent, casting of this spell"),
    });
    expect(against(spellCasterId, false).tag).toBe("needsHoles");
  });
});

describe("Guardian of Faith's admission", () => {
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
      "no total of damage",
      "duration",
      () => ({
        duration: { kind: "timed", value: { unit: "hour", amount: 8 } },
      }),
    ],
    [
      "a Medium guardian",
      "attachment",
      ({ attachment }) => {
        if (
          attachment.kind !== "hole" ||
          attachment.value.kind !== "spell_spatial_manifestation"
        ) {
          throw new Error("Expected the guardian's manifestation.");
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
    ["a Wisdom save", "enterOperation", changedSaves({ ability: "wis" })],
    [
      "no damage on a success",
      "enterOperation",
      changedSaves({ onSuccess: { kind: "none" } }),
    ],
    [
      "rolled damage",
      "enterOperation",
      changedSaves({
        onFail: {
          kind: "damage",
          damageType: "radiant",
          amount: { kind: "fixed", expr: { dice: 2, dieSize: 8, flat: 20 } },
        },
      }),
    ],
    [
      "saves for any creature",
      "enterOperation",
      changedOperations((operation) => {
        const { creatureDispositionFilter: _any, ...trigger } =
          operation.trigger as OngoingOperation["trigger"] & {
            readonly creatureDispositionFilter?: string;
          };
        return { ...operation, trigger };
      }),
    ],
    [
      "different distances",
      "startTurnOperation",
      changedOperations((operation, index) => ({
        ...operation,
        trigger: {
          ...operation.trigger,
          distanceFeet: index === 0 ? 10 : 15,
        },
      })),
    ],
    [
      "a limit for each trigger",
      "oncePerTurnLimitGroup",
      changedOperations((operation) => ({
        ...operation,
        usageLimit: { kind: "once_per_turn" },
      })),
    ],
    [
      "a third operation",
      "operationCount",
      ({ operations }) => ({ operations: [...operations, operations[0]] }),
    ],
  ])("refuses %s", (_name, failedFact, change) => {
    const inspection = inspectionOf(change);
    expect(inspection.tag).toBe("rejected");
    expect(JSON.stringify(inspection)).toContain(
      `Unsupported spatial-manifestation persistent-area mechanics fact: ${failedFact}.`,
    );
  });
});
