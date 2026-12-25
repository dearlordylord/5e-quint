// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.FAILED_SAVING_THROW_SUCCESS
// The decisions a creature makes after rolling a saving throw, on the saves
// against a Grapple, a Shove, Punch and Grab and Sanctuary.
// RAW: .references/srd-5.2.1/monsters-A-Z.md, "Legendary Resistance (3/Day)":
// "If the balor fails a saving throw, it can choose to succeed instead."
// .references/srd-5.2.1/rules-glossary.md, "Unarmed Strike": the target "must
// succeed on a Strength or Dexterity saving throw (it chooses which)".
// .references/srd-5.2.1/spells.md, "Sanctuary": the attacker
// "must succeed on a Wisdom saving throw or either choose a new target or lose
// the attack or spell".
import {
  HEROIC_INSPIRATION_AVAILABLE,
  NO_HEROIC_INSPIRATION,
} from "@dnd/shared/game-facts";
import { DieRollResult, resourceCount } from "@dnd/shared/types";
import { Match, Result, Schema } from "effect";
import { describe, expect, test } from "vitest";
import {
  ESCAPE_GRAPPLE_CHECK_ONLY_MESSAGE,
  SHOVE_FAILED_EFFECT_REQUIRED_MESSAGE,
} from "./battle-reducer/attack-resolution.ts";
import {
  BattleFillSchema,
  BattleHoleSchema,
} from "./battle-reducer/battle-codecs.ts";
import { battleResubmittedFillKeepsAcceptedFill } from "./battle-reducer/battle-fill-equality.ts";
import { FAILED_SAVING_THROW_SUCCESS_BEFORE_ROLL_DECISIONS_MESSAGE } from "./battle-reducer/d20-test-after-roll-decisions.ts";
import { SAVING_THROW_ROLL_MODE_MESSAGES } from "./battle-reducer/saving-throw-outcome-check.ts";
import { D20_TEST_REROLL_ROLLER_REQUIRED_MESSAGE } from "./battle-reducer/d20-test-reroll-fills.ts";
import { FAILED_SAVING_THROW_SUCCESS_UNAVAILABLE_MESSAGE } from "./battle-reducer/failed-saving-throw-success.ts";
import { SAVING_THROW_ROLL_REQUIRED_MESSAGE } from "./battle-reducer/saving-throw-outcome-check.ts";
import { TARGETING_SAVE_INTERDICTION_FAILED_OUTCOME_REQUIRED_MESSAGE } from "./battle-reducer/targeting-save-interdiction.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  PENDING_FRONTIER_RESUBMISSION_CHANGED_MESSAGE,
  settleBattleRuntimeTransaction,
} from "./battle-runtime-transaction.ts";
import {
  attackInitialTargetHole,
  attackRollFill,
  attackRollHoleAfterTarget,
  attackTargetFill,
  battleId,
  characterSeed,
  combatantId,
  damageRollFill,
  damageRollFillWithGroups,
  endTurn,
  fighterAttackSubject,
  fighterGrapplesGoblin,
  fighterId,
  fighterVsGoblinBattle,
  goblinId,
  grapplerUnitRefs,
  hasCondition,
  interruptDecisionFill,
  legendaryGoblinStatBlock,
  requireHole,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  spellRecord,
  spellTargetAllocationFill,
  startBattleSessionRight,
  statBlockAttackSubjectForTest,
  statBlockCreatureInit,
  targetFill,
  transactionHoleForTest,
  transactionNextAnswerForTest,
  triggeredUseDecisionFill,
  withBardicInspirationDie,
  withHitOrder,
  wizardId,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  BARDIC_INSPIRATION_DIE_EFFECT_KIND,
  FAILED_SAVING_THROW_SUCCESS_EFFECT_KIND,
  HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
  type BattleD20TestOutcome,
  type BattleFill,
  type BattleHole,
  type BattleRolledOutcomeD20TestRerollDecision,
  type BattleState,
} from "./battle-state-execution.ts";
import type {
  BattleRuntimeSession,
  BattleSubject,
  CombatantId,
} from "./index.ts";
import {
  castReactionSpell,
  castThroughReactions,
  reopenedCast,
  nobodyReacts,
} from "./spell-cast-reactions.test-support.ts";
import {
  battleStateWithMagicResistanceForTest,
  battleStateWithStatBlockMechanicsForTest,
} from "./magic-resistance.test-support.ts";
import { spellTargetListFillForTest } from "./spell-target-list.test-support.ts";
import {
  requireCombatant,
  requireHole as requireInitialHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  bonusSpellAct,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";

const legendaryGoblin = legendaryGoblinStatBlock();

const succeed = { failedSavingThrowSuccess: { kind: "succeed" } } as const;
const decline = { failedSavingThrowSuccess: { kind: "decline" } } as const;
const offer = [
  {
    effectKind: FAILED_SAVING_THROW_SUCCESS_EFFECT_KIND,
    label: "Succeed on the failed saving throw",
    rollerId: goblinId,
  },
];

const declineReroll = {
  kind: "decline",
  effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
} as const;

const single = (naturalD20: number) =>
  ({ tag: "single", naturalD20: DieRollResult(naturalD20) }) as const;
const failed = {
  succeeded: false,
  d20TestRoll: single(4),
} as const satisfies BattleD20TestOutcome;

function pool(state: BattleState) {
  const { origin } = requireCombatant(state, goblinId);
  if (origin.kind !== "statBlock") throw new Error("Expected a Stat Block.");
  const found = origin.execution.resourcePools.find(
    ({ kind }) => kind === "failedSavingThrowSuccess",
  );
  if (found?.kind !== "failedSavingThrowSuccess")
    throw new Error("Expected Legendary Resistance.");
  return found;
}

const usesLeft = (state: BattleState) => Number(pool(state).usesRemaining);

function withoutUses(state: BattleState): BattleState {
  const goblin = requireCombatant(state, goblinId);
  if (goblin.origin.kind !== "statBlock")
    throw new Error("Expected a Stat Block.");
  const spent = pool(state);
  return {
    ...state,
    combatants: new Map(state.combatants).set(goblinId, {
      ...goblin,
      origin: {
        ...goblin.origin,
        execution: {
          ...goblin.origin.execution,
          resourcePools: goblin.origin.execution.resourcePools.map(
            (candidate) =>
              candidate === spent
                ? { ...spent, usesRemaining: resourceCount(0) }
                : candidate,
          ),
        },
      },
    }),
  };
}

const isGrappled = (state: BattleState) =>
  state.grapples.some(({ targetId }) => targetId === goblinId);
const isProne = (state: BattleState) =>
  hasCondition(requireCombatant(state, goblinId).standaloneConditions, "prone");

const base = fighterVsGoblinBattle({
  characterUnitRefs: grapplerUnitRefs(),
  targetStatBlock: legendaryGoblin,
});

type ContestKind = "grappleOutcome" | "shoveOutcome";
type ContestHole = Extract<BattleHole, { readonly kind: ContestKind }>;
type Contest = {
  readonly state: BattleState;
  readonly kind: ContestKind;
  readonly subject: BattleSubject;
  /** The answers before the saving throw. */
  readonly before: readonly BattleFill[];
  /** What the failed save does to the target. */
  readonly affected: (state: BattleState) => boolean;
};

function actionContest(
  state: BattleState,
  action: "grapple" | "shove",
): Contest {
  const subject: BattleSubject =
    action === "grapple"
      ? { tag: "action", actorId: fighterId, action }
      : { tag: "action", actorId: fighterId, action };
  const target = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "targetChoice",
  );
  return {
    state,
    subject,
    kind: action === "grapple" ? "grappleOutcome" : "shoveOutcome",
    before: [targetFill(target, goblinId)],
    affected: action === "grapple" ? isGrappled : isProne,
  };
}

