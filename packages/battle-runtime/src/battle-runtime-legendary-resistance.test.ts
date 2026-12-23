// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.FAILED_SAVING_THROW_SUCCESS
// RAW: .references/srd-5.2.1/monsters-A-Z.md, "Legendary Resistance (3/Day)":
// "If the balor fails a saving throw, it can choose to succeed instead."
// ASSUMPTIONS.md A141 says when it chooses, and which saving throws it is for.
import { statBlockId } from "@dnd/shared/game-facts";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import type { StatBlockRecord } from "@dnd/surface/surface/types";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { NonNegativeInteger, PositiveInteger } from "@dnd/shared/types";
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";
import { battleResubmittedFillKeepsAcceptedFill } from "./battle-reducer/battle-fill-equality.ts";
import { FAILED_SAVING_THROW_SUCCESS_BEFORE_ROLL_DECISIONS_MESSAGE } from "./battle-reducer/d20-test-after-roll-decisions.ts";
import {
  FAILED_SAVING_THROW_SUCCESS_NOT_FAILED_MESSAGE,
  FAILED_SAVING_THROW_SUCCESS_UNAVAILABLE_MESSAGE,
} from "./battle-reducer/failed-saving-throw-success.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { spendStatBlockFailedSavingThrowSuccess } from "./stat-block-execution-state.ts";
import {
  FAILED_SAVING_THROW_SUCCESS_EFFECT_KIND,
  type BattleFailedSavingThrowSuccessDecision,
  type BattleFill,
  type BattleState,
} from "./battle-state-execution.ts";
import {
  StatBlockExecutionSnapshotSchema,
  restoreAuthoredStatBlockExecutionAdmission,
  startBattle,
} from "./index.ts";
import { battleResourcePoolExecutionRef } from "./identity.ts";
import {
  applyCondition,
  battleId,
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
  characterSeed,
  combatantId,
  concentrationSavingThrowFill,
  damageRollFill,
  endTurn,
  findAct,
  goblinId,
  initiativeScore,
  magicSubject,
  monsterResourceStatBlock,
  requireCharacterSpellProcedureRefForTest,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  spellRecord,
  spellSlotInvocationRef,
  startBattleSessionRight,
  statBlockCatalog,
  statBlockCreatureInit,
  testBattleCreatureStateWithConditions,
  unitLibrary,
  wizardId,
  wizardSpellcasting,
  withBardicInspirationDie,
} from "./battle-runtime.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";

const balorId = goblinId;
const guardId = combatantId("guard");
const succeed = { kind: "succeed" } as const;
const decline = { kind: "decline" } as const;

const balorStatBlock = assertStatBlockForTest(
  statBlockCatalog,
  statBlockId("stat_block_balor"),
);

const base = startBattleSessionRight({
  battleId: battleId("battle-wizard-balor"),
  combatants: [
    characterSeed({
      combatantId: wizardId,
      displayName: "Wizard",
      initiative: 20,
      attack: null,
      classLevels: [{ className: "wizard", level: 3 }],
      spellcasting: wizardSpellcasting({
        cantrips: [spellRecord("acid_splash")],
        preparedSpells: [spellRecord("blindness_deafness")],
        spellSlots: [{ spellLevel: 2, count: 1 }],
      }),
    }),
    statBlockCreatureInit({
      combatantId: balorId,
      statBlock: balorStatBlock,
      initiative: 10,
    }),
    statBlockCreatureInit({ combatantId: guardId, initiative: 5 }),
  ],
});

const blindnessProcedureRef = requireCharacterSpellProcedureRefForTest(
  base,
  wizardId,
  spellSlotInvocationRef("blindness_deafness", 2, "saveGatedCondition"),
);

function acidSplash(state: BattleState, fills: readonly BattleFill[]) {
  return resolveBattleSubject({
    session: battleRuntimeSessionForTest({ state, context: base.context }),
    subject: magicSubject("acid_splash"),
    fills,
  });
}

/** Acid Splash's saving throw, with the Balor's roll and its choice, if made. */
function acidSplashSave(
  state: BattleState,
  roll: {
    readonly succeeded: boolean;
    readonly withoutRoll?: true;
    readonly naturalD20?: number;
    readonly rollMode?: "advantage";
  },
  decision?: BattleFailedSavingThrowSuccessDecision,
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  const fill = savingThrowOutcomeFill(
    requireHole(acidSplash(state, []), "savingThrowOutcome"),
    [{ targetId: balorId, ...roll }],
  );
  return decision === undefined
    ? fill
    : {
        ...fill,
        value: {
          ...fill.value,
          outcomes: fill.value.outcomes.map((outcome) => ({
            ...outcome,
            failedSavingThrowSuccess: decision,
          })),
        },
      };
}

