// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.reaction-roll-or-damage-reduction unit-feature.bardic-inspiration-failed-d20-test
// KERNEL-COVERAGE: parity-witness BATTLE.D20_TEST.FAILED_D20_TEST_ADDED_DIE
// Cutting Words on an ability check through the battle. SRD 5.2.1, Cutting
// Words: "When a creature that you can see within 60 feet of yourself ...
// succeeds on an ability check ..., you can take a Reaction to expend one
// use of your Bardic Inspiration; roll your Bardic Inspiration die, and
// subtract the number rolled from the creature's roll ... potentially turning
// the success into a failure." A check that stands successful asks the table
// to place each creature that could take it, then opens a Reaction window.
// A check the reduction turns into a failure is offered the dice added to a
// failed test (ASSUMPTIONS.md A70).
import { Schema } from "effect";
import { describe, expect, test } from "vitest";

import {
  deathSaveCount,
  DieRollResult,
  Hp,
  difficultyClass,
  movementFeet,
} from "@dnd/shared/types";

import { combatantId } from "./identity.ts";
import { BattleFillSchema, BattleHoleSchema } from "./index.ts";
import {
  abilityCheckFill,
  battleFrontierInterruptDecisionForState,
  battleId,
  battleResolutionHolesForTest,
  characterSeed,
  combatantHasBardicInspirationDie,
  cuttingWordsResource,
  cuttingWordsUnit,
  fighterId,
  findHole,
  goblinId,
  hidePrerequisites,
  interruptDecisionFill,
  reactionModifierChoice,
  reactionModifierUnitRef,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  rolledDiceGroup,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
  withBardicInspirationDie,
  type BattleState,
  type BattleSubject,
} from "./battle-runtime.test-support.ts";
import {
  BARDIC_INSPIRATION_DIE_EFFECT_KIND,
  type BattleFill,
  type BattleHole,
  type BattleReactionReductionRangeFactRequest,
} from "./battle-state-execution.ts";
import {
  releasedReadiedAction,
  releasedReadiedHide,
} from "./readied-hide.test-support.ts";
import { requireResultHole } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionOperation,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";

type AbilityCheckFill = Extract<BattleFill, { readonly kind: "abilityCheck" }>;
type AbilityCheckHole = Extract<BattleHole, { readonly kind: "abilityCheck" }>;

const bardId = combatantId("lore-bard");
const otherBardId = combatantId("second-lore-bard");
const HIDE_DC = 15;
type DeathSaves = Extract<
  NonNullable<ReturnType<BattleState["combatants"]["get"]>>["zeroHpLifecycle"],
  { readonly policy: "usesDeathSavingThrows" }
>["deathSaves"];

