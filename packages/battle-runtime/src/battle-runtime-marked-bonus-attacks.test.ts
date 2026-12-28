import { unitId } from "@dnd/shared/game-facts";
import { classLevel, movementFeet } from "@dnd/shared/types";
import { Result } from "effect";
import { expect, test } from "vitest";
import { battleObjectId } from "./identity.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { damageSourceFactsAsAsked } from "./damage-source-facts.test-support.ts";
import {
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import { syntheticMarkedDamageFeature } from "./marked-secondary-damage.test-support.ts";
import { withEnclosingBarrier } from "./resilient-sphere.test-support.ts";
import {
  type BattleFill,
  concentrationSavingThrowFill,
  resolveBattleInterrupt,
  reactionModifierChoice,
  reactionModifierReductionRollFill,
  spellSlotInvocationRef,
  requireCharacterSpellProcedureRefForTest,
  type BattleState,
  attackDamageDispositionFill,
  attackRollFill,
  battleId,
  characterBattleFeatureInitForTest,
  characterSeed,
  combatantId,
  cuttingWordsDamageOnlyUnit,
  cuttingWordsResource,
  damageRollFillWithGroups,
  discoverBattleActs,
  endTurn,
  fighterAttackSubject,
  fighterId,
  findHole,
  interruptDecisionFill,
  requireCharacterUnitProcedureRefForTest,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  spellRecord,
  startBattleSessionRight,
  supportedBattleUnitRef,
  targetFill,
  testDaggerAttack,
  testShortswordAttack,
  testUnarmedStrikeDieAttack,
  unitFeatureDecisionFill,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";

const originalId = combatantId("marked-bonus-primary");
const secondId = combatantId("marked-bonus-secondary");

type Scenario =
  | "direct"
  | "declinedMitigation"
  | "fullyMitigated"
  | "ordered"
  | "lethalSecondary";
type Pending = Extract<
  BattleRuntimeTransactionResult,
  { readonly tag: "needsHoles" }
>;

function restoredPaidAttack(
  pending: Pending,
  phase:
    | "damageRoll"
    | "choice"
    | "primaryReaction"
    | "secondaryLifecycle"
    | "secondaryReaction",
) {
  const saved = retainBattleRuntimeContinuation(
    pending.resolution.session,
    pending.transaction,
  );
  if (Result.isFailure(saved)) throw new Error(saved.failure);
  const refunded = structuredClone(saved.success);
  const state = refunded.sessions[refunded.currentSession]?.state;
  if (state === undefined || state.currentTurnResources.currentHasBonusAction)
    throw new Error("Expected the pending session's paid Bonus Action.");
  Object.assign(state.currentTurnResources, { currentHasBonusAction: true });
  const rejection = restoreBattleRuntimeContinuation(refunded);
  expect(Result.isFailure(rejection) && rejection.failure).toBe(
    "Saved damage checkpoint requires the owning paid extra attack.",
  );
  if (phase !== "choice") {
    const substituted = structuredClone(saved.success);
    const frame =
      substituted.sessions[substituted.currentSession]?.state.interruptStack.at(
        -1,
      );
    const continuation =
      phase === "secondaryLifecycle" &&
      frame?.kind === "markedSecondaryAfterPrimary"
        ? frame.continuation
        : frame?.kind === "interruptCheckpoint"
          ? frame.frame.continuation
          : undefined;
    const host =
      continuation?.kind === "afterDamageSequence" ||
      continuation?.kind === "afterDamageSequenceWithPrimaryAttackFollowUp"
        ? continuation.subject
        : continuation?.kind === "attackDamage"
          ? continuation.participant
          : undefined;
    if (host?.tag !== "bonusAction")
      throw new Error("Expected the paid Bonus Action's retained host.");
    Object.assign(host, {
      action:
        host.action === "offHandAttack"
          ? "martialArtsUnarmedStrike"
          : "offHandAttack",
    });
    const rejected = restoreBattleRuntimeContinuation(substituted);
    expect(Result.isFailure(rejected) && rejected.failure).toBe(
      "Saved damage checkpoint requires the owning paid extra attack.",
    );
    if (phase === "damageRoll" || phase === "secondaryReaction") {
      const foreignLayer = structuredClone(saved.success);
      if (foreignLayer.pending === null)
        throw new Error("Expected an owned pending transaction.");
      Object.assign(foreignLayer.pending, {
        subject: {
          tag: "runtimeCommand",
          command: "endTurn",
          actorId: fighterId,
        },
      });
      const mismatched = restoreBattleRuntimeContinuation(foreignLayer);
      expect(Result.isFailure(mismatched) && mismatched.failure).toBe(
        "Saved paid extra attack checkpoint differs from its owning attack transaction.",
      );
    }
  }
  if (phase === "choice") {
    const accepted = saved.success;
    const replay = accepted.pendingReplay;
    if (replay === null) throw new Error("Expected an owned attack replay.");
    for (const [continuation, message] of [
      [
        Object.assign({ ...accepted }, { pendingReplay: null }),
        "Saved pending Battle transaction has no owning inputs.",
      ],
      [
        {
          ...accepted,
          pendingReplay: { ...replay, rootSession: accepted.sessions.length },
        },
        "Saved pending Battle transaction predecessor is absent.",
      ],
      [
        {
          ...accepted,
          pendingReplay: { ...replay, rootSession: accepted.currentSession },
        },
        "Saved pending Battle transaction did not start at a settled point.",
      ],
      [
        { ...accepted, currentSession: replay.rootSession },
        "The saved pending transaction belongs to a different session.",
      ],
      [
        Object.assign({ ...accepted }, { pending: null }),
        "Saved Battle has orphaned transaction inputs.",
      ],
      [
        { ...accepted, pending: null, pendingReplay: null },
        expect.stringContaining("requires its pending transaction"),
      ],
      [
        {
          ...accepted,
          pendingReplay: {
            ...replay,
            operations: [
              {
                kind: "ordinarySubject",
                subject: {
                  tag: "runtimeCommand",
                  command: "endTurn",
                  actorId: fighterId,
                },
                fills: [],
              },
            ],
          },
        },
        "Saved pending Battle transaction does not replay to an input frontier.",
      ],
    ] as const) {
      expect(restoreBattleRuntimeContinuation(continuation)).toMatchObject({
        _tag: "Failure",
        failure: message,
      });
    }
  }
  const restored = restoreBattleRuntimeContinuation(
    structuredClone(saved.success),
  );
  if (Result.isFailure(restored)) throw new Error(restored.failure);
  if (restored.success.transaction === null)
    throw new Error("Expected the restored attack transaction.");
  return restored.success;
}

function markedBonusBattle(
  host: "offHandAttack" | "martialArtsUnarmedStrike",
  scenario: Scenario,
) {
  const martialArts = unitLibrary.requireUnit("monk_martial_arts");
  const bard = cuttingWordsDamageOnlyUnit();
  const feature = syntheticMarkedDamageFeature();
  const blessing = unitLibrary.requireUnit("warlock_dark_ones_blessing");
  const endurance = unitLibrary.requireUnit("orc_relentless_endurance");
  const hasMartialArts =
    host === "martialArtsUnarmedStrike" || scenario === "declinedMitigation";
  const defenderCasting = (concentrating: boolean) =>
    scenario === "ordered"
      ? {
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [
              spellRecord("hellish_rebuke"),
              ...(concentrating ? [spellRecord("hunters_mark")] : []),
            ],
            spellSlots: [
              { spellLevel: 1, count: 1 },
              { spellLevel: 2, count: 1 },
            ],
          }),
        }
      : {};
  return startBattleSessionRight({
    battleId: battleId("marked-bonus-attacks"),
    combatants: [
      characterSeed({
        initiative: 20,
        classLevels: [
          { className: "ranger", level: 11 },
          ...(scenario === "lethalSecondary"
            ? [{ className: "warlock" as const, level: 3 as const }]
            : []),
          ...(hasMartialArts
            ? [{ className: "monk" as const, level: 1 as const }]
            : []),
        ],
        spellcasting: {
          ...wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("hunters_mark")],
          }),
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "ranger",
            abilityModifier: 3,
          },
        },
        ...(host === "offHandAttack"
          ? {
              attack: testShortswordAttack(),
              offHandAttack: testDaggerAttack(),
              selectedLoadout: {
                weapon: {
                  itemId: battleObjectId("main:weapon_shortsword"),
                  unitId: unitId("weapon_shortsword"),
                  grip: "one_handed" as const,
                },
                offHandWeapon: {
                  itemId: battleObjectId("off:weapon_dagger"),
                  unitId: unitId("weapon_dagger"),
                },
              },
            }
          : { attack: null, selectedLoadout: {} }),
        ...(hasMartialArts
          ? {
              unarmedStrike: testUnarmedStrikeDieAttack(),
              unitFeatures: [
                characterBattleFeatureInitForTest(martialArts, [
                  { className: "monk", level: classLevel(1) },
                ]),
              ],
              characterUnitRefs: [feature, supportedBattleUnitRef(martialArts)],
            }
          : scenario === "lethalSecondary"
            ? {
                characterUnitRefs: [feature, supportedBattleUnitRef(blessing)],
                unitFeatures: [
                  characterBattleFeatureInitForTest(blessing, [
                    { className: "warlock", level: classLevel(3) },
                  ]),
                ],
              }
            : { characterUnitRefs: [feature] }),
      }),
      characterSeed({
        ...defenderCasting(false),
        combatantId: originalId,
        initiative: 12,
        currentHp: 32,
        maxHp: 32,
        attack: null,
      }),
      characterSeed({
        ...defenderCasting(true),
        combatantId: secondId,
        initiative: 5,
        currentHp: scenario === "lethalSecondary" ? 3 : 32,
        ...(scenario === "lethalSecondary"
          ? {
              resources: [{ unit: endurance }],
              characterUnitRefs: [supportedBattleUnitRef(endurance)],
            }
          : {}),
        maxHp: 32,
        attack: null,
        ...(scenario === "declinedMitigation" || scenario === "fullyMitigated"
          ? {
              classLevels: [{ className: "bard" as const, level: 3 as const }],
              resources: [cuttingWordsResource({ unit: bard })],
              characterUnitRefs: [
                {
                  unit: bard,
                  supportProfiles: ["reactionRollOrDamageReduction" as const],
                },
              ],
            }
          : {}),
      }),
    ],
  });
}