function punchAndGrabContest(state: BattleState): Contest {
  const subject = fighterAttackSubject(state, "Unarmed Strike");
  const target = attackInitialTargetHole(state, subject);
  const roll = attackRollHoleAfterTarget(state, target, subject, goblinId);
  const { fills } = withHitOrder({
    state,
    subject,
    fills: [
      targetFill(target, goblinId),
      attackRollFill(roll, { naturalD20: 12, total: 17 }),
    ],
  });
  const decision = requireHole(
    resolveBattleSubject({ state, subject, fills }),
    "triggeredUseDecision",
  );
  return {
    state,
    subject,
    kind: "grappleOutcome",
    before: [...fills, triggeredUseDecisionFill(decision, "use")],
    affected: isGrappled,
  };
}

function savingThrowHole(
  contest: Contest,
  answers: readonly BattleFill[] = [],
): ContestHole {
  return requireHole(
    resolveBattleSubject({
      ...contest,
      fills: [...contest.before, ...answers],
    }),
    contest.kind,
  );
}

function saveFill(
  contest: Contest,
  outcome: BattleD20TestOutcome,
): Extract<BattleFill, { readonly kind: ContestKind }> {
  const { holeId } = savingThrowHole(contest);
  return contest.kind === "grappleOutcome"
    ? { kind: "grappleOutcome", holeId, value: outcome }
    : {
        kind: "shoveOutcome",
        holeId,
        value: { ...outcome, failedEffect: { kind: "prone" } },
      };
}

function save(contest: Contest, outcome: BattleD20TestOutcome) {
  return resolveBattleSubject({
    ...contest,
    fills: [...contest.before, saveFill(contest, outcome)],
  });
}

