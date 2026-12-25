// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.touch-healing-pool
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection PALADIN-LAY-ON-HANDS-BATTLE paladin_lay_on_hands
// SRD 5.2.1 classes.md:5621-5625, Paladin level 1, Lay On Hands.
import {
  battleActUnitPresentation,
  characterBattleResourceIsPointPool,
  combatantConditions,
  combatantId,
  discoverBattleActs,
  resolveBattleRuntimeSubject,
  type AvailableBattleAct,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeResolutionResult,
  type BattleRuntimeSession,
  type BattleState,
  type CombatantId,
} from "@dnd/battle-runtime";
import {
  battleRuntimeContextForTest,
  battleRuntimeSessionForTest,
} from "@dnd/battle-runtime/test-support";
import { finalizeCharacterDraft } from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import {
  characterSheetResources,
  completeLongRest,
  finishLongRest,
  startLongRest,
  type CharacterSheet,
} from "@dnd/character-sheet-runtime";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { Hp, resourceCount } from "@dnd/shared/types";
import type { UnitRecord } from "@dnd/surface/surface/types";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog-core";
import { Option, Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  characterBuildClassSpellBattleSupport,
  characterSheetBattleInit,
  settleCharacterSheetFromBattle,
} from "./index.ts";
import { requireResultSuccess } from "./result.test-support.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  levelFiveLegalFighterBuild,
  monsterBattleInput,
  requireCombatant,
  requireHoleFromList,
  srdStatBlock,
  statBlockCatalog,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const paladinId = combatantId("combatant:lay-on-hands-paladin");
const fighterId = combatantId("combatant:lay-on-hands-fighter");
const skeletonId = combatantId("combatant:lay-on-hands-skeleton");
const layOnHands = unitId("paladin_lay_on_hands");

function paladinBuild(classLevel: number) {
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:lay-on-hands-paladin",
    unitLibrary,
    progression: testProgression(
      unitLibrary,
      unitId("class_paladin"),
      classLevel,
    ),
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready")
    throw new Error(`Paladin creation: ${result.tag}`);
  return result.build;
}

function paladinFixture(classLevel: number, currentHp: number | undefined) {
  return characterSheet({
    characterIdText: "character:lay-on-hands-paladin",
    combatantId: paladinId,
    build: paladinBuild(classLevel),
    initiative: 20,
    ...(currentHp === undefined ? {} : { currentHp }),
  });
}

type PaladinSheet = ReturnType<typeof paladinFixture>["sheet"];

function paladinSheet(input: {
  readonly classLevel: number;
  readonly currentHp?: number;
  readonly sheet?: PaladinSheet;
}) {
  const fixture = paladinFixture(input.classLevel, input.currentHp);
  return input.sheet === undefined
    ? fixture
    : { ...fixture, sheet: input.sheet };
}

function fighterSheet(input: {
  readonly currentHp: number;
  readonly poisoned?: boolean;
}) {
  const fixture = characterSheet({
    characterIdText: "character:lay-on-hands-fighter",
    combatantId: fighterId,
    build: levelFiveLegalFighterBuild(),
    initiative: 10,
    currentHp: input.currentHp,
  });
  const poisoned: typeof fixture.sheet.conditions = ["poisoned"];
  return input.poisoned === true
    ? { ...fixture, sheet: { ...fixture.sheet, conditions: poisoned } }
    : fixture;
}

function layOnHandsBattle(input: {
  readonly classLevel: number;
  readonly paladinHp?: number;
  readonly paladinSheet?: PaladinSheet;
  readonly fighterHp?: number;
  readonly fighterPoisoned?: boolean;
}): BattleRuntimeSession {
  return battleSessionFromSheets({
    battleIdText: "battle:lay-on-hands",
    characters: [
      paladinSheet({
        classLevel: input.classLevel,
        ...(input.paladinHp === undefined
          ? {}
          : { currentHp: input.paladinHp }),
        ...(input.paladinSheet === undefined
          ? {}
          : { sheet: input.paladinSheet }),
      }),
      fighterSheet({
        currentHp: input.fighterHp ?? 20,
        ...(input.fighterPoisoned === undefined
          ? {}
          : { poisoned: input.fighterPoisoned }),
      }),
    ],
    monsters: [
      {
        ...monsterBattleInput(
          skeletonId,
          5,
          srdStatBlock(statBlockId("stat_block_skeleton")),
        ),
        currentHp: Hp(5),
      },
    ],
  });
}

