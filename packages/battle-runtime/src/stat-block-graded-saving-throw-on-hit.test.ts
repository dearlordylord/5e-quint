// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.GRADED_SAVING_THROW_ON_HIT
// RAW: .references/srd-5.2.1/monsters-A-Z.md, Homunculus, "Bite":
// "Constitution Saving Throw: DC 12. Failure: The target has the Poisoned
// condition until the end of the homunculus's next turn. Failure by 5 or More:
// The target has the Poisoned condition for 1 minute. While Poisoned, the
// target has the Unconscious condition, which ends early if the target takes
// any damage." Cockatrice, "Petrifying Bite": "Constitution Saving Throw: DC
// 11. First Failure: The target has the Restrained condition. The target
// repeats the save at the end of its next turn if it is still Restrained,
// ending the effect on itself on a success. Second Failure: The target has the
// Petrified condition, instead of the Restrained condition, for 24 hours."
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { HEROIC_INSPIRATION_AVAILABLE } from "@dnd/shared/game-facts";
import { DieRollResult, type Condition } from "@dnd/shared/types";
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";

import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import {
  battleAfterConditionRemoval,
  battleAfterEndingConditionContributions,
} from "./battle-reducer/spell-condition-effects-helpers.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  PENDING_FRONTIER_RESUBMISSION_CHANGED_MESSAGE,
  settleBattleRuntimeTransaction,
} from "./battle-runtime-transaction.ts";
import {
  battleId,
  characterSeed,
  concentrationSavingThrowFill,
  endTurn,
  fighterId,
  goblinId,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  spellRecord,
  startBattleRight,
  startBattleSessionRight,
  transactionHoleForTest,
  transactionNextAnswerForTest,
  withBardicInspirationDie,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  BARDIC_INSPIRATION_DIE_EFFECT_KIND,
  HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
  type BattleSavingThrowOutcome,
} from "./battle-state-execution.ts";
import {
  BattleFillSchema,
  BattleHoleSchema,
  type BattleResolutionResult,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import {
  castRevivify,
  revivifyUnitId,
  withKilledCreature,
  withState,
} from "./revivify.test-support.ts";
import {
  attackSubject,
  battleSessionWith,
  battleWith,
  combatantHasCondition,
  concentrates,
  concentrating,
  HIT,
  HIT_WITH_ADVANTAGE,
  hpLost,
  monster,
  monsterHitEffects,
  readBack,
  rolledAttack,
  rolledOpportunityAttack,
  rolledReadiedAttack,
  snapshotRoundTrip,
  withImmunityTo,
} from "./stat-block-attack-rider.test-support.ts";
import { spellCasterId } from "./unit-profile-admission-catalog.test-support.ts";

type Outcome = Parameters<typeof savingThrowOutcomeFill>[1][number];
type Bite = "Bite" | "Petrifying Bite";

const ROLLED = { targetId: fighterId, naturalD20: 9 } as const;
const SUCCEEDED: Outcome = { ...ROLLED, succeeded: true };
const FAILED: Outcome = { ...ROLLED, succeeded: false };
const FAILED_BY_LESS: Outcome = { ...FAILED, failedByFiveOrMore: false };
const FAILED_BY_FIVE: Outcome = { ...FAILED, failedByFiveOrMore: true };
const FAILED_WITHOUT_ROLL: Outcome = {
  targetId: fighterId,
  succeeded: false,
  withoutRoll: true,
};

const saveHole = (result: BattleResolutionResult) =>
  requireHole(result, "savingThrowOutcome");

const HELPLESS = ["restrained", "unconscious", "petrified"] as const;

const rolledBite = (state: BattleState, attackName: Bite) =>
  rolledAttack({
    state,
    attackName,
    notation: "static",
    roll: HELPLESS.some((condition) => combatantHasCondition(state, condition))
      ? HIT_WITH_ADVANTAGE
      : HIT,
  });

const bitten = (
  state: BattleState,
  attackName: Bite,
  outcome: Outcome,
): BattleResolutionResult => {
  const { subject, fills, result } = rolledBite(state, attackName);
  return resolveBattleSubject({
    state,
    subject,
    fills: [...fills, savingThrowOutcomeFill(saveHole(result), [outcome])],
  });
};

const afterBite = (state: BattleState, attackName: Bite, outcome: Outcome) =>
  requireResolved(bitten(state, attackName, outcome)).state;

const afterTurnOf = (state: BattleState, actorId: CombatantId) =>
  requireResolved(endTurn({ state, actorId })).state;

/** The battle after this many full rounds, from the monster's turn to its next. */
const afterRounds = (state: BattleState, rounds: number): BattleState =>
  Array.from({ length: rounds }).reduce<BattleState>(
    (current) => afterTurnOf(afterTurnOf(current, goblinId), fighterId),
    state,
  );

/** The battle once the target's turn ends with the save it repeats. */
const afterRepeatedSave = (state: BattleState, succeeded: boolean) =>
  requireResolved(repeatedSave(state, succeeded)).state;

const repeatedSave = (state: BattleState, succeeded: boolean) => {
  const asked = endTurn({ state, actorId: fighterId });
  return endTurn({
    state,
    actorId: fighterId,
    fills: [
      savingThrowOutcomeFill(saveHole(asked), [
        { targetId: fighterId, succeeded },
      ]),
    ],
  });
};

const has = (state: BattleState, ...conditions: readonly Condition[]) =>
  conditions.map((condition) => combatantHasCondition(state, condition));

const conditionEffect = (state: BattleState) =>
  state.combatants
    .get(fighterId)
    ?.activeEffects.find((effect) => effect.kind === "condition");

const ticksLeft = (state: BattleState) => {
  const expiresAt = conditionEffect(state)?.expiresAt;
  return expiresAt?.kind === "duration"
    ? Number(expiresAt.durationTicks)
    : null;
};

describe("battle runtime: a hit's saving throw that is worse on a failure by 5 or more", () => {
  const homunculus = () => battleWith("homunculus");

  test("the hole asks whether a failed roll failed by 5 or more", () => {
    const hole = saveHole(rolledBite(homunculus(), "Bite").result);

    expect(hole).toMatchObject({
      ability: "con",
      dc: { kind: "fixed", dc: 12 },
      statBlockAttackHitSave: { failureByFiveOrMoreIsWorse: true },
    });
    expect(
      Schema.decodeUnknownSync(BattleHoleSchema)(
        Schema.encodeSync(BattleHoleSchema)(hole),
      ),
    ).toEqual(hole);
    const fill = savingThrowOutcomeFill(hole, [FAILED_BY_FIVE]);
    expect(
      Schema.decodeUnknownSync(BattleFillSchema)(
        Schema.encodeSync(BattleFillSchema)(fill),
      ),
    ).toEqual(fill);
  });

  test("a creature that chooses to succeed keeps its roll's margin", () => {
    // A Balor's Legendary Resistance, without its Immunity to Poisoned.
    const balor = monster("balor", fighterId, 10);
    const { immunities: _immunities, ...poisonable } =
      balor.statBlock.statBlock;
    const state = startBattleRight({
      battleId: battleId("battle-margin-legendary-resistance"),
      combatants: [
        monster("homunculus", goblinId, 20),
        { ...balor, statBlock: { ...balor.statBlock, statBlock: poisonable } },
      ],
    });
    const { subject, fills, result } = rolledBite(state, "Bite");
    const rolled = savingThrowOutcomeFill(saveHole(result), [FAILED_BY_FIVE]);
    const answered = (fill: typeof rolled) =>
      resolveBattleSubject({ state, subject, fills: [...fills, fill] });
    expect(saveHole(answered(rolled))).toMatchObject({
      failedSavingThrowSuccesses: [{ rollerId: fighterId }],
    });

    const chosen = requireResolved(
      answered({
        ...rolled,
        value: {
          ...rolled.value,
          outcomes: rolled.value.outcomes.map((outcome) => ({
            ...outcome,
            failedSavingThrowSuccess: { kind: "succeed" as const },
          })),
        },
      }),
    ).state;
    expect(has(chosen, "poisoned", "unconscious")).toEqual([false, false]);
  });

  test.each<readonly [string, Outcome, readonly boolean[]]>([
    ["a success", SUCCEEDED, [false, false]],
    ["a failure by less than 5", FAILED_BY_LESS, [true, false]],
    ["a failure by 5 or more", FAILED_BY_FIVE, [true, true]],
    [
      "a failure without a roll, which has no total (A120)",
      FAILED_WITHOUT_ROLL,
      [true, false],
    ],
  ])("%s", (_outcome, outcome, conditions) => {
    const state = homunculus();
    const after = afterBite(state, "Bite", outcome);

    expect(hpLost(state, after)).toBe(1);
    expect(has(after, "poisoned", "unconscious")).toEqual(conditions);
  });

  test.each<readonly [string, Outcome]>([
    ["a failed roll that doesn't say", FAILED],
    ["a success that says", { ...SUCCEEDED, failedByFiveOrMore: false }],
  ])("%s is refused", (_outcome, outcome) => {
    expect(bitten(homunculus(), "Bite", outcome)).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
    });
  });

  test("a saving throw that isn't worse by 5 or more refuses the answer", () => {
    expect(
      bitten(battleWith("cockatrice"), "Petrifying Bite", FAILED_BY_FIVE),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("the lesser failure lasts until the end of the Homunculus's next turn", () => {
    const hit = afterBite(homunculus(), "Bite", FAILED_BY_LESS);
    const nextTurn = afterRounds(hit, 1);

    expect(has(nextTurn, "poisoned")).toEqual([true]);
    expect(has(afterTurnOf(nextTurn, goblinId), "poisoned")).toEqual([false]);
  });

  test("the greater failure lasts 1 minute, and leaves the target Prone", () => {
    const hit = afterBite(homunculus(), "Bite", FAILED_BY_FIVE);
    const nineRounds = afterRounds(hit, 9);
    const minute = afterRounds(hit, 10);

    expect(has(nineRounds, "poisoned", "unconscious")).toEqual([true, true]);
    expect(has(minute, "poisoned", "unconscious", "prone")).toEqual([
      false,
      false,
      true,
    ]);
  });

  test("damage wakes the target, which stays Poisoned for the minute", () => {
    const hit = afterBite(homunculus(), "Bite", FAILED_BY_FIVE);
    const woken = afterBite(afterRounds(hit, 1), "Bite", SUCCEEDED);

    expect(has(woken, "poisoned", "unconscious")).toEqual([true, false]);
    expect(has(afterRounds(woken, 8), "poisoned")).toEqual([true]);
    expect(has(afterRounds(woken, 9), "poisoned")).toEqual([false]);
  });

  test("a later lesser failure doesn't shorten the minute", () => {
    const hit = afterBite(homunculus(), "Bite", FAILED_BY_FIVE);
    const again = afterBite(afterRounds(hit, 1), "Bite", FAILED_BY_LESS);

    // The Bite's own damage wakes the target, whatever the saving throw does.
    expect(has(again, "poisoned", "unconscious")).toEqual([true, false]);
    expect(has(afterRounds(again, 8), "poisoned")).toEqual([true]);
    expect(has(afterRounds(again, 9), "poisoned")).toEqual([false]);
  });

  test("a later greater failure starts the minute again", () => {
    const hit = afterBite(homunculus(), "Bite", FAILED_BY_FIVE);
    const again = afterBite(afterRounds(hit, 5), "Bite", FAILED_BY_FIVE);
    const effects = again.combatants
      .get(fighterId)
      ?.activeEffects.filter(({ kind }) => kind === "condition");

    expect(effects).toHaveLength(1);
    expect(has(afterRounds(again, 9), "poisoned", "unconscious")).toEqual([
      true,
      true,
    ]);
  });

  test("ending Poisoned ends Unconscious with it", () => {
    const hit = afterBite(homunculus(), "Bite", FAILED_BY_FIVE);

    for (const after of [
      battleAfterConditionRemoval(hit, fighterId, "poisoned"),
      battleAfterEndingConditionContributions(hit, fighterId, ["poisoned"]),
    ]) {
      expect(has(after, "poisoned", "unconscious")).toEqual([false, false]);
    }
  });

  test("ending Unconscious leaves Poisoned", () => {
    const hit = afterBite(homunculus(), "Bite", FAILED_BY_FIVE);

    expect(
      has(
        battleAfterEndingConditionContributions(hit, fighterId, [
          "unconscious",
        ]),
        "poisoned",
        "unconscious",
      ),
    ).toEqual([true, false]);
  });

  test.each<readonly [Condition, readonly boolean[]]>([
    ["poisoned", [false, false]],
    ["unconscious", [true, false]],
  ])("a target immune to %s", (condition, conditions) => {
    const state = withImmunityTo(homunculus(), "Bite", condition);

    expect(
      has(afterBite(state, "Bite", FAILED_BY_FIVE), "poisoned", "unconscious"),
    ).toEqual(conditions);
  });

  test("an Immunity to Poisoned that comes later also keeps Unconscious off", () => {
    const hit = afterBite(homunculus(), "Bite", FAILED_BY_FIVE);

    expect(
      has(withImmunityTo(hit, "Bite", "poisoned"), "poisoned", "unconscious"),
    ).toEqual([false, false]);
  });

  test("what helps against Poisoned helps with the saving throw", () => {
    const state = homunculus();
    const protectedTarget = battleStateWithAllocatedEffectForTest({
      state,
      ownerId: fighterId,
      effect: {
        kind: "conditionSavingThrowRollMode",
        condition: "poisoned",
        mode: "advantage",
        sourceProcedureRef: attackSubject(state, "Bite").procedureRef,
        sourceCombatantId: fighterId,
        expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(100) },
      },
    });

    expect(saveHole(rolledBite(protectedTarget, "Bite").result)).toMatchObject({
      targetRollModes: [{ targetId: fighterId, rollMode: "advantage" }],
    });
  });

  test("only Unconscious ends Concentration", () => {
    const state = concentrating(homunculus(), "Bite");
    const after = (outcome: Outcome) => {
      const { subject, fills, result } = rolledBite(state, "Bite");
      const kept = [
        ...fills,
        concentrationSavingThrowFill(
          requireHole(result, "concentrationSavingThrow"),
          true,
        ),
      ];
      const asked = resolveBattleSubject({ state, subject, fills: kept });
      return requireResolved(
        resolveBattleSubject({
          state,
          subject,
          fills: [...kept, savingThrowOutcomeFill(saveHole(asked), [outcome])],
        }),
      ).state;
    };

    expect(concentrates(after(FAILED_BY_LESS))).toBe(true);
    expect(concentrates(after(FAILED_BY_FIVE))).toBe(false);
  });

  test("an Opportunity Attack and a readied attack ask for it too", () => {
    const state = afterTurnOf(homunculus(), goblinId);
    const saves = (outcome: Outcome) => (asked: BattleResolutionResult) =>
      savingThrowOutcomeFill(saveHole(asked), [outcome]);
    const opportunity = (outcome: Outcome) =>
      rolledOpportunityAttack({
        state,
        attackName: "Bite",
        savingThrow: saves(outcome),
      });
    const readied = (outcome: Outcome) =>
      rolledReadiedAttack(state, "Bite", [], saves(outcome));

    for (const attack of [opportunity, readied]) {
      expect(
        has(requireResolved(attack(FAILED_BY_FIVE)).state, "unconscious"),
      ).toEqual([true]);
      expect(attack(FAILED)).toMatchObject({ tag: "invalid" });
    }
  });
});

describe("the margin of a roll that a later decision changes", () => {
  const roll = (naturalD20: number) =>
    ({ tag: "single", naturalD20: DieRollResult(naturalD20) }) as const;
  const succeeded = { succeeded: true, d20TestRoll: roll(18) } as const;
  const failed = { succeeded: false, d20TestRoll: roll(4) } as const;
  const rerolledTo = (replacement: typeof succeeded | typeof failed) =>
    ({
      d20TestRerolls: [
        {
          kind: "reroll",
          effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
          replacement,
        },
      ],
    }) as const;
  const declinedReroll = {
    d20TestRerolls: [
      { kind: "decline", effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND },
    ],
  } as const;
  const addedDie = (dieRoll: number, turnsTheSave: boolean) =>
    ({
      d20TestAddedDice: [
        {
          kind: "addDie",
          effectKind: BARDIC_INSPIRATION_DIE_EFFECT_KIND,
          dieRoll: DieRollResult(dieRoll),
          succeeded: turnsTheSave,
        },
      ],
    }) as const;
  type Rolled = Omit<
    Extract<BattleSavingThrowOutcome, { readonly withoutRoll?: never }>,
    "targetId"
  >;

  /** The Homunculus's Bite, its save rolled, then answered again with a decision. */
  const biteAnsweredAgain = (
    source: "heroicInspiration" | "bardicInspirationDie",
    first: Rolled,
    again: Rolled,
  ) => {
    const started = startBattleSessionRight({
      battleId: battleId("battle-margin-after-roll"),
      combatants: [
        monster("homunculus", goblinId, 20),
        characterSeed({
          initiative: 10,
          currentHp: 200,
          maxHp: 200,
          ...(source === "heroicInspiration"
            ? { heroicInspiration: HEROIC_INSPIRATION_AVAILABLE }
            : {}),
        }),
      ],
    });
    const session = battleRuntimeSessionForTest({
      ...started,
      state:
        source === "bardicInspirationDie"
          ? withBardicInspirationDie(started.state, fighterId)
          : started.state,
    });
    const { subject, fills, result } = rolledBite(session.state, "Bite");
    const { holeId } = saveHole(result);
    const save = (outcome: Rolled) => ({
      kind: "ordinarySubject" as const,
      subject,
      fills: [
        {
          kind: "savingThrowOutcome" as const,
          holeId,
          value: { outcomes: [{ ...outcome, targetId: fighterId }] },
        },
      ],
    });
    const asked = settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: { kind: "ordinarySubject", subject, fills },
    });
    const askedAgain = settleBattleRuntimeTransaction({
      ...transactionNextAnswerForTest(asked),
      operation: save(first),
    });
    expect(
      transactionHoleForTest(askedAgain, "savingThrowOutcome").holeId,
    ).toBe(holeId);
    return settleBattleRuntimeTransaction({
      ...transactionNextAnswerForTest(askedAgain),
      operation: save(again),
    });
  };

  test.each<
    readonly [
      string,
      Parameters<typeof biteAnsweredAgain>,
      ReturnType<typeof has>,
    ]
  >([
    [
      "a reroll that succeeds leaves it out",
      [
        "heroicInspiration",
        { ...failed, failedByFiveOrMore: true },
        { ...failed, ...rerolledTo(succeeded) },
      ],
      [false, false],
    ],
    [
      "a reroll that fails by less than 5 changes it",
      [
        "heroicInspiration",
        { ...failed, failedByFiveOrMore: true },
        { ...failed, ...rerolledTo(failed), failedByFiveOrMore: false },
      ],
      [true, false],
    ],
    [
      "a success rerolled into a failure by 5 or more adds it",
      [
        "heroicInspiration",
        succeeded,
        { ...succeeded, ...rerolledTo(failed), failedByFiveOrMore: true },
      ],
      [true, true],
    ],
    [
      "a declined reroll keeps it",
      [
        "heroicInspiration",
        { ...failed, failedByFiveOrMore: true },
        { ...failed, ...declinedReroll, failedByFiveOrMore: true },
      ],
      [true, true],
    ],
    [
      "an added die that turns the save leaves it out",
      [
        "bardicInspirationDie",
        { ...failed, failedByFiveOrMore: false },
        { ...failed, ...addedDie(6, true) },
      ],
      [false, false],
    ],
    [
      "an added die that leaves a smaller failure changes it",
      [
        "bardicInspirationDie",
        { ...failed, failedByFiveOrMore: true },
        { ...failed, ...addedDie(1, false), failedByFiveOrMore: false },
      ],
      [true, false],
    ],
  ])("%s", (_case, answers, conditions) => {
    const settled = biteAnsweredAgain(...answers);

    if (settled.tag !== "settled")
      throw new Error(
        settled.tag === "invalid" ? settled.resolution.message : settled.tag,
      );
    expect(has(settled.session.state, "poisoned", "unconscious")).toEqual(
      conditions,
    );
  });

  test.each<readonly [string, Rolled]>([
    [
      "a declined reroll",
      { ...failed, ...declinedReroll, failedByFiveOrMore: false },
    ],
    ["no decision", { ...failed, failedByFiveOrMore: false }],
  ])("%s can't change it", (_case, again) => {
    expect(
      biteAnsweredAgain(
        "heroicInspiration",
        { ...failed, failedByFiveOrMore: true },
        again,
      ),
    ).toMatchObject({
      tag: "invalid",
      resolution: { message: PENDING_FRONTIER_RESUBMISSION_CHANGED_MESSAGE },
    });
  });

  test("a reroll changes nothing else in the accepted outcome", () => {
    expect(
      biteAnsweredAgain(
        "heroicInspiration",
        { ...failed, failedByFiveOrMore: true },
        {
          succeeded: false,
          d20TestRoll: roll(9),
          ...rerolledTo(failed),
          failedByFiveOrMore: false,
        },
      ),
    ).toMatchObject({
      tag: "invalid",
      resolution: { message: PENDING_FRONTIER_RESUBMISSION_CHANGED_MESSAGE },
    });
  });
});