describe("Cutting Words on a successful Hide check", () => {
  test("the check asks the table to place the Bard before the window opens", () => {
    const { state, subject, check } = hideCheck({});

    const asked = requireResultHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [abilityCheckFill(check, 17)],
      }),
      "abilityCheck",
    );

    expect(asked).toMatchObject({
      holeId: check.holeId,
      reactionReductionRangeFactRequests: [
        { reactorId: bardId, rangeFeet: movementFeet(60) },
      ],
    });
    const request = asked.reactionReductionRangeFactRequests?.[0];
    if (request === undefined) {
      throw new Error("Expected the Bard's range request.");
    }
    const placed = placedCheck(check, 17, request);
    expect(
      Schema.decodeUnknownSync(BattleHoleSchema)(
        Schema.encodeSync(BattleHoleSchema)(asked),
      ),
    ).toEqual(asked);
    expect(
      Schema.decodeUnknownSync(BattleFillSchema)(
        Schema.encodeSync(BattleFillSchema)(placed),
      ),
    ).toEqual(placed);
  });

  test("a sighted Bard can take Cutting Words on their own Hide without a range ruling", () => {
    const { state, subject, check } = hideCheck({ rollerId: bardId });
    const window = resolveBattleSubject({
      state,
      subject,
      fills: [abilityCheckFill(check, 17)],
    });
    if (
      window.tag !== "needsHoles" ||
      window.frontier.kind !== "interruptDecision"
    ) {
      throw new Error("Expected a Reaction window on the Bard's own check.");
    }
    const reduced = requireResolved(takeCuttingWords(window.state, 3));
    expect(reduced.state.combatants.get(bardId)?.hidden).toBeNull();
    expect(reduced.state.combatants.get(bardId)?.reactionAvailable).toBe(false);
    expect(reduced.state.combatants.get(bardId)?.origin).toMatchObject({
      kind: "character",
      resources: [{ usesRemaining: 0 }],
    });
  });

  test("a second Bard needs a range ruling while the roller can always reach themself", () => {
    const { state, subject, check } = hideCheck({
      rollerId: bardId,
      secondBard: true,
    });
    const roll = abilityCheckFill(check, 17);
    const asked = requireResultHole(
      resolveBattleSubject({ state, subject, fills: [roll] }),
      "abilityCheck",
    );
    const requests = asked.reactionReductionRangeFactRequests;
    expect(requests?.map(({ reactorId }) => reactorId)).toEqual([otherBardId]);
    const request = requests?.[0];
    if (!request) throw new Error("Expected the second Bard's range request.");
    const withinRange = {
      kind: "reactionRollOrDamageReductionTargetWithinRange",
      reactorId: request.reactorId,
      targetId: bardId,
      sourceProcedureRef: request.sourceProcedureRef,
      rangeFeet: request.rangeFeet,
    } as const;
    for (const ranges of [[], [withinRange]]) {
      const window = resolveBattleSubject({
        state,
        subject,
        fills: [{ ...roll, reactionReductionRangeFacts: ranges }],
      });
      if (
        window.tag !== "needsHoles" ||
        window.frontier.kind !== "interruptDecision"
      ) {
        throw new Error(
          "Expected the eligible Bard or Bards to receive a Reaction window.",
        );
      }
      expect(new Set(window.frontier.decisionHole.eligibleResponders)).toEqual(
        new Set(ranges.length === 0 ? [bardId] : [bardId, otherBardId]),
      );
    }
  });

  test("a blinded Bard cannot take Cutting Words on their own Hide", () => {
    const { state, subject, check } = hideCheck({
      rollerId: bardId,
      bard: { blinded: true },
    });
    const resolved = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [abilityCheckFill(check, 17)],
      }),
    );
    expect(resolved.state.combatants.get(bardId)?.hidden).toEqual({
      discoveryDc: difficultyClass(17),
    });
    expect(resolved.state.combatants.get(bardId)?.reactionAvailable).toBe(true);
    expect(resolved.state.combatants.get(bardId)?.origin).toMatchObject({
      kind: "character",
      resources: [{ usesRemaining: 1 }],
    });
  });

  test("a reduction that turns the success into a failure spends the Reaction and a use", () => {
    const { state, subject, check } = hideCheck({});
    const window = cuttingWordsWindow({ state, subject, check, total: 17 });

    const reduced = requireResolved(takeCuttingWords(window.state, 3));

    expect(reduced.state.combatants.get(fighterId)?.hidden).toBeNull();
    const bard = reduced.state.combatants.get(bardId);
    if (bard?.origin.kind !== "character") {
      throw new Error("Expected the Bard character.");
    }
    expect(bard.reactionAvailable).toBe(false);
    expect(bard.origin.resources[0]?.usesRemaining).toBe(0);
  });

  test("a reduction that leaves the check successful leaves it successful", () => {
    const { state, subject, check } = hideCheck({});
    const window = cuttingWordsWindow({ state, subject, check, total: 19 });

    const reduced = requireResolved(takeCuttingWords(window.state, 3));

    expect(reduced.state.combatants.get(fighterId)?.hidden).toEqual({
      discoveryDc: difficultyClass(16),
    });
  });

  test("a declined window keeps the Reaction and the use, and is not offered again", () => {
    const { state, subject, check } = hideCheck({});
    const window = cuttingWordsWindow({ state, subject, check, total: 17 });

    const declined = requireResolved(
      resolveBattleInterrupt({
        state: window.state,
        fill: interruptDecisionFill(
          findHole(battleResolutionHolesForTest(window), "interruptDecision"),
          { kind: "decline", responderId: bardId },
        ),
      }),
    );

    expect(declined.state.combatants.get(fighterId)?.hidden).toEqual({
      discoveryDc: difficultyClass(17),
    });
    const bard = declined.state.combatants.get(bardId);
    if (bard?.origin.kind !== "character") {
      throw new Error("Expected the Bard character.");
    }
    expect(bard.reactionAvailable).toBe(true);
    expect(bard.origin.resources[0]?.usesRemaining).toBe(1);
  });

  test.each([
    { name: "taken", take: true, hidden: null },
    {
      name: "declined",
      take: false,
      hidden: { discoveryDc: difficultyClass(17) },
    },
  ])(
    "a Hide released from Ready goes on after the window is $name",
    ({ take, hidden }) => {
      const window = cuttingWordsWindow({
        ...releasedReadiedHide({
          state: hideCheck({}).state,
          hiderId: fighterId,
          nextId: goblinId,
        }),
        total: 17,
      });
      expect(window.request.reactorId).toBe(bardId);

      const resolved = requireResolved(
        take
          ? takeCuttingWords(window.state, 3)
          : resolveBattleInterrupt({
              state: window.state,
              fill: interruptDecisionFill(
                findHole(
                  battleResolutionHolesForTest(window),
                  "interruptDecision",
                ),
                { kind: "decline", responderId: bardId },
              ),
            }),
      );

      expect(resolved.state.combatants.get(fighterId)?.hidden).toEqual(hidden);
      expect(resolved.state.interruptStack).toEqual([]);
      expect(resolved.state.readiedResponses.has(fighterId)).toBe(false);
    },
  );

  // ASSUMPTIONS.md A190 and A221: first aid that has begun ends, with nothing done
  // for a creature that has died meanwhile.
  test("first aid released from Ready ends though its creature dies in the window", () => {
    const withFallen = (state: BattleState, deathSaves: DeathSaves) => {
      const fallen = state.combatants.get(otherBardId);
      if (fallen === undefined) throw new Error("Expected the second Bard.");
      return {
        ...state,
        combatants: new Map(state.combatants).set(otherBardId, {
          ...fallen,
          hp: Hp(0),
          positiveHpUnconscious: null,
          zeroHpLifecycle: { policy: "usesDeathSavingThrows", deathSaves },
        }),
      } as const satisfies BattleState;
    };
    const released = releasedReadiedAction({
      state: withFallen(hideCheck({ secondBard: true }).state, {
        tag: "dying",
        deathSaves: {
          successes: deathSaveCount(0),
          failures: deathSaveCount(2),
        },
      }),
      hiderId: fighterId,
      nextId: goblinId,
      action: "tendFallenCreature",
    });
    const { state } = released;
    const subject = released.frontier.replaySubject;
    const whom = targetFill(
      requireResultHole(released, "targetChoice"),
      otherBardId,
    );
    const check = requireResultHole(
      resolveBattleSubject({ state, subject, fills: [whom] }),
      "abilityCheck",
    );
    if (check.helperReachRequest === undefined)
      throw new Error("Expected the question of the distance.");
    const window = cuttingWordsWindow({
      state,
      subject,
      check,
      total: 12,
      fill: {
        ...abilityCheckFill(check, 12),
        spatialFacts: [check.helperReachRequest],
      },
      answered: [whom],
    });

    const ended = requireResolved(
      resolveBattleInterrupt({
        state: withFallen(window.state, { tag: "dead" }),
        fill: interruptDecisionFill(
          findHole(battleResolutionHolesForTest(window), "interruptDecision"),
          { kind: "decline", responderId: bardId },
        ),
      }),
    ).state;

    expect(ended.combatants.get(otherBardId)?.zeroHpLifecycle).toMatchObject({
      deathSaves: { tag: "dead" },
    });
    expect(ended.interruptStack).toEqual([]);
    expect(ended.readiedResponses.has(fighterId)).toBe(false);
    expect(ended.combatants.get(fighterId)?.reactionAvailable).toBe(false);
  });

  test("a Bard the table places out of range is not offered the Reaction", () => {
    const { state, subject, check } = hideCheck({});

    const hidden = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          { ...abilityCheckFill(check, 17), reactionReductionRangeFacts: [] },
        ],
      }),
    );

    expect(hidden.state.combatants.get(fighterId)?.hidden).toEqual({
      discoveryDc: difficultyClass(17),
    });
  });

  test("a failed check opens no window and asks for no range", () => {
    const { state, subject, check } = hideCheck({});

    const failed = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [abilityCheckFill(check, HIDE_DC - 1)],
      }),
    );

    expect(failed.state.combatants.get(fighterId)?.hidden).toBeNull();
  });

  test("a Bard with no use left, or no Reaction, is not asked about", () => {
    for (const bard of [{ usesRemaining: 0 }, { reactionAvailable: false }]) {
      const { state, subject, check } = hideCheck({ bard });

      const hidden = requireResolved(
        resolveBattleSubject({
          state,
          subject,
          fills: [abilityCheckFill(check, 17)],
        }),
      );

      expect(hidden.state.combatants.get(fighterId)?.hidden).toEqual({
        discoveryDc: difficultyClass(17),
      });
    }
  });

  test("a check Cutting Words turns into a failure is offered the roller's Bardic Inspiration die", () => {
    const { session, subject, check } = hideCheck({ bardicInspiration: true });
    const settle = (
      previous: NeedsHolesTransactionResult | null,
      operation: BattleRuntimeTransactionOperation,
    ) =>
      settleBattleRuntimeTransaction({
        session: previous?.resolution.session ?? session,
        transaction: previous?.transaction ?? null,
        operation,
      });
    const submit = (
      previous: NeedsHolesTransactionResult | null,
      fills: readonly BattleFill[],
    ) => settle(previous, { kind: "ordinarySubject", subject, fills });
    const started = requireTransactionNeedsHoles(submit(null, []));
    const asked = requireTransactionNeedsHoles(
      submit(started, [abilityCheckFill(check, 16)]),
    );
    const request = transactionHole(asked, "abilityCheck")
      .reactionReductionRangeFactRequests?.[0];
    if (request === undefined) {
      throw new Error("Expected the Bard's range request.");
    }
    const placed = placedCheck(check, 16, request);
    const window = requireTransactionNeedsHoles(submit(asked, [placed]));
    const decision = battleFrontierInterruptDecisionForState(
      window.resolution.session.state,
    );
    if (decision === null || decision === undefined) {
      throw new Error("Expected the Cutting Words decision.");
    }
    const choice = reactionModifierChoice(
      decision.choices,
      "bard_cutting_words",
      "abilityCheckReduction",
    );
    const reductionHole = choice.initialHoles[0];
    if (reductionHole === undefined) {
      throw new Error("Expected the reduction die hole.");
    }
    const reduced = requireTransactionNeedsHoles(
      settle(window, {
        kind: "interruptDecision",
        fill: interruptDecisionFill(decision.decisionHole, {
          kind: "resolve",
          responderId: bardId,
          choice: {
            kind: "reactionRollOrDamageReduction",
            procedureRef: choice.modifier.procedureRef,
            modifierKind: "abilityCheckReduction",
            fills: [
              {
                kind: "rolledDice",
                holeId: reductionHole.holeId,
                value: [rolledDiceGroup([4])],
              },
            ],
          },
        }),
      }),
    );
    expect(transactionHole(reduced, "abilityCheck")).toMatchObject({
      holeId: check.holeId,
      bardicInspirationDice: [
        { effectKind: BARDIC_INSPIRATION_DIE_EFFECT_KIND, rollerId: fighterId },
      ],
    });

    const hidden = submit(reduced, [
      {
        ...placed,
        value: {
          ...placed.value,
          d20TestAddedDice: [
            {
              kind: "addDie",
              effectKind: BARDIC_INSPIRATION_DIE_EFFECT_KIND,
              dieRoll: DieRollResult(5),
            },
          ],
        },
      },
    ]);
    if (hidden.tag !== "settled") {
      throw new Error(
        `Expected the Hide to settle, got ${hidden.tag}${hidden.tag === "invalid" ? `: ${hidden.resolution.message}` : ""}.`,
      );
    }

    // 16 - 4 + 5: the reduction stands under the die.
    const state = hidden.session.state;
    expect(state.combatants.get(fighterId)?.hidden).toEqual({
      discoveryDc: difficultyClass(17),
    });
    expect(combatantHasBardicInspirationDie(state, fighterId)).toBe(false);
    const bard = state.combatants.get(bardId);
    if (bard?.origin.kind !== "character") {
      throw new Error("Expected the Bard character.");
    }
    expect(bard.reactionAvailable).toBe(false);
    expect(bard.origin.resources[0]?.usesRemaining).toBe(0);
  });
});