function usesLeft(state: BattleState): number | undefined {
  const { origin } = requireCombatant(state, balorId);
  if (origin.kind !== "statBlock") throw new Error("Expected a Stat Block.");
  const pool = origin.execution.resourcePools.find(
    ({ kind }) => kind === "failedSavingThrowSuccess",
  );
  return pool?.kind === "failedSavingThrowSuccess"
    ? Number(pool.usesRemaining)
    : undefined;
}

function withUsesLeft(state: BattleState, uses: number): BattleState {
  let current = state;
  while ((usesLeft(current) ?? 0) > uses) {
    current = {
      ...requireResolved(
        acidSplash(current, [
          acidSplashSave(current, { succeeded: false }, succeed),
        ]),
      ).state,
      currentTurnResources: state.currentTurnResources,
    };
  }
  return current;
}

function hitPoints(state: BattleState): number {
  return Number(requireCombatant(state, balorId).hp);
}

const offer = [
  {
    effectKind: FAILED_SAVING_THROW_SUCCESS_EFFECT_KIND,
    label: "Succeed on the failed saving throw",
    rollerId: balorId,
  },
];

describe("Legendary Resistance", () => {
  test("starts the battle with every use", () => {
    expect(usesLeft(base.state)).toBe(3);
  });

  test("is offered on a saving throw the creature fails", () => {
    expect(
      requireHole(acidSplash(base.state, []), "savingThrowOutcome"),
    ).not.toHaveProperty("failedSavingThrowSuccesses");
    const askedAgain = acidSplash(base.state, [
      acidSplashSave(base.state, { succeeded: false }),
    ]);
    expect(requireHole(askedAgain, "savingThrowOutcome")).toMatchObject({
      failedSavingThrowSuccesses: offer,
    });
    if (askedAgain.tag !== "needsHoles")
      throw new Error("Expected the saving throw to be asked again.");
    expect(usesLeft(askedAgain.state)).toBe(3);
  });

  test("is not offered on a success, and any choice on one is refused", () => {
    expect(
      requireResolved(
        acidSplash(base.state, [
          acidSplashSave(base.state, { succeeded: true }),
        ]),
      ).tag,
    ).toBe("resolved");
    expect(
      acidSplash(base.state, [
        acidSplashSave(base.state, { succeeded: true }, decline),
      ]),
    ).toMatchObject({
      tag: "invalid",
      message: FAILED_SAVING_THROW_SUCCESS_NOT_FAILED_MESSAGE,
    });
  });

  test("turns the failure into a success and spends one use", () => {
    const saved = requireResolved(
      acidSplash(base.state, [
        acidSplashSave(base.state, { succeeded: false }, succeed),
      ]),
    );
    expect(hitPoints(saved.state)).toBe(hitPoints(base.state));
    expect(usesLeft(saved.state)).toBe(2);
    expect(saved.state.subjectResolutionPhase).toEqual({
      kind: "subjectSelection",
    });
  });

  test("declined, leaves the failure and the uses", () => {
    const fills = [acidSplashSave(base.state, { succeeded: false }, decline)];
    const damage = requireHole(acidSplash(base.state, fills), "rolledDice");
    const failed = requireResolved(
      acidSplash(base.state, [...fills, damageRollFill(damage, 4)]),
    );
    expect(hitPoints(failed.state)).toBe(hitPoints(base.state) - 4);
    expect(usesLeft(failed.state)).toBe(3);
  });

  test("is offered to the creature that has it, whichever outcome is its own", () => {
    const hole = requireHole(acidSplash(base.state, []), "savingThrowOutcome");
    const failed = savingThrowOutcomeFill(hole, [
      { targetId: guardId, succeeded: false },
      { targetId: balorId, succeeded: false },
    ]);
    expect(
      requireHole(acidSplash(base.state, [failed]), "savingThrowOutcome"),
    ).toMatchObject({ failedSavingThrowSuccesses: offer });
    const chosen = {
      ...failed,
      value: {
        ...failed.value,
        outcomes: failed.value.outcomes.map((outcome) =>
          outcome.targetId === balorId
            ? { ...outcome, failedSavingThrowSuccess: succeed }
            : outcome,
        ),
      },
    };
    const damage = requireHole(acidSplash(base.state, [chosen]), "rolledDice");
    const resolved = requireResolved(
      acidSplash(base.state, [chosen, damageRollFill(damage, 4)]),
    );
    expect(hitPoints(resolved.state)).toBe(hitPoints(base.state));
    expect(Number(requireCombatant(resolved.state, guardId).hp)).toBe(
      Number(requireCombatant(base.state, guardId).hp) - 4,
    );
    expect(usesLeft(resolved.state)).toBe(2);
  });

  test("without a use left, is not offered and can't be chosen", () => {
    const spent = withUsesLeft(base.state, 0);
    expect(usesLeft(spent)).toBe(0);
    expect(
      requireHole(
        acidSplash(spent, [acidSplashSave(spent, { succeeded: false })]),
        "rolledDice",
      ).kind,
    ).toBe("rolledDice");
    expect(
      acidSplash(spent, [acidSplashSave(spent, { succeeded: false }, succeed)]),
    ).toMatchObject({
      tag: "invalid",
      message: FAILED_SAVING_THROW_SUCCESS_UNAVAILABLE_MESSAGE,
    });
  });

  test("is offered on a saving throw the creature fails without rolling", () => {
    const balor = requireCombatant(base.state, balorId);
    const stunned: BattleState = {
      ...base.state,
      combatants: new Map(base.state.combatants).set(
        balorId,
        testBattleCreatureStateWithConditions(
          balor,
          applyCondition(balor.standaloneConditions, "stunned"),
        ),
      ),
    };
    const failure = { succeeded: false, withoutRoll: true } as const;
    expect(
      requireHole(
        acidSplash(stunned, [acidSplashSave(stunned, failure)]),
        "savingThrowOutcome",
      ),
    ).toMatchObject({ failedSavingThrowSuccesses: offer });
    const saved = requireResolved(
      acidSplash(stunned, [acidSplashSave(stunned, failure, succeed)]),
    );
    expect(hitPoints(saved.state)).toBe(hitPoints(stunned));
    expect(usesLeft(saved.state)).toBe(2);
  });

  test("ends a spell's effect on the save repeated at the end of its turn", () => {
    const blinded = battleStateWithAllocatedEffectForTest({
      state: base.state,
      ownerId: balorId,
      effect: {
        kind: "condition",
        sourceProcedureRef: blindnessProcedureRef,
        sourceCombatantId: wizardId,
        expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
        conditions: ["blinded"],
        end: {
          kind: "endTurnSave",
          save: { ability: "con", dc: { kind: "caster_spell_save_dc" } },
          heightenedSpellTargetDisadvantage: null,
          damageSave: null,
        },
        turnStartDamage: null,
        turnRestriction: null,
        speed: null,
      },
    });
    const balorTurn = requireResolved(
      endTurn({ state: blinded, actorId: wizardId }),
    ).state;
    const repeatSave = requireHole(
      endTurn({ state: balorTurn, actorId: balorId }),
      "savingThrowOutcome",
    );
    const failed = savingThrowOutcomeFill(repeatSave, [
      { targetId: balorId, succeeded: false },
    ]);
    expect(
      requireHole(
        endTurn({ state: balorTurn, actorId: balorId, fills: [failed] }),
        "savingThrowOutcome",
      ),
    ).toMatchObject({ failedSavingThrowSuccesses: offer });
    const ended = requireResolved(
      endTurn({
        state: balorTurn,
        actorId: balorId,
        fills: [
          {
            ...failed,
            value: {
              ...failed.value,
              outcomes: failed.value.outcomes.map((outcome) => ({
                ...outcome,
                failedSavingThrowSuccess: succeed,
              })),
            },
          },
        ],
      }),
    );
    expect(
      ended.state.combatants
        .get(balorId)
        ?.activeEffects.some(({ kind }) => kind === "condition"),
    ).toBe(false);
    expect(usesLeft(ended.state)).toBe(2);
  });

  describe("on a Concentration saving throw", () => {
    const balor = requireCombatant(base.state, balorId);
    const concentrating: BattleState = {
      ...base.state,
      combatants: new Map(base.state.combatants).set(balorId, {
        ...balor,
        concentration: {
          sourceProcedureRef: battleProcedureExecutionRefForTest(
            "synthetic-concentration",
          ),
          effectKind: "spellEffect",
        },
      }),
    };
    const failedSave = acidSplashSave(
      concentrating,
      { succeeded: false },
      decline,
    );
    const damage = damageRollFill(
      requireHole(acidSplash(concentrating, [failedSave]), "rolledDice"),
      4,
    );
    const hole = requireHole(
      acidSplash(concentrating, [failedSave, damage]),
      "concentrationSavingThrow",
    );
    const failed = concentrationSavingThrowFill(hole, false);
    if (failed.kind !== "concentrationSavingThrow")
      throw new Error("Expected a Concentration saving throw fill.");
    const chosen = {
      ...failed,
      value: { ...failed.value, failedSavingThrowSuccess: succeed },
    };

    test("is offered, and keeps the creature concentrating", () => {
      expect(
        requireHole(
          acidSplash(concentrating, [failedSave, damage, failed]),
          "concentrationSavingThrow",
        ),
      ).toMatchObject({ failedSavingThrowSuccesses: offer });
      const kept = requireResolved(
        acidSplash(concentrating, [failedSave, damage, chosen]),
      );
      expect(
        requireCombatant(kept.state, balorId).concentration,
      ).not.toBeNull();
      expect(usesLeft(kept.state)).toBe(2);
    });

    test("answers a hole whose roll was already accepted", () => {
      expect(battleResubmittedFillKeepsAcceptedFill(failed, chosen)).toBe(true);
      expect(battleResubmittedFillKeepsAcceptedFill(chosen, chosen)).toBe(true);
      expect(battleResubmittedFillKeepsAcceptedFill(chosen, failed)).toBe(
        false,
      );
    });
  });

  test("a replay of the subject after the choice spends no second use", () => {
    const save = acidSplashSave(base.state, { succeeded: false }, succeed);
    const spent = withUsesLeft(base.state, 0);
    const replaying: BattleState = {
      ...spent,
      subjectResolutionPhase: {
        kind: "subjectContinuation",
        subject: findAct(base, magicSubject("acid_splash")).subject,
        acceptedFailedSavingThrowSuccesses: [
          { rollerId: balorId, holeId: save.holeId },
        ],
      },
    };
    const saved = requireResolved(acidSplash(replaying, [save]));
    expect(hitPoints(saved.state)).toBe(hitPoints(base.state));
    expect(usesLeft(saved.state)).toBe(0);
  });

  test("comes after the dice added to the roll", () => {
    const inspired = withBardicInspirationDie(base.state, balorId);
    expect(
      requireHole(acidSplash(inspired, []), "savingThrowOutcome")
        .targetRollModes,
    ).toEqual([{ targetId: balorId, rollMode: "advantage" }]);
    const rolled = {
      succeeded: false,
      naturalD20: 5,
      rollMode: "advantage",
    } as const;
    expect(
      requireHole(
        acidSplash(inspired, [acidSplashSave(inspired, rolled)]),
        "savingThrowOutcome",
      ),
    ).not.toHaveProperty("failedSavingThrowSuccesses");
    expect(
      acidSplash(inspired, [acidSplashSave(inspired, rolled, succeed)]),
    ).toMatchObject({
      tag: "invalid",
      message: FAILED_SAVING_THROW_SUCCESS_BEFORE_ROLL_DECISIONS_MESSAGE,
    });
  });
});