describe.each([
  {
    name: "a Grapple",
    contest: (state: BattleState) => actionContest(state, "grapple"),
  },
  {
    name: "a Shove",
    contest: (state: BattleState) => actionContest(state, "shove"),
  },
  { name: "Punch and Grab", contest: punchAndGrabContest },
])("a failed save against $name", ({ contest }) => {
  test("offers the choice to succeed, before anything is spent", () => {
    const attempt = contest(base);
    expect(savingThrowHole(attempt)).not.toHaveProperty(
      "failedSavingThrowSuccesses",
    );
    const asked = resolveBattleSubject({ ...attempt, fills: attempt.before });
    const askedAgain = save(attempt, failed);
    expect(requireHole(askedAgain, attempt.kind)).toMatchObject({
      failedSavingThrowSuccesses: offer,
    });
    if (asked.tag !== "needsHoles" || askedAgain.tag !== "needsHoles")
      throw new Error("Expected the save to be asked again.");
    expect(usesLeft(askedAgain.state)).toBe(3);
    expect(askedAgain.state.currentTurnResources).toEqual(
      asked.state.currentTurnResources,
    );
  });

  test("declined, stays failed and costs the target nothing", () => {
    const attempt = contest(base);
    const { state } = requireResolved(save(attempt, { ...failed, ...decline }));
    expect(attempt.affected(state)).toBe(true);
    expect(usesLeft(state)).toBe(3);
  });

  test("chosen to succeed, does nothing and spends one use", () => {
    const attempt = contest(base);
    const { state } = requireResolved(save(attempt, { ...failed, ...succeed }));
    expect(attempt.affected(state)).toBe(false);
    expect(usesLeft(state)).toBe(2);
    // The attack is spent either way.
    expect(state.currentTurnResources).toEqual(
      requireResolved(save(attempt, { ...failed, ...decline })).state
        .currentTurnResources,
    );
    expect(state.currentTurnResources).not.toEqual(base.currentTurnResources);
  });

  test("offers no choice without a use left", () => {
    const attempt = contest(withoutUses(base));
    const { state } = requireResolved(save(attempt, failed));
    expect(attempt.affected(state)).toBe(true);
    expect(save(attempt, { ...failed, ...succeed })).toMatchObject({
      tag: "invalid",
      message: FAILED_SAVING_THROW_SUCCESS_UNAVAILABLE_MESSAGE,
    });
  });

  test("a success offers no choice", () => {
    const attempt = contest(base);
    const { state } = requireResolved(
      save(attempt, { succeeded: true, d20TestRoll: single(18) }),
    );
    expect(attempt.affected(state)).toBe(false);
    expect(usesLeft(state)).toBe(3);
  });

  test("offers added dice before the choice to succeed", () => {
    const attempt = contest(withBardicInspirationDie(base, goblinId));
    const askedForDie = requireHole(save(attempt, failed), attempt.kind);
    expect(askedForDie).toMatchObject({
      bardicInspirationDice: [
        { effectKind: BARDIC_INSPIRATION_DIE_EFFECT_KIND, rollerId: goblinId },
      ],
    });
    expect(askedForDie).not.toHaveProperty("failedSavingThrowSuccesses");
    expect(save(attempt, { ...failed, ...succeed })).toMatchObject({
      tag: "invalid",
      message: FAILED_SAVING_THROW_SUCCESS_BEFORE_ROLL_DECISIONS_MESSAGE,
    });
  });

  test("answers an accepted roll again only by adding a decision", () => {
    const attempt = contest(base);
    const accepted = saveFill(attempt, failed);
    const chosen = saveFill(attempt, { ...failed, ...succeed });
    expect(battleResubmittedFillKeepsAcceptedFill(accepted, chosen)).toBe(true);
    expect(battleResubmittedFillKeepsAcceptedFill(chosen, chosen)).toBe(true);
    expect(battleResubmittedFillKeepsAcceptedFill(chosen, accepted)).toBe(
      false,
    );
    expect(
      battleResubmittedFillKeepsAcceptedFill(
        accepted,
        saveFill(attempt, { succeeded: true, d20TestRoll: single(18) }),
      ),
    ).toBe(false);
  });

  test("keeps its decision in the encoded fill", () => {
    const fill = saveFill(contest(base), { ...failed, ...succeed });
    expect(
      Schema.decodeUnknownSync(BattleFillSchema)(
        Schema.encodeSync(BattleFillSchema)(fill),
      ),
    ).toEqual(fill);
  });
});