function qualifyLightAttack(state: BattleState) {
  const subject = fighterAttackSubject(state, "Shortsword");
  const apply = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state, subject, fills });
  const target = targetFill(requireHole(apply([]), "targetChoice"), originalId);
  const miss = attackRollFill(requireHole(apply([target]), "attackRoll"), {
    total: 1,
    naturalD20: 1,
  });
  return requireResolved(apply([target, miss])).state;
}

test.each([
  { host: "offHandAttack", scenario: "direct" },
  { host: "offHandAttack", scenario: "declinedMitigation" },
  { host: "offHandAttack", scenario: "fullyMitigated" },
  { host: "offHandAttack", scenario: "ordered" },
  { host: "offHandAttack", scenario: "lethalSecondary" },
  { host: "martialArtsUnarmedStrike", scenario: "declinedMitigation" },
  { host: "martialArtsUnarmedStrike", scenario: "direct" },
  { host: "martialArtsUnarmedStrike", scenario: "ordered" },
] as const)(
  "$host spends its Bonus Action once with $scenario damage settlement",
  ({ host, scenario }) => {
    const session = markedBonusBattle(host, scenario);
    const cast = discoverBattleActs(session).find(
      (act) => act.subject.tag === "bonusActionSpell",
    );
    if (cast === undefined) throw new Error("Expected the Ranger's mark.");
    const marked = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: cast.subject,
        fills: [
          targetFill(findHole(cast.initialHoles, "targetChoice"), originalId),
        ],
      }),
    ).state;
    const primaryTurn = requireResolved(
      endTurn({ state: marked, actorId: fighterId }),
    ).state;
    const secondTurn = requireResolved(
      endTurn({ state: primaryTurn, actorId: originalId }),
    ).state;
    function castSecondMark() {
      const markCast = requireCharacterSpellProcedureRefForTest(
        session,
        secondId,
        spellSlotInvocationRef("hunters_mark", 1, "markedDamageRider"),
      );
      const cast = discoverBattleActs(
        battleRuntimeSessionForTest({
          state: secondTurn,
          context: session.context,
        }),
      ).find(
        (act) =>
          act.subject.tag === "bonusActionSpell" &&
          act.subject.procedureRef === markCast &&
          act.subject.actorId === secondId,
      );
      if (cast === undefined)
        throw new Error(
          "Expected the secondary defender's Concentration spell.",
        );
      return requireResolved(
        resolveBattleSubject({
          state: secondTurn,
          subject: cast.subject,
          fills: [
            targetFill(findHole(cast.initialHoles, "targetChoice"), originalId),
          ],
        }),
      ).state;
    }
    const next = requireResolved(
      endTurn({
        state: scenario === "ordered" ? castSecondMark() : secondTurn,
        actorId: secondId,
      }),
    ).state;
    const state = host === "offHandAttack" ? qualifyLightAttack(next) : next;
    const available = discoverBattleActs(
      battleRuntimeSessionForTest({ state, context: session.context }),
    );
    const act = available.find(
      (act) => act.subject.tag === "bonusAction" && act.subject.action === host,
    );
    if (act === undefined)
      throw new Error("Expected the publicly available bonus attack.");
    const subject = act.subject;
    const apply = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state, subject, fills });
    // By hand: the secondary question doesn't ask, and the first one's answer doesn't reach it.
    const secondReactionFact = () => ({
      kind: "damageSourceWithinReactionRange" as const,
      reactorId: secondId,
      damageSourceId: fighterId,
      sourceProcedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        secondId,
        spellSlotInvocationRef("hellish_rebuke", 2, "saveGatedDamage"),
      ),
      rangeFeet: movementFeet(60),
      reactorCanSeeSource: true,
    });
    const primaryQuestion = findHole(act.initialHoles, "targetChoice");
    const primaryTarget = targetFill(primaryQuestion, originalId);
    const target =
      scenario === "ordered"
        ? {
            ...primaryTarget,
            spatialFacts: [
              ...(primaryTarget.spatialFacts ?? []),
              ...damageSourceFactsAsAsked(primaryQuestion, {
                nearSourceId: fighterId,
                reactorIds: [originalId, secondId],
                reactorSeesSource: true,
              }),
            ],
          }
        : primaryTarget;
    const hit = attackRollFill(requireHole(apply([target]), "attackRoll"), {
      total: 20,
      naturalD20: 15,
    });
    const damage = damageRollFillWithGroups(
      requireHole(apply([target, hit]), "rolledDice"),
      [[2], [2]],
    );
    const primary = [target, hit, damage];
    const first = apply(primary);
    if (scenario === "fullyMitigated") {
      if (
        first.tag !== "needsHoles" ||
        first.frontier.kind !== "interruptDecision" ||
        first.frontier.trigger !== "attackDamage"
      )
        throw new Error("Expected the damaging hit to offer Cutting Words.");
      const choice = reactionModifierChoice(
        first.frontier.choices,
        cuttingWordsDamageOnlyUnit().id,
        "damageRollReduction",
      );
      const reduced = requireResolved(
        resolveBattleInterrupt({
          state: first.state,
          fill: interruptDecisionFill(first.frontier.decisionHole, {
            kind: "resolve",
            responderId: secondId,
            choice: {
              kind: "reactionRollOrDamageReduction",
              procedureRef: choice.modifier.procedureRef,
              modifierKind: "damageRollReduction",
              fills: [reactionModifierReductionRollFill(choice, 6)],
            },
          }),
        }),
      );
      expect(reduced.state.combatants.get(originalId)?.hp).toBe(32);
      expect(reduced.state.combatants.get(secondId)?.reactionAvailable).toBe(
        false,
      );
      expect(reduced.snapshot.turn.bonusActionQuotaAvailable).toBe(false);
      expect(
        reduced.state.currentTurnResources.markedDamageSecondaryTargetUses,
      ).toBeUndefined();
      return;
    }
    function paid() {
      if (
        first.tag !== "needsHoles" ||
        first.frontier.kind !== "interruptDecision" ||
        first.frontier.trigger !== "attackDamage"
      )
        throw new Error(
          "Expected the post-roll damage interrupt to commit the Bonus Action.",
        );
      expect(first.snapshot.turn.bonusActionQuotaAvailable).toBe(false);
      const opening = settleBattleRuntimeTransaction({
        session: battleRuntimeSessionForTest({
          state,
          context: session.context,
        }),
        transaction: null,
        operation: { kind: "ordinarySubject", subject, fills: primary },
      });
      if (
        opening.tag !== "needsHoles" ||
        opening.resolution.envelope.frontier.kind !== "interruptDecision"
      )
        throw new Error(
          "Expected a transaction owned by the damage interrupt.",
        );
      if (subject.tag === "bonusAction" && subject.action === "offHandAttack") {
        const alternate = available.find(
          (candidate) =>
            candidate.subject.tag === "bonusAction" &&
            candidate.subject.actorId === subject.actorId &&
            candidate.subject.action === "martialArtsUnarmedStrike",
        )?.subject;
        if (
          alternate?.tag !== "bonusAction" ||
          alternate.action !== "martialArtsUnarmedStrike"
        )
          throw new Error(
            "Expected the same actor's admitted Martial Arts Bonus Unarmed Strike.",
          );
        expect(alternate.procedureRef).not.toBe(subject.procedureRef);
        const archived = retainBattleRuntimeContinuation(
          opening.resolution.session,
          opening.transaction,
        );
        if (Result.isFailure(archived)) throw new Error(archived.failure);
        const substituted = structuredClone(archived.success);
        const checkpoint =
          substituted.sessions[
            substituted.currentSession
          ]?.state.interruptStack.at(-1);
        if (
          checkpoint?.kind !== "interruptCheckpoint" ||
          checkpoint.frame.trigger !== "attackDamage"
        )
          throw new Error("Expected the paid damage-roll checkpoint.");
        Object.assign(checkpoint.frame.continuation, {
          participant: alternate,
        });
        expect(substituted.pending?.subject).toEqual(subject);
        const rejected = restoreBattleRuntimeContinuation(substituted);
        expect(Result.isFailure(rejected) && rejected.failure).toBe(
          "Saved paid extra attack checkpoint differs from its owning attack transaction.",
        );
      }
      const offered = settleBattleRuntimeTransaction({
        ...restoredPaidAttack(opening, "damageRoll"),
        operation: {
          kind: "interruptDecision",
          fill: interruptDecisionFill(
            opening.resolution.envelope.frontier.decisionHole,
            {
              kind: "decline",
              responderId: secondId,
            },
          ),
        },
      });
      if (
        offered.tag !== "needsHoles" ||
        offered.resolution.envelope.frontier.kind !== "holes"
      )
        throw new Error(
          "Expected the marked damage decision after the Reaction decline.",
        );
      const use = unitFeatureDecisionFill(
        findHole(
          offered.resolution.envelope.frontier.holes,
          "unitFeatureDecision",
        ),
        "use",
      );
      const choice = settleBattleRuntimeTransaction({
        session: offered.resolution.session,
        transaction: offered.transaction,
        operation: { kind: "ordinarySubject", subject, fills: [use] },
      });
      if (
        choice.tag !== "needsHoles" ||
        choice.resolution.envelope.frontier.kind !== "holes"
      )
        throw new Error(
          `Expected the paid bonus attack's secondary target choice, got ${choice.tag}${
            choice.tag === "invalid" ? `: ${choice.resolution.message}` : ""
          }.`,
        );
      const retained = restoredPaidAttack(choice, "choice");
      const restoredState = retained.session.state;
      expect(restoredState.combatants.get(originalId)?.hp).toBe(32);
      expect(restoredState.combatants.get(secondId)?.hp).toBe(32);
      return {
        choice: findHole(
          choice.resolution.envelope.frontier.holes,
          "targetChoice",
        ),
        apply: (fills: readonly BattleFill[]) =>
          resolveBattleSubject({ state: restoredState, subject, fills }),
        prefix: undefined,
        checkSettlement: (
          fills: readonly BattleFill[],
          expected: BattleState,
        ) => {
          const committed = settleBattleRuntimeTransaction({
            ...retained,
            operation: { kind: "ordinarySubject", subject, fills },
          });
          if (committed.tag !== "settled")
            throw new Error(
              "Expected the restored transaction to settle the paid attack.",
            );
          expect(committed.session.state).toEqual(expected);
        },
      };
    }
    function direct() {
      const decision = requireHole(first, "unitFeatureDecision");
      expect(first.snapshot.turn.bonusActionQuotaAvailable).toBe(true);
      const use = [...primary, unitFeatureDecisionFill(decision, "use")];
      return {
        choice: requireHole(apply(use), "targetChoice"),
        apply: (fills: readonly BattleFill[]) => apply([...use, ...fills]),
        checkSettlement: undefined,
        prefix: use,
      };
    }
    const current = scenario === "declinedMitigation" ? paid() : direct();
    const featureRef = requireCharacterUnitProcedureRefForTest(
      session,
      fighterId,
      "synthetic_mark_echo",
    );
    const sight = {
      kind: "visibleSecondaryDamageTarget",
      observerId: fighterId,
      originalTargetId: originalId,
      targetId: secondId,
      sourceProcedureRef: featureRef,
      distanceFromOriginalTargetFeet: movementFeet(30),
    } as const;
    const secondary = targetFill(current.choice, secondId, [
      sight,
      ...(scenario === "ordered" ? [secondReactionFact()] : []),
    ]);
    if (scenario === "direct") {
      // Nothing passes the barrier of Resilient Sphere (ASSUMPTIONS A175).
      const { choices: reachedPastBarrier } = requireHole(
        resolveBattleSubject({
          state: withEnclosingBarrier(state, secondId),
          subject,
          fills: current.prefix ?? [],
        }),
        "targetChoice",
      );
      expect(current.choice.choices).toEqual([...reachedPastBarrier, secondId]);
      expect(
        current.apply([targetFill(current.choice, originalId)]),
      ).toMatchObject({
        tag: "invalid",
        message: expect.stringContaining("different visible creature"),
      });
      for (const facts of [
        [],
        [sight, sight],
        [{ ...sight, observerId: originalId }],
        [{ ...sight, originalTargetId: secondId }],
        [{ ...sight, targetId: originalId }],
        [{ ...sight, distanceFromOriginalTargetFeet: movementFeet(31) }],
      ]) {
        expect(
          current.apply([targetFill(current.choice, secondId, facts)]),
        ).toMatchObject({
          tag: "invalid",
          message: expect.stringContaining("Hunter’s sight"),
        });
      }
    }
    const die = requireHole(current.apply([secondary]), "rolledDice");
    if (scenario === "direct") {
      expect(
        current.apply([
          secondary,
          {
            ...damageRollFillWithGroups(die, [[4]]),
            holeId: current.choice.holeId,
          },
        ]),
      ).toMatchObject({
        tag: "invalid",
        message: expect.stringContaining("Roll only the mark’s extra damage"),
      });
    }
    expect(
      current.apply([secondary, damageRollFillWithGroups(die, [[4, 4]])]).tag,
    ).toBe("invalid");
    const completed = [secondary, damageRollFillWithGroups(die, [[4]])];
    if (scenario === "lethalSecondary") {
      const disposition = requireHole(
        current.apply(completed),
        "attackDamageDisposition",
      );
      expect(disposition.targetId).toBe(secondId);
      const ordinary = attackDamageDispositionFill(disposition, {
        kind: "ordinaryDamage",
      });
      const relationship = requireHole(
        current.apply([...completed, ordinary]),
        "damageRelationshipDecisions",
      );
      expect(relationship.questions).toEqual([
        expect.objectContaining({
          kind: "enemyZeroHitPointTemporaryHitPoints",
          beneficiaryId: fighterId,
          targetId: secondId,
        }),
      ]);
      const answer = {
        kind: "damageRelationshipDecisions",
        holeId: relationship.holeId,
        answers: [
          { questionId: relationship.questions[0].questionId, answer: true },
        ],
      } satisfies BattleFill;
      expect(current.apply([...completed, answer])).toMatchObject({
        tag: "invalid",
        message:
          "The answer does not settle the offered secondary damage lifecycle.",
      });
      const settled = requireResolved(
        current.apply([...completed, ordinary, answer]),
      );
      expect(settled.state.combatants.get(originalId)?.hp).toBe(28);
      expect(settled.state.combatants.get(secondId)?.hp).toBe(0);
      expect(settled.state.combatants.get(fighterId)?.tempHp).toBeGreaterThan(
        0,
      );
      expect(settled.snapshot.turn.bonusActionQuotaAvailable).toBe(false);
      expect(
        settled.state.currentTurnResources.markedDamageSecondaryTargetUses,
      ).toEqual([featureRef]);
      return;
    }
    if (scenario === "ordered") {
      if (current.prefix === undefined)
        throw new Error("Expected an unpaid direct attack.");
      const primaryReaction = settleBattleRuntimeTransaction({
        session: battleRuntimeSessionForTest({
          state,
          context: session.context,
        }),
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject,
          fills: [...current.prefix, ...completed],
        },
      });
      if (
        primaryReaction.tag !== "needsHoles" ||
        primaryReaction.resolution.envelope.frontier.kind !==
          "interruptDecision"
      )
        throw new Error("Expected the primary defender's damage Reaction.");
      const primaryHole =
        primaryReaction.resolution.envelope.frontier.decisionHole;
      expect(primaryHole.trigger).toBe("afterDamage");
      expect(primaryHole.eligibleResponders).toEqual([originalId]);
      const afterPrimary = primaryReaction.resolution.session.state;
      expect(afterPrimary.currentTurnResources.currentHasBonusAction).toBe(
        false,
      );
      expect(afterPrimary.combatants.get(originalId)?.hp).toBe(
        host === "offHandAttack" ? 28 : 25,
      );
      expect(afterPrimary.combatants.get(secondId)?.hp).toBe(32);
      expect(
        afterPrimary.currentTurnResources.markedDamageSecondaryTargetUses,
      ).toBeUndefined();
      const lifecycle = settleBattleRuntimeTransaction({
        ...restoredPaidAttack(primaryReaction, "primaryReaction"),
        operation: {
          kind: "interruptDecision",
          fill: interruptDecisionFill(primaryHole, {
            kind: "decline",
            responderId: originalId,
          }),
        },
      });
      if (
        lifecycle.tag !== "needsHoles" ||
        lifecycle.resolution.envelope.frontier.kind !== "holes"
      )
        throw new Error(
          "Expected the secondary defender's Concentration save.",
        );
      const secondaryDefender =
        lifecycle.resolution.session.state.combatants.get(secondId);
      expect(secondaryDefender?.hp).toBe(32);
      expect(secondaryDefender?.concentration).toMatchObject({
        effectKind: "spellEffect",
        sourceProcedureRef: requireCharacterSpellProcedureRefForTest(
          session,
          secondId,
          spellSlotInvocationRef("hunters_mark", 1, "markedDamageRider"),
        ),
      });
      const save = findHole(
        lifecycle.resolution.envelope.frontier.holes,
        "concentrationSavingThrow",
      );
      const afterSave = settleBattleRuntimeTransaction({
        ...restoredPaidAttack(lifecycle, "secondaryLifecycle"),
        operation: {
          kind: "ordinarySubject",
          subject,
          fills: [concentrationSavingThrowFill(save, true)],
        },
      });
      if (
        afterSave.tag !== "needsHoles" ||
        afterSave.resolution.envelope.frontier.kind !== "interruptDecision"
      )
        throw new Error("Expected the secondary defender's damage Reaction.");
      const secondaryHole = afterSave.resolution.envelope.frontier.decisionHole;
      expect(secondaryHole.trigger).toBe("afterDamage");
      expect(secondaryHole.eligibleResponders).toEqual([secondId]);
      expect(
        afterSave.resolution.session.state.combatants.get(secondId)?.hp,
      ).toBe(28);
      expect(
        afterSave.resolution.session.state.currentTurnResources
          .markedDamageSecondaryTargetUses,
      ).toEqual([featureRef]);
      const end = settleBattleRuntimeTransaction({
        ...restoredPaidAttack(afterSave, "secondaryReaction"),
        operation: {
          kind: "interruptDecision",
          fill: interruptDecisionFill(secondaryHole, {
            kind: "decline",
            responderId: secondId,
          }),
        },
      });
      if (end.tag !== "settled")
        throw new Error("Expected the original Bonus Action to complete.");
      expect(end.session.state.currentTurnResources.currentHasBonusAction).toBe(
        false,
      );
      return;
    }
    const settled = requireResolved(current.apply(completed));
    current.checkSettlement?.(completed, settled.state);
    expect(settled.snapshot.turn.bonusActionQuotaAvailable).toBe(false);
    expect(settled.state.combatants.get(originalId)?.hp).toBe(
      host === "offHandAttack" ? 28 : 25,
    );
    expect(settled.state.combatants.get(secondId)?.hp).toBe(28);
    expect(
      settled.state.currentTurnResources.markedDamageSecondaryTargetUses,
    ).toEqual([featureRef]);
  },
);