describe("uses that depend on the lair", () => {
  const lich = assertStatBlockForTest(
    statBlockCatalog,
    statBlockId("stat_block_lich"),
  );

  function start(statBlock: StatBlockRecord, inLair?: boolean) {
    return startBattle({
      battleId: battleId("battle-lair"),
      combatants: [
        {
          combatantId: balorId,
          statBlock,
          unitCatalog: unitLibrary,
          initiative: initiativeScore(20),
          ...(inLair === undefined ? {} : { inLair }),
          ammunitionStocks: [],
          conditions: [],
        },
      ],
    });
  }

  function execution(state: BattleState) {
    const { origin } = requireCombatant(state, balorId);
    if (origin.kind !== "statBlock") throw new Error("Expected a Stat Block.");
    return origin.execution;
  }

  test.each([
    { inLair: false, uses: 4 },
    { inLair: true, uses: 5 },
  ])(
    "give a Lich $uses choices to succeed when inLair is $inLair",
    ({ inLair, uses }) => {
      expect(usesLeft(Result.getOrThrow(start(lich, inLair)).state)).toBe(uses);
    },
  );

  test("are spent apart from the creature's other uses", () => {
    const before = execution(Result.getOrThrow(start(lich, false)).state);
    const after = spendStatBlockFailedSavingThrowSuccess(before);
    expect(before.resourcePools.length).toBeGreaterThan(1);
    expect(after.resourcePools).toEqual(
      before.resourcePools.map((pool) =>
        pool.kind === "failedSavingThrowSuccess"
          ? { ...pool, usesRemaining: 3 }
          : pool,
      ),
    );
  });

  test.each([
    { inLair: false, uses: 3 },
    { inLair: true, uses: 4 },
  ])(
    "give $uses Legendary Actions when inLair is $inLair",
    ({ inLair, uses }) => {
      const legendary = monsterResourceStatBlock();
      const { legendaryActions } = legendary.statBlock;
      if (legendaryActions === undefined)
        throw new Error("Expected Legendary Actions.");
      const { state } = Result.getOrThrow(
        start(
          {
            ...legendary,
            statBlock: {
              ...legendary.statBlock,
              legendaryActions: {
                ...legendaryActions,
                uses: {
                  kind: "lair_bonus",
                  usesOutsideLair: PositiveInteger(3),
                  additionalUsesInLair: PositiveInteger(1),
                },
              },
            },
          },
          inLair,
        ),
      );
      expect(
        execution(state).resourcePools.find(
          ({ kind }) => kind === "legendaryActions",
        ),
      ).toMatchObject({ usesMax: uses, usesRemaining: uses });
    },
  );

  test("are asked for when the table hasn't said", () => {
    expect(start(lich)).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "statBlockProjectionFailure",
        failure: { reason: "unresolvedLairPresence" },
      },
    });
  });

  test("don't change for a creature with none", () => {
    const { state } = startBattleSessionRight({
      battleId: battleId("battle-balor-in-lair"),
      combatants: [
        {
          ...statBlockCreatureInit({
            combatantId: balorId,
            statBlock: balorStatBlock,
            initiative: 10,
          }),
          inLair: true,
        },
      ],
    });
    expect(usesLeft(state)).toBe(3);
  });

  test("restore with the same answer, and not with another", () => {
    const { state } = Result.getOrThrow(start(lich, true));
    const restore = (inLair: boolean) =>
      restoreAuthoredStatBlockExecutionAdmission({
        state,
        actorId: balorId,
        statBlock: lich,
        inLair,
        unitCatalog: unitLibrary,
        snapshot: Schema.decodeUnknownSync(StatBlockExecutionSnapshotSchema)(
          Schema.encodeSync(StatBlockExecutionSnapshotSchema)(execution(state)),
        ),
      });
    expect(Result.getOrThrow(restore(true)).execution.resourcePools).toEqual(
      execution(state).resourcePools,
    );
    expect(Result.isFailure(restore(false))).toBe(true);
  });
});