describe("the outcome of a Grapple or Shove save", () => {
  test("needs what a Shove does once the save stands failed", () => {
    const shove = actionContest(base, "shove");
    const { holeId } = savingThrowHole(shove);
    const without = (outcome: BattleD20TestOutcome) =>
      resolveBattleSubject({
        ...shove,
        fills: [
          ...shove.before,
          { kind: "shoveOutcome", holeId, value: outcome },
        ],
      });
    expect(without({ ...failed, ...decline })).toMatchObject({
      tag: "invalid",
      message: SHOVE_FAILED_EFFECT_REQUIRED_MESSAGE,
    });
    expect(without({ ...failed, ...succeed }).tag).toBe("resolved");
    // It can come with the decision, after the roll was accepted.
    expect(
      battleResubmittedFillKeepsAcceptedFill(
        { kind: "shoveOutcome", holeId, value: failed },
        saveFill(shove, { ...failed, ...decline }),
      ),
    ).toBe(true);
    expect(
      battleResubmittedFillKeepsAcceptedFill(saveFill(shove, failed), {
        kind: "shoveOutcome",
        holeId,
        value: { ...failed, ...decline },
      }),
    ).toBe(false);
    // It can be left out once the save stands successful.
    expect(
      battleResubmittedFillKeepsAcceptedFill(saveFill(shove, failed), {
        kind: "shoveOutcome",
        holeId,
        value: { ...failed, ...succeed },
      }),
    ).toBe(true);
  });

  test("says what the target of a Grapple rolled", () => {
    const grapple = actionContest(base, "grapple");
    const { holeId } = savingThrowHole(grapple);
    expect(
      resolveBattleSubject({
        ...grapple,
        fills: [
          ...grapple.before,
          { kind: "grappleOutcome", holeId, value: { succeeded: false } },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: SAVING_THROW_ROLL_REQUIRED_MESSAGE,
    });
  });

  test("is rolled with the mode of a save the target can choose", () => {
    expect(
      save(actionContest(base, "grapple"), {
        succeeded: false,
        d20TestRoll: {
          tag: "multiple",
          rollMode: "disadvantage",
          first: DieRollResult(4),
          second: DieRollResult(3),
        },
      }),
    ).toMatchObject({
      tag: "invalid",
      message: SAVING_THROW_ROLL_MODE_MESSAGES.normal,
    });
  });

  test("a check to escape the grapple stays a plain result", () => {
    const { state } = fighterGrapplesGoblin(
      fighterVsGoblinBattle({ characterUnitRefs: grapplerUnitRefs() }),
    );
    const goblinTurn = requireResolved(
      endTurn({ state, actorId: fighterId }),
    ).state;
    const subject: BattleSubject = {
      tag: "action",
      actorId: goblinId,
      action: "escapeGrapple",
      skill: "athletics",
    };
    const hole = requireHole(
      resolveBattleSubject({ state: goblinTurn, subject, fills: [] }),
      "grappleOutcome",
    );
    expect(hole.mode).toBe("escapeCheck");
    const escape = (
      value: Extract<BattleFill, { readonly kind: "grappleOutcome" }>["value"],
    ) =>
      resolveBattleSubject({
        state: goblinTurn,
        subject,
        fills: [{ kind: "grappleOutcome", holeId: hole.holeId, value }],
      });
    expect(escape(failed)).toMatchObject({
      tag: "invalid",
      message: ESCAPE_GRAPPLE_CHECK_ONLY_MESSAGE,
    });
    expect(isGrappled(requireResolved(escape({ succeeded: true })).state)).toBe(
      false,
    );
  });
});

describe("a Shove answered through a battle saved at each step", () => {
  test("takes effect when the target's reroll fails too, and spends the reroll once", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-shove-reroll"),
      combatants: [
        characterSeed({ initiative: 20 }),
        characterSeed({
          combatantId: wizardId,
          displayName: "Wizard",
          initiative: 10,
          heroicInspiration: HEROIC_INSPIRATION_AVAILABLE,
        }),
      ],
    });
    const asked: boolean[] = [];
    const finished = castThroughReactions({
      session,
      subject: { tag: "action", actorId: fighterId, action: "shove" },
      reopen: reopenedCast,
      answer: (question) =>
        Match.value(question).pipe(
          Match.discriminators("kind")({
            targetChoice: (hole): BattleFill => targetFill(hole, wizardId),
            shoveOutcome: (hole): BattleFill => {
              const offered = hole.heroicInspirationRerolls !== undefined;
              asked.push(offered);
              return {
                kind: "shoveOutcome",
                holeId: hole.holeId,
                value: {
                  ...failed,
                  ...(offered
                    ? {
                        d20TestRerolls: [
                          {
                            kind: "reroll",
                            effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
                            replacement: failed,
                          },
                        ] as const,
                      }
                    : {}),
                  failedEffect: { kind: "prone" },
                },
              };
            },
          }),
          Match.orElse((hole) => {
            throw new Error(`Unexpected question: ${hole.kind}`);
          }),
        ),
      decide: nobodyReacts,
    });
    const shoved = requireCombatant(finished.state, wizardId);
    expect(finished.outcome).toBe("settled");
    expect(asked).toEqual([false, true]);
    expect(hasCondition(shoved.standaloneConditions, "prone")).toBe(true);
    expect(
      shoved.origin.kind === "character" && shoved.origin.heroicInspiration,
    ).toEqual(NO_HEROIC_INSPIRATION);
  });
});