function hideCheck(input: {
  readonly rollerId?: typeof bardId;
  readonly secondBard?: true;
  readonly bardicInspiration?: boolean;
  readonly bard?: {
    readonly blinded?: true;
    readonly usesRemaining?: number;
    readonly reactionAvailable?: boolean;
  };
}) {
  const rollerId = input.rollerId ?? fighterId;
  const cuttingWords = cuttingWordsUnit();
  const seedBard = (id: typeof bardId, initiative: number) =>
    characterSeed({
      combatantId: id,
      displayName: "Lore Bard",
      initiative,
      ...(id === bardId && input.bard?.blinded === true
        ? { conditions: ["blinded"] }
        : {}),
      classLevels: [{ className: "bard", level: 3 }],
      attack: null,
      resources: [
        cuttingWordsResource({
          unit: cuttingWords,
          usesRemaining: input.bard?.usesRemaining ?? 1,
        }),
      ],
      characterUnitRefs: [reactionModifierUnitRef(cuttingWords.id)],
    });
  const started = startBattleSessionRight({
    battleId: battleId("ability-check-cutting-words-hide"),
    combatants: [
      characterSeed({ initiative: rollerId === fighterId ? 20 : 5 }),
      statBlockCreatureInit({ initiative: 10 }),
      seedBard(bardId, rollerId === bardId ? 20 : 5),
      ...(input.secondBard ? [seedBard(otherBardId, 4)] : []),
    ],
    hidePrerequisites: hidePrerequisites([
      [rollerId, { kind: "heavilyObscuredOutOfEnemyLineOfSight" }],
    ]),
  });
  const withReaction = withBardReaction(
    started.state,
    input.bard?.reactionAvailable ?? true,
  );
  const state =
    input.bardicInspiration === true
      ? withBardicInspirationDie(withReaction, rollerId)
      : withReaction;
  const subject = {
    tag: "action",
    actorId: rollerId,
    action: "hide",
  } satisfies BattleSubject;
  const check = requireResultHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "abilityCheck",
  );
  const session = battleRuntimeSessionForTest({ ...started, state });
  return { session, state, subject, check };
}