function layOnHandsAct(
  session: BattleRuntimeSession,
): AvailableBattleAct | undefined {
  return discoverBattleActs(session).find(
    (candidate) =>
      battleActUnitPresentation(candidate)?.unitId === layOnHands &&
      candidate.subject.tag === "unitFeature" &&
      candidate.subject.actorId === paladinId,
  );
}

function requireLayOnHandsAct(session: BattleRuntimeSession) {
  const act = layOnHandsAct(session);
  if (act === undefined) throw new Error("Expected the Lay On Hands act.");
  return {
    act,
    hole: requireHoleFromList(act.initialHoles, "healingPoolTouch"),
  };
}

type TouchHole = Extract<BattleHole, { readonly kind: "healingPoolTouch" }>;

function touchFill(
  hole: TouchHole,
  input: {
    readonly targetId: CombatantId;
    readonly hitPoints: number;
    readonly removeConditions?: readonly "poisoned"[];
    readonly withinTouch?: boolean;
  },
): BattleFill {
  return {
    kind: "healingPoolTouch",
    holeId: hole.holeId,
    value: {
      targetId: input.targetId,
      hitPoints: Hp(input.hitPoints),
      removeConditions: [...(input.removeConditions ?? [])],
    },
    spatialFacts:
      input.withinTouch === true
        ? [{ ...hole.targetSpatialFactRequest, targetId: input.targetId }]
        : [],
  };
}

function use(
  session: BattleRuntimeSession,
  input: Parameters<typeof touchFill>[1],
): BattleRuntimeResolutionResult {
  const { act, hole } = requireLayOnHandsAct(session);
  return resolveBattleRuntimeSubject({
    session,
    subject: act.subject,
    fills: [touchFill(hole, input)],
  });
}

function resolved(result: BattleRuntimeResolutionResult) {
  if (result.tag !== "resolved")
    throw new Error(
      `Expected resolved Lay On Hands, got ${result.tag}${
        result.tag === "invalid" ? `: ${result.message}` : ""
      }.`,
    );
  return result.session;
}

function refusal(result: BattleRuntimeResolutionResult): string {
  if (result.tag !== "invalid")
    throw new Error(`Expected a refused Lay On Hands, got ${result.tag}.`);
  return result.message;
}

function hp(session: BattleRuntimeSession, id: CombatantId): number {
  return Number(requireCombatant(session.state, id).hp);
}

function poisoned(session: BattleRuntimeSession, id: CombatantId): boolean {
  return hasCondition(
    combatantConditions(session.state, requireCombatant(session.state, id)),
    "poisoned",
  );
}

function pointsLeft(session: BattleRuntimeSession): number {
  return Number(requireLayOnHandsAct(session).hole.healingPool.pointsRemaining);
}

function layOnHandsPool(sheet: CharacterSheet) {
  return requireResultSuccess(characterSheetResources(sheet, unitLibrary)).find(
    (resource) => resource.tag === "layOnHandsHealingPool",
  );
}

