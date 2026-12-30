// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L4-FAITHFUL-HOUND faithful_hound
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-source-turn-strike-save-damage
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SOURCE_TURN_STRIKE_SAVE_DAMAGE
//
// RAW: .references/srd-5.2.1/spells.md, "Faithful Hound": "You conjure a phantom
// watchdog in an unoccupied space that you can see within range. The hound
// remains for the duration or until the two of you are more than 300 feet apart
// from each other." "At the start of each of your turns, the hound attempts to
// bite one enemy within 5 feet of it. That enemy must succeed on a Dexterity
// saving throw or take 4d8 Force damage." "On your later turns, you can take a
// Magic action to move the hound up to 30 feet." How the bite is read is
// ASSUMPTIONS.md A219.
import { spendAction } from "@dnd/shared-algebras/action-economy-algebra";
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import type { SpellRecord } from "@dnd/surface/surface/types";
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";
import { mediumAssassin } from "./assassin.test-support.ts";
import {
  answered,
  askedHole,
  begun,
  openedPlay,
  tryAnswer,
  type BattlePlay,
} from "./battle-play.test-support.ts";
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
  applyIsolatedHpDamageForTest,
  battleStateWithAllocatedEffectForTest,
  concentrationSavingThrowFill,
  interruptDecisionFill,
} from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { battleTable } from "./battle-table.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { POINT_IN_PLAIN_VIEW } from "./call-lightning.test-support.ts";
import { characterRetainedSpellProcedureExecution } from "./character-execution-queries.ts";
import {
  afterBiteDamage,
  afterBiteSave,
  afterStrikeAnswer,
  biteDice,
  castingHound,
  endedTurn,
  HOUND_BATTLE,
  houndAreaId,
  houndBattle,
  hounds,
  houndSpaceFill,
  houndUnitId,
  hitPoints,
  strikeFill,
  TARGET_HP,
  withHound,
} from "./faithful-hound.test-support.ts";
import {
  magicSuppressionEmanationEffectTemplateForTest,
  magicSuppressionEmanationMembershipForTest,
} from "./antimagic-field.test-support.ts";
import { withEnclosingBarrier } from "./resilient-sphere.test-support.ts";
import { battleAreaId, combatantId } from "./identity.ts";
import { discoverBattleActs, type BattleState } from "./index.ts";
import { glyphStoredSpellRelease } from "./procedure-execution/glyph-stored-spell.ts";
import { damageRollFillWithGroups } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  endCasterTurnAndReadyTargetRayOfFrost,
  spellBattleWithTargetRayOfFrost,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  decodeSpellRecordForTest,
  inspectRegisteredSpellMechanicsForTest,
  movementFeet,
  requireCombatant,
  requireHole,
  singleTargetSavingThrowOutcomeFill,
  spellAct,
  spellCasterId,
  spellHoleInvocation,
  spellRecord,
  spellTargetId,
} from "./unit-profile-admission.test-support.ts";

const bystanderId = combatantId("faithful-hound-bystander");
const secondAreaId = battleAreaId("faithful-hound-second");
const BITES_TARGET = {
  kind: "strikesEnemyWithinReach",
  targetId: spellTargetId,
} as const;

const stateOf = ({ session }: BattlePlay): BattleState => session.state;
const hp = (play: BattlePlay, id = spellTargetId): number =>
  hitPoints(stateOf(play), id);

/** The other creature's turn is over, and the hound's caster's turn starts. */
const atBite = (play: BattlePlay = withHound()): BattlePlay =>
  endedTurn(endedTurn(play));

/** The battle with its state changed by hand, before a question opens. */
const changedBattle = (
  play: BattlePlay,
  change: (state: BattleState) => BattleState,
): BattlePlay =>
  openedPlay(
    battleRuntimeSessionForTest({
      ...play.session,
      state: change(stateOf(play)),
    }),
  );

/** An Antimagic Field's aura around the creature, with nobody else in it. */
const withMagicSuppressed = (
  state: BattleState,
  sourceCombatantId: typeof spellTargetId,
): BattleState =>
  battleStateWithAllocatedEffectForTest({
    state,
    ownerId: sourceCombatantId,
    effect: magicSuppressionEmanationEffectTemplateForTest({
      areaId: battleAreaId("faithful-hound-antimagic"),
      aura: magicSuppressionEmanationMembershipForTest({
        sourceCombatantId,
        originIncluded: true,
        nonOriginCombatantIds: [],
      }),
    }),
  });

