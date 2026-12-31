// End Turn can ask several questions at once. Each answer is checked when it
// is sent: a wrong one is refused while the other question is still open, and
// the open questions stay as they were. Kept, it would make every later answer
// wrong and the battle could not go on (#1476).
import { d20Roll } from "@dnd/shared/types";
import { resetDeathSaveRuntimeState } from "@dnd/shared-algebras/death-saves-algebra";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import { Hp } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  battleProcedureExecutionRefForTest,
  concentrationSavingThrowFill,
  deathSavingThrowFill,
  requireResolved,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { submitToBattle } from "./battle-play.test-support.ts";
import { type CombatantId, combatantId } from "./identity.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import type {
  BattleFill,
  BattleHole,
  BattleResolutionResult,
  BattleState,
} from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  acidArrowUnitId,
  holdPersonUnitId,
  rayOfEnfeeblementUnitId,
  saveGatedConditionWithRepeatUnitId,
  sleepUnitId,
  slowUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  rolledDiceGroup,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  endTurn,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

const OUTSIDE_D4 = "filled die roll 9 is outside d4";
const WRONG_COUNT = "filled dice count does not match current phase";

type RolledDiceHole = Extract<BattleHole, { readonly kind: "rolledDice" }>;
type SaveHole = Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>;

const endTurnOf = (actorId: CombatantId): BattleSubject => ({
  tag: "runtimeCommand",
  actorId,
  command: "endTurn",
});

function endedTurn(state: BattleState): BattleState {
  return requireResolved(endTurn({ state, actorId: currentActorId(state) }))
    .state;
}

function openHoles(result: BattleResolutionResult): readonly BattleHole[] {
  if (result.tag !== "needsHoles" || result.frontier.kind !== "holes") {
    throw new Error(`Expected questions, got ${JSON.stringify(result)}.`);
  }
  return result.frontier.holes;
}

/** Answers each question of an act as it comes. */
function settles(
  state: BattleState,
  subject: BattleSubject,
  answer: (hole: BattleHole) => BattleFill,
  fills: readonly BattleFill[] = [],
): BattleState {
  const result = resolveBattleSubject({ state, subject, fills });
  if (result.tag !== "needsHoles") return requireResolved(result).state;
  const [hole] = openHoles(result);
  if (hole === undefined) throw new Error("Expected a question.");
  return settles(state, subject, answer, [...fills, answer(hole)]);
}

/** The target fails each save it is asked for. */
const failsSave = (targetId: CombatantId) => (hole: SaveHole) =>
  savingThrowOutcomeFill(hole, [
    { targetId, succeeded: false, withoutRoll: true },
  ]);

/** Slow's save also asks who is in the Cube and whom the caster chose. */
const failsSaveInSlowsCube = (
  hole: SaveHole,
  targetId: CombatantId,
): BattleFill => ({
  kind: "savingThrowOutcome",
  holeId: hole.holeId,
  value: {
    area: {
      kind: "saveGatedTurnConstraintBundleArea",
      originAnchorId: spellCasterId,
      affectedTargetIds: [targetId],
      cubeSideFeet: 40,
      affectedCreatureWitnesses: [
        { targetId, inCube: true, chosenByCaster: true },
      ],
    },
    outcomes: [{ targetId, succeeded: false, withoutRoll: true }],
  },
});

/** Casts the spell at the target: it hits, and the target fails each save. */
function casts(
  session: BattleRuntimeSession,
  spellId: string,
  slotLevel: number,
  targetId: CombatantId,
): BattleState {
  const act = spellAct({ session, spellId, slotLevel });
  const casterId = act.subject.actorId;
  return settles(session.state, act.subject, (hole) => {
    if (hole.kind === "targetChoice")
      return spellTargetFill(hole, spellId, casterId, targetId);
    if (hole.kind === "spellTargetList")
      return spellTargetListFill(hole, casterId, spellId, [targetId]);
    if (hole.kind === "attackRoll")
      return attackRollFill(hole, {
        total: 18,
        naturalD20: 12,
        rollMode: hole.rollMode ?? "normal",
      });
    if (hole.kind === "rolledDice")
      return damageRollFillWithGroups(hole, [[1, 1, 1, 1]]);
    if (hole.kind === "savingThrowOutcome")
      return spellId === slowUnitId
        ? failsSaveInSlowsCube(hole, targetId)
        : failsSave(targetId)(hole);
    if (hole.kind === "concentrationSavingThrow")
      return concentrationSavingThrowFill(hole, true);
    throw new Error(`Unexpected ${hole.kind}.`);
  });
}