describe("Lay On Hands in a battle", () => {
  test("the pool holds five times the Paladin level and the act costs the Bonus Action", () => {
    // "you can restore a total number of Hit Points equal to five times your
    // Paladin level."
    expect(pointsLeft(layOnHandsBattle({ classLevel: 1 }))).toBe(5);
    const session = layOnHandsBattle({ classLevel: 3 });
    const { hole } = requireLayOnHandsAct(session);
    expect(hole.healingPool.pointsRemaining).toBe(15);
    expect(hole.healingPool.rangeFeet).toBe(5);
    // "You can also expend 5 Hit Points from the pool of healing power to
    // remove the Poisoned condition from the creature"
    expect(hole.healingPool.conditionRemovals).toEqual([
      { condition: "poisoned", points: 5 },
    ]);
    expect(hole.choices).toEqual(
      expect.arrayContaining([paladinId, fighterId, skeletonId]),
    );

    // "As a Bonus Action, you can touch a creature (which could be yourself)"
    const healed = resolved(
      use(layOnHandsBattle({ classLevel: 3, paladinHp: 10 }), {
        targetId: paladinId,
        hitPoints: 4,
      }),
    );
    expect(hp(healed, paladinId)).toBe(14);
    expect(layOnHandsAct(healed)).toBeUndefined();
    expect(healed.state.currentTurnResources.currentHasBonusAction).toBe(false);
  });

  test("a touched creature regains any amount up to what is left in the pool", () => {
    const session = layOnHandsBattle({ classLevel: 3, fighterHp: 10 });
    const healed = resolved(
      use(session, { targetId: fighterId, hitPoints: 15, withinTouch: true }),
    );
    expect(hp(healed, fighterId)).toBe(25);
    const settled = requireResultSuccess(
      settleCharacterSheetFromBattle({
        sheet: paladinSheet({ classLevel: 3 }).sheet,
        battleSession: healed,
        combatantId: paladinId,
        unitLibrary,
      }),
    );
    expect(layOnHandsPool(settled)).toMatchObject({ count: 15, expended: 15 });
  });

  test("refuses every wrong answer and keeps the pool and the Bonus Action", () => {
    const session = layOnHandsBattle({ classLevel: 3, fighterHp: 10 });
    expect(
      refusal(use(session, { targetId: fighterId, hitPoints: 2 })),
    ).toContain("within 5 feet");
    expect(
      refusal(
        use(session, { targetId: fighterId, hitPoints: 16, withinTouch: true }),
      ),
    ).toContain("15 Hit Points left");
    expect(
      refusal(
        use(session, {
          targetId: fighterId,
          hitPoints: 11,
          removeConditions: ["poisoned"],
          withinTouch: true,
        }),
      ),
    ).toContain("15 Hit Points left");
    expect(
      refusal(use(session, { targetId: paladinId, hitPoints: 1 })),
    ).toContain("missing");
    expect(
      refusal(
        use(session, {
          targetId: fighterId,
          hitPoints: 0,
          removeConditions: ["poisoned"],
          withinTouch: true,
        }),
      ),
    ).toContain("isn't Poisoned");
    expect(
      refusal(
        use(session, { targetId: fighterId, hitPoints: 0, withinTouch: true }),
      ),
    ).toContain("at least 1");
    const healed = resolved(
      use(session, { targetId: fighterId, hitPoints: 2, withinTouch: true }),
    );
    expect(hp(healed, fighterId)).toBe(12);
    expect(layOnHandsAct(healed)).toBeUndefined();
    const settled = requireResultSuccess(
      settleCharacterSheetFromBattle({
        sheet: paladinSheet({ classLevel: 3 }).sheet,
        battleSession: healed,
        combatantId: paladinId,
        unitLibrary,
      }),
    );
    expect(layOnHandsPool(settled)).toMatchObject({ count: 15, expended: 2 });
  });

  test("5 points end Poisoned and restore no Hit Points", () => {
    // "those points don't also restore Hit Points to the creature."
    const session = layOnHandsBattle({
      classLevel: 3,
      fighterHp: 10,
      fighterPoisoned: true,
    });
    expect(poisoned(session, fighterId)).toBe(true);
    const cured = resolved(
      use(session, {
        targetId: fighterId,
        hitPoints: 0,
        removeConditions: ["poisoned"],
        withinTouch: true,
      }),
    );
    expect(poisoned(cured, fighterId)).toBe(false);
    expect(hp(cured, fighterId)).toBe(10);

    const both = resolved(
      use(session, {
        targetId: fighterId,
        hitPoints: 10,
        removeConditions: ["poisoned"],
        withinTouch: true,
      }),
    );
    expect(poisoned(both, fighterId)).toBe(false);
    expect(hp(both, fighterId)).toBe(20);
    const settled = requireResultSuccess(
      settleCharacterSheetFromBattle({
        sheet: paladinSheet({ classLevel: 3 }).sheet,
        battleSession: both,
        combatantId: paladinId,
        unitLibrary,
      }),
    );
    expect(layOnHandsPool(settled)).toMatchObject({ expended: 15 });
  });

  test("heals a creature at 0 Hit Points and an Undead creature", () => {
    const session = layOnHandsBattle({ classLevel: 3, fighterHp: 0 });
    expect(
      hasCondition(
        combatantConditions(
          session.state,
          requireCombatant(session.state, fighterId),
        ),
        "unconscious",
      ),
    ).toBe(true);
    const revived = resolved(
      use(session, { targetId: fighterId, hitPoints: 1, withinTouch: true }),
    );
    expect(hp(revived, fighterId)).toBe(1);
    expect(
      hasCondition(
        combatantConditions(
          revived.state,
          requireCombatant(revived.state, fighterId),
        ),
        "unconscious",
      ),
    ).toBe(false);

    // The SRD 5.2.1 text names no creature type that Lay On Hands can't heal.
    const undead = resolved(
      use(layOnHandsBattle({ classLevel: 3 }), {
        targetId: skeletonId,
        hitPoints: 3,
        withinTouch: true,
      }),
    );
    expect(hp(undead, skeletonId)).toBe(8);
  });

  test("the pool spent in a battle stays spent until a Long Rest", () => {
    const first = resolved(
      use(layOnHandsBattle({ classLevel: 3, fighterHp: 10 }), {
        targetId: fighterId,
        hitPoints: 6,
        withinTouch: true,
      }),
    );
    const settled = requireResultSuccess(
      settleCharacterSheetFromBattle({
        sheet: paladinSheet({ classLevel: 3 }).sheet,
        battleSession: first,
        combatantId: paladinId,
        unitLibrary,
      }),
    );
    expect(settled.resourceExpenditures).toContainEqual({
      tag: "layOnHandsHealingPool",
      expended: resourceCount(6),
    });
    expect(layOnHandsPool(settled)).toMatchObject({ count: 15, expended: 6 });

    const next = layOnHandsBattle({
      classLevel: 3,
      paladinSheet: settled,
      fighterHp: 10,
    });
    expect(pointsLeft(next)).toBe(9);
    expect(
      refusal(
        use(next, { targetId: fighterId, hitPoints: 10, withinTouch: true }),
      ),
    ).toContain("9 Hit Points left");
    const emptied = resolved(
      use(next, { targetId: fighterId, hitPoints: 9, withinTouch: true }),
    );
    const spent = requireResultSuccess(
      settleCharacterSheetFromBattle({
        sheet: settled,
        battleSession: emptied,
        combatantId: paladinId,
        unitLibrary,
      }),
    );
    expect(layOnHandsPool(spent)).toMatchObject({ count: 15, expended: 15 });
    expect(
      layOnHandsAct(
        layOnHandsBattle({ classLevel: 3, paladinSheet: spent, fighterHp: 10 }),
      ),
    ).toBeUndefined();

    const longRest = requireResultSuccess(
      startLongRest({ sheet: spent, timing: { tag: "noPriorLongRest" } }),
    );
    const rested = requireResultSuccess(
      completeLongRest({
        completion: requireResultSuccess(
          finishLongRest({
            rest: longRest,
            restedTicks: longRest.requiredRestTicks,
          }),
        ),
        unitLibrary,
      }),
    );
    expect(layOnHandsPool(rested)).toMatchObject({ count: 15, expended: 0 });
    expect(
      pointsLeft(
        layOnHandsBattle({
          classLevel: 3,
          paladinSheet: rested,
          fighterHp: 10,
        }),
      ),
    ).toBe(15);
  });
});