describe("battle runtime: a hit's saving throw that the target repeats", () => {
  const cockatrice = () => battleWith("cockatrice");
  const restrained = () => afterBite(cockatrice(), "Petrifying Bite", FAILED);
  const petrified = () =>
    afterRepeatedSave(afterTurnOf(restrained(), goblinId), false);

  test("the first failure Restrains the target", () => {
    const state = cockatrice();

    expect(saveHole(rolledBite(state, "Petrifying Bite").result)).toMatchObject(
      { ability: "con", dc: { kind: "fixed", dc: 11 } },
    );
    expect(hpLost(state, restrained())).toBe(3);
    expect(has(restrained(), "restrained", "petrified")).toEqual([true, false]);
    expect(
      has(afterBite(state, "Petrifying Bite", SUCCEEDED), "restrained"),
    ).toEqual([false]);
  });

  test("the target repeats the save at the end of its next turn", () => {
    const fightersTurn = afterTurnOf(restrained(), goblinId);
    const asked = endTurn({ state: fightersTurn, actorId: fighterId });

    expect(saveHole(asked)).toMatchObject({
      ability: "con",
      dc: { kind: "fixed", dc: 11 },
      stagedConditionRepeatSave: { targetId: fighterId },
    });
    expect(
      has(afterRepeatedSave(fightersTurn, true), "restrained", "petrified"),
    ).toEqual([false, false]);
    expect(
      has(afterRepeatedSave(fightersTurn, false), "restrained", "petrified"),
    ).toEqual([false, true]);
  });

  test("one that was dead at the end of that turn repeats the save at the end of the first turn it takes", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-repeated-save-after-revival"),
      combatants: [
        monster("cockatrice", goblinId, 20),
        characterSeed({ initiative: 10, currentHp: 200, maxHp: 200 }),
        characterSeed({
          combatantId: spellCasterId,
          displayName: "Cleric",
          initiative: 5,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord(revivifyUnitId)],
            spellSlots: [{ spellLevel: 3, count: 1 }],
          }),
        }),
      ],
    });
    const dead = withKilledCreature(
      withState(session, afterBite(session.state, "Petrifying Bite", FAILED)),
      fighterId,
    );
    const revived = castRevivify(
      withState(session, afterTurnOf(dead.state, goblinId)),
      fighterId,
    ).state;
    const fightersTurn = afterTurnOf(
      afterTurnOf(revived, spellCasterId),
      goblinId,
    );

    expect(has(fightersTurn, "restrained")).toEqual([true]);
    expect(
      saveHole(endTurn({ state: fightersTurn, actorId: fighterId })),
    ).toMatchObject({ stagedConditionRepeatSave: { targetId: fighterId } });
    expect(
      has(afterRepeatedSave(fightersTurn, true), "restrained", "petrified"),
    ).toEqual([false, false]);
    expect(
      has(afterRepeatedSave(fightersTurn, false), "restrained", "petrified"),
    ).toEqual([false, true]);
  });

  test("one bitten on its own turn repeats the save on its next turn, and then has the full 24 hours", () => {
    const state = afterTurnOf(cockatrice(), goblinId);
    const hit = requireResolved(
      rolledOpportunityAttack({
        state,
        attackName: "Petrifying Bite",
        savingThrow: (asked) =>
          savingThrowOutcomeFill(saveHole(asked), [FAILED]),
      }),
    ).state;
    const nextTurn = afterTurnOf(hit, fighterId);
    const turnedToStone = afterRepeatedSave(
      afterTurnOf(nextTurn, goblinId),
      false,
    );

    expect(has(nextTurn, "restrained")).toEqual([true]);
    expect(has(turnedToStone, "petrified")).toEqual([true]);
    // One round of the 14,400 has passed: the round this turn's end finished.
    expect(ticksLeft(turnedToStone)).toBe(14_399);
  });

  test("Petrified lasts 24 hours, with no other save", () => {
    expect(conditionEffect(petrified())).toMatchObject({
      conditions: ["petrified"],
      end: { kind: "expiry" },
    });
    expect(ticksLeft(petrified())).toBe(14_399);
    expect(has(afterRounds(petrified(), 3), "petrified")).toEqual([true]);
    expect(
      snapshotRoundTrip(petrified()).combatants.find(
        ({ combatantId }) => combatantId === fighterId,
      )?.conditions,
    ).toEqual(["incapacitated", "petrified"]);
  });

  test("a target no longer Restrained doesn't repeat the save", () => {
    const freed = battleAfterConditionRemoval(
      afterTurnOf(restrained(), goblinId),
      fighterId,
      "restrained",
    );

    expect(has(afterTurnOf(freed, fighterId), "petrified")).toEqual([false]);
  });

  test("another bite starts at its own first failure", () => {
    const again = afterBite(petrified(), "Petrifying Bite", FAILED);

    expect(has(again, "restrained", "petrified")).toEqual([true, true]);
  });

  test("a target immune to Restrained gets nothing", () => {
    const state = withImmunityTo(cockatrice(), "Petrifying Bite", "restrained");
    const hit = afterBite(state, "Petrifying Bite", FAILED);

    expect(has(afterRounds(hit, 1), "restrained", "petrified")).toEqual([
      false,
      false,
    ]);
  });

  test("one immune to Petrified is free after the second failure", () => {
    const state = withImmunityTo(cockatrice(), "Petrifying Bite", "petrified");
    const hit = afterBite(state, "Petrifying Bite", FAILED);

    expect(
      has(
        afterRepeatedSave(afterTurnOf(hit, goblinId), false),
        "restrained",
        "petrified",
      ),
    ).toEqual([false, false]);
  });

  test("Petrified ends Concentration, and Restrained doesn't", () => {
    const state = concentrating(
      afterTurnOf(restrained(), goblinId),
      "Petrifying Bite",
    );

    expect(concentrates(state)).toBe(true);
    expect(concentrates(afterRepeatedSave(state, false))).toBe(false);
  });

  test("damage to a Petrified target is halved, and its save still comes", () => {
    const state = petrified();
    const again = afterBite(state, "Petrifying Bite", SUCCEEDED);

    expect(hpLost(state, again)).toBe(1);
    expect(has(again, "petrified")).toEqual([true]);
  });
});