/** Ends the target's turn: it fails each save it is asked for. */
function endsItsTurn(state: BattleState, targetId: CombatantId): BattleState {
  return settles(state, endTurnOf(targetId), (hole) => {
    if (hole.kind === "savingThrowOutcome") return failsSave(targetId)(hole);
    throw new Error(`Unexpected ${hole.kind}.`);
  });
}

const SHARED_TARGET = combatantId("end-turn-answer-shared-target");

/**
 * The caster and a second caster (the fixture's target), then the shared
 * target, in the order of their turns.
 */
function twoCasters(
  first: readonly string[],
  second: readonly string[],
  slots: readonly { readonly spellLevel: 1 | 2 | 3; readonly count: number }[],
) {
  const session = spellBattle({
    preparedSpells: first.map(spellRecord),
    spellSlots: slots,
    targetSpellcasting: wizardSpellcasting({
      preparedSpells: second.map(spellRecord),
      spellSlots: slots,
    }),
    extraTargetIds: [SHARED_TARGET],
    extraTargetHp: 40,
    extraTargetMaxHp: 40,
  });
  const on = (state: BattleState) =>
    battleRuntimeSessionForTest({ state, context: session.context });
  return { session, on };
}

/** The End Turn of the creature, sent with these answers. */
function endTurnAnswers(state: BattleState, targetId: CombatantId) {
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state, subject: endTurnOf(targetId), fills });
  const hp = (after: BattleState) =>
    Number(requireCombatant(after, targetId).hp);
  return { state, resolve, hp, asked: openHoles(resolve([])) };
}

/** Two casters hit one creature with Acid Arrow before its turn ends. */
function twoAcidArrows() {
  const { session, on } = twoCasters(
    [acidArrowUnitId],
    [acidArrowUnitId],
    [{ spellLevel: 2, count: 1 }],
  );
  const first = endedTurn(casts(session, acidArrowUnitId, 2, SHARED_TARGET));
  const second = casts(on(first), acidArrowUnitId, 2, SHARED_TARGET);
  const answers = endTurnAnswers(endedTurn(second), SHARED_TARGET);
  const rolls = answers.asked.filter(
    (hole): hole is RolledDiceHole => hole.kind === "rolledDice",
  );
  const [one, other] = rolls;
  if (one === undefined || other === undefined || rolls.length !== 2) {
    throw new Error("Expected the two 2d4 of acid.");
  }
  return { ...answers, one, other };
}

/**
 * The spell's save at the end of each turn, and Acid Arrow's acid, at the
 * end of one turn.
 */
function saveAndAcid(spellId: string) {
  const session = spellBattle({
    preparedSpells: [spellRecord(spellId), spellRecord(acidArrowUnitId)],
    spellSlots: [{ spellLevel: 2, count: 2 }],
    targetHp: 100,
    targetMaxHp: 100,
  });
  const held = endedTurn(casts(session, spellId, 2, spellTargetId));
  const stillHeld = endsItsTurn(held, spellTargetId);
  const burning = casts(
    battleRuntimeSessionForTest({ state: stillHeld, context: session.context }),
    acidArrowUnitId,
    2,
    spellTargetId,
  );
  const answers = endTurnAnswers(endedTurn(burning), spellTargetId);
  expect(answers.asked.map((hole) => hole.kind).sort()).toEqual([
    "rolledDice",
    "savingThrowOutcome",
  ]);
  return {
    ...answers,
    save: requireHole(answers.asked, "savingThrowOutcome"),
    acid: requireHole(answers.asked, "rolledDice"),
  };
}