type LayOnHandsUnit = Extract<UnitRecord, { readonly kind: "class_feature" }>;

/** The catalog with one Unit's record replaced. */
function catalogWith(unit: UnitRecord): UnitCatalog {
  return {
    ...unitLibrary,
    getUnit: (id) =>
      id === unit.id ? Option.some(unit) : unitLibrary.getUnit(id),
    requireUnit: (id) => (id === unit.id ? unit : unitLibrary.requireUnit(id)),
  };
}

/** Lay On Hands with another pool than the SRD gives it. */
function layOnHandsWithPool(resource: unknown): LayOnHandsUnit {
  const unit = unitLibrary.requireUnit(layOnHands);
  if (unit.kind !== "class_feature")
    throw new Error("Expected the Lay On Hands class feature.");
  return {
    ...unit,
    mechanics: { ...unit.mechanics, resource },
  } as LayOnHandsUnit;
}

const fixedPool = {
  kind: "charge_pool",
  cap: { kind: "fixed", uses: resourceCount(15) },
};

/** A pool the battle supports, with another cap by Paladin level. */
function classLevelPool(base: number, perLevel: number) {
  return {
    kind: "charge_pool",
    cap: {
      kind: "linear_per_level",
      axis: "class",
      base,
      perLevel,
      startingAtLevel: 1,
    },
  } as const;
}