// Damage of its Hit Points and its maximum again kills it outright.
const withDead = (
  state: BattleState,
  id: typeof spellTargetId,
): BattleState => {
  const creature = requireCombatant(state, id);
  return {
    ...state,
    combatants: new Map(state.combatants).set(
      id,
      applyIsolatedHpDamageForTest(creature, 2 * TARGET_HP, {
        deathFailuresAtZeroHp: 1,
      }),
    ),
  };
};

const moveActs = (play: BattlePlay) =>
  discoverBattleActs(play.session).filter(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "movableZoneReposition",
  );

function movingHound(play: BattlePlay): BattlePlay {
  const [act] = moveActs(play);
  if (act === undefined) throw new Error("Expected the hound's move.");
  return begun(play, act);
}

describe("Faithful Hound's cast", () => {
  test("asks for an unoccupied space within 30 feet", () => {
    const { session } = houndBattle();
    const act = spellAct({ session, spellId: houndUnitId, slotLevel: 4 });
    expect(requireHole(act.initialHoles, "spellAreaChoice").area).toStrictEqual(
      { kind: "unoccupiedSpaceOriginEmanation", radiusFeet: movementFeet(5) },
    );
    expect(spellHoleInvocation(session, act.initialHoles)).toMatchObject({
      procedure: "persistentAreaSaveDamage",
      lifecycle: {
        kind: "sourceTurnStrike",
        maxMoveFeet: 30,
        endsBeyondCasterFeet: 300,
      },
      ability: "dex",
      rangeFeet: movementFeet(30),
      durationTicks: elapsedTimeTicks(8 * 600),
      damage: { expr: { dice: 4, dieSize: 8 }, damageType: "force" },
    });
  });

  test("puts the hound there without Concentration or a bite", () => {
    const play = withHound();
    expect(
      requireCombatant(stateOf(play), spellCasterId).concentration,
    ).toBeNull();
    expect(play.pending).toBeNull();
    expect(hp(play)).toBe(TARGET_HP);
    expect(hounds(play)).toMatchObject([
      {
        areaId: houndAreaId,
        savedThisTurn: [],
        expiresAt: {
          kind: "duration",
          durationTicks: elapsedTimeTicks(8 * 600),
        },
      },
    ]);
  });

  test.each([
    ["that its caster sees", { hasSightLine: false }, "must see"],
    [
      "within 30 feet",
      { distanceFeet: movementFeet(35) },
      "must be within 30 feet of the caster",
    ],
  ])("needs a space %s", (_need, fact, message) => {
    const asked = castingHound(houndBattle());
    const answer = tryAnswer(
      asked,
      houndSpaceFill(askedHole(asked, "spellAreaChoice"), houndAreaId, {
        ...POINT_IN_PLAIN_VIEW,
        ...fact,
      }),
    );
    expect(answer).toMatchObject({
      tag: "refused",
      reason: "invalidFill",
      message: expect.stringContaining(message),
    });
  });

  test("a higher-level slot adds no damage", () => {
    const asked = afterBiteSave(
      afterStrikeAnswer(
        atBite(withHound(houndBattle(), { slotLevel: 5 })),
        BITES_TARGET,
      ),
      spellTargetId,
      false,
    );
    expect(askedHole(asked, "rolledDice")).toMatchObject({
      persistentAreaSaveDamage: { damage: { expr: { dice: 4, dieSize: 8 } } },
    });
  });

  test("Glyph of Warding can't store it", () => {
    const { session } = houndBattle();
    const act = spellAct({ session, spellId: houndUnitId, slotLevel: 4 });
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

describe("the hound's bite", () => {
  test("is asked for at the start of its caster's turn, not another's", () => {
    const targetTurn = endedTurn(withHound());
    expect(targetTurn.pending).toBeNull();
    const asked = endedTurn(targetTurn);
    expect(askedHole(asked, "persistentAreaSourceTurnStrike")).toMatchObject({
      sourceCombatantId: spellCasterId,
      areaId: houndAreaId,
      reachFeet: 5,
      endsBeyondCasterFeet: 300,
      candidateTargetIds: [spellTargetId],
      requiresTableSpatialFact: true,
    });
  });

  test("a failed Dexterity save takes the 4d8 Force damage", () => {
    const saving = afterStrikeAnswer(atBite(), BITES_TARGET);
    expect(askedHole(saving, "savingThrowOutcome")).toMatchObject({
      ability: "dex",
      persistentAreaSaveDamage: {
        topology: "sourceTurnStrike",
        targetId: spellTargetId,
      },
    });
    const rolling = afterBiteSave(saving, spellTargetId, false);
    expect(askedHole(rolling, "rolledDice")).toMatchObject({
      persistentAreaSaveDamage: {
        damage: { expr: { dice: 4, dieSize: 8 }, damageType: "force" },
      },
    });
    const bitten = afterBiteDamage(rolling, [1, 2, 3, 8]);
    expect(bitten.pending).toBeNull();
    expect(hp(bitten)).toBe(TARGET_HP - 14);
    expect(currentActorId(stateOf(bitten))).toBe(spellCasterId);
    expect(hounds(bitten)).toMatchObject([{ savedThisTurn: [spellTargetId] }]);
  });

  test.each([
    { name: "a creature", input: {} },
    {
      name: "a creature with Evasion",
      input: { targetStatBlock: mediumAssassin },
    },
  ])("a successful save of $name takes nothing", ({ input }) => {
    const play = atBite(withHound(houndBattle(input)));
    const saved = afterBiteSave(
      afterStrikeAnswer(play, BITES_TARGET),
      spellTargetId,
      true,
    );
    expect(saved.pending).toBeNull();
    expect(hp(saved)).toBe(hp(play));
  });

  // "the hound attempts to bite one enemy", but only one within 5 feet.
  test("needs an enemy near the hound", () => {
    const quiet = afterStrikeAnswer(atBite(), { kind: "noEnemyWithinReach" });
    expect(quiet.pending).toBeNull();
    expect(hp(quiet)).toBe(TARGET_HP);
    expect(hounds(quiet)).toHaveLength(1);
  });

  test("comes back at the start of each of its caster's turns", () => {
    const bitten = afterBiteDamage(
      afterBiteSave(
        afterStrikeAnswer(atBite(), BITES_TARGET),
        spellTargetId,
        false,
      ),
      biteDice(1),
    );
    const again = atBite(bitten);
    expect(
      askedHole(again, "persistentAreaSourceTurnStrike").candidateTargetIds,
    ).toEqual([spellTargetId]);
    const bittenAgain = afterBiteDamage(
      afterBiteSave(
        afterStrikeAnswer(again, BITES_TARGET),
        spellTargetId,
        false,
      ),
      biteDice(1),
    );
    expect(hp(bittenAgain)).toBe(TARGET_HP - 8);
  });

  test("can't bite its caster or a creature that isn't in the battle", () => {
    const asked = atBite();
    for (const targetId of [spellCasterId, combatantId("nobody")]) {
      expect(
        tryAnswer(
          asked,
          strikeFill(askedHole(asked, "persistentAreaSourceTurnStrike"), {
            kind: "strikesEnemyWithinReach",
            targetId,
          }),
        ),
      ).toMatchObject({ tag: "refused", reason: "invalidFill" });
    }
  });

  test.each([
    ["enclosed in a Resilient Sphere", withEnclosingBarrier],
    ["in the aura of an Antimagic Field", withMagicSuppressed],
    ["that is dead", withDead],
  ])("can't reach a creature %s", (_where, putThere) => {
    const battle = withHound(houndBattle({ extraTargetIds: [bystanderId] }));
    let asked = changedBattle(battle, (state) =>
      putThere(state, spellTargetId),
    );
    // A dead creature takes no turn.
    while (asked.pending === null) asked = endedTurn(asked);
    expect(
      askedHole(asked, "persistentAreaSourceTurnStrike").candidateTargetIds,
    ).toEqual([bystanderId]);
  });

  test("goes on while its caster has 0 Hit Points, after the Death Saving Throw", () => {
    const play = changedBattle(
      endedTurn(withHound(houndBattle({ casterHp: 10, casterMaxHp: 10 }))),
      (state) => ({
        ...state,
        combatants: new Map(state.combatants).set(
          spellCasterId,
          applyIsolatedHpDamageForTest(
            requireCombatant(state, spellCasterId),
            10,
            { deathFailuresAtZeroHp: 1 },
          ),
        ),
      }),
    );
    const ordering = endedTurn(play);
    const { holeId, occurrences } = askedHole(
      ordering,
      "startTurnOccurrenceOrder",
    );
    expect(occurrences.map(({ kind }) => kind)).toEqual([
      "deathSavingThrow",
      "persistentAreaSourceTurnStrike",
    ]);
    const [deathSave, bite] = occurrences;
    const biting = answered(ordering, {
      kind: "startTurnOccurrenceOrder",
      holeId,
      value: { occurrenceIds: [bite.occurrenceId, deathSave.occurrenceId] },
    });
    const bitten = afterBiteSave(
      afterStrikeAnswer(biting, BITES_TARGET),
      spellTargetId,
      true,
    );
    expect(askedHole(bitten, "deathSavingThrow")).toBeDefined();
  });

  test("the caster's Bestow Curse adds its die to a failed save's damage", () => {
    const play = openedPlay(
      cursedBattle("damage", { ...HOUND_BATTLE, targetHp: TARGET_HP }),
    );
    const rolling = afterBiteSave(
      afterStrikeAnswer(atBite(withHound(play)), BITES_TARGET),
      spellTargetId,
      false,
    );
    const roll = askedHole(rolling, "rolledDice");
    expect(curseRidersOf(roll)).toHaveLength(1);
    const before = hp(rolling);
    const bitten = answered(rolling, damageRollWithCurses(roll, [biteDice(2)]));
    expect(before - hp(bitten)).toBe(8 + CURSE_DIE);
  });
});

describe("a bite among other things at the start of the turn", () => {
  // The target holds a Readied Ray of Frost, so it concentrates.
  test.each([
    { concentrates: true, concentration: "kept" },
    { concentrates: false, concentration: "lost" },
  ])(
    "a failed save waits for a Reaction, then the damage asks for a Constitution save: Concentration $concentration",
    ({ concentrates }) => {
      const cast = withHound(
        openedPlay(spellBattleWithTargetRayOfFrost(HOUND_BATTLE)),
      );
      const readied = endCasterTurnAndReadyTargetRayOfFrost({
        session: cast.session,
        casterId: spellCasterId,
      });
      const table = battleTable(readied);
      const endTurn = {
        tag: "runtimeCommand",
        actorId: spellTargetId,
        command: "endTurn",
      } as const;
      const strike = table.hole(
        table.answer(endTurn),
        "persistentAreaSourceTurnStrike",
      );
      const save = table.hole(
        table.answer(endTurn, strikeFill(strike, BITES_TARGET)),
        "savingThrowOutcome",
      );
      const window = table.answer(
        endTurn,
        singleTargetSavingThrowOutcomeFill(save, spellTargetId, false),
      );
      if (window.kind !== "interruptDecision") {
        throw new Error("Expected a Reaction window.");
      }
      expect(window.decisionHole.trigger).toBe("saveFailed");
      const rolling = table.decide(
        interruptDecisionFill(window.decisionHole, {
          kind: "decline",
          responderId: spellTargetId,
        }),
      );
      if (rolling.kind !== "holes") throw new Error("Expected the damage.");
      const roll = table.hole(rolling, "rolledDice");
      const concentration = table.hole(
        table.answer(
          rolling.replaySubject,
          damageRollFillWithGroups(roll, [biteDice(2)]),
        ),
        "concentrationSavingThrow",
      );
      const last = table.tryAnswer(
        rolling.replaySubject,
        concentrationSavingThrowFill(concentration, concentrates),
      );
      if (last.tag !== "settled") throw new Error(JSON.stringify(last));
      const { state } = last.session;
      expect(hitPoints(state, spellTargetId)).toBe(TARGET_HP - 8);
      expect(currentActorId(state)).toBe(spellCasterId);
      expect(state.readiedSpells.has(spellTargetId)).toBe(concentrates);
    },
  );
});

describe("the hound's move", () => {
  const nextOwnTurn = () =>
    afterStrikeAnswer(atBite(), { kind: "noEnemyWithinReach" });

  test("isn't offered on the turn of the casting", () => {
    expect(moveActs(withHound())).toEqual([]);
  });

  test("takes a Magic action on a later turn, up to 30 feet", () => {
    const play = nextOwnTurn();
    expect(moveActs(play)).toHaveLength(1);
    const asked = movingHound(play);
    const { holeId, movableZone } = askedHole(
      asked,
      "movableZoneRepositionMovement",
    );
    expect(movableZone).toMatchObject({
      areaId: houndAreaId,
      maxMoveFeet: 30,
    });
    const moved = (moveFeet: number) =>
      tryAnswer(asked, {
        kind: "movableZoneRepositionMovement",
        holeId,
        value: { moveFeet: movementFeet(moveFeet) },
      });
    expect(moved(35)).toMatchObject({ tag: "refused", reason: "invalidFill" });
    const { play: after, tag } = moved(30);
    expect(tag).toBe("accepted");
    expect(after.pending).toBeNull();
    expect(stateOf(after).currentTurnResources).toEqual(
      Result.getOrThrow(
        spendAction(stateOf(play).currentTurnResources, "magic"),
      ),
    );
    expect(moveActs(after)).toEqual([]);
    expect(hp(after)).toBe(TARGET_HP);
  });

  test("isn't offered on another creature's turn, to an Incapacitated caster or in an Antimagic Field's aura", () => {
    expect(moveActs(endedTurn(nextOwnTurn()))).toEqual([]);
    const stunned = changedBattle(nextOwnTurn(), (state) => {
      const caster = requireCombatant(state, spellCasterId);
      if (caster.positiveHpUnconscious !== null) {
        throw new Error("Expected the caster awake.");
      }
      return {
        ...state,
        combatants: new Map(state.combatants).set(spellCasterId, {
          ...caster,
          standaloneConditions: applyCondition(
            caster.standaloneConditions,
            "stunned",
          ),
        }),
      };
    });
    expect(moveActs(stunned)).toEqual([]);
    const suppressed = changedBattle(nextOwnTurn(), (state) =>
      withMagicSuppressed(state, spellCasterId),
    );
    expect(moveActs(suppressed)).toEqual([]);
  });
});

describe("Faithful Hound ends", () => {
  test("once its caster is more than 300 feet away from it", () => {
    const gone = afterStrikeAnswer(atBite(), { kind: "casterTooFarAway" });
    expect(gone.pending).toBeNull();
    expect(hounds(gone)).toEqual([]);
    expect(hp(gone)).toBe(TARGET_HP);
    expect(atBite(gone).pending).toBeNull();
  });

  test("when its 8 hours are up", () => {
    const lastRound = changedBattle(withHound(), (state) => {
      const caster = requireCombatant(state, spellCasterId);
      return {
        ...state,
        combatants: new Map(state.combatants).set(spellCasterId, {
          ...caster,
          activeEffects: caster.activeEffects.map((effect) =>
            effect.kind === "persistentAreaSaveDamage" &&
            effect.lifecycle === "sourceTurnStrike"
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
    });
    const over = afterStrikeAnswer(atBite(lastRound), {
      kind: "noEnemyWithinReach",
    });
    expect(hounds(over)).toEqual([]);
  });
});

describe("two hounds of one caster", () => {
  const twoHounds = () => {
    const second = afterStrikeAnswer(
      endedTurn(
        endedTurn(
          endedTurn(withHound(houndBattle({ extraTargetIds: [bystanderId] }))),
        ),
      ),
      { kind: "noEnemyWithinReach" },
    );
    return withHound(second, { areaId: secondAreaId });
  };

  test("the second can't take the area id of the first", () => {
    const asked = castingHound(
      afterStrikeAnswer(atBite(), { kind: "noEnemyWithinReach" }),
    );
    expect(
      tryAnswer(
        asked,
        houndSpaceFill(askedHole(asked, "spellAreaChoice"), houndAreaId),
      ),
    ).toMatchObject({
      tag: "refused",
      message: "Another manifestation of the caster already has this area id.",
    });
  });

  test("don't both bite one creature on a turn", () => {
    const ordering = endedTurn(endedTurn(endedTurn(twoHounds())));
    const { holeId, occurrences } = askedHole(
      ordering,
      "startTurnOccurrenceOrder",
    );
    const [first, second] = occurrences;
    expect(occurrences.map(({ label }) => label)).toEqual([
      expect.stringContaining(`(${houndAreaId})`),
      expect.stringContaining(`(${secondAreaId})`),
    ]);
    const firstBites = answered(ordering, {
      kind: "startTurnOccurrenceOrder",
      holeId,
      value: { occurrenceIds: [first.occurrenceId, second.occurrenceId] },
    });
    expect(
      askedHole(firstBites, "persistentAreaSourceTurnStrike")
        .candidateTargetIds,
    ).toEqual([spellTargetId, bystanderId]);
    const secondBites = afterBiteSave(
      afterStrikeAnswer(firstBites, BITES_TARGET),
      spellTargetId,
      true,
    );
    const strike = askedHole(secondBites, "persistentAreaSourceTurnStrike");
    expect(strike.candidateTargetIds).toEqual([bystanderId]);
    expect(
      tryAnswer(secondBites, strikeFill(strike, BITES_TARGET)),
    ).toMatchObject({ tag: "refused", reason: "invalidFill" });
  });
});

describe("the hound's part of the protocol", () => {
  test("its holes and fills survive their codecs", () => {
    const casting = castingHound(houndBattle());
    const biting = atBite();
    const saving = afterStrikeAnswer(biting, BITES_TARGET);
    const rolling = afterBiteSave(saving, spellTargetId, false);
    const strike = askedHole(biting, "persistentAreaSourceTurnStrike");
    for (const hole of [
      askedHole(casting, "spellAreaChoice"),
      strike,
      askedHole(saving, "savingThrowOutcome"),
      askedHole(rolling, "rolledDice"),
    ]) {
      expect(
        Schema.decodeUnknownSync(BattleHoleSchema)(
          Schema.encodeSync(BattleHoleSchema)(hole),
        ),
      ).toEqual(hole);
    }
    for (const value of [
      BITES_TARGET,
      { kind: "noEnemyWithinReach" },
      { kind: "casterTooFarAway" },
    ] as const) {
      const fill = strikeFill(strike, value);
      expect(
        Schema.decodeUnknownSync(BattleFillSchema)(
          Schema.encodeSync(BattleFillSchema)(fill),
        ),
      ).toEqual(fill);
    }
  });
});

type OngoingMechanics = Extract<
  SpellRecord["mechanics"],
  { readonly family: "ongoing_effect" }
>;
// The decoder checks the changed record.
type MechanicsChange = (mechanics: OngoingMechanics) => object;

function inspectionOf(change: MechanicsChange) {
  const base = spellRecord(houndUnitId);
  if (base.mechanics.family !== "ongoing_effect") {
    throw new Error("Expected ongoing effect mechanics.");
  }
  return inspectRegisteredSpellMechanicsForTest(
    decodeSpellRecordForTest({
      ...base,
      id: "synthetic_watchdog",
      mechanics: { ...base.mechanics, ...change(base.mechanics) },
    }),
  );
}

const changedOperation =
  (index: number, change: object): MechanicsChange =>
  ({ operations }) => ({
    operations: operations.map((operation, at) =>
      at === index ? { ...operation, ...change } : operation,
    ),
  });

const changedEffect =
  (index: number, change: object): MechanicsChange =>
  ({ operations }) => ({
    operations: operations.map((operation, at) =>
      at === index
        ? { ...operation, effect: { ...operation.effect, ...change } }
        : operation,
    ),
  });

describe("Faithful Hound's admission", () => {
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
      "no distance that ends it",
      "duration",
      () => ({
        duration: { kind: "timed", value: { unit: "hour", amount: 8 } },
      }),
    ],
    ["a Wisdom save", "strikeOperation", changedEffect(0, { ability: "wis" })],
    [
      "half damage on a success",
      "strikeOperation",
      changedEffect(0, { onSuccess: { kind: "half_damage" } }),
    ],
    [
      "damage with a bonus",
      "strikeOperation",
      changedEffect(0, {
        onFail: {
          kind: "damage",
          damageType: "force",
          amount: { kind: "fixed", expr: { dice: 4, dieSize: 8, flat: 2 } },
        },
      }),
    ],
    [
      "a bite once a turn",
      "strikeOperation",
      changedOperation(0, { usageLimit: { kind: "once_per_turn" } }),
    ],
    [
      "a move on the turn of the casting",
      "moveOperation",
      changedOperation(1, {
        trigger: {
          kind: "on_caster_spends_action",
          cost: { kind: "standard_action", action: "magic" },
        },
      }),
    ],
    [
      "a move with a Bonus Action",
      "moveOperation",
      changedOperation(1, {
        trigger: {
          kind: "on_caster_spends_action",
          cost: { kind: "bonus_action" },
          laterTurnsOnly: true,
        },
      }),
    ],
    [
      "a move into a space in sight",
      "moveOperation",
      changedEffect(1, {
        destination: { kind: "visible_unoccupied_space", chooser: "caster" },
      }),
    ],
    [
      "a third operation",
      "operationCount",
      ({ operations }) => ({ operations: [...operations, operations[1]] }),
    ],
  ])("refuses %s", (_name, failedFact, change) => {
    const inspection = inspectionOf(change);
    expect(inspection.tag).toBe("rejected");
    expect(JSON.stringify(inspection)).toContain(
      `Unsupported source-turn-strike persistent-area mechanics fact: ${failedFact}.`,
    );
  });
});