describe("a wrong die at End Turn, beside another roll", () => {
  test("a roll outside the die is refused when sent first, and the rolls stay open", () => {
    const { resolve, one, other } = twoAcidArrows();
    expect(resolve([damageRollFillWithGroups(one, [[9, 9]])])).toMatchObject({
      tag: "invalid",
      message: OUTSIDE_D4,
    });
    expect(
      openHoles(resolve([damageRollFillWithGroups(one, [[2, 2]])])),
    ).toEqual([other]);
  });

  test("a roll outside the die is refused when sent last", () => {
    const { resolve, one, other } = twoAcidArrows();
    expect(
      resolve([
        damageRollFillWithGroups(one, [[2, 2]]),
        damageRollFillWithGroups(other, [[9, 9]]),
      ]),
    ).toMatchObject({ tag: "invalid", message: OUTSIDE_D4 });
  });

  test("the wrong count of dice is refused when sent first and when sent last", () => {
    const { state, resolve, one, other, hp } = twoAcidArrows();
    expect(resolve([damageRollFillWithGroups(one, [[2]])])).toMatchObject({
      tag: "invalid",
      message: WRONG_COUNT,
    });
    expect(
      resolve([
        damageRollFillWithGroups(one, [[2, 2]]),
        damageRollFillWithGroups(other, [[2, 2, 2]]),
      ]),
    ).toMatchObject({ tag: "invalid", message: WRONG_COUNT });
    const after = requireResolved(
      resolve([
        damageRollFillWithGroups(one, [[2, 2]]),
        damageRollFillWithGroups(other, [[3, 1]]),
      ]),
    ).state;
    expect(hp(after)).toBe(hp(state) - 8);
  });
});

/** A save for another creature, and a save for two. */
const wrongTargets = (hole: SaveHole, targetId: CombatantId) => [
  savingThrowOutcomeFill(hole, [
    { targetId: spellCasterId, succeeded: false, withoutRoll: true },
  ]),
  savingThrowOutcomeFill(hole, [
    { targetId, succeeded: false, withoutRoll: true },
    { targetId: spellCasterId, succeeded: false, withoutRoll: true },
  ]),
];

describe.each([
  { spell: "Ray of Enfeeblement", spellId: rayOfEnfeeblementUnitId },
  { spell: "Hold Person", spellId: holdPersonUnitId },
])("$spell's save for the wrong creatures, beside a roll", ({ spellId }) => {
  test("is refused when sent first, and both questions stay open", () => {
    const { resolve, save, acid } = saveAndAcid(spellId);
    for (const wrong of wrongTargets(save, spellTargetId)) {
      expect(resolve([wrong])).toMatchObject({ tag: "invalid" });
      expect(resolve([wrong])).toMatchObject({
        message: expect.stringMatching(/target/u),
      });
    }
    expect(
      openHoles(resolve([damageRollFillWithGroups(acid, [[2, 2]])])),
    ).toEqual([save]);
  });

  test("is refused when sent last, and the right save then ends the turn", () => {
    const { state, resolve, hp, save, acid } = saveAndAcid(spellId);
    const roll = damageRollFillWithGroups(acid, [[2, 2]]);
    for (const wrong of wrongTargets(save, spellTargetId)) {
      expect(resolve([roll, wrong])).toMatchObject({ tag: "invalid" });
    }
    const after = requireResolved(
      resolve([roll, failsSave(spellTargetId)(save)]),
    ).state;
    expect(hp(after)).toBe(hp(state) - 4);
    expect(currentActorId(after)).not.toBe(spellTargetId);
  });
});

// Each of these saves has a check of its own. The acid is cast first, since
// Sleep ends on a creature that takes damage.
describe.each([
  { spell: "Sleep", spellId: sleepUnitId, slotLevel: 1 },
  { spell: "Slow", spellId: slowUnitId, slotLevel: 3 },
] as const)(
  "$spell's save for the wrong creatures, beside a roll",
  ({ spellId, slotLevel }) => {
    test("is refused when sent first, and the right answers then end the turn", () => {
      const { session, on } = twoCasters(
        [acidArrowUnitId],
        [spellId],
        [
          { spellLevel: 1, count: 1 },
          { spellLevel: 2, count: 1 },
          { spellLevel: 3, count: 1 },
        ],
      );
      const burning = endedTurn(
        casts(session, acidArrowUnitId, 2, SHARED_TARGET),
      );
      const { asked, resolve } = endTurnAnswers(
        endedTurn(casts(on(burning), spellId, slotLevel, SHARED_TARGET)),
        SHARED_TARGET,
      );
      expect(asked).toHaveLength(2);
      const save = requireHole(asked, "savingThrowOutcome");
      const roll = damageRollFillWithGroups(requireHole(asked, "rolledDice"), [
        [2, 2],
      ]);
      for (const wrong of wrongTargets(save, SHARED_TARGET)) {
        expect(resolve([wrong])).toMatchObject({
          tag: "invalid",
          message: expect.stringMatching(/target/u),
        });
      }
      const after = requireResolved(
        resolve([failsSave(SHARED_TARGET)(save), roll]),
      ).state;
      expect(currentActorId(after)).not.toBe(SHARED_TARGET);
    });
  },
);