function settle(input: {
  readonly session: BattleRuntimeSession;
  readonly sheet?: PaladinSheet;
  readonly unitLibrary?: UnitCatalog;
}) {
  return settleCharacterSheetFromBattle({
    sheet: input.sheet ?? paladinSheet({ classLevel: 3 }).sheet,
    battleSession: input.session,
    combatantId: paladinId,
    unitLibrary: input.unitLibrary ?? unitLibrary,
  });
}

/** The battle with another state of the Paladin's pool. */
function withPool(
  session: BattleRuntimeSession,
  change: {
    readonly pointsRemaining: number;
    readonly resource?: ReturnType<typeof classLevelPool>;
  },
): BattleRuntimeSession {
  const paladin = requireCombatant(session.state, paladinId);
  if (paladin.origin.kind !== "character")
    throw new Error("Expected the Paladin character.");
  const state: BattleState = {
    ...session.state,
    combatants: new Map(session.state.combatants).set(paladinId, {
      ...paladin,
      origin: {
        ...paladin.origin,
        resources: paladin.origin.resources.map((pool) =>
          characterBattleResourceIsPointPool(pool) &&
          pool.resource.kind === "charge_pool"
            ? {
                ...pool,
                resource: change.resource ?? pool.resource,
                pointsRemaining: resourceCount(change.pointsRemaining),
              }
            : pool,
        ),
      },
    }),
  };
  return battleRuntimeSessionForTest({ context: session.context, state });
}

/** The battle whose context says another Unit record owns the pool. */
function withPoolOwner(
  session: BattleRuntimeSession,
  unit: LayOnHandsUnit,
): BattleRuntimeSession {
  const context = session.context.characters.get(paladinId);
  if (context === undefined)
    throw new Error("Expected the Paladin's runtime context.");
  return battleRuntimeSessionForTest({
    state: session.state,
    context: battleRuntimeContextForTest(
      new Map(session.context.characters).set(paladinId, {
        ...context,
        resourceOwnership: context.resourceOwnership.map((ownership) =>
          ownership.unit.id === unit.id ? { ...ownership, unit } : ownership,
        ),
      }),
      session.context.statBlocks,
    ),
  });
}

const capacityMismatch = {
  _tag: "Failure",
  failure: {
    handoffReason: "validation",
    check: "pointPoolCapacityMismatch",
    message:
      "The battle's pool of healing must match the Character Sheet's pool.",
  },
};