describe("a Legendary Resistance pool in a snapshot", () => {
  const { origin } = requireCombatant(base.state, balorId);
  if (origin.kind !== "statBlock") throw new Error("Expected a Stat Block.");
  const snapshot = origin.execution;
  const pool = snapshot.resourcePools.find(
    ({ kind }) => kind === "failedSavingThrowSuccess",
  );
  if (pool?.kind !== "failedSavingThrowSuccess")
    throw new Error("Expected a Legendary Resistance pool.");
  const decodes = (candidate: unknown): boolean =>
    Result.isSuccess(
      Schema.decodeUnknownResult(StatBlockExecutionSnapshotSchema)(candidate),
    );
  const withPool = (changed: object): unknown => ({
    ...snapshot,
    resourcePools: snapshot.resourcePools.map((candidate) =>
      candidate === pool ? { ...pool, ...changed } : candidate,
    ),
  });

  test("keeps its uses within its maximum", () => {
    expect(decodes(snapshot)).toBe(true);
    expect(decodes(withPool({ usesRemaining: 0 }))).toBe(true);
    expect(decodes(withPool({ usesRemaining: 4 }))).toBe(false);
    expect(decodes(withPool({ usesMax: 0, usesRemaining: 0 }))).toBe(false);
  });

  test("is the only one", () => {
    expect(
      decodes({
        ...snapshot,
        resourcePools: [
          ...snapshot.resourcePools,
          {
            ...pool,
            resourcePoolRef: battleResourcePoolExecutionRef(
              snapshot.scopeRef,
              NonNegativeInteger(999),
            ),
          },
        ],
      }),
    ).toBe(false);
  });

  test("pays for no procedure", () => {
    expect(
      decodes({
        ...snapshot,
        procedureBindings: snapshot.procedureBindings.map((binding, index) =>
          index === 0
            ? {
                ...binding,
                resourcePoolRefs: [
                  ...binding.resourcePoolRefs,
                  pool.resourcePoolRef,
                ],
              }
            : binding,
        ),
      }),
    ).toBe(false);
  });
});