describe("two saves at End Turn, asked at once", () => {
  /** Ray of Enfeeblement from one caster and Hold Person from the other. */
  function enfeebledAndHeld() {
    const { session, on } = twoCasters(
      [rayOfEnfeeblementUnitId],
      [holdPersonUnitId],
      [{ spellLevel: 2, count: 1 }],
    );
    const enfeebled = endedTurn(
      casts(session, rayOfEnfeeblementUnitId, 2, SHARED_TARGET),
    );
    const held = endedTurn(
      casts(on(enfeebled), holdPersonUnitId, 2, SHARED_TARGET),
    );
    const answers = endTurnAnswers(held, SHARED_TARGET);
    const saves = answers.asked.filter(
      (hole): hole is SaveHole => hole.kind === "savingThrowOutcome",
    );
    const [one, other] = saves;
    if (one === undefined || other === undefined || saves.length !== 2) {
      throw new Error("Expected the two saves.");
    }
    return { ...answers, one, other };
  }

  test("a save for the wrong creatures is refused when sent first, and the other stays open", () => {
    const { resolve, one, other } = enfeebledAndHeld();
    for (const hole of [one, other]) {
      for (const wrong of wrongTargets(hole, SHARED_TARGET)) {
        expect(resolve([wrong])).toMatchObject({ tag: "invalid" });
      }
    }
    expect(openHoles(resolve([failsSave(SHARED_TARGET)(one)]))).toEqual([
      other,
    ]);
  });

  // GH-1568: a second answer to one question, or an answer to a question that
  // was not asked, is refused when it is sent. Kept, it would make the last
  // right answer wrong.
  test("a save sent twice, or an answer to no open question, is refused when sent", () => {
    const { resolve, one, other } = enfeebledAndHeld();
    const first = failsSave(SHARED_TARGET)(one);
    expect(resolve([first, first])).toMatchObject({
      tag: "invalid",
      message: "End Turn received two answers to one question.",
    });
    const foreigns: readonly BattleFill[] = [
      { ...failsSave(SHARED_TARGET)(other), holeId: holeId("not-asked") },
      // A die sent to the other save's question.
      {
        kind: "rolledDice",
        holeId: other.holeId,
        value: [rolledDiceGroup([2])],
      },
    ];
    for (const foreign of foreigns) {
      expect(resolve([first, foreign])).toMatchObject({
        tag: "invalid",
        message:
          "End Turn received a fill unrelated to its current turn-boundary holes.",
      });
    }
    expect(openHoles(resolve([first]))).toEqual([other]);
    const after = requireResolved(
      resolve([first, failsSave(SHARED_TARGET)(other)]),
    ).state;
    expect(currentActorId(after)).not.toBe(SHARED_TARGET);
  });

  test("a save for the wrong creatures is refused when sent last", () => {
    const { resolve, one, other } = enfeebledAndHeld();
    for (const wrong of wrongTargets(other, SHARED_TARGET)) {
      expect(resolve([failsSave(SHARED_TARGET)(one), wrong])).toMatchObject({
        tag: "invalid",
      });
    }
    const after = requireResolved(
      resolve([failsSave(SHARED_TARGET)(one), failsSave(SHARED_TARGET)(other)]),
    ).state;
    expect(currentActorId(after)).not.toBe(SHARED_TARGET);
  });
});