describe("Lay On Hands refusals at the battle boundary", () => {
  function initiate(expended: number, library: UnitCatalog) {
    const { sheet } = paladinSheet({ classLevel: 3 });
    return characterSheetBattleInit({
      sheet: {
        ...sheet,
        resourceExpenditures: [
          {
            tag: "layOnHandsHealingPool",
            expended: resourceCount(expended),
          },
        ],
      },
      combatantId: paladinId,
      displayName: sheet.characterId,
      initiative: requireCombatant(
        layOnHandsBattle({ classLevel: 3 }).state,
        paladinId,
      ).initiative,
      ammunitionStocks: [],
      unitLibrary: library,
      statBlockCatalog,
    });
  }

  test("refuses a sheet that has spent more points than the pool holds", () => {
    expect(Result.isSuccess(initiate(15, unitLibrary))).toBe(true);
    expect(initiate(16, unitLibrary)).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "battleCreatureInitIssue",
        message:
          "The pool of healing's expenditure exceeds its battle resource cap.",
      },
    });
  });

  test("refuses a pool whose owner counts no points", () => {
    const owner = layOnHandsWithPool({
      kind: "use_count",
      cap: { kind: "fixed", uses: resourceCount(1) },
    });
    expect(
      settle({
        session: withPoolOwner(layOnHandsBattle({ classLevel: 3 }), owner),
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        handoffReason: "validation",
        check: "pointPoolRemainingPointsInvalid",
        message:
          "A pool of healing must carry finite remaining points during battle handoff.",
      },
    });
  });

  test("refuses a sheet that has no pool of healing", () => {
    // A catalog whose Lay On Hands isn't the SRD pool gives the sheet none.
    expect(
      settle({
        session: layOnHandsBattle({ classLevel: 3 }),
        unitLibrary: catalogWith(layOnHandsWithPool(fixedPool)),
      }),
    ).toMatchObject(capacityMismatch);
  });

  test("refuses a sheet whose pool holds another number of points", () => {
    // The battle and the pool's owner agree on 20 points; the sheet has 15.
    const larger = classLevelPool(10, 5);
    const session = withPool(layOnHandsBattle({ classLevel: 3 }), {
      resource: larger,
      pointsRemaining: 15,
    });
    expect(
      settle({
        session: withPoolOwner(session, layOnHandsWithPool(larger)),
      }),
    ).toMatchObject(capacityMismatch);
  });

  test("refuses a pool the battle runs by other facts than its owner's", () => {
    // Both hold 15 points at Paladin level 3.
    expect(
      settle({
        session: withPoolOwner(
          layOnHandsBattle({ classLevel: 3 }),
          layOnHandsWithPool(classLevelPool(15, 0)),
        ),
      }),
    ).toMatchObject(capacityMismatch);
  });

  test("refuses more points left than the pool holds", () => {
    const session = layOnHandsBattle({ classLevel: 3 });
    expect(
      Result.isSuccess(
        settle({ session: withPool(session, { pointsRemaining: 15 }) }),
      ),
    ).toBe(true);
    expect(
      settle({ session: withPool(session, { pointsRemaining: 16 }) }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        handoffReason: "validation",
        check: "pointPoolRemainingPointsInvalid",
        message:
          "The pool of healing has more points left than it holds during battle handoff.",
      },
    });
  });
});

describe("a Paladin's always prepared spells", () => {
  test("one that Battle rejects is left out of the class spell list", () => {
    // Paladin's Smite always prepares Divine Smite. Chain Lightning's record
    // has mechanics that Battle rejects.
    const build = paladinBuild(2);
    const rejected = unitLibrary.requireUnit("chain_lightning");
    const divineSmite = unitLibrary.requireUnit("divine_smite");
    if (rejected.kind !== "spell" || divineSmite.kind !== "spell")
      throw new Error("Expected two spell records.");
    const listed = (library: UnitCatalog) =>
      characterBuildClassSpellBattleSupport({
        build,
        unitLibrary: library,
      }).map(({ spellId }) => spellId);
    expect(listed(unitLibrary)).toContain("divine_smite");
    expect(
      listed(catalogWith({ ...divineSmite, mechanics: rejected.mechanics })),
    ).not.toContain("divine_smite");
  });
});