/** The new target of an attack that Sanctuary moves. */
const replacementId = combatantId("ward-save-replacement");

/** Casts Fire Bolt, and has Heroic Inspiration. */
const sorcererId = combatantId("ward-save-sorcerer");

/** The Sorcerer's turn, with Sanctuary on the Wizard, who has Shield. */
function wardedBattle(): BattleRuntimeSession {
  const session = startBattleSessionRight({
    battleId: battleId("battle-ward-save"),
    combatants: [
      characterSeed({
        combatantId: wizardId,
        displayName: "Wizard",
        initiative: 20,
        classLevels: [{ className: "wizard", level: 3 }],
        spellcasting: wizardSpellcasting({
          cantrips: [],
          preparedSpells: [spellRecord("sanctuary"), spellRecord("shield")],
          spellSlots: [{ spellLevel: 1, count: 3 }],
        }),
      }),
      characterSeed({
        combatantId: sorcererId,
        displayName: "Sorcerer",
        initiative: 15,
        heroicInspiration: HEROIC_INSPIRATION_AVAILABLE,
        spellcasting: wizardSpellcasting({
          cantrips: [spellRecord("fire_bolt")],
          preparedSpells: [spellRecord("magic_missile")],
          spellSlots: [{ spellLevel: 1, count: 1 }],
        }),
      }),
      statBlockCreatureInit({ initiative: 10, statBlock: legendaryGoblin }),
      statBlockCreatureInit({ combatantId: replacementId, initiative: 5 }),
    ],
  });
  const { subject, initialHoles } = bonusSpellAct({
    session,
    spellId: "sanctuary",
  });
  const warded = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject,
      fills: [
        spellTargetListFillForTest(
          requireInitialHole(initialHoles, "spellTargetList"),
          wizardId,
          wizardId,
        ),
      ],
    }),
  ).state;
  return battleRuntimeSessionForTest({
    ...session,
    state: requireResolved(endTurn({ state: warded, actorId: wizardId })).state,
  });
}

type WardFill = Extract<
  BattleFill,
  { readonly kind: "targetingSaveInterdictionOutcome" }
>;
type SpellTargetFill = ReturnType<typeof spellTargetFill>;
type WardFailure = WardFill["value"]["failedOutcome"];

const sorcererTurn = wardedBattle();
const goblinTurn = battleRuntimeSessionForTest({
  ...sorcererTurn,
  state: requireResolved(
    endTurn({ state: sorcererTurn.state, actorId: sorcererId }),
  ).state,
});

/** Which creature an attack or spell hurt. */
function hurtBetween(before: BattleState, after: BattleState) {
  return [wizardId, replacementId].filter(
    (id) => requireCombatant(after, id).hp < requireCombatant(before, id).hp,
  );
}