describe("the saves that damage at End Turn asks for", () => {
  /**
   * spells.md, Hideous Laughter: "At the end of each of its turns and each
   * time it takes damage, it makes another Wisdom saving throw." Two Acid
   * Arrows end at once on a laughing creature.
   */
  function laughingAndBurning() {
    const { session, on } = twoCasters(
      [saveGatedConditionWithRepeatUnitId, acidArrowUnitId],
      [acidArrowUnitId],
      [
        { spellLevel: 1, count: 1 },
        { spellLevel: 2, count: 1 },
      ],
    );
    const laughing = endedTurn(
      casts(session, saveGatedConditionWithRepeatUnitId, 1, SHARED_TARGET),
    );
    const roundTwo = endsItsTurn(endedTurn(laughing), SHARED_TARGET);
    const first = endedTurn(
      casts(on(roundTwo), acidArrowUnitId, 2, SHARED_TARGET),
    );
    const second = endedTurn(
      casts(on(first), acidArrowUnitId, 2, SHARED_TARGET),
    );
    const answers = endTurnAnswers(second, SHARED_TARGET);
    const initial = answers.asked.map((hole) =>
      hole.kind === "savingThrowOutcome"
        ? failsSave(SHARED_TARGET)(hole)
        : damageRollFillWithGroups(requireHole([hole], "rolledDice"), [[2, 2]]),
    );
    const repeats = openHoles(answers.resolve(initial)).filter(
      (hole): hole is SaveHole => hole.kind === "savingThrowOutcome",
    );
    return { ...answers, initial, repeats };
  }

  test("a save for the wrong creatures is refused when sent first, and the other stays open", () => {
    const { resolve, initial, repeats } = laughingAndBurning();
    const [one, other] = repeats;
    if (one === undefined || other === undefined || repeats.length !== 2) {
      throw new Error(`Expected two saves, got ${JSON.stringify(repeats)}.`);
    }
    for (const wrong of wrongTargets(one, SHARED_TARGET)) {
      expect(resolve([...initial, wrong])).toMatchObject({ tag: "invalid" });
    }
    expect(
      openHoles(resolve([...initial, failsSave(SHARED_TARGET)(one)])),
    ).toEqual([other]);
  });

  // GH-1568: the same holds for the questions that the damage asks after the
  // first ones.
  test("after the damage, an answer sent twice or to no open question is refused when sent", () => {
    const { resolve, initial, repeats } = laughingAndBurning();
    const [one, other] = repeats;
    const [save] = initial;
    if (one === undefined || other === undefined || save === undefined) {
      throw new Error(`Expected two saves, got ${JSON.stringify(repeats)}.`);
    }
    const first = failsSave(SHARED_TARGET)(one);
    for (const twice of [
      [...initial, first, first],
      [...initial, save, first],
    ]) {
      expect(resolve(twice)).toMatchObject({
        tag: "invalid",
        message: "End Turn received two answers to one question.",
      });
    }
    expect(
      resolve([
        ...initial,
        first,
        { ...failsSave(SHARED_TARGET)(other), holeId: holeId("not-asked") },
      ]),
    ).toMatchObject({
      tag: "invalid",
      message:
        "End Turn received a fill unrelated to its current turn-boundary holes.",
    });
    expect(openHoles(resolve([...initial, first]))).toEqual([other]);
    const after = requireResolved(
      resolve([...initial, first, failsSave(SHARED_TARGET)(other)]),
    ).state;
    expect(currentActorId(after)).not.toBe(SHARED_TARGET);
  });

  /**
   * spells.md, Warding Bond: "each time it takes damage, you take the same
   * amount of damage." The caster of the bond and the bonded creature both
   * laugh, so one damage asks for two saves at once.
   */
  function bondedAndBothLaughing() {
    const { session, on } = twoCasters(
      [saveGatedConditionWithRepeatUnitId, acidArrowUnitId],
      [],
      [{ spellLevel: 2, count: 2 }],
    );
    const laughing = [SHARED_TARGET, spellTargetId];
    const act = spellAct({
      session,
      spellId: saveGatedConditionWithRepeatUnitId,
      slotLevel: 2,
    });
    const bothLaugh = settles(session.state, act.subject, (hole) => {
      if (hole.kind === "spellTargetList")
        return spellTargetListFill(
          hole,
          spellCasterId,
          saveGatedConditionWithRepeatUnitId,
          laughing,
        );
      if (hole.kind === "savingThrowOutcome")
        return savingThrowOutcomeFill(
          hole,
          laughing.map((targetId) => ({
            targetId,
            succeeded: false,
            withoutRoll: true as const,
          })),
        );
      throw new Error(`Unexpected ${hole.kind}.`);
    });
    const roundTwo = laughing.reduceRight(endsItsTurn, endedTurn(bothLaugh));
    const bonded = battleStateWithAllocatedEffectForTest({
      state: roundTwo,
      ownerId: SHARED_TARGET,
      effect: {
        kind: "linkedDefenseResistanceDamageShare",
        sourceProcedureRef: battleProcedureExecutionRefForTest("warding-bond"),
        sourceCombatantId: spellTargetId,
        expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(100) },
      },
    });
    return { bonded, session: on(bonded) };
  }

  /** The save, failed by the creature that it asks. */
  const failsItsSave = (hole: SaveHole) => {
    if (!("saveGatedConditionRepeatSave" in hole))
      throw new Error("Expected a save that damage asks for.");
    return failsSave(hole.saveGatedConditionRepeatSave.targetId)(hole);
  };

  test("one damage asks two creatures: a save for the wrong creature is refused when sent first", () => {
    const { bonded, session } = bondedAndBothLaughing();
    const arrow = spellAct({
      session,
      spellId: acidArrowUnitId,
      slotLevel: 2,
    }).subject;
    const hit = settles(bonded, arrow, (hole) => {
      if (hole.kind === "targetChoice")
        return spellTargetFill(
          hole,
          acidArrowUnitId,
          spellCasterId,
          SHARED_TARGET,
        );
      if (hole.kind === "attackRoll")
        return attackRollFill(hole, {
          total: 18,
          naturalD20: 12,
          rollMode: hole.rollMode ?? "normal",
        });
      if (hole.kind === "rolledDice")
        return damageRollFillWithGroups(hole, [[1, 1, 1, 1]]);
      if (hole.kind === "savingThrowOutcome") return failsItsSave(hole);
      throw new Error(`Unexpected ${hole.kind}.`);
    });
    const { asked, resolve } = endTurnAnswers(
      endsItsTurn(endedTurn(hit), spellTargetId),
      SHARED_TARGET,
    );
    const initial = asked.map((hole) =>
      hole.kind === "savingThrowOutcome"
        ? failsSave(SHARED_TARGET)(hole)
        : damageRollFillWithGroups(requireHole([hole], "rolledDice"), [[4, 4]]),
    );
    const [one, other, ...more] = openHoles(resolve(initial)).filter(
      (hole): hole is SaveHole => hole.kind === "savingThrowOutcome",
    );
    if (one === undefined || other === undefined || more.length > 0)
      throw new Error("Expected the save of each laughing creature.");
    expect(resolve([...initial, failsSave(spellCasterId)(one)])).toMatchObject({
      tag: "invalid",
      message: expect.stringMatching(/affected target/u),
    });
    expect(openHoles(resolve([...initial, failsItsSave(one)]))).toEqual([
      other,
    ]);
    const after = requireResolved(
      resolve([...initial, failsItsSave(one), failsItsSave(other)]),
    ).state;
    expect(currentActorId(after)).not.toBe(SHARED_TARGET);
  });
});