type NeedsHolesTransactionResult = Extract<
  BattleRuntimeTransactionResult,
  { readonly tag: "needsHoles" }
>;

function requireTransactionNeedsHoles(
  result: BattleRuntimeTransactionResult,
): NeedsHolesTransactionResult {
  if (result.tag !== "needsHoles") {
    const detail =
      result.tag === "invalid" ? `: ${result.resolution.message}` : "";
    throw new Error(
      `Expected the transaction to need holes, got ${result.tag}${detail}.`,
    );
  }
  return result;
}

function transactionHole<Kind extends BattleHole["kind"]>(
  result: NeedsHolesTransactionResult,
  kind: Kind,
): Extract<BattleHole, { readonly kind: Kind }> {
  const frontier = result.resolution.envelope.frontier;
  const holes: readonly BattleHole[] =
    frontier.kind === "interruptDecision"
      ? [frontier.decisionHole]
      : frontier.holes;
  const hole = holes.find(
    (candidate): candidate is Extract<BattleHole, { readonly kind: Kind }> =>
      candidate.kind === kind,
  );
  if (hole === undefined) {
    throw new Error(`Expected a ${kind} hole in the transaction result.`);
  }
  return hole;
}

function withBardReaction(
  state: BattleState,
  reactionAvailable: boolean,
): BattleState {
  const bard = state.combatants.get(bardId);
  if (bard === undefined) throw new Error("Expected the Bard.");
  return {
    ...state,
    combatants: new Map(state.combatants).set(bardId, {
      ...bard,
      reactionAvailable,
    }),
  };
}