describe("a failed save against Sanctuary", () => {
  const { state } = goblinTurn;
  const subject = statBlockAttackSubjectForTest(
    state,
    goblinId,
    "Scimitar",
    "actions",
  );
  const targetHole = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "targetChoice",
  );
  const target = attackTargetFill(targetHole, goblinId, wizardId);
  const wardHole = requireHole(
    resolveBattleSubject({ state, subject, fills: [target] }),
    "targetingSaveInterdictionOutcome",
  );
  const moved = {
    kind: "newTarget",
    targetId: replacementId,
    replacementTargetKind: "attackRoll",
    spatialFacts:
      attackTargetFill(targetHole, goblinId, replacementId).spatialFacts ?? [],
  } as const;
  const wardFill = (
    outcome: BattleD20TestOutcome,
    failedOutcome?: WardFailure,
  ): WardFill => ({
    kind: "targetingSaveInterdictionOutcome",
    holeId: wardHole.holeId,
    value: {
      ...outcome,
      ...(failedOutcome === undefined ? {} : { failedOutcome }),
    },
  });
  const attack = (from: BattleState, fill: WardFill) =>
    resolveBattleSubject({ state: from, subject, fills: [target, fill] });

  test("offers the choice to succeed to the attacker", () => {
    expect(wardHole).not.toHaveProperty("failedSavingThrowSuccesses");
    const askedAgain = attack(state, wardFill(failed, moved));
    expect(
      requireHole(askedAgain, "targetingSaveInterdictionOutcome"),
    ).toMatchObject({ failedSavingThrowSuccesses: offer });
    if (askedAgain.tag !== "needsHoles")
      throw new Error("Expected the save to be asked again.");
    expect(usesLeft(askedAgain.state)).toBe(3);
  });

  test("declined, loses the attack at no other cost", () => {
    const lost = requireResolved(
      attack(
        state,
        wardFill({ ...failed, ...decline }, { kind: "loseAttackOrSpell" }),
      ),
    ).state;
    expect(usesLeft(lost)).toBe(3);
    expect(requireCombatant(lost, wizardId).hp).toBe(
      requireCombatant(state, wizardId).hp,
    );
  });

  test("offers no choice without a use left", () => {
    const spent = withoutUses(state);
    expect(
      attack(spent, wardFill(failed, { kind: "loseAttackOrSpell" })).tag,
    ).toBe("resolved");
    expect(attack(spent, wardFill({ ...failed, ...succeed }))).toMatchObject({
      tag: "invalid",
      message: FAILED_SAVING_THROW_SUCCESS_UNAVAILABLE_MESSAGE,
    });
  });

  test("needs what the failure does once the save stands failed", () => {
    expect(attack(state, wardFill({ ...failed, ...decline }))).toMatchObject({
      tag: "invalid",
      message: TARGETING_SAVE_INTERDICTION_FAILED_OUTCOME_REQUIRED_MESSAGE,
    });
    const accepted = wardFill(failed);
    const answered = wardFill({ ...failed, ...decline }, moved);
    expect(battleResubmittedFillKeepsAcceptedFill(accepted, answered)).toBe(
      true,
    );
    expect(
      battleResubmittedFillKeepsAcceptedFill(
        answered,
        wardFill({ ...failed, ...decline }, { kind: "loseAttackOrSpell" }),
      ),
    ).toBe(false);
    expect(
      battleResubmittedFillKeepsAcceptedFill(
        wardFill(failed, moved),
        wardFill({ ...failed, ...succeed }),
      ),
    ).toBe(true);
  });

  test("can correct what the failure does when it adds a decision", () => {
    const next = (
      from: Parameters<typeof transactionNextAnswerForTest>[0],
      fill: WardFill,
    ) =>
      settleBattleRuntimeTransaction({
        ...transactionNextAnswerForTest(from),
        operation: { kind: "ordinarySubject", subject, fills: [fill] },
      });
    // An attack can't move to the attacker itself.
    const illegal = { ...moved, targetId: goblinId };
    const asked = settleBattleRuntimeTransaction({
      session: goblinTurn,
      transaction: null,
      operation: { kind: "ordinarySubject", subject, fills: [target] },
    });
    const offered = next(asked, wardFill(failed, illegal));
    expect(
      transactionHoleForTest(offered, "targetingSaveInterdictionOutcome"),
    ).toMatchObject({ failedSavingThrowSuccesses: offer });
    expect(
      next(offered, wardFill({ ...failed, ...decline }, illegal)),
    ).toMatchObject({ tag: "invalid", resolution: { reason: "invalidFill" } });
    expect(next(offered, wardFill(failed, moved))).toMatchObject({
      tag: "invalid",
      resolution: { message: PENDING_FRONTIER_RESUBMISSION_CHANGED_MESSAGE },
    });
    expect(
      transactionHoleForTest(
        next(offered, wardFill({ ...failed, ...decline }, moved)),
        "attackRoll",
      ),
    ).toMatchObject({ kind: "attackRoll" });
  });

  test.each([
    ["the choice to succeed", wardFill({ ...failed, ...succeed })],
    ["a decision on a failure", wardFill({ ...failed, ...decline }, moved)],
  ])("refuses %s before the target that asks for the save", (_, fill) => {
    expect(
      resolveBattleSubject({
        state: withoutUses(state),
        subject,
        fills: [fill, target],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: D20_TEST_REROLL_ROLLER_REQUIRED_MESSAGE,
    });
  });

  test("offers added dice before the choice to succeed", () => {
    const inspired = withBardicInspirationDie(state, goblinId);
    const asked = requireHole(
      attack(inspired, wardFill(failed, moved)),
      "targetingSaveInterdictionOutcome",
    );
    expect(asked).toMatchObject({
      bardicInspirationDice: [
        { effectKind: BARDIC_INSPIRATION_DIE_EFFECT_KIND, rollerId: goblinId },
      ],
    });
    expect(asked).not.toHaveProperty("failedSavingThrowSuccesses");
  });

  test("asks for the roll mode the attacker has against a spell", () => {
    const resistant = withoutUses(
      battleStateWithMagicResistanceForTest(state, goblinId),
    );
    const hole = requireHole(
      resolveBattleSubject({ state: resistant, subject, fills: [target] }),
      "targetingSaveInterdictionOutcome",
    );
    expect(wardHole).not.toHaveProperty("rollMode");
    expect(hole).toMatchObject({ rollMode: "advantage" });
    expect(
      Schema.decodeUnknownSync(BattleHoleSchema)(
        Schema.encodeSync(BattleHoleSchema)(hole),
      ),
    ).toEqual(hole);
    expect(
      attack(
        resistant,
        wardFill({
          succeeded: true,
          d20TestRoll: {
            tag: "multiple",
            rollMode: "advantage",
            first: DieRollResult(18),
            second: DieRollResult(4),
          },
        }),
      ).tag,
    ).toBe("needsHoles");
    expect(
      attack(resistant, wardFill({ succeeded: true, d20TestRoll: single(18) })),
    ).toMatchObject({
      tag: "invalid",
      message: SAVING_THROW_ROLL_MODE_MESSAGES.advantage,
    });
  });

  test("asks a creature that succeeds on saves against spells for no roll", () => {
    // The Rakshasa's Greater Magic Resistance.
    const succeeding = withoutUses(
      battleStateWithStatBlockMechanicsForTest(state, goblinId, {
        automaticMagicDefense: true,
      }),
    );
    const hole = requireHole(
      resolveBattleSubject({ state: succeeding, subject, fills: [target] }),
      "targetingSaveInterdictionOutcome",
    );
    expect(hole).toMatchObject({ automaticSuccess: true });
    expect(
      Schema.decodeUnknownSync(BattleHoleSchema)(
        Schema.encodeSync(BattleHoleSchema)(hole),
      ),
    ).toEqual(hole);
    expect(
      attack(succeeding, wardFill({ succeeded: true, withoutRoll: true })).tag,
    ).toBe("needsHoles");
    expect(attack(succeeding, wardFill(failed, moved))).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
    });
    // It can still choose to fail.
    expect(
      attack(
        succeeding,
        wardFill(
          { succeeded: false, withoutRoll: true },
          { kind: "loseAttackOrSpell" },
        ),
      ).tag,
    ).toBe("resolved");
  });

  test("keeps its accepted roll when a Reaction changes how the attacker saves", () => {
    const rolled = [
      target,
      wardFill({ succeeded: true, d20TestRoll: single(18) }),
    ];
    const hit = resolveBattleSubject({
      state,
      subject,
      fills: [
        ...rolled,
        attackRollFill(
          requireHole(
            resolveBattleSubject({ state, subject, fills: rolled }),
            "attackRoll",
          ),
          { total: 19, naturalD20: 15 },
        ),
      ],
    });
    if (hit.tag !== "needsHoles") throw new Error("Expected Shield's window.");
    const resumed = resolveBattleInterrupt({
      state: battleStateWithMagicResistanceForTest(hit.state, goblinId),
      fill: interruptDecisionFill(requireHole(hit, "interruptDecision"), {
        kind: "decline",
        responderId: wizardId,
      }),
    });
    expect(requireHole(resumed, "rolledDice")).toBeDefined();
  });

  /** The Scimitar, answered through its Reaction window, saved at each step. */
  function strike(
    decision: Pick<BattleD20TestOutcome, "failedSavingThrowSuccess">,
    decide: Parameters<typeof castThroughReactions>[0]["decide"],
  ) {
    let saves = 0;
    const finished = castThroughReactions({
      session: goblinTurn,
      subject,
      reopen: reopenedCast,
      decide,
      answer: (asked) =>
        Match.value(asked).pipe(
          Match.discriminators("kind")({
            targetChoice: () => target,
            targetingSaveInterdictionOutcome: (hole) => {
              saves++;
              return hole.failedSavingThrowSuccesses === undefined
                ? wardFill(failed, moved)
                : wardFill({ ...failed, ...decision }, moved);
            },
            attackRoll: (hole) =>
              attackRollFill(hole, { total: 19, naturalD20: 15 }),
            rolledDice: (hole) => damageRollFill(hole, 1),
          }),
          Match.orElse((hole) => {
            throw new Error(`Unexpected question: ${hole.kind}`);
          }),
        ),
    });
    return {
      outcome: finished.outcome,
      windows: finished.windows,
      saves,
      uses: usesLeft(finished.state),
      hurt: hurtBetween(state, finished.state),
    };
  }

  test("chosen to succeed, hits the warded creature and spends one use, also after a Reaction", () => {
    expect(strike(succeed, nobodyReacts)).toEqual({
      outcome: "settled",
      windows: [wizardId],
      // The roll, then the choice to succeed: not again after the Reaction.
      saves: 2,
      uses: 2,
      hurt: [wizardId],
    });
  });

  test("chosen to succeed, spends one use when Shield, cast at the hit, ends the ward", () => {
    expect(strike(succeed, castReactionSpell)).toEqual({
      outcome: "settled",
      windows: [wizardId],
      saves: 2,
      uses: 2,
      hurt: [wizardId],
    });
  });

  test("declined, moves the attack to the new target and spends none", () => {
    expect(strike(decline, nobodyReacts)).toEqual({
      outcome: "settled",
      windows: [],
      saves: 2,
      uses: 3,
      hurt: [replacementId],
    });
  });

  test("keeps its decision in the encoded fill", () => {
    const fill = wardFill({ ...failed, ...decline }, moved);
    expect(
      Schema.decodeUnknownSync(BattleFillSchema)(
        Schema.encodeSync(BattleFillSchema)(fill),
      ),
    ).toEqual(fill);
    expect(
      Result.isFailure(
        Schema.decodeUnknownResult(BattleFillSchema)({
          ...fill,
          value: { succeeded: false, failedOutcome: moved },
        }),
      ),
    ).toBe(true);
  });
});