describe("battle runtime: a target knocked out and then turned to stone", () => {
  test("isn't affected by the poison while Petrified", () => {
    const poisoned = afterBite(
      battleWith("homunculus"),
      "Bite",
      FAILED_BY_FIVE,
    );
    const state = battleStateWithAllocatedEffectForTest({
      state: poisoned,
      ownerId: fighterId,
      effect: {
        kind: "condition",
        conditions: ["petrified"],
        end: { kind: "expiry" },
        turnStartDamage: null,
        turnRestriction: null,
        speed: null,
        sourceProcedureRef: attackSubject(poisoned, "Bite").procedureRef,
        sourceCombatantId: fighterId,
        expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(2) },
      },
    });

    expect(has(state, "poisoned", "unconscious", "petrified")).toEqual([
      false,
      false,
      true,
    ]);
    expect(
      has(afterRounds(state, 3), "poisoned", "unconscious", "petrified"),
    ).toEqual([true, true, false]);
  });
});

describe("battle runtime: a saved battle with a hit's saving throw", () => {
  /** Reads the battle back after each failure's duration becomes `amount`. */
  const readBackLasting = (attacker: string, amount: number) => {
    const session = battleSessionWith(attacker);
    return readBack(session, session.state, (saved) => {
      for (const effect of monsterHitEffects(saved)) {
        if (effect.kind !== "target_saving_throw") continue;
        if (effect.onFail.kind === "apply_condition_until_repeated_save") {
          Object.assign(effect.onFail.onSecondFailure.duration, { amount });
        }
        if (effect.onFailByFiveOrMore !== undefined) {
          Object.assign(effect.onFailByFiveOrMore.duration, { amount });
        }
      }
    });
  };

  test.each([
    ["the Cockatrice's 24 hours", "cockatrice"],
    ["the Homunculus's 1 minute", "homunculus"],
  ])(
    "a malformed duration is refused, not thrown at: %s",
    (_text, attacker) => {
      expect(Result.isSuccess(readBackLasting(attacker, 1))).toBe(true);
      for (const amount of [0.5, 0, -1]) {
        expect(Result.isFailure(readBackLasting(attacker, amount))).toBe(true);
      }
    },
  );
});
