// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.MARKED_SECONDARY_DAMAGE
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt unit-feature.marked-secondary-damage
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { damageAmount, Hp } from "@dnd/shared/types";
import {
  allyBesideTargetFactForTest,
  cantripSpellInvocationRef,
  resolveReadySpellForTest,
  interruptDecisionFill,
  requireCharacterSpellProcedureRefForTest,
  resolveBattleInterrupt,
  spellSlotInvocationRef,
  savingThrowOutcomeFill,
  concentrationSavingThrowFill,
  characterAttackSubjectForTest,
  attackTargetFill,
  attackRollFill,
  damageRollFillWithGroups,
  endTurn,
  targetFill,
  unitFeatureDecisionFill,
  requireResolved,
} from "./battle-runtime.test-support.ts";
import {
  requireCharacterUnitProcedureRefForTest,
  withAttackDamageUseDecisions,
} from "./battle-runtime.test-support.ts";
import { describe, expect, test } from "vitest";
import { Result } from "effect";
import type {
  BattleFill,
  BattleHole,
  BattleResolutionResult,
  BattleState,
  CombatantId,
} from "./index.ts";
import {
  battlePendingTransactionEnvelopeForSession,
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import {
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  discoverBattleActs,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";
import { MBT_TEST_TIMEOUT_MS } from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { replayMarkedSecondaryDamage } from "./marked-secondary-damage-parity.test-support.ts";
import { spellTargetFill } from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  breathWeaponBattle,
  secondTargetId,
  reactionFacts,
  markedSecondaryTargetFill,
  rolledDiceFill,
  earlyReadiedCasterId,
  lateReadiedCasterId,
  earlyReadiedVictimId,
  lateReadiedVictimId,
} from "./dragonborn-breath-weapon.test-support.ts";

describe("Marked secondary damage replays", () => {
  test.each([
    {
      strike: "Longsword",
      concentrating: false,
      primaryHp: 12,
      scenario: "direct",
    },
    {
      strike: "Longsword",
      concentrating: true,
      primaryHp: 12,
      scenario: "primary Concentration",
    },
    {
      strike: "Unarmed Strike",
      concentrating: false,
      primaryHp: 15,
      scenario: "direct",
    },
    {
      strike: "Longsword",
      concentrating: false,
      primaryHp: 12,
      reactions: true,
      scenario: "ordered marked damage Reaction parity",
    },
    {
      strike: "Shortsword",
      concentrating: false,
      primaryHp: 4,
      reactions: true,
      cunning: true,
      scenario: "Cunning Strike with ordered Reactions",
    },
  ])(
    "a critical $strike grants one ordinary secondary damage die, with primary Concentration checkpoint $concentrating ($scenario)",
    async ({ strike, concentrating, primaryHp, reactions, cunning }) => {
      const session = breathWeaponBattle({
        markedSecondaryDamage: true,
        concentratingTarget: concentrating,
        ...(reactions ? { damageReactions: true } : {}),
        ...(cunning ? { cunning: true } : {}),
      });
      const cast = discoverBattleActs(session).find(
        (act) => act.subject.tag === "bonusActionSpell",
      );
      if (cast === undefined)
        throw new Error("Expected the admitted mark cast.");
      const marked = requireResolved(
        resolveBattleSubject({
          state: session.state,
          subject: cast.subject,
          fills: [
            targetFill(
              requireHole(cast.initialHoles, "targetChoice"),
              spellTargetId,
            ),
          ],
        }),
      ).state;
      function withConcentratingTarget() {
        const targetTurn = requireResolved(
          endTurn({ state: marked, actorId: spellCasterId }),
        ).state;
        const targetMark = discoverBattleActs(
          battleRuntimeSessionForTest({
            state: targetTurn,
            context: session.context,
          }),
        ).find(
          (act) =>
            act.subject.tag === "bonusActionSpell" &&
            act.subject.actorId === spellTargetId,
        );
        if (targetMark === undefined)
          throw new Error("Expected the second caster's admitted mark.");
        const cast = requireResolved(
          resolveBattleSubject({
            state: targetTurn,
            subject: targetMark.subject,
            fills: [
              targetFill(
                requireHole(targetMark.initialHoles, "targetChoice"),
                secondTargetId,
              ),
            ],
          }),
        ).state;
        const thirdTurn = requireResolved(
          endTurn({ state: cast, actorId: spellTargetId }),
        ).state;
        return requireResolved(
          endTurn({ state: thirdTurn, actorId: secondTargetId }),
        ).state;
      }
      function withConcentratingSecondary() {
        const primaryTurn = requireResolved(
          endTurn({ state: marked, actorId: spellCasterId }),
        ).state;
        const secondaryTurn = requireResolved(
          endTurn({ state: primaryTurn, actorId: spellTargetId }),
        ).state;
        const current = battleRuntimeSessionForTest({
          state: secondaryTurn,
          context: session.context,
        });
        const markRef = requireCharacterSpellProcedureRefForTest(
          current,
          secondTargetId,
          spellSlotInvocationRef("hunters_mark", 1, "markedDamageRider"),
        );
        const cast = discoverBattleActs(current).find(
          (act) =>
            act.subject.tag === "bonusActionSpell" &&
            act.subject.actorId === secondTargetId &&
            act.subject.procedureRef === markRef,
        );
        if (cast === undefined)
          throw new Error("Expected the secondary responder's admitted mark.");
        const castState = requireResolved(
          resolveBattleSubject({
            state: secondaryTurn,
            subject: cast.subject,
            fills: [
              targetFill(
                requireHole(cast.initialHoles, "targetChoice"),
                spellTargetId,
              ),
            ],
          }),
        ).state;
        return requireResolved(
          endTurn({ state: castState, actorId: secondTargetId }),
        ).state;
      }
      const state = concentrating
        ? withConcentratingTarget()
        : reactions
          ? withConcentratingSecondary()
          : marked;
      const subject = characterAttackSubjectForTest(
        state,
        spellCasterId,
        strike,
      );
      const apply = (fills: readonly BattleFill[]) =>
        resolveBattleSubject({ state, subject, fills });
      const primaryChoice = requireResultHole(apply([]), "targetChoice");
      const selectedPrimary = attackTargetFill(
        primaryChoice,
        spellCasterId,
        spellTargetId,
      );
      const target = {
        ...selectedPrimary,
        ...(reactions
          ? {
              spatialFacts: [
                ...(selectedPrimary.spatialFacts ?? []),
                ...reactionFacts(primaryChoice, spellTargetId),
                ...(cunning
                  ? [
                      allyBesideTargetFactForTest(
                        primaryChoice,
                        spellTargetId,
                        secondTargetId,
                      ),
                    ]
                  : []),
              ],
            }
          : {}),
      };
      const hit = attackRollFill(
        requireResultHole(apply([target]), "attackRoll"),
        { naturalD20: 20, total: 23 },
      );
      const decided = withAttackDamageUseDecisions(
        { state, subject, fills: [target, hit] },
        cunning
          ? [
              requireCharacterUnitProcedureRefForTest(
                session,
                spellCasterId,
                "rogue_sneak_attack",
              ),
            ]
          : [],
      );
      // The taken Sneak Attack's Cunning Strike question comes before the
      // damage roll: the rogue adds Trip.
      const throughCunningStrike: readonly BattleFill[] = cunning
        ? [
            ...decided.fills,
            {
              kind: "cunningStrikeOption",
              holeId: requireResultHole(decided.result, "cunningStrikeOption")
                .holeId,
              value: {
                kind: "use",
                option: {
                  procedureRef: requireCharacterUnitProcedureRefForTest(
                    session,
                    spellCasterId,
                    "rogue_cunning_strike",
                  ),
                  optionId: "trip",
                },
              },
            },
          ]
        : decided.fills;
      const primaryDice = requireResultHole(
        cunning ? apply(throughCunningStrike) : decided.result,
        "rolledDice",
      );
      const primary = [
        ...throughCunningStrike,
        damageRollFillWithGroups(
          primaryDice,
          cunning
            ? [
                [2, 2],
                [2, 2, 2, 2],
                [2, 2],
              ]
            : strike === "Longsword"
              ? [
                  [2, 2],
                  [2, 2],
                ]
              : [[2, 2]],
        ),
      ];
      const afterHit = apply(primary);
      function resumedFeature() {
        if (afterHit.tag !== "needsHoles")
          throw new Error(
            "Expected the primary damage Concentration checkpoint.",
          );
        const concentration = requireResultHole(
          afterHit,
          "concentrationSavingThrow",
        );
        const offered = resolveBattleSubject({
          state: afterHit.state,
          subject,
          fills: [concentrationSavingThrowFill(concentration, true)],
        });
        if (offered.tag !== "needsHoles")
          throw new Error(
            "Expected the accepted attack to pause on marked damage.",
          );
        const use = unitFeatureDecisionFill(
          requireResultHole(offered, "unitFeatureDecision"),
          "use",
        );
        const pendingTarget = resolveBattleSubject({
          state: offered.state,
          subject,
          fills: [use],
        });
        if (pendingTarget.tag !== "needsHoles")
          throw new Error("Expected the marked target selection.");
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
          opening.resolution.envelope.frontier.kind !== "holes"
        )
          throw new Error("Expected the owned primary Concentration frontier.");
        const answer = concentrationSavingThrowFill(
          requireHole(
            opening.resolution.envelope.frontier.holes,
            "concentrationSavingThrow",
          ),
          true,
        );
        const decisionOwner = settleBattleRuntimeTransaction({
          session: opening.resolution.session,
          transaction: opening.transaction,
          operation: { kind: "ordinarySubject", subject, fills: [answer] },
        });
        if (decisionOwner.tag !== "needsHoles")
          throw new Error("Expected the owned marked decision.");
        const targetOwner = settleBattleRuntimeTransaction({
          session: decisionOwner.resolution.session,
          transaction: decisionOwner.transaction,
          operation: { kind: "ordinarySubject", subject, fills: [use] },
        });
        if (targetOwner.tag !== "needsHoles")
          throw new Error("Expected the owned marked target.");
        const saved = retainBattleRuntimeContinuation(
          targetOwner.resolution.session,
          targetOwner.transaction,
        );
        if (Result.isFailure(saved)) throw new Error(saved.failure);
        const changed = structuredClone(saved.success);
        const frame =
          changed.sessions[changed.currentSession].state.interruptStack.at(-1);
        if (frame?.kind !== "attackDamageContinuationMarkedSecondary")
          throw new Error("Expected the retained marked damage frame.");
        Object.assign(frame, { acceptedFills: [{ ...use, value: "decline" }] });
        expect(
          Result.isFailure(restoreBattleRuntimeContinuation(changed)),
        ).toBe(true);
        const restored = restoreBattleRuntimeContinuation(
          structuredClone(saved.success),
        );
        if (Result.isFailure(restored)) throw new Error(restored.failure);
        expect(
          requireResultHole(
            resolveBattleSubject({
              state: restored.success.session.state,
              subject,
              fills: [],
            }),
            "targetChoice",
          ).holeId,
        ).toBe(requireResultHole(pendingTarget, "targetChoice").holeId);
        const spent = afterHit.state.currentTurnResources.actionResources;
        expect(offered.state.currentTurnResources.actionResources).toEqual(
          spent,
        );
        expect(pendingTarget.state.combatants.get(spellTargetId)?.hp).toBe(20);
        expect(
          resolveBattleSubject({
            state: restored.success.session.state,
            subject,
            fills: [{ ...use, value: "decline" }],
          }).tag,
        ).toBe("invalid");
        return (fills: readonly BattleFill[]) => {
          const first = fills[0];
          return first?.kind === "unitFeatureDecision" &&
            first.value === "use" &&
            fills.length > 1
            ? resolveBattleSubject({
                state: restored.success.session.state,
                subject,
                fills: fills.slice(1),
              })
            : resolveBattleSubject({ state: offered.state, subject, fills });
        };
      }
      const feature = concentrating
        ? resumedFeature()
        : (fills: readonly BattleFill[]) => apply([...primary, ...fills]);
      const decision = requireResultHole(feature([]), "unitFeatureDecision");
      function declineDamageReaction(
        outcome: BattleResolutionResult,
        responderId: CombatantId,
      ) {
        if (
          outcome.tag !== "needsHoles" ||
          outcome.frontier.kind !== "interruptDecision"
        )
          throw new Error("Expected an actual after-damage Reaction.");
        expect(outcome.frontier.decisionHole.eligibleResponders).toEqual([
          responderId,
        ]);
        return resolveBattleInterrupt({
          state: outcome.state,
          fill: interruptDecisionFill(
            requireResultHole(outcome, "interruptDecision"),
            {
              kind: "decline",
              responderId,
            },
          ),
        });
      }
      const declined = cunning ? undefined : declineMarkedDamage();
      function declineMarkedDamage() {
        const passive = feature([unitFeatureDecisionFill(decision, "decline")]);
        const state = requireResolved(
          reactions ? declineDamageReaction(passive, spellTargetId) : passive,
        ).state;
        expect(state.combatants.get(spellTargetId)?.hp).toBe(primaryHp);
        expect(state.combatants.get(secondTargetId)?.hp).toBe(20);
        return state;
      }
      if (declined !== undefined && !reactions && strike === "Longsword") {
        const surgeSubject = {
          tag: "unitFeature" as const,
          actorId: spellCasterId,
          procedureRef: requireCharacterUnitProcedureRefForTest(
            session,
            spellCasterId,
            "fighter_action_surge",
          ),
        };
        const surged = requireResolved(
          resolveBattleSubject({
            state: declined,
            subject: surgeSubject,
            fills: [],
          }),
        ).state;
        const repeat = (state: BattleState, fills: readonly BattleFill[]) =>
          resolveBattleSubject({ state, subject, fills });
        const repeatTarget = attackTargetFill(
          requireResultHole(repeat(surged, []), "targetChoice"),
          spellCasterId,
          spellTargetId,
        );
        const repeatHit = attackRollFill(
          requireResultHole(repeat(surged, [repeatTarget]), "attackRoll"),
          { naturalD20: 20, total: 23 },
        );
        const repeatRoll = damageRollFillWithGroups(
          requireResultHole(
            repeat(surged, [repeatTarget, repeatHit]),
            "rolledDice",
          ),
          [
            [2, 2],
            [2, 2],
          ],
        );
        const repeatPrefix = [repeatTarget, repeatHit, repeatRoll];
        const repeatAfterHit = repeat(surged, repeatPrefix);
        const afterSave =
          concentrating && repeatAfterHit.tag === "needsHoles"
            ? repeat(repeatAfterHit.state, [
                concentrationSavingThrowFill(
                  requireResultHole(repeatAfterHit, "concentrationSavingThrow"),
                  true,
                ),
              ])
            : repeatAfterHit;
        if (afterSave.tag !== "needsHoles") {
          throw new Error("Expected the repeated attack's feature decision.");
        }
        const current = requireResultHole(afterSave, "unitFeatureDecision");
        const answer = (fill?: BattleFill) =>
          concentrating
            ? repeat(afterSave.state, fill === undefined ? [] : [fill])
            : repeat(
                surged,
                fill === undefined ? repeatPrefix : [...repeatPrefix, fill],
              );
        expect(current.holeId).not.toBe(decision.holeId);
        expect(
          requireResultHole(answer(), "unitFeatureDecision").holeInstanceKey,
        ).toBe(current.holeInstanceKey);
        expect(
          answer(unitFeatureDecisionFill(decision, "decline")),
        ).toMatchObject({
          tag: "invalid",
          reason: "invalidFill",
        });
        expect(
          requireResolved(
            answer(unitFeatureDecisionFill(current, "decline")),
          ).state.combatants.get(spellTargetId)?.hp,
        ).toBe(4);
      }
      const use = [unitFeatureDecisionFill(decision, "use")];
      const choice = requireResultHole(feature(use), "targetChoice");
      const sourceProcedureRef = requireCharacterUnitProcedureRefForTest(
        session,
        spellCasterId,
        "synthetic_mark_echo",
      );
      const secondary = [
        ...use,
        markedSecondaryTargetFill(
          choice,
          30,
          reactions ? reactionFacts(choice, secondTargetId) : [],
        ),
      ];
      const dice = requireResultHole(feature(secondary), "rolledDice");
      expect(feature([...secondary, rolledDiceFill(dice, [6, 6])]).tag).toBe(
        "invalid",
      );
      const secondaryDamage = [...secondary, rolledDiceFill(dice, [6])];
      const result = reactions
        ? finishOrderedMarkedDamageReactions()
        : requireResolved(feature(secondaryDamage)).state;

      function finishOrderedMarkedDamageReactions() {
        const initial = settleBattleRuntimeTransaction({
          session: battleRuntimeSessionForTest({
            state,
            context: session.context,
          }),
          transaction: null,
          operation: {
            kind: "ordinarySubject",
            subject,
            fills: [...primary, ...secondaryDamage],
          },
        });
        const trip = cunning ? submitPrimaryTrip() : undefined;
        const first = trip === undefined ? initial : trip.result;
        function submitPrimaryTrip() {
          if (
            initial.tag !== "needsHoles" ||
            initial.resolution.envelope.frontier.kind !== "holes"
          )
            throw new Error("Expected the primary Trip save.");
          const answer = savingThrowOutcomeFill(
            requireHole(
              initial.resolution.envelope.frontier.holes,
              "savingThrowOutcome",
            ),
            [{ targetId: spellTargetId, succeeded: false, withoutRoll: true }],
          );
          return {
            answer,
            result: settleBattleRuntimeTransaction({
              session: initial.resolution.session,
              transaction: initial.transaction,
              operation: { kind: "ordinarySubject", subject, fills: [answer] },
            }),
          };
        }
        if (
          first.tag !== "needsHoles" ||
          first.resolution.envelope.frontier.kind !== "interruptDecision"
        )
          throw new Error("Expected the primary Reaction transaction.");
        const firstState = first.resolution.session.state;
        expect(firstState.combatants.get(spellTargetId)?.hp).toBe(primaryHp);
        expect(firstState.combatants.get(secondTargetId)?.hp).toBe(20);
        const decisionHole = first.resolution.envelope.frontier.decisionHole;
        expect(decisionHole.eligibleResponders).toEqual([spellTargetId]);
        const operation = {
          kind: "interruptDecision" as const,
          fill: interruptDecisionFill(decisionHole, {
            kind: "decline",
            responderId: spellTargetId,
          }),
        };
        const pending = retainBattleRuntimeContinuation(
          first.resolution.session,
          first.transaction,
        );
        if (Result.isFailure(pending)) throw new Error(pending.failure);
        const contradictory = structuredClone(pending.success);
        const checkpoint =
          contradictory.sessions[
            contradictory.currentSession
          ]?.state.interruptStack.at(-1);
        if (
          checkpoint?.kind !== "interruptCheckpoint" ||
          checkpoint.frame.continuation.kind !==
            "afterDamageSequenceWithPrimaryAttackFollowUp" ||
          checkpoint.frame.continuation.deferredMarkedSecondary === undefined
        )
          throw new Error(
            "Expected deferred secondary work owned by the primary Reaction.",
          );
        Object.assign(checkpoint.frame.continuation.deferredMarkedSecondary, {
          originalTargetId: secondTargetId,
        });
        const rejected = restoreBattleRuntimeContinuation(contradictory);
        expect(Result.isFailure(rejected) && rejected.failure).toBe(
          "Saved marked damage work does not belong to its primary damage Reaction.",
        );
        const omitted = structuredClone(pending.success);
        const omittedCheckpoint =
          omitted.sessions[omitted.currentSession]?.state.interruptStack.at(-1);
        if (omittedCheckpoint?.kind !== "interruptCheckpoint")
          throw new Error("Expected a retained primary checkpoint.");
        expect(
          Reflect.deleteProperty(
            omittedCheckpoint.frame.continuation,
            "deferredMarkedSecondary",
          ),
        ).toBe(true);
        const omittedResult = restoreBattleRuntimeContinuation(omitted);
        expect(Result.isFailure(omittedResult) && omittedResult.failure).toBe(
          "Saved pending Battle transaction differs from its replayed predecessor.",
        );
        if (omittedCheckpoint.frame.trigger !== "afterDamage")
          throw new Error("Expected the primary after-damage checkpoint.");
        Object.assign(omittedCheckpoint.frame, {
          damageAmount: damageAmount(0),
        });
        const zeroedResult = restoreBattleRuntimeContinuation(omitted);
        expect(Result.isFailure(zeroedResult) && zeroedResult.failure).toBe(
          "Saved pending Battle transaction differs from its replayed predecessor.",
        );
        const forgedLedger = structuredClone(omitted);
        const forgedLedgerState =
          forgedLedger.sessions[forgedLedger.currentSession]?.state;
        const forgedLedgerFrame = forgedLedgerState?.interruptStack.at(-1);
        if (
          forgedLedgerState === undefined ||
          forgedLedgerFrame?.kind !== "interruptCheckpoint" ||
          forgedLedgerFrame.frame.trigger !== "afterDamage"
        )
          throw new Error("Expected the altered after-damage checkpoint.");
        Object.assign(forgedLedgerState.currentTurnResources, {
          markedDamageSecondaryTargetUses: [sourceProcedureRef],
        });
        Object.assign(forgedLedgerFrame.frame, { damagedId: secondTargetId });
        const forgedLedgerResult =
          restoreBattleRuntimeContinuation(forgedLedger);
        expect(
          Result.isFailure(forgedLedgerResult) && forgedLedgerResult.failure,
        ).toBe(
          "Saved pending Battle transaction differs from its replayed predecessor.",
        );
        const restored = restoreBattleRuntimeContinuation(
          structuredClone(pending.success),
        );
        if (Result.isFailure(restored)) throw new Error(restored.failure);
        if (restored.success.transaction === null)
          throw new Error("Expected the retained pending transaction.");
        const forgedRoll = structuredClone(pending.success);
        const forgedFrame =
          forgedRoll.sessions[
            forgedRoll.currentSession
          ]?.state.interruptStack.at(-1);
        if (
          forgedFrame?.kind !== "interruptCheckpoint" ||
          forgedFrame.frame.continuation.kind !==
            "afterDamageSequenceWithPrimaryAttackFollowUp" ||
          forgedFrame.frame.continuation.deferredMarkedSecondary === undefined
        )
          throw new Error("Expected the saved marked roll.");
        const forgedWork =
          forgedFrame.frame.continuation.deferredMarkedSecondary;
        const [use, selected, acceptedRoll] = forgedWork.accepted;
        Object.assign(forgedWork, {
          accepted: [
            use,
            selected,
            { ...acceptedRoll, value: rolledDiceFill(dice, [1]).value },
          ],
        });
        const forgedRollResult = restoreBattleRuntimeContinuation(forgedRoll);
        expect(
          Result.isFailure(forgedRollResult) && forgedRollResult.failure,
        ).toBe(
          "Saved pending Battle transaction differs from its replayed predecessor.",
        );

        const direct = settleBattleRuntimeTransaction({
          session: first.resolution.session,
          transaction: first.transaction,
          operation,
        });
        const afterPrimary = settleBattleRuntimeTransaction({
          ...restored.success,
          operation,
        });
        if (
          afterPrimary.tag !== "needsHoles" ||
          direct.tag !== "needsHoles" ||
          afterPrimary.resolution.envelope.frontier.kind !== "holes"
        )
          throw new Error(
            "Expected a secondary Concentration Hole after the primary Reaction.",
          );
        expect(
          afterPrimary.resolution.session.state.combatants.get(secondTargetId)
            ?.hp,
        ).toBe(20);
        expect(afterPrimary.resolution.session.state).toEqual(
          direct.resolution.session.state,
        );
        expect(
          afterPrimary.resolution.session.state.combatants
            .get(secondTargetId)
            ?.activeEffects.some(
              (effect) =>
                effect.kind === "spellMarkedDamageRider" &&
                effect.targetCombatantId === spellTargetId,
            ),
        ).toBe(true);
        const save = requireHole(
          afterPrimary.resolution.envelope.frontier.holes,
          "concentrationSavingThrow",
        );
        const lifecycle = retainBattleRuntimeContinuation(
          afterPrimary.resolution.session,
          afterPrimary.transaction,
        );
        if (Result.isFailure(lifecycle)) throw new Error(lifecycle.failure);
        const tryToStartMidLifecycle = {
          kind: "ordinarySubject",
          subject,
          fills: [],
        } as const;
        expect(
          settleBattleRuntimeTransaction({
            session: afterPrimary.resolution.session,
            transaction: null,
            operation: tryToStartMidLifecycle,
          }),
        ).toMatchObject({ tag: "defect" });
        if (lifecycle.success.pending === null)
          throw new Error("Expected the authentic pending marked lifecycle.");
        const truncated = restoreBattleRuntimeContinuation({
          ...structuredClone(lifecycle.success),
          pendingReplay: {
            rootSession: lifecycle.success.currentSession,
            operations: [tryToStartMidLifecycle],
          },
        });
        expect(Result.isFailure(truncated) && truncated.failure).toBe(
          "Saved pending Battle transaction did not start at a settled point.",
        );
        const missingOwner =
          "An unsettled Battle continuation requires its pending transaction owner.";
        expect(
          retainBattleRuntimeContinuation(
            afterPrimary.resolution.session,
            null,
          ),
        ).toEqual(Result.fail(missingOwner));
        expect(
          restoreBattleRuntimeContinuation({
            ...structuredClone(lifecycle.success),
            pending: null,
            pendingReplay: null,
          }),
        ).toEqual(Result.fail(missingOwner));
        const forgedPrimaryHp = structuredClone(lifecycle.success);
        const archivedPrimary =
          forgedPrimaryHp.sessions[
            forgedPrimaryHp.currentSession
          ]?.state.combatants.get(spellTargetId);
        if (archivedPrimary === undefined)
          throw new Error("Expected the paid primary defender.");
        Object.assign(archivedPrimary, { hp: Hp(primaryHp + 1) });
        const rejectedPrimaryHp =
          restoreBattleRuntimeContinuation(forgedPrimaryHp);
        expect(
          Result.isFailure(rejectedPrimaryHp) && rejectedPrimaryHp.failure,
        ).toBe(
          "Saved pending Battle transaction differs from its replayed predecessor.",
        );
        const resumedLifecycle = restoreBattleRuntimeContinuation(
          structuredClone(lifecycle.success),
        );
        if (Result.isFailure(resumedLifecycle))
          throw new Error(resumedLifecycle.failure);
        if (resumedLifecycle.success.transaction === null)
          throw new Error("Expected a retained lifecycle transaction.");
        const saveOperation = {
          kind: "ordinarySubject" as const,
          subject,
          fills: [concentrationSavingThrowFill(save, false)],
        };
        if (trip !== undefined) {
          const duplicate = settleBattleRuntimeTransaction({
            ...resumedLifecycle.success,
            operation: {
              ...saveOperation,
              fills: [...saveOperation.fills, trip.answer],
            },
          });
          expect(duplicate.tag).toBe("invalid");
        }
        const resumed = settleBattleRuntimeTransaction({
          ...resumedLifecycle.success,
          operation: saveOperation,
        });
        const uninterrupted = settleBattleRuntimeTransaction({
          session: direct.resolution.session,
          transaction: direct.transaction,
          operation: saveOperation,
        });
        if (
          resumed.tag !== "needsHoles" ||
          uninterrupted.tag !== "needsHoles" ||
          resumed.resolution.envelope.frontier.kind !== "interruptDecision"
        )
          throw new Error(
            "Expected the secondary Reaction after its Concentration answer.",
          );
        expect(
          resumed.resolution.session.state.combatants.get(secondTargetId)?.hp,
        ).toBe(14);
        expect(resumed.resolution.session.state).toEqual(
          uninterrupted.resolution.session.state,
        );
        expect(
          resumed.resolution.session.state.combatants
            .get(secondTargetId)
            ?.activeEffects.some(
              (effect) =>
                effect.kind === "spellMarkedDamageRider" &&
                effect.targetCombatantId === spellTargetId,
            ),
        ).toBe(false);
        const secondaryDecision =
          resumed.resolution.envelope.frontier.decisionHole;
        expect(secondaryDecision.eligibleResponders).toEqual([secondTargetId]);
        const terminal = retainBattleRuntimeContinuation(
          resumed.resolution.session,
          resumed.transaction,
        );
        if (Result.isFailure(terminal)) throw new Error(terminal.failure);
        const forgedSecondaryHp = structuredClone(terminal.success);
        const archivedSecondary =
          forgedSecondaryHp.sessions[
            forgedSecondaryHp.currentSession
          ]?.state.combatants.get(secondTargetId);
        if (archivedSecondary === undefined)
          throw new Error("Expected the paid secondary defender.");
        Object.assign(archivedSecondary, { hp: Hp(15) });
        const rejectedSecondaryHp =
          restoreBattleRuntimeContinuation(forgedSecondaryHp);
        expect(
          Result.isFailure(rejectedSecondaryHp) && rejectedSecondaryHp.failure,
        ).toBe(
          "Saved pending Battle transaction differs from its replayed predecessor.",
        );
        const restoredTerminal = restoreBattleRuntimeContinuation(
          structuredClone(terminal.success),
        );
        if (Result.isFailure(restoredTerminal))
          throw new Error(restoredTerminal.failure);
        const settled = settleBattleRuntimeTransaction({
          ...restoredTerminal.success,
          operation: {
            kind: "interruptDecision",
            fill: interruptDecisionFill(secondaryDecision, {
              kind: "decline",
              responderId: secondTargetId,
            }),
          },
        });
        if (settled.tag !== "settled")
          throw new Error("Expected completion after both Reactions.");
        return settled.session.state;
      }
      if (reactions && !cunning) {
        const replayed = await replayMarkedSecondaryDamage({
          opening: battleRuntimeSessionForTest({
            state,
            context: session.context,
          }),
          subject,
          fills: [...primary, ...secondaryDamage],
          primaryId: spellTargetId,
          secondaryId: secondTargetId,
          feature: sourceProcedureRef,
        });
        expect(replayed).toEqual(result);
      }
      expect(result.combatants.get(spellTargetId)?.hp).toBe(primaryHp);
      expect(result.combatants.get(secondTargetId)?.hp).toBe(14);
      expect(
        result.currentTurnResources.markedDamageSecondaryTargetUses,
      ).toEqual([sourceProcedureRef]);
      if (declined !== undefined)
        expect(result.currentTurnResources.actionResources).toEqual(
          declined.currentTurnResources.actionResources,
        );
    },
    MBT_TEST_TIMEOUT_MS,
  );

  // The damage of the released Acid Splash opens another Reaction, and the
  // attack that it interrupted goes on after it.
  test(
    "replays paid Ready children before and between marked damage Reactions",
    () => {
      const initial = breathWeaponBattle({
        markedSecondaryDamage: true,
        damageReactions: true,
        readiedChildren: true,
      });
      const withState = (state: BattleState) =>
        battleRuntimeSessionForTest({ state, context: initial.context });
      const advance = (state: BattleState, actorId: CombatantId) =>
        requireResolved(endTurn({ state, actorId })).state;
      function ready(input: {
        state: BattleState;
        caster: CombatantId;
        spell: Parameters<typeof cantripSpellInvocationRef>;
        trigger: "attackHit" | "afterDamage";
      }) {
        return requireResolved(
          resolveReadySpellForTest({
            state: input.state,
            actorId: input.caster,
            procedureRef: requireCharacterSpellProcedureRefForTest(
              withState(input.state),
              input.caster,
              cantripSpellInvocationRef(...input.spell),
            ),
            trigger: input.trigger,
          }),
        ).state;
      }
      function mark(
        state: BattleState,
        actorId: CombatantId,
        recipient: CombatantId,
      ) {
        const cast = discoverBattleActs(withState(state)).find(
          ({ subject }) =>
            subject.tag === "bonusActionSpell" && subject.actorId === actorId,
        );
        if (cast === undefined)
          throw new Error("Expected the owned mark cast.");
        return requireResolved(
          resolveBattleSubject({
            state,
            subject: cast.subject,
            fills: [
              targetFill(
                requireHole(cast.initialHoles, "targetChoice"),
                recipient,
              ),
            ],
          }),
        ).state;
      }
      const firstReady = ready({
        state: advance(
          mark(initial.state, secondTargetId, spellTargetId),
          secondTargetId,
        ),
        caster: earlyReadiedCasterId,
        spell: ["acid_splash", "saveGatedDamage"],
        trigger: "attackHit",
      });
      const secondReady = ready({
        state: advance(firstReady, earlyReadiedCasterId),
        caster: lateReadiedCasterId,
        spell: ["ray_of_frost", "spellAttackDamage"],
        trigger: "afterDamage",
      });
      const state = mark(
        advance(secondReady, lateReadiedCasterId),
        spellCasterId,
        spellTargetId,
      );
      const session = withState(state);
      const attack = characterAttackSubjectForTest(
        state,
        spellCasterId,
        "Longsword",
      );
      type Pending = Extract<
        BattleRuntimeTransactionResult,
        { readonly tag: "needsHoles" }
      >;
      function pending(result: BattleRuntimeTransactionResult): Pending {
        if (result.tag !== "needsHoles")
          throw new Error("Expected an owned continuation, got " + result.tag);
        return result;
      }
      function ordinary<K extends BattleHole["kind"]>(owner: Pending, kind: K) {
        const frontier = owner.resolution.envelope.frontier;
        if (frontier.kind !== "holes")
          throw new Error("Expected an ordinary frontier.");
        return requireHole(frontier.holes, kind);
      }
      const submit = (owner: Pending, fills: readonly BattleFill[]) => {
        const frontier = owner.resolution.envelope.frontier;
        if (frontier.kind !== "holes")
          throw new Error("Expected an ordinary subject.");
        return settleBattleRuntimeTransaction({
          session: owner.resolution.session,
          transaction: owner.transaction,
          operation: {
            kind: "ordinarySubject",
            subject: frontier.replaySubject,
            fills,
          },
        });
      };
      function release(owner: Pending, responderId: CombatantId) {
        const frontier = owner.resolution.envelope.frontier;
        if (frontier.kind !== "interruptDecision")
          throw new Error("Expected a Ready Reaction window.");
        const choice = frontier.choices.find(
          (entry) =>
            entry.kind === "nestedProcedure" &&
            entry.subject.command === "releaseReadiedSpell" &&
            entry.subject.readiedSpellCasterId === responderId,
        );
        if (
          choice?.kind !== "nestedProcedure" ||
          choice.subject.command !== "releaseReadiedSpell"
        )
          throw new Error("Expected the selected Ready release.");
        return pending(
          settleBattleRuntimeTransaction({
            session: owner.resolution.session,
            transaction: owner.transaction,
            operation: {
              kind: "interruptDecision",
              fill: interruptDecisionFill(frontier.decisionHole, {
                kind: "resolve",
                responderId,
                choice: {
                  kind: "releaseReadiedSpell",
                  procedureRef: choice.subject.procedureRef,
                  fills: [],
                },
              }),
            },
          }),
        );
      }
      function damageCheckpoint(owner: Pending, damagedId: CombatantId) {
        const frame = owner.resolution.session.state.interruptStack.at(-1);
        if (frame?.kind !== "interruptCheckpoint")
          throw new Error("Expected a damage interrupt checkpoint.");
        expect(frame.frame).toMatchObject({
          trigger: "afterDamage",
          damagedId,
        });
        return frame.frame;
      }
      function decline(owner: Pending, responderId: CombatantId) {
        const frontier = owner.resolution.envelope.frontier;
        if (frontier.kind !== "interruptDecision")
          throw new Error("Expected a damage Reaction window.");
        expect(frontier.decisionHole.eligibleResponders).toEqual([responderId]);
        return settleBattleRuntimeTransaction({
          session: owner.resolution.session,
          transaction: owner.transaction,
          operation: {
            kind: "interruptDecision",
            fill: interruptDecisionFill(frontier.decisionHole, {
              kind: "decline",
              responderId,
            }),
          },
        });
      }
      function reopened(
        owner: Pending,
        paidTarget: CombatantId,
        paidHp: number,
      ): Pending {
        const archive = Result.getOrThrow(
          retainBattleRuntimeContinuation(
            owner.resolution.session,
            owner.transaction,
          ),
        );
        const forged = structuredClone(archive);
        for (const snapshot of forged.sessions) {
          const victim = snapshot.state.combatants.get(paidTarget);
          if (victim?.hp === paidHp)
            Object.assign(victim, { hp: Hp(paidHp + 1) });
        }
        expect(restoreBattleRuntimeContinuation(forged)).toEqual(
          Result.fail(
            "Saved pending Battle transaction differs from its replayed predecessor.",
          ),
        );
        const restored = Result.getOrThrow(
          restoreBattleRuntimeContinuation(structuredClone(archive)),
        );
        if (restored.transaction === null)
          throw new Error("Expected the original pending owner.");
        expect(restored.session.state).toEqual(owner.resolution.session.state);
        const published = battlePendingTransactionEnvelopeForSession(
          restored.transaction,
          restored.session,
        );
        if (published.tag !== "valid")
          throw new Error("Expected the restored public frontier.");
        expect(published.envelope).toEqual(owner.resolution.envelope);
        return {
          ...owner,
          transaction: restored.transaction,
          resolution: {
            ...owner.resolution,
            session: restored.session,
          },
        };
      }
      const selected = pending(
        settleBattleRuntimeTransaction({
          session,
          transaction: null,
          operation: { kind: "ordinarySubject", subject: attack, fills: [] },
        }),
      );
      const baseTarget = attackTargetFill(
        ordinary(selected, "targetChoice"),
        spellCasterId,
        spellTargetId,
      );
      const targeted = pending(
        submit(selected, [
          {
            ...baseTarget,
            spatialFacts: [
              ...(baseTarget.spatialFacts ?? []),
              ...reactionFacts(
                ordinary(selected, "targetChoice"),
                spellTargetId,
              ),
            ],
          },
        ]),
      );
      const hit = pending(
        submit(targeted, [
          attackRollFill(ordinary(targeted, "attackRoll"), {
            naturalD20: 20,
            total: 23,
          }),
        ]),
      );
      const acid = release(hit, earlyReadiedCasterId);
      const acidDamage = pending(
        submit(acid, [
          {
            kind: "savingThrowOutcome",
            holeId: ordinary(acid, "savingThrowOutcome").holeId,
            value: {
              area: {
                originAnchorId: earlyReadiedCasterId,
                affectedTargetIds: [earlyReadiedVictimId],
              },
              outcomes: [
                {
                  targetId: earlyReadiedVictimId,
                  succeeded: false,
                  withoutRoll: true,
                },
              ],
            },
          },
        ]),
      );
      const acidWindow = pending(
        submit(acidDamage, [
          damageRollFillWithGroups(ordinary(acidDamage, "rolledDice"), [[4]]),
        ]),
      );
      damageCheckpoint(acidWindow, earlyReadiedVictimId);
      const heldRay =
        acidWindow.resolution.session.state.readiedSpells.get(
          lateReadiedCasterId,
        );
      if (heldRay === undefined)
        throw new Error("Expected the held Ray of Frost.");
      const resumedAttack = pending(decline(acidWindow, lateReadiedCasterId));
      const attackState = resumedAttack.resolution.session.state;
      expect(attackState.readiedSpells.get(lateReadiedCasterId)).toEqual(
        heldRay,
      );
      expect(
        attackState.combatants.get(lateReadiedCasterId)?.reactionAvailable,
      ).toBe(true);
      expect(attackState.readiedSpells.has(earlyReadiedCasterId)).toBe(false);
      expect(
        attackState.combatants.get(earlyReadiedCasterId)?.reactionAvailable,
      ).toBe(false);
      expect(attackState.combatants.get(earlyReadiedVictimId)?.hp).toBe(16);
      const primary = damageRollFillWithGroups(
        ordinary(resumedAttack, "rolledDice"),
        [
          [2, 2],
          [2, 2],
        ],
      );
      const markedDecision = pending(submit(resumedAttack, [primary]));
      const use = unitFeatureDecisionFill(
        ordinary(markedDecision, "unitFeatureDecision"),
        "use",
      );
      const markedTarget = pending(submit(markedDecision, [use]));
      const markedSelection = markedSecondaryTargetFill(
        ordinary(markedTarget, "targetChoice"),
        30,
        reactionFacts(ordinary(markedTarget, "targetChoice"), secondTargetId),
      );
      const markedDice = pending(submit(markedTarget, [markedSelection]));
      const markedRoll = rolledDiceFill(
        ordinary(markedDice, "rolledDice"),
        [6],
      );
      const primaryWindow = pending(
        submit(resumedAttack, [primary, use, markedSelection, markedRoll]),
      );
      expect(damageCheckpoint(primaryWindow, spellTargetId)).toMatchObject({
        continuation: {
          deferredMarkedSecondary: { originalTargetId: spellTargetId },
        },
      });
      expect(
        primaryWindow.resolution.session.state.combatants.get(spellTargetId)
          ?.hp,
      ).toBe(12);
      expect(
        primaryWindow.resolution.session.state.combatants.get(secondTargetId)
          ?.hp,
      ).toBe(20);

      function lateAndSettle(origin: Pending, restore: boolean) {
        const ray = release(origin, lateReadiedCasterId);
        const aim = pending(
          submit(ray, [
            spellTargetFill(
              ordinary(ray, "targetChoice"),
              "ray_of_frost",
              lateReadiedCasterId,
              lateReadiedVictimId,
            ),
          ]),
        );
        const rayDamage = pending(
          submit(aim, [
            attackRollFill(ordinary(aim, "attackRoll"), {
              naturalD20: 15,
              total: 20,
            }),
          ]),
        );
        const returned = pending(
          submit(rayDamage, [
            damageRollFillWithGroups(ordinary(rayDamage, "rolledDice"), [[4]]),
          ]),
        );
        const postRay = returned.resolution.session.state;
        expect(postRay.readiedSpells.has(lateReadiedCasterId)).toBe(false);
        expect(
          postRay.combatants.get(lateReadiedCasterId)?.reactionAvailable,
        ).toBe(false);
        expect(postRay.combatants.get(lateReadiedVictimId)?.hp).toBe(16);
        damageCheckpoint(returned, spellTargetId);
        const secondarySave = pending(decline(returned, spellTargetId));
        const saveOwner = restore
          ? reopened(secondarySave, lateReadiedVictimId, 16)
          : secondarySave;
        const secondaryWindow = pending(
          submit(saveOwner, [
            concentrationSavingThrowFill(
              ordinary(saveOwner, "concentrationSavingThrow"),
              true,
            ),
          ]),
        );
        damageCheckpoint(secondaryWindow, secondTargetId);
        const finish = decline(
          restore
            ? reopened(secondaryWindow, lateReadiedVictimId, 16)
            : secondaryWindow,
          secondTargetId,
        );
        if (finish.tag !== "settled")
          throw new Error("Expected the marked attack to settle.");
        const final = finish.session.state;
        expect(final.combatants.get(spellTargetId)?.hp).toBe(12);
        expect(final.combatants.get(secondTargetId)?.hp).toBe(14);
        expect(final.combatants.get(earlyReadiedVictimId)?.hp).toBe(16);
        expect(final.combatants.get(lateReadiedVictimId)?.hp).toBe(16);
        expect(
          final.currentTurnResources.markedDamageSecondaryTargetUses,
        ).toHaveLength(1);
        return final;
      }
      expect(
        lateAndSettle(reopened(primaryWindow, earlyReadiedVictimId, 16), true),
      ).toEqual(lateAndSettle(primaryWindow, false));
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