describe("a spell cast at a creature with Sanctuary", () => {
  const { state } = sorcererTurn;
  const { subject } = spellAct({
    session: sorcererTurn,
    spellId: "fire_bolt",
  });

  /** Fire Bolt after a failed save, whose reroll is decided this way. */
  function cast(decision: BattleRolledOutcomeD20TestRerollDecision) {
    const saves: (readonly unknown[] | undefined)[] = [];
    let aim: ((targetId: CombatantId) => SpellTargetFill) | undefined;
    const finished = castThroughReactions({
      session: sorcererTurn,
      subject,
      reopen: reopenedCast,
      answer: (asked) =>
        Match.value(asked).pipe(
          Match.discriminators("kind")({
            targetChoice: (hole) => {
              aim = (id) => spellTargetFill(hole, "fire_bolt", sorcererId, id);
              return aim(wizardId);
            },
            targetingSaveInterdictionOutcome: (hole): BattleFill => {
              saves.push(hole.heroicInspirationRerolls);
              return {
                kind: "targetingSaveInterdictionOutcome",
                holeId: hole.holeId,
                value: {
                  ...failed,
                  ...(hole.heroicInspirationRerolls === undefined
                    ? {}
                    : { d20TestRerolls: [decision] as const }),
                  failedOutcome: {
                    kind: "newTarget",
                    targetId: replacementId,
                    replacementTargetKind: "attackRoll",
                    spatialFacts: aim?.(replacementId).spatialFacts ?? [],
                  },
                },
              };
            },
            attackRoll: (hole) =>
              attackRollFill(hole, {
                total: 19,
                naturalD20: 15,
                ...(hole.heroicInspirationRerolls === undefined
                  ? {}
                  : { d20TestRerolls: [declineReroll] }),
              }),
            rolledDice: (hole) => damageRollFill(hole, 1),
          }),
          Match.orElse((hole) => {
            throw new Error(`Unexpected question: ${hole.kind}`);
          }),
        ),
      decide: nobodyReacts,
    });
    const { origin } = requireCombatant(finished.state, sorcererId);
    return {
      outcome: finished.outcome,
      windows: finished.windows,
      saves,
      hurt: hurtBetween(state, finished.state),
      heroicInspiration:
        origin.kind === "character" ? origin.heroicInspiration : undefined,
    };
  }

  const asks = [
    undefined,
    [
      expect.objectContaining({
        effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
      }),
    ],
  ];

  test("goes through on the reroll of its caster's save, which is spent once", () => {
    expect(
      cast({
        kind: "reroll",
        effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
        replacement: { succeeded: true, d20TestRoll: single(18) },
      }),
    ).toEqual({
      outcome: "settled",
      windows: [wizardId],
      saves: asks,
      hurt: [wizardId],
      heroicInspiration: NO_HEROIC_INSPIRATION,
    });
  });

  test("reaches a spell without an attack roll too", () => {
    const missile = spellAct({
      session: sorcererTurn,
      spellId: "magic_missile",
    });
    const asked: boolean[] = [];
    const finished = castThroughReactions({
      session: sorcererTurn,
      subject: missile.subject,
      reopen: reopenedCast,
      answer: (question) =>
        Match.value(question).pipe(
          Match.discriminators("kind")({
            spellTargetAllocation: (hole): BattleFill =>
              spellTargetAllocationFill(
                hole,
                [{ targetId: wizardId, count: 3 }],
                sorcererId,
              ),
            targetingSaveInterdictionOutcome: (hole): BattleFill => {
              const offered = hole.heroicInspirationRerolls !== undefined;
              asked.push(offered);
              return {
                kind: "targetingSaveInterdictionOutcome",
                holeId: hole.holeId,
                value: {
                  ...failed,
                  ...(offered
                    ? {
                        d20TestRerolls: [
                          {
                            kind: "reroll",
                            effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
                            replacement: {
                              succeeded: true,
                              d20TestRoll: single(18),
                            },
                          },
                        ] as const,
                      }
                    : {}),
                },
              };
            },
            rolledDice: (hole): BattleFill =>
              damageRollFillWithGroups(hole, [[1, 1, 1]]),
          }),
          Match.orElse((hole) => {
            throw new Error(`Unexpected question: ${hole.kind}`);
          }),
        ),
      decide: nobodyReacts,
    });
    expect(finished.outcome).toBe("settled");
    expect(asked).toEqual([false, true]);
    expect(hurtBetween(state, finished.state)).toEqual([wizardId]);
  });

  test("moves to the new target when its caster keeps the failure", () => {
    expect(cast(declineReroll)).toEqual({
      outcome: "settled",
      windows: [],
      saves: asks,
      hurt: [replacementId],
      heroicInspiration: HEROIC_INSPIRATION_AVAILABLE,
    });
  });
});