function placedCheck(
  check: AbilityCheckHole,
  total: number,
  request: BattleReactionReductionRangeFactRequest,
): AbilityCheckFill {
  return {
    ...abilityCheckFill(check, total),
    reactionReductionRangeFacts: [
      {
        kind: "reactionRollOrDamageReductionTargetWithinRange",
        reactorId: request.reactorId,
        targetId: fighterId,
        sourceProcedureRef: request.sourceProcedureRef,
        rangeFeet: request.rangeFeet,
      },
    ],
  };
}

function cuttingWordsWindow(input: {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly check: AbilityCheckHole;
  readonly total: number;
  /** The check's answer, when it has more than its total. */
  readonly fill?: AbilityCheckFill;
  /** The answers before the check. */
  readonly answered?: readonly BattleFill[];
}) {
  const { answered = [] } = input;
  const asked = requireResultHole(
    resolveBattleSubject({
      state: input.state,
      subject: input.subject,
      fills: [
        ...answered,
        input.fill ?? abilityCheckFill(input.check, input.total),
      ],
    }),
    "abilityCheck",
  );
  const request = asked.reactionReductionRangeFactRequests?.[0];
  if (request === undefined) {
    throw new Error("Expected the Bard's range request.");
  }
  const window = resolveBattleSubject({
    state: input.state,
    subject: input.subject,
    fills: [
      ...answered,
      { ...input.fill, ...placedCheck(input.check, input.total, request) },
    ],
  });
  if (
    window.tag !== "needsHoles" ||
    window.frontier.kind !== "interruptDecision"
  ) {
    throw new Error("Expected the Cutting Words Reaction window.");
  }
  return { ...window, request };
}

function takeCuttingWords(state: BattleState, reductionRoll: number) {
  const decision = battleFrontierInterruptDecisionForState(state);
  if (decision === null || decision === undefined) {
    throw new Error("Expected the Cutting Words decision.");
  }
  const choice = reactionModifierChoice(
    decision.choices,
    "bard_cutting_words",
    "abilityCheckReduction",
  );
  const reductionHole = choice.initialHoles[0];
  if (reductionHole === undefined) {
    throw new Error("Expected the reduction die hole.");
  }
  return resolveBattleInterrupt({
    state,
    fill: interruptDecisionFill(decision.decisionHole, {
      kind: "resolve",
      responderId: bardId,
      choice: {
        kind: "reactionRollOrDamageReduction",
        procedureRef: choice.modifier.procedureRef,
        modifierKind: "abilityCheckReduction",
        fills: [
          {
            kind: "rolledDice",
            holeId: reductionHole.holeId,
            value: [rolledDiceGroup([reductionRoll])],
          },
        ],
      },
    }),
  });
}