// GH-1568: the last answer to the open questions leads to another question. A
// foreign answer sent with it is refused as well; kept, it would make every
// right answer to the next question wrong.
describe("a foreign answer sent with the last right one", () => {
  /** The target burns from Acid Arrow as its turn ends, after its own spell. */
  function burningAfter(spellId: "blur" | "blink" | null) {
    const { session, on } = twoCasters(
      [acidArrowUnitId],
      spellId === null ? [] : [spellId],
      [
        { spellLevel: 2, count: 1 },
        { spellLevel: 3, count: 1 },
      ],
    );
    const targetsTurn = endedTurn(session.state);
    const cast =
      spellId === null
        ? targetsTurn
        : casts(
            on(targetsTurn),
            spellId,
            spellId === "blink" ? 3 : 2,
            spellTargetId,
          );
    // Blink's 3 leaves its caster on the battlefield.
    const afterTarget = settles(cast, endTurnOf(spellTargetId), (hole) =>
      damageRollFillWithGroups(requireHole([hole], "rolledDice"), [[3]]),
    );
    const burning = endedTurn(
      casts(on(endedTurn(afterTarget)), acidArrowUnitId, 2, spellTargetId),
    );
    return { on, burning };
  }

  /** Ray of Enfeeblement's 1d8 on the damage that the caster deals. */
  const enfeebledCaster = (state: BattleState) =>
    battleStateWithAllocatedEffectForTest({
      state,
      ownerId: spellCasterId,
      effect: {
        kind: "sourceDamageRollPenalty",
        sourceProcedureRef: battleProcedureExecutionRefForTest(
          rayOfEnfeeblementUnitId,
        ),
        sourceCombatantId: SHARED_TARGET,
        amount: { dice: 1, dieSize: 8 },
        expiresAt: { kind: "concentration", combatantId: SHARED_TARGET },
      },
    });

  /** The creature whose turn is next has 0 Hit Points. */
  const nextIsDying = (state: BattleState): BattleState => {
    const next = requireCombatant(state, SHARED_TARGET);
    return {
      ...state,
      combatants: new Map(state.combatants).set(SHARED_TARGET, {
        ...next,
        hp: Hp(0),
        zeroHpLifecycle: {
          policy: "usesDeathSavingThrows",
          deathSaves: resetDeathSaveRuntimeState(),
        },
      } as typeof next),
    };
  };

  const holesOf = ({
    resolution,
  }: Extract<
    ReturnType<typeof submitToBattle>,
    { tag: "needsHoles" }
  >): readonly BattleHole[] =>
    resolution.envelope.frontier.kind === "holes"
      ? resolution.envelope.frontier.holes
      : [];

  const answerTo = (hole: BattleHole): BattleFill =>
    hole.kind === "deathSavingThrow"
      ? deathSavingThrowFill(hole, 12)
      : hole.kind === "concentrationSavingThrow"
        ? concentrationSavingThrowFill(hole, true)
        : damageRollFillWithGroups(requireHole([hole], "rolledDice"), [[3]]);

  test.each([
    ["the die that lowers the damage", null, "1d8", enfeebledCaster],
    ["the Concentration save", "blur", "Concentration", null],
    ["Blink's die", "blink", "Ethereal Plane", null],
    ["the next creature's Death Saving Throw", null, "Death", nextIsDying],
  ] as const)(
    "is refused before %s, and the turn still ends",
    (_next, spellId, label, change) => {
      const { on, burning } = burningAfter(spellId);
      const session = on(change === null ? burning : change(burning));
      const subject = endTurnOf(spellTargetId);
      const submit = (
        play: Pick<
          Extract<ReturnType<typeof submitToBattle>, { tag: "needsHoles" }>,
          "resolution" | "transaction"
        > | null,
        ...fills: readonly BattleFill[]
      ) =>
        submitToBattle(
          play?.resolution.session ?? session,
          play?.transaction ?? null,
          { kind: "ordinarySubject", subject, fills },
        );
      const asked = submit(null);
      if (asked.tag !== "needsHoles") throw new Error("Expected the acid.");
      const [acid, ...others] = holesOf(asked);
      if (acid === undefined || others.length > 0)
        throw new Error("Expected the acid only.");
      const roll = damageRollFillWithGroups(requireHole([acid], "rolledDice"), [
        [2, 2],
      ]);
      const foreign: BattleFill = { ...roll, holeId: holeId("not-asked") };

      const refused = submit(asked, roll, foreign);
      expect(refused).toMatchObject({
        tag: "invalid",
        resolution: {
          message:
            "End Turn received a fill unrelated to its current turn-boundary holes.",
        },
      });

      const next = submit(asked, roll);
      if (next.tag !== "needsHoles") throw new Error("Expected a question.");
      const [hole] = holesOf(next);
      if (hole === undefined) throw new Error("Expected a question.");
      expect(hole.label).toContain(label);
      // An answer of another kind under that question's own id is foreign too.
      const otherKind: BattleFill =
        hole.kind === "rolledDice"
          ? {
              kind: "deathSavingThrow",
              holeId: hole.holeId,
              value: d20Roll(12),
            }
          : { ...roll, holeId: hole.holeId };
      expect(submit(asked, roll, otherKind).tag).toBe("invalid");
      expect(submit(next, answerTo(hole)).tag).toBe("settled");
    },
  );
});
