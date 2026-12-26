// KERNEL-COVERAGE: parity-witness BATTLE.DAMAGE.HEROIC_INSPIRATION_WEAPON_DAMAGE_DIE
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  abilityModifier,
  damageAmount,
  movementFeet,
  Hp,
} from "@dnd/shared/types";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import { damageSourceFactsAsAsked } from "./damage-source-facts.test-support.ts";
import { battleObjectId } from "./identity.ts";
import { syntheticMarkedDamageFeature } from "./marked-secondary-damage.test-support.ts";
import {
  classSpellListForSpellcastingClassRecord,
  resolveWeaponMasteryReference,
} from "@dnd/surface/surface/unit-catalog";
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import {
  battleResolutionHolesForTest,
  admitResolvedCharacterWeaponAttackExecutionWeapon,
  allyBesideTargetFactForTest,
  testGreataxeAttack,
  cantripSpellInvocationRef,
  resolveReadySpellForTest,
  interruptDecisionFill,
  requireCharacterSpellProcedureRefForTest,
  resolveBattleInterrupt,
  spellSlotInvocationRef,
  actionSurgeResource,
  cunningStrikeFeature,
  cunningStrikeUnitRefs,
  savingThrowOutcomeFill,
  sneakAttackFeature,
  greataxeWeaponMasterySelections,
  masteryCleaveUnitRefs,
  concentrationSavingThrowFill,
  characterAttackSubjectForTest,
  attackTargetFill,
  attackRollFill,
  damageRollFillWithGroups,
  spellRecord,
  wizardSpellcasting,
  endTurn,
  targetFill,
  unitFeatureDecisionFill,
  requireResolved,
} from "./battle-runtime.test-support.ts";
import {
  HEROIC_INSPIRATION_AVAILABLE,
  NO_HEROIC_INSPIRATION,
  unitId as parseSharedUnitId,
} from "@dnd/shared/game-facts";
import { HEROIC_INSPIRATION_REROLL_EFFECT_KIND } from "./battle-state-execution.ts";
import {
  requireCharacterUnitProcedureRefForTest,
  withAttackDamageUseDecisions,
} from "./battle-runtime.test-support.ts";
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS BATTLE.FEATURE.MARKED_SECONDARY_DAMAGE
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt unit-feature.marked-secondary-damage
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.attack-action-area-save-damage-replacement
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt unit-feature.attack-action-area-save-damage-replacement
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3MSPEC-03-DRAGONBORN-BREATH-WEAPON-RUNTIME species_dragonborn_breath_weapon
// UNIT-IDENTITY-REPLAY: L3MSPEC-03-DRAGONBORN-BREATH-WEAPON-RUNTIME species_dragonborn_breath_weapon doResolveBreathWeapon doOpenExtraAttackSlot doRejectMissingResource doRejectMismatchedArea doRejectInvalidDamageRoll
import { describe, expect, test } from "vitest";

import { DieRollResult } from "@dnd/shared/types";
import { Result } from "effect";

import type {
  BattleFill,
  BattleHole,
  BattleReducerRouteEvent,
  BattleReducerRouteHole,
  BattleReducerRouteOwnerGroup,
  BattleResolutionResult,
  BattleRuntimeSession,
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
import { battleReducerStartRouteEvent } from "./index.ts";
import {
  characterCreature,
  zeroAbilityWeaponAttack,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  fighterExtraAttackUnitId,
  speciesDragonbornBreathWeaponUnitId,
  spellCasterId,
  spellTargetId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  battleId,
  battleAttackActionAreaSaveDamageReplacementSupportForUnit,
  battleUnitRefWithSupportProfiles,
  classLevel,
  combatantId,
  discoverBattleActs,
  discoverBattleActCandidates,
  resolveBattleSubject,
  startBattle,
} from "./unit-profile-admission.test-support.ts";
import { extraAttackBattleUnitRef } from "./unit-profile-admission-feature-fixture.test-support.ts";
import { defineSelectedIdentityReplayAndQntReplay } from "./selected-identity-witness.test-support.ts";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { replayMarkedSecondaryDamage } from "./marked-secondary-damage-parity.test-support.ts";
import { spellTargetFill } from "./unit-profile-admission-spell-fill.test-support.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";

type BreathWeaponLastResult =
  | "init"
  | "resolved"
  | "openedExtraAttack"
  | "rejectMissingResource"
  | "rejectMismatchedArea"
  | "rejectInvalidDamageRoll";

const DRAGONBORN_BREATH_WEAPON_SCENARIO_OUTCOME_BY_TAG = {
  Init: "init",
  Resolved: "resolved",
  OpenedExtraAttack: "openedExtraAttack",
  RejectMissingResource: "rejectMissingResource",
  RejectMismatchedArea: "rejectMismatchedArea",
  RejectInvalidDamageRoll: "rejectInvalidDamageRoll",
} as const;

type BreathWeaponProjection = {
  readonly targetHp: number;
  readonly secondTargetHp: number;
  readonly breathWeaponUsesRemaining: number;
  readonly actionResourcesRemaining: number;
  readonly lastResult: BreathWeaponLastResult;
};

const breathWeaponUnit = unitLibrary.requireUnit(
  speciesDragonbornBreathWeaponUnitId,
);
const secondTargetId = combatantId("dragonborn-breath-second-target");

defineSelectedIdentityReplayAndQntReplay({
  describeLabel: "Dragonborn Breath Weapon selected identity replay",
  taskId: "L3MSPEC-03-DRAGONBORN-BREATH-WEAPON-RUNTIME",
  specFile: mbtSpecPath(
    import.meta.dirname,
    "battle-runtime-dragonborn-breath-weapon.mbt.qnt",
  ),
  quintStateField: "qState",
  quintStateFieldPrefix: "q",
  witnessProtocolField: "protocol",
  quintFieldNames: { lastResult: "qScenarioOutcome" },
  quintVariantFieldTags: {
    lastResult: DRAGONBORN_BREATH_WEAPON_SCENARIO_OUTCOME_BY_TAG,
  },
  witnessInvalidScenarioReasons: {
    rejectMissingResource: "invalidFill",
    rejectMismatchedArea: "invalidFill",
    rejectInvalidDamageRoll: "invalidFill",
  },
  projectionSchema: {
    targetHp: "int",
    secondTargetHp: "int",
    breathWeaponUsesRemaining: "int",
    actionResourcesRemaining: "int",
    lastResult: "variant",
  },
  initialProjection: projectBattleState(breathWeaponBattle().state, "init"),
  units: [
    {
      unitId: speciesDragonbornBreathWeaponUnitId,
      procedures: [
        {
          actionName: "doResolveBreathWeapon",
          discover: () =>
            projectBattleState(
              recordResolvedState(
                resolveBreathWeapon(breathWeaponBattle().state, {
                  outcomes: [
                    {
                      targetId: spellTargetId,
                      succeeded: false,
                      withoutRoll: true as const,
                    },
                    {
                      targetId: secondTargetId,
                      succeeded: true,
                      withoutRoll: true as const,
                    },
                  ],
                  areaTargetIds: [spellTargetId, secondTargetId],
                  damageRolls: [6, 4],
                }),
              ),
              "resolved",
            ),
        },
        {
          actionName: "doOpenExtraAttackSlot",
          discover: () =>
            projectBattleState(
              recordResolvedState(
                resolveBreathWeapon(
                  breathWeaponBattle({ extraAttack: true }).state,
                  {
                    outcomes: [
                      {
                        targetId: spellTargetId,
                        succeeded: false,
                        withoutRoll: true as const,
                      },
                    ],
                    areaTargetIds: [spellTargetId],
                    damageRolls: [5, 5],
                  },
                ),
              ),
              "openedExtraAttack",
            ),
        },
        {
          actionName: "doRejectMissingResource",
          discover: () => {
            const session = breathWeaponBattle({ usesRemaining: 0 });
            const state = session.state;
            expectRefusal(
              resolveBattleSubject({
                state,
                subject: breathWeaponSubjectForSession(session),
                fills: [],
              }),
              NO_USES_REMAINING,
            );
            return projectBattleState(state, "rejectMissingResource");
          },
        },
        {
          actionName: "doRejectMismatchedArea",
          discover: () => {
            const state = breathWeaponBattle().state;
            expectRefusal(
              resolveBreathWeaponSave(state, {
                outcomes: [
                  {
                    targetId: spellTargetId,
                    succeeded: false,
                    withoutRoll: true as const,
                  },
                ],
                areaTargetIds: [spellTargetId, secondTargetId],
              }),
              AREA_NOT_COVERED,
            );
            return projectBattleState(state, "rejectMismatchedArea");
          },
        },
        {
          actionName: "doRejectInvalidDamageRoll",
          discover: () => {
            const state = breathWeaponBattle().state;
            expectRefusal(
              resolveBreathWeapon(state, {
                outcomes: [
                  {
                    targetId: spellTargetId,
                    succeeded: false,
                    withoutRoll: true as const,
                  },
                ],
                areaTargetIds: [spellTargetId],
                damageRolls: [11, 4],
              }),
              ROLL_OUTSIDE_THE_DIE,
            );
            return projectBattleState(state, "rejectInvalidDamageRoll");
          },
        },
      ],
    },
  ],
});

describe("Dragonborn Breath Weapon runtime", () => {
  test("an owned mark can deal its own damage after a Breath Weapon save without an attack roll", () => {
    const session = breathWeaponBattle({ markedSecondaryDamage: true });
    const cast = discoverBattleActs(session).find(
      (act) => act.subject.tag === "bonusActionSpell",
    );
    if (cast === undefined) throw new Error("Expected the admitted mark cast.");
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
    const breath = breathWeaponSubjectForSession(session);
    const apply = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state: marked, subject: breath, fills });
    const save = breathWeaponSavingThrowFill(
      requireResultHole(apply([]), "savingThrowOutcome"),
      [{ targetId: spellTargetId, succeeded: false, withoutRoll: true }],
      [spellTargetId],
    );
    const mainRoll = rolledDiceFill(
      requireResultHole(apply([save]), "rolledDice"),
      [2, 2, 2],
    );
    const primary = [save, mainRoll];
    const offered = apply(primary);
    if (offered.tag !== "needsHoles")
      throw new Error(
        "Expected the marked damage decision before committing the breath.",
      );
    const decision = requireResultHole(offered, "unitFeatureDecision");
    expect(offered.state.combatants.get(spellTargetId)?.hp).toBe(20);
    const declined = requireResolved(
      apply([...primary, unitFeatureDecisionFill(decision, "decline")]),
    ).state;
    expect(declined.combatants.get(spellTargetId)?.hp).toBe(14);
    expect(declined.combatants.get(secondTargetId)?.hp).toBe(20);
    expect(
      declined.currentTurnResources.markedDamageSecondaryTargetUses,
    ).toBeUndefined();
    const surged = requireResolved(
      resolveBattleSubject({
        state: declined,
        subject: {
          tag: "unitFeature",
          actorId: spellCasterId,
          procedureRef: requireCharacterUnitProcedureRefForTest(
            session,
            spellCasterId,
            "fighter_action_surge",
          ),
        },
        fills: [],
      }),
    ).state;
    const secondBreath = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state: surged, subject: breath, fills });
    const secondDecision = requireResultHole(
      secondBreath(primary),
      "unitFeatureDecision",
    );
    expect(secondDecision.holeId).not.toBe(decision.holeId);
    expect(
      secondBreath([...primary, unitFeatureDecisionFill(decision, "decline")]),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
    expect(
      requireResultHole(secondBreath(primary), "unitFeatureDecision")
        .holeInstanceKey,
    ).toBe(secondDecision.holeInstanceKey);
    const secondDecline = requireResolved(
      secondBreath([
        ...primary,
        unitFeatureDecisionFill(secondDecision, "decline"),
      ]),
    ).state;
    expect(secondDecline.combatants.get(spellTargetId)?.hp).toBe(8);
    const use = [...primary, unitFeatureDecisionFill(decision, "use")];
    const choice = requireResultHole(apply(use), "targetChoice");
    const sourceProcedureRef = requireCharacterUnitProcedureRefForTest(
      session,
      spellCasterId,
      "synthetic_mark_echo",
    );
    expect(choice.visibleSecondaryDamageTargetRequest).toEqual({
      kind: "visibleSecondaryDamageTarget",
      sourceProcedureRef,
      observerId: spellCasterId,
      originalTargetId: spellTargetId,
      rangeFromOriginalTargetFeet: 30,
    });
    expect(choice.choices).not.toContain(spellTargetId);
    const select = (distance: number) =>
      markedSecondaryTargetFill(choice, distance);
    expect(apply([...use, select(31)]).tag).toBe("invalid");
    const target = [...use, select(30)];
    const dice = requireResultHole(apply(target), "rolledDice");
    expect(apply([...target, rolledDiceFill(dice, [6, 6])]).tag).toBe(
      "invalid",
    );
    const settled = requireResolved(
      apply([...target, rolledDiceFill(dice, [6])]),
    ).state;
    expect(settled.combatants.get(spellTargetId)?.hp).toBe(14);
    expect(settled.combatants.get(secondTargetId)?.hp).toBe(14);
    expect(
      settled.currentTurnResources.markedDamageSecondaryTargetUses,
    ).toEqual([sourceProcedureRef]);
    const nextTurn = requireResolved(
      endTurn({ state: settled, actorId: spellCasterId }),
    ).state;
    expect(
      nextTurn.currentTurnResources.markedDamageSecondaryTargetUses,
    ).toBeUndefined();
  });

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

  // Red until #1471: the damage of the released Acid Splash opens another
  // Reaction, and the engine then loses the attack that it interrupted.
  test("replays paid Ready children before and between marked damage Reactions", () => {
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
      if (cast === undefined) throw new Error("Expected the owned mark cast.");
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
      expect(frame.frame).toMatchObject({ trigger: "afterDamage", damagedId });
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
            ...reactionFacts(ordinary(selected, "targetChoice"), spellTargetId),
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
    expect(attackState.readiedSpells.get(lateReadiedCasterId)).toEqual(heldRay);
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
    const markedRoll = rolledDiceFill(ordinary(markedDice, "rolledDice"), [6]);
    const primaryWindow = pending(
      submit(resumedAttack, [primary, use, markedSelection, markedRoll]),
    );
    expect(damageCheckpoint(primaryWindow, spellTargetId)).toMatchObject({
      continuation: {
        deferredMarkedSecondary: { originalTargetId: spellTargetId },
      },
    });
    expect(
      primaryWindow.resolution.session.state.combatants.get(spellTargetId)?.hp,
    ).toBe(12);
    expect(
      primaryWindow.resolution.session.state.combatants.get(secondTargetId)?.hp,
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
  });

  test("keeps a paid Heroic Inspiration damage reroll through a saved marked secondary decision", () => {
    const session = breathWeaponBattle({
      markedSecondaryDamage: true,
    });
    const cast = discoverBattleActs(session).find(
      ({ subject }) => subject.tag === "bonusActionSpell",
    );
    if (cast === undefined) throw new Error("Expected the mark cast.");
    const castFinished = requireResolved(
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
    const caster = castFinished.combatants.get(spellCasterId);
    if (caster?.origin.kind !== "character")
      throw new Error("Expected the marked weapon's character.");
    const marked = {
      ...castFinished,
      combatants: new Map(castFinished.combatants).set(spellCasterId, {
        ...caster,
        origin: {
          ...caster.origin,
          heroicInspiration: HEROIC_INSPIRATION_AVAILABLE,
        },
      }),
    };
    const subject = characterAttackSubjectForTest(
      marked,
      spellCasterId,
      "Longsword",
    );
    const resolve = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state: marked, subject, fills });
    const target = attackTargetFill(
      requireResultHole(resolve([]), "targetChoice"),
      spellCasterId,
      spellTargetId,
    );
    const hit = attackRollFill(
      requireResultHole(resolve([target]), "attackRoll"),
      {
        naturalD20: 20,
        total: 23,
        d20TestRerolls: [
          {
            kind: "decline",
            effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
          },
        ],
      },
    );
    const primary = [
      target,
      hit,
      damageRollFillWithGroups(
        requireResultHole(resolve([target, hit]), "rolledDice"),
        [
          [2, 2],
          [2, 2],
        ],
      ),
    ];
    const choose = requireResultHole(
      resolve(primary),
      "heroicInspirationDamageDieDecision",
    );
    const [{ groupIndex, dieIndex }] = choose.dice;
    const chosen: readonly BattleFill[] = [
      ...primary,
      {
        kind: choose.kind,
        holeId: choose.holeId,
        value: { kind: "reroll", position: { groupIndex, dieIndex } },
      },
    ];
    const replacement = requireResultHole(
      resolve(chosen),
      "heroicInspirationDamageDieReplacement",
    );
    const pending = settleBattleRuntimeTransaction({
      session: battleRuntimeSessionForTest({
        state: marked,
        context: session.context,
      }),
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject,
        fills: [
          ...chosen,
          {
            kind: replacement.kind,
            holeId: replacement.holeId,
            value: DieRollResult(1),
          },
        ],
      },
    });
    if (
      pending.tag !== "needsHoles" ||
      pending.resolution.envelope.frontier.kind !== "holes"
    )
      throw new Error("Expected pending marked-secondary decision.");
    const decision = requireHole(
      pending.resolution.envelope.frontier.holes,
      "unitFeatureDecision",
    );
    expect(decision.label).toBe(
      "Deal the mark’s extra damage to another creature?",
    );
    const primaryHp = marked.combatants.get(spellTargetId)?.hp;
    const secondaryHp = marked.combatants.get(secondTargetId)?.hp;
    if (primaryHp === undefined || secondaryHp === undefined)
      throw new Error("Expected both targets.");

    function expectPaid(state: BattleState) {
      const source = state.combatants.get(spellCasterId);
      if (source?.origin.kind !== "character")
        throw new Error("Expected the attacking character.");
      expect(source.origin.heroicInspiration).toEqual(NO_HEROIC_INSPIRATION);
    }

    expectPaid(pending.resolution.session.state);
    expect(
      pending.resolution.session.state.combatants.get(spellTargetId)?.hp,
    ).toBe(primaryHp);
    const saved = retainBattleRuntimeContinuation(
      pending.resolution.session,
      pending.transaction,
    );
    if (Result.isFailure(saved)) throw new Error(saved.failure);
    const restored = restoreBattleRuntimeContinuation(
      structuredClone(saved.success),
    );
    if (Result.isFailure(restored)) throw new Error(restored.failure);
    expectPaid(restored.success.session.state);
    const finished = settleBattleRuntimeTransaction({
      ...restored.success,
      operation: {
        kind: "ordinarySubject",
        subject,
        fills: [unitFeatureDecisionFill(decision, "decline")],
      },
    });
    if (finished.tag !== "settled")
      throw new Error(
        "Expected the primary hit to settle after declining secondary damage.",
      );
    expectPaid(finished.session.state);
    expect(finished.session.state.combatants.get(spellTargetId)?.hp).toBe(
      primaryHp - 7,
    );
    expect(finished.session.state.combatants.get(secondTargetId)?.hp).toBe(
      secondaryHp,
    );
  });

  test("restores the Cleave decision after the marked secondary settles without a Reaction", () => {
    const session = breathWeaponBattle({
      markedSecondaryDamage: true,
      cleave: true,
    });
    const cast = discoverBattleActs(session).find(
      ({ subject }) => subject.tag === "bonusActionSpell",
    );
    if (cast === undefined) throw new Error("Expected the mark cast.");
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
    const subject = characterAttackSubjectForTest(
      marked,
      spellCasterId,
      "Greataxe",
    );
    const resolve = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state: marked, subject, fills });
    const target = attackTargetFill(
      requireResultHole(resolve([]), "targetChoice"),
      spellCasterId,
      spellTargetId,
    );
    const hit = attackRollFill(
      requireResultHole(resolve([target]), "attackRoll"),
      {
        naturalD20: 20,
        total: 23,
      },
    );
    const primary = [
      target,
      hit,
      damageRollFillWithGroups(
        requireResultHole(resolve([target, hit]), "rolledDice"),
        [
          [2, 2],
          [2, 2],
        ],
      ),
    ];
    const decision = requireResultHole(resolve(primary), "unitFeatureDecision");
    const use = [...primary, unitFeatureDecisionFill(decision, "use")];
    const selection = [
      ...use,
      markedSecondaryTargetFill(
        requireResultHole(resolve(use), "targetChoice"),
        5,
      ),
    ];
    const application = settleBattleRuntimeTransaction({
      session: battleRuntimeSessionForTest({
        state: marked,
        context: session.context,
      }),
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject,
        fills: [
          ...selection,
          rolledDiceFill(
            requireResultHole(resolve(selection), "rolledDice"),
            [6],
          ),
        ],
      },
    });
    if (
      application.tag !== "needsHoles" ||
      application.resolution.envelope.frontier.kind !== "holes"
    )
      throw new Error("Expected the Cleave decision after both damage events.");
    const cleave = requireHole(
      application.resolution.envelope.frontier.holes,
      "unitFeatureDecision",
    );
    expect(cleave.holeId).not.toBe(decision.holeId);
    const saved = retainBattleRuntimeContinuation(
      application.resolution.session,
      application.transaction,
    );
    if (Result.isFailure(saved)) throw new Error(saved.failure);
    const restored = restoreBattleRuntimeContinuation(
      structuredClone(saved.success),
    );
    if (Result.isFailure(restored)) throw new Error(restored.failure);
    const next = settleBattleRuntimeTransaction({
      ...restored.success,
      operation: {
        kind: "ordinarySubject",
        subject,
        fills: [unitFeatureDecisionFill(cleave, "decline")],
      },
    });
    if (next.tag !== "settled")
      throw new Error("Expected completion after declining Cleave.");
    expect(next.session.state.combatants.get(spellTargetId)?.hp).toBe(12);
    expect(next.session.state.combatants.get(secondTargetId)?.hp).toBe(14);
  });

  test("continuation restore rejects a different spell cast owned by the same marked damage source", () => {
    const session = breathWeaponBattle({ markedSecondaryDamage: true });
    const saved = retainBattleRuntimeContinuation(session, null);
    if (Result.isFailure(saved)) throw new Error(saved.failure);
    expect(
      Result.isSuccess(
        restoreBattleRuntimeContinuation(structuredClone(saved.success)),
      ),
    ).toBe(true);
    const forged = structuredClone(saved.success);
    const active = forged.sessions[forged.currentSession];
    const caster = active.state.combatants.get(spellCasterId);
    if (caster?.origin.kind !== "character")
      throw new Error("Expected the admitted Hunter.");
    const other = active.characters
      .get(spellCasterId)
      ?.spellPresentationSources.find(
        ({ invocation }) => invocation.spell.id === "ray_of_frost",
      );
    const marker = caster.origin.execution.procedureBindings.flatMap(
      ({ procedure }) =>
        procedure.kind === "unitSupportProfile" &&
        typeof procedure.execution === "object" &&
        procedure.execution.kind === "markedDamageSecondaryTarget"
          ? [procedure.execution]
          : [],
    )[0];
    if (other === undefined || marker === undefined)
      throw new Error("Expected both same-owner spell and feature bindings.");
    Object.assign(marker, { markSpellProcedureRefs: [other.procedureRef] });
    const rejected = restoreBattleRuntimeContinuation(forged);
    expect(Result.isFailure(rejected) && rejected.failure).toBe(
      "Saved marked secondary damage does not match the owning feature and its admitted mark casts.",
    );
  });

  test("observes copied qRoute through public reducer entrypoints", () => {
    const resolved = resolvedBreathWeaponPublicRoute(breathWeaponBattle(), {
      outcomes: [
        {
          targetId: spellTargetId,
          succeeded: false,
          withoutRoll: true as const,
        },
        {
          targetId: secondTargetId,
          succeeded: true,
          withoutRoll: true as const,
        },
      ],
      areaTargetIds: [spellTargetId, secondTargetId],
      damageRolls: [6, 4],
    });
    expect(resolved).toEqual([
      battleReducerStartRouteEvent(),
      attackActionAreaSaveDamageReplacementDiscoverRoute([
        "savingThrowOutcome",
      ]),
      attackActionAreaSaveDamageReplacementResolveRoute(
        "savingThrowOutcome",
        ["rolledDice"],
        "battleAreaShape",
      ),
      attackActionAreaSaveDamageReplacementResolveWithoutFillRoute(
        ["rolledDice"],
        "battleSavingThrowOutcome",
      ),
      attackActionAreaSaveDamageReplacementResolveWithoutFillRoute(
        ["rolledDice"],
        "battleDamageType",
      ),
      attackActionAreaSaveDamageReplacementResolveRoute(
        "rolledDice",
        [],
        "battleDamageRoll",
      ),
      attackActionAreaSaveDamageReplacementResolveWithoutFillRoute(
        [],
        "battleHitPoint",
      ),
      attackActionAreaSaveDamageReplacementResolveWithoutFillRoute(
        [],
        "battleFeatureResource",
      ),
      attackActionAreaSaveDamageReplacementResolveWithoutFillRoute(
        [],
        "battleAttackActionProcedure",
      ),
    ]);

    const openedExtraAttack = resolvedBreathWeaponPublicRoute(
      breathWeaponBattle({ extraAttack: true }),
      {
        outcomes: [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ],
        areaTargetIds: [spellTargetId],
        damageRolls: [5, 5],
      },
    );
    expect(openedExtraAttack).toEqual([
      battleReducerStartRouteEvent(),
      attackActionAreaSaveDamageReplacementDiscoverRoute([
        "savingThrowOutcome",
      ]),
      attackActionAreaSaveDamageReplacementResolveRoute(
        "savingThrowOutcome",
        ["rolledDice"],
        "battleAreaShape",
      ),
      attackActionAreaSaveDamageReplacementResolveWithoutFillRoute(
        ["rolledDice"],
        "battleSavingThrowOutcome",
      ),
      attackActionAreaSaveDamageReplacementResolveWithoutFillRoute(
        ["rolledDice"],
        "battleDamageType",
      ),
      attackActionAreaSaveDamageReplacementResolveRoute(
        "rolledDice",
        [],
        "battleDamageRoll",
      ),
      attackActionAreaSaveDamageReplacementResolveWithoutFillRoute(
        [],
        "battleHitPoint",
      ),
      attackActionAreaSaveDamageReplacementResolveWithoutFillRoute(
        [],
        "battleFeatureResource",
      ),
      {
        kind: "discoverBattleActs",
        subject: "weaponAttack",
        holes: ["targetChoice"],
        owner: "battleAttackActionProcedure",
      },
    ]);

    const missingResourceSession = breathWeaponBattle({
      usesRemaining: 0,
    });
    const missingResourceState = missingResourceSession.state;
    const missingResource = resolveBattleSubject({
      state: missingResourceState,
      subject: breathWeaponSubjectForSession(missingResourceSession),
      fills: [],
    });
    expectRefusal(missingResource, NO_USES_REMAINING);
    expect([
      battleReducerStartRouteEvent(),
      ...(missingResource.routeEvents ?? []),
    ]).toEqual([
      battleReducerStartRouteEvent(),
      attackActionAreaSaveDamageReplacementResolveWithoutFillRoute(
        [],
        "battleFeatureResource",
      ),
    ]);

    const mismatchedAreaSession = breathWeaponBattle();
    const mismatchedAreaState = mismatchedAreaSession.state;
    const mismatchedAreaAct = breathWeaponPublicAct(mismatchedAreaSession);
    const mismatchedArea = resolveBreathWeaponSave(mismatchedAreaState, {
      outcomes: [
        {
          targetId: spellTargetId,
          succeeded: false,
          withoutRoll: true as const,
        },
      ],
      areaTargetIds: [spellTargetId, secondTargetId],
    });
    expectRefusal(mismatchedArea, AREA_NOT_COVERED);
    expect([
      battleReducerStartRouteEvent(),
      ...(mismatchedAreaAct.routeEvents ?? []),
      ...(mismatchedArea.routeEvents ?? []),
    ]).toEqual([
      battleReducerStartRouteEvent(),
      attackActionAreaSaveDamageReplacementDiscoverRoute([
        "savingThrowOutcome",
      ]),
      attackActionAreaSaveDamageReplacementResolveRoute(
        "savingThrowOutcome",
        ["savingThrowOutcome"],
        "battleAreaShape",
      ),
    ]);

    const invalidDamageRoll = invalidDamageRollPublicRoute(
      breathWeaponBattle(),
      {
        outcomes: [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ],
        areaTargetIds: [spellTargetId],
        damageRolls: [11, 4],
      },
    );
    expect(invalidDamageRoll).toEqual([
      battleReducerStartRouteEvent(),
      attackActionAreaSaveDamageReplacementDiscoverRoute([
        "savingThrowOutcome",
      ]),
      attackActionAreaSaveDamageReplacementResolveRoute(
        "savingThrowOutcome",
        ["rolledDice"],
        "battleAreaShape",
      ),
      attackActionAreaSaveDamageReplacementResolveWithoutFillRoute(
        ["rolledDice"],
        "battleSavingThrowOutcome",
      ),
      attackActionAreaSaveDamageReplacementResolveWithoutFillRoute(
        ["rolledDice"],
        "battleDamageType",
      ),
      attackActionAreaSaveDamageReplacementResolveRoute(
        "rolledDice",
        ["rolledDice"],
        "battleDamageRoll",
      ),
    ]);
  });

  test("discovers Breath Weapon from selected Draconic Ancestry source facts", () => {
    const session = breathWeaponBattle();
    const state = session.state;
    const act = breathWeaponAct(state);

    expect(act.subject).toMatchObject({
      tag: "unitFeature",
      actorId: spellCasterId,
      procedureRef: requireCharacterUnitProcedureRefForTest(
        session,
        spellCasterId,
        speciesDragonbornBreathWeaponUnitId,
      ),
    });
    expect(requireHole(act.initialHoles, "savingThrowOutcome")).toMatchObject({
      ability: "dex",
      dc: { kind: "fixed", dc: 11 },
      targetIds: expect.arrayContaining([spellTargetId, secondTargetId]),
    });
  });

  test("resolves Dexterity saves, rolls selected ancestry damage, and spends one use", () => {
    const state = breathWeaponBattle().state;
    const pendingDamage = resolveBreathWeaponSave(state, {
      outcomes: [
        {
          targetId: spellTargetId,
          succeeded: false,
          withoutRoll: true as const,
        },
        {
          targetId: secondTargetId,
          succeeded: true,
          withoutRoll: true as const,
        },
      ],
      areaTargetIds: [spellTargetId, secondTargetId],
    });
    expect(pendingDamage).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [
          expect.objectContaining({
            kind: "rolledDice",
            label: "Area damage replacement (2d10)",
          }),
        ],
      },
    });
    if (pendingDamage.tag !== "needsHoles") {
      throw new Error("Expected Breath Weapon to request a damage roll.");
    }

    const damage = requireHole(
      battleResolutionHolesForTest(pendingDamage),
      "rolledDice",
    );
    const resolved = recordResolvedState(
      resolveBattleSubject({
        state,
        subject: breathWeaponSubject(state),
        fills: [
          breathWeaponSavingThrowFill(
            requireHole(
              breathWeaponAct(state).initialHoles,
              "savingThrowOutcome",
            ),
            [
              {
                targetId: spellTargetId,
                succeeded: false,
                withoutRoll: true as const,
              },
              {
                targetId: secondTargetId,
                succeeded: true,
                withoutRoll: true as const,
              },
            ],
            [spellTargetId, secondTargetId],
          ),
          rolledDiceFill(damage, [6, 4]),
        ],
      }),
    );

    expect(currentHp(resolved, spellTargetId)).toBe(10);
    expect(currentHp(resolved, secondTargetId)).toBe(15);
    expect(breathWeaponUsesRemaining(resolved)).toBe(2);
    expect(resolved.currentTurnResources.actionResources).toHaveLength(0);
  });

  test("opens the remaining Extra Attack slot after replacing the first attack", () => {
    const session = breathWeaponBattle({ extraAttack: true });
    const state = session.state;
    const resolved = recordResolvedState(
      resolveBreathWeapon(state, {
        outcomes: [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ],
        areaTargetIds: [spellTargetId],
        damageRolls: [5, 5],
      }),
    );

    expect(resolved.currentTurnResources.actionResources).toEqual([
      expect.objectContaining({
        source: "classFeatureExtraAttack",
        sourceOwnerId: spellCasterId,
        sourceProcedureRef: requireCharacterUnitProcedureRefForTest(
          session,
          spellCasterId,
          fighterExtraAttackUnitId,
        ),
      }),
    ]);
  });

  test("rejects Saving Throw outcomes that do not match the table area", () => {
    const state = breathWeaponBattle().state;
    const result = resolveBreathWeaponSave(state, {
      outcomes: [
        {
          targetId: spellTargetId,
          succeeded: false,
          withoutRoll: true as const,
        },
      ],
      areaTargetIds: [spellTargetId, secondTargetId],
    });

    expect(result).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Area damage replacement Saving Throw outcomes must cover every table-supplied affected target.",
    });
  });
});

type TargetChoiceHole = Extract<BattleHole, { readonly kind: "targetChoice" }>;
type TargetFacts = NonNullable<
  Extract<BattleFill, { readonly kind: "targetChoice" }>["spatialFacts"]
>;

/** What Hellish Rebuke needs to know if this creature is the one damaged. */
function reactionFacts(
  hole: TargetChoiceHole,
  reactorId: CombatantId,
): TargetFacts {
  return damageSourceFactsAsAsked(hole, {
    nearSourceId: spellCasterId,
    reactorIds: [spellTargetId, secondTargetId],
    reactorSeesSource: true,
  }).filter((fact) => fact.reactorId === reactorId);
}

/** The second creature takes the mark's extra damage at this distance. */
function markedSecondaryTargetFill(
  hole: TargetChoiceHole,
  distanceFeet: number,
  extraFacts: TargetFacts = [],
) {
  const request = hole.visibleSecondaryDamageTargetRequest;
  if (request === undefined) {
    throw new Error("Expected a question about the second creature.");
  }
  const { rangeFromOriginalTargetFeet: _asked, ...fact } = request;
  return targetFill(hole, secondTargetId, [
    {
      ...fact,
      targetId: secondTargetId,
      distanceFromOriginalTargetFeet: movementFeet(distanceFeet),
    },
    ...extraFacts,
  ]);
}

const earlyReadiedCasterId = combatantId("early-ready-caster");
const lateReadiedCasterId = combatantId("late-ready-caster");
const earlyReadiedVictimId = combatantId("early-ready-victim");
const lateReadiedVictimId = combatantId("late-ready-victim");

function clericMagicInitiateGuidingBolt() {
  const feat = unitLibrary.requireUnit("feat_magic_initiate_cleric");
  const cleric = unitLibrary.requireUnit("class_cleric");
  if (
    feat.kind !== "feat" ||
    feat.mechanics.family !== "magic_initiate" ||
    cleric.kind !== "class" ||
    cleric.className !== "cleric" ||
    cleric.spellcasting === undefined
  )
    throw new Error(
      "Expected Magic Initiate (Cleric) and its published spell list.",
    );
  const spell = spellRecord("guiding_bolt");
  return {
    resource: {
      unit: feat,
      spellAccessFreeCast: { spellId: spell.id, count: 1 },
      usesRemaining: 1,
    },
    access: {
      source: {
        tag: "feat",
        sourceUnit: feat,
        spellList: {
          className: cleric.className,
          ...classSpellListForSpellcastingClassRecord(cleric),
        },
      },
      spellcastingAbilityModifier: 3,
      cantrips: [spellRecord("light"), spellRecord("sacred_flame")],
      levelOneSpell: spell,
    },
  } as const;
}

function zeroAbilityMasteredGreataxeAttack() {
  const unit = unitLibrary.requireUnit("weapon_greataxe");
  if (unit.kind !== "weapon") {
    throw new Error("Expected Greataxe weapon Unit.");
  }
  return {
    ...testGreataxeAttack(abilityModifier(0)),
    ...Result.getOrThrow(
      admitResolvedCharacterWeaponAttackExecutionWeapon(
        Result.getOrThrow(resolveWeaponMasteryReference(unit, unitLibrary)),
        battleObjectId(`main:${unit.id}`),
        greataxeWeaponMasterySelections(),
      ),
    ),
  };
}

function breathWeaponBattle(
  input: {
    readonly markedSecondaryDamage?: true;
    readonly guidingBolt?: true;
    readonly concentratingTarget?: boolean;
    readonly damageReactions?: true | "primary";
    readonly readiedChildren?: true;
    readonly cleave?: true;
    readonly cunning?: true;
    readonly extraAttack?: boolean;
    readonly usesRemaining?: number;
  } = {},
): BattleRuntimeSession {
  const initiate = input.guidingBolt
    ? clericMagicInitiateGuidingBolt()
    : undefined;
  const result = startBattle({
    battleId: battleId("dragonborn-breath-weapon-runtime"),
    combatants: [
      characterCreature({
        combatantId: spellCasterId,
        displayName: "Dragonborn Fighter",
        initiative: 20,
        ...(input.markedSecondaryDamage
          ? {
              attack: input.cleave
                ? zeroAbilityMasteredGreataxeAttack()
                : zeroAbilityWeaponAttack(
                    input.cunning ? "weapon_shortsword" : "weapon_longsword",
                  ),
              ...(input.cleave
                ? {
                    weaponMasteries: greataxeWeaponMasterySelections(),
                    // Heavy weapons need Strength 13 (equipment.md:74).
                    d20Statistics: testCharacterD20Statistics({ str: 13 }),
                  }
                : {}),
              classLevels: [
                { className: "ranger" as const, level: classLevel(11) },
                { className: "fighter" as const, level: classLevel(2) },
                ...(input.cunning
                  ? [{ className: "rogue" as const, level: classLevel(5) }]
                  : []),
              ],
              ...(input.cunning
                ? {
                    unitFeatures: [
                      sneakAttackFeature({ classLevel: 5 }),
                      cunningStrikeFeature(),
                    ],
                  }
                : {}),
              spellcasting: {
                ...wizardSpellcasting({
                  cantrips:
                    initiate === undefined ? [spellRecord("ray_of_frost")] : [],
                  preparedSpells: [spellRecord("hunters_mark")],
                }),
                ...(initiate === undefined
                  ? {}
                  : { spellAccesses: [initiate.access] }),
                spellcastingSource: {
                  tag: "classSpellcasting" as const,
                  className: "ranger" as const,
                  abilityModifier: 3,
                },
              },
            }
          : {
              classLevels: [
                { className: "fighter" as const, level: classLevel(5) },
              ],
            }),
        characterUnitRefs: [
          breathWeaponUnitRef(),
          ...(input.cleave ? masteryCleaveUnitRefs() : []),
          ...(input.cunning ? cunningStrikeUnitRefs() : []),
          ...(input.markedSecondaryDamage
            ? [syntheticMarkedDamageFeature()]
            : []),
          ...(input.extraAttack === true ? [extraAttackBattleUnitRef()] : []),
        ],
        resources: [
          ...(input.markedSecondaryDamage ? [actionSurgeResource()] : []),
          ...(initiate === undefined ? [] : [initiate.resource]),
          {
            unit: breathWeaponUnit,
            ...(input.usesRemaining === undefined
              ? {}
              : { usesRemaining: input.usesRemaining }),
          },
        ],
      }),
      characterCreature({
        combatantId: spellTargetId,
        displayName: "Failed Save Target",
        ...(input.damageReactions
          ? {
              ...(input.damageReactions === "primary"
                ? {
                    classLevels: [
                      { className: "warlock" as const, level: classLevel(3) },
                    ],
                  }
                : {}),
              spellcasting: {
                ...wizardSpellcasting({
                  cantrips: [],
                  preparedSpells: [spellRecord("hellish_rebuke")],
                  spellSlots: [{ spellLevel: 2, count: 1 }],
                }),
                ...(input.damageReactions === "primary"
                  ? {
                      spellcastingSource: {
                        tag: "classSpellcasting" as const,
                        className: "warlock" as const,
                        abilityModifier: 3,
                      },
                    }
                  : {}),
              },
            }
          : input.concentratingTarget
            ? {
                spellcasting: wizardSpellcasting({
                  cantrips: [],
                  preparedSpells: [spellRecord("hunters_mark")],
                }),
              }
            : {}),
        initiative: 10,
        currentHp: 20,
        maxHp: 20,
      }),
      characterCreature({
        combatantId: secondTargetId,
        displayName: "Successful Save Target",
        ...(input.damageReactions === true
          ? {
              spellcasting: wizardSpellcasting({
                cantrips: [],
                preparedSpells: [
                  spellRecord("hellish_rebuke"),
                  spellRecord("hunters_mark"),
                ],
                spellSlots: [
                  { spellLevel: 1, count: 1 },
                  { spellLevel: 2, count: 1 },
                ],
              }),
            }
          : {}),
        initiative: input.readiedChildren ? 40 : 9,
        currentHp: 20,
        maxHp: 20,
      }),
      ...(input.readiedChildren
        ? [
            characterCreature({
              combatantId: earlyReadiedCasterId,
              displayName: "Early Ready caster",
              initiative: 35,
              spellcasting: wizardSpellcasting({
                cantrips: [spellRecord("acid_splash")],
              }),
            }),
            characterCreature({
              combatantId: lateReadiedCasterId,
              displayName: "Late Ready caster",
              initiative: 30,
              spellcasting: wizardSpellcasting({
                cantrips: [spellRecord("ray_of_frost")],
              }),
            }),
            characterCreature({
              combatantId: earlyReadiedVictimId,
              displayName: "Early Ready target",
              initiative: 8,
              currentHp: 20,
              maxHp: 20,
            }),
            characterCreature({
              combatantId: lateReadiedVictimId,
              displayName: "Late Ready target",
              initiative: 7,
              currentHp: 20,
              maxHp: 20,
            }),
          ]
        : []),
    ],
  });
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success;
}

function projectBattleState(
  state: BattleState,
  lastResult: BreathWeaponLastResult,
): BreathWeaponProjection {
  return {
    targetHp: currentHp(state, spellTargetId),
    secondTargetHp: currentHp(state, secondTargetId),
    breathWeaponUsesRemaining: breathWeaponUsesRemaining(state),
    actionResourcesRemaining: state.currentTurnResources.actionResources.length,
    lastResult,
  };
}

function breathWeaponAct(state: BattleState) {
  const act = discoverBattleActCandidates(state).find(
    (candidate) =>
      candidate.subject.tag === "unitFeature" &&
      candidate.subject.actorId === spellCasterId,
  );
  if (act === undefined) {
    throw new Error("Expected Breath Weapon act.");
  }
  return act;
}

function breathWeaponPublicAct(session: BattleRuntimeSession) {
  const act = discoverBattleActs(session).find(
    (candidate) =>
      candidate.subject.tag === "unitFeature" &&
      candidate.subject.actorId === spellCasterId,
  );
  if (act === undefined) {
    throw new Error("Expected presented Breath Weapon act.");
  }
  return act;
}

function breathWeaponSubject(state: BattleState) {
  return breathWeaponAct(state).subject;
}

function breathWeaponSubjectForSession(session: BattleRuntimeSession) {
  return {
    tag: "unitFeature" as const,
    actorId: spellCasterId,
    procedureRef: requireCharacterUnitProcedureRefForTest(
      session,
      spellCasterId,
      speciesDragonbornBreathWeaponUnitId,
    ),
  };
}

function resolveBreathWeapon(
  state: BattleState,
  input: {
    readonly outcomes: readonly {
      readonly targetId: CombatantId;
      readonly succeeded: boolean;
      readonly withoutRoll: true;
    }[];
    readonly areaTargetIds: readonly CombatantId[];
    readonly damageRolls: readonly number[];
  },
): BattleResolutionResult {
  const save = requireHole(
    breathWeaponAct(state).initialHoles,
    "savingThrowOutcome",
  );
  const pendingDamage = resolveBattleSubject({
    state,
    subject: breathWeaponSubject(state),
    fills: [
      breathWeaponSavingThrowFill(save, input.outcomes, input.areaTargetIds),
    ],
  });
  if (pendingDamage.tag !== "needsHoles") {
    return pendingDamage;
  }
  const damage = requireHole(
    battleResolutionHolesForTest(pendingDamage),
    "rolledDice",
  );
  return resolveBattleSubject({
    state,
    subject: breathWeaponSubject(state),
    fills: [
      breathWeaponSavingThrowFill(save, input.outcomes, input.areaTargetIds),
      rolledDiceFill(damage, input.damageRolls),
    ],
  });
}

function resolvedBreathWeaponPublicRoute(
  session: BattleRuntimeSession,
  input: {
    readonly outcomes: readonly {
      readonly targetId: CombatantId;
      readonly succeeded: boolean;
      readonly withoutRoll: true;
    }[];
    readonly areaTargetIds: readonly CombatantId[];
    readonly damageRolls: readonly number[];
  },
): readonly BattleReducerRouteEvent[] {
  const state = session.state;
  const act = breathWeaponPublicAct(session);
  const save = requireHole(act.initialHoles, "savingThrowOutcome");
  const savingThrowFill = breathWeaponSavingThrowFill(
    save,
    input.outcomes,
    input.areaTargetIds,
  );
  const pendingDamage = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [savingThrowFill],
  });
  if (pendingDamage.tag !== "needsHoles") {
    throw new Error(`Expected Breath Weapon damage roll: ${pendingDamage.tag}`);
  }
  const damage = requireHole(
    battleResolutionHolesForTest(pendingDamage),
    "rolledDice",
  );
  const resolved = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [savingThrowFill, rolledDiceFill(damage, input.damageRolls)],
  });
  recordResolvedState(resolved);
  return [
    battleReducerStartRouteEvent(),
    ...(act.routeEvents ?? []),
    ...(pendingDamage.routeEvents ?? []),
    ...(resolved.routeEvents ?? []),
  ];
}

function invalidDamageRollPublicRoute(
  session: BattleRuntimeSession,
  input: {
    readonly outcomes: readonly {
      readonly targetId: CombatantId;
      readonly succeeded: boolean;
      readonly withoutRoll: true;
    }[];
    readonly areaTargetIds: readonly CombatantId[];
    readonly damageRolls: readonly number[];
  },
): readonly BattleReducerRouteEvent[] {
  const state = session.state;
  const act = breathWeaponPublicAct(session);
  const save = requireHole(act.initialHoles, "savingThrowOutcome");
  const savingThrowFill = breathWeaponSavingThrowFill(
    save,
    input.outcomes,
    input.areaTargetIds,
  );
  const pendingDamage = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [savingThrowFill],
  });
  if (pendingDamage.tag !== "needsHoles") {
    throw new Error(`Expected Breath Weapon damage roll: ${pendingDamage.tag}`);
  }
  const damage = requireHole(
    battleResolutionHolesForTest(pendingDamage),
    "rolledDice",
  );
  const invalid = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [savingThrowFill, rolledDiceFill(damage, input.damageRolls)],
  });
  expectRefusal(invalid, ROLL_OUTSIDE_THE_DIE);
  return [
    battleReducerStartRouteEvent(),
    ...(act.routeEvents ?? []),
    ...(pendingDamage.routeEvents ?? []),
    ...(invalid.routeEvents ?? []),
  ];
}

function attackActionAreaSaveDamageReplacementDiscoverRoute(
  holes: readonly BattleReducerRouteHole[],
): BattleReducerRouteEvent {
  return {
    kind: "discoverBattleActs",
    subject: "attackActionAreaSaveDamageReplacement",
    holes,
    owner: "battleFeatureResource",
  };
}

function attackActionAreaSaveDamageReplacementResolveRoute(
  fill: "savingThrowOutcome" | "rolledDice",
  holes: readonly BattleReducerRouteHole[],
  owner: BattleReducerRouteOwnerGroup,
): BattleReducerRouteEvent {
  return {
    kind: "resolveBattleSubject",
    subject: "attackActionAreaSaveDamageReplacement",
    fill,
    holes,
    owner,
  };
}

function attackActionAreaSaveDamageReplacementResolveWithoutFillRoute(
  holes: readonly BattleReducerRouteHole[],
  owner: BattleReducerRouteOwnerGroup,
): BattleReducerRouteEvent {
  return {
    kind: "resolveBattleSubjectWithoutFill",
    subject: "attackActionAreaSaveDamageReplacement",
    holes,
    owner,
  };
}

function resolveBreathWeaponSave(
  state: BattleState,
  input: {
    readonly outcomes: readonly {
      readonly targetId: CombatantId;
      readonly succeeded: boolean;
      readonly withoutRoll: true;
    }[];
    readonly areaTargetIds: readonly CombatantId[];
  },
): BattleResolutionResult {
  return resolveBattleSubject({
    state,
    subject: breathWeaponSubject(state),
    fills: [
      breathWeaponSavingThrowFill(
        requireHole(breathWeaponAct(state).initialHoles, "savingThrowOutcome"),
        input.outcomes,
        input.areaTargetIds,
      ),
    ],
  });
}

function breathWeaponSavingThrowFill(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  outcomes: readonly {
    readonly targetId: CombatantId;
    readonly succeeded: boolean;
    readonly withoutRoll: true;
  }[],
  areaTargetIds: readonly CombatantId[],
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  return {
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    value: {
      area: {
        originAnchorId: spellCasterId,
        affectedTargetIds: areaTargetIds,
      },
      outcomes,
    },
  };
}

function rolledDiceFill(
  hole: Extract<BattleHole, { readonly kind: "rolledDice" }>,
  rolls: readonly number[],
): Extract<BattleFill, { readonly kind: "rolledDice" }> {
  const [first, ...rest] = rolls;
  if (first === undefined) {
    throw new Error("Expected at least one die roll.");
  }
  return {
    kind: "rolledDice",
    holeId: hole.holeId,
    value: [
      {
        results: [DieRollResult(first), ...rest.map(DieRollResult)],
      },
    ],
  };
}

function breathWeaponUnitRef() {
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: parseSharedUnitId(speciesDragonbornBreathWeaponUnitId) },
    unit: breathWeaponUnit,
    sourceFacts: { draconicAncestryDamageType: "fire" },
  });
  const support = battleAttackActionAreaSaveDamageReplacementSupportForUnit({
    unit: breathWeaponUnit,
    draconicAncestryDamageType: "fire",
  });
  if (support === null || support === "unsupported") {
    throw new Error("Expected Breath Weapon support.");
  }
  expect(unitRef).toEqual(
    Result.succeed({
      unit: unitLibrary.requireUnit(speciesDragonbornBreathWeaponUnitId),
      supportProfiles: [support],
    }),
  );
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  return unitRef.success;
}

function recordResolvedState(result: BattleResolutionResult): BattleState {
  if (result.tag !== "resolved") {
    throw new Error(`Expected Breath Weapon to resolve: ${result.tag}`);
  }
  return result.state;
}

const NO_USES_REMAINING = {
  reason: "staleSubject",
  message: "Area damage replacement has no uses remaining.",
};
const AREA_NOT_COVERED = {
  reason: "invalidFill",
  message:
    "Area damage replacement Saving Throw outcomes must cover every table-supplied affected target.",
};
const ROLL_OUTSIDE_THE_DIE = {
  reason: "invalidFill",
  message: "filled die roll 11 is outside d10",
};

function expectRefusal(
  result: BattleResolutionResult,
  refusal: { readonly reason: string; readonly message: string },
): void {
  expect(result).toMatchObject({ tag: "invalid", ...refusal });
}

function currentHp(state: BattleState, combatantId: CombatantId): number {
  const combatant = state.combatants.get(combatantId);
  if (combatant === undefined) {
    throw new Error(`Expected combatant ${combatantId}.`);
  }
  return Number(combatant.hp);
}

function breathWeaponUsesRemaining(state: BattleState): number {
  const actor = state.combatants.get(spellCasterId);
  if (actor?.origin.kind !== "character") {
    throw new Error("Expected Dragonborn actor.");
  }
  const binding = actor.origin.execution.procedureBindings.find(
    (candidate) =>
      candidate.procedure.kind === "unitFeature" &&
      candidate.procedure.source.kind === "resourcePool" &&
      candidate.procedure.execution.kind ===
        "attackActionAreaSaveDamageReplacement",
  );
  if (
    binding === undefined ||
    binding.procedure.kind !== "unitFeature" ||
    binding.procedure.source.kind !== "resourcePool"
  ) {
    throw new Error("Expected Breath Weapon mechanical procedure.");
  }
  const resourcePoolRef = binding.procedure.source.resourcePoolRef;
  const resource = actor.origin.resources.find(
    (candidate) => candidate.resourcePoolRef === resourcePoolRef,
  );
  if (resource === undefined || !("usesRemaining" in resource)) {
    throw new Error("Expected Breath Weapon use-count resource.");
  }
  return Number(resource.usesRemaining);
}

test.each([false, true])(
  "a paid direct spell critical doubles only primary dice, primary Reaction %s",
  (reaction) => {
    const session = breathWeaponBattle({
      markedSecondaryDamage: true,
      guidingBolt: true,
      ...(reaction ? { damageReactions: "primary" as const } : {}),
    });
    const markRef = requireCharacterSpellProcedureRefForTest(
      session,
      spellCasterId,
      spellSlotInvocationRef("hunters_mark", 1, "markedDamageRider"),
    );
    const mark = discoverBattleActs(session).find(
      (act) =>
        act.subject.tag === "bonusActionSpell" &&
        act.subject.procedureRef === markRef,
    );
    if (mark === undefined) throw new Error("Expected the admitted mark.");
    const marked = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: mark.subject,
        fills: [
          targetFill(
            requireHole(mark.initialHoles, "targetChoice"),
            spellTargetId,
          ),
        ],
      }),
    ).state;
    const state = [spellCasterId, spellTargetId, secondTargetId].reduce(
      (state, actorId) => requireResolved(endTurn({ state, actorId })).state,
      marked,
    );
    const casterTurn = battleRuntimeSessionForTest({
      state,
      context: session.context,
    });
    const admitted =
      casterTurn.context.characters.get(
        spellCasterId,
      )?.spellPresentationSources;
    const slotCast = admitted?.find(
      ({ invocation }) =>
        invocation.spell.id === "guiding_bolt" &&
        invocation.procedure === "spellAttackDamage" &&
        invocation.spell.castingSource.tag === "spellAccess" &&
        invocation.resource.tag === "spellSlot" &&
        Number(invocation.resource.slotLevel) === 1,
    );
    expect(
      admitted?.some(
        ({ invocation }) =>
          invocation.spell.id === "guiding_bolt" &&
          invocation.spell.castingSource.tag === "classSpellcasting",
      ),
    ).toBe(false);
    if (slotCast === undefined)
      throw new Error("Expected the slot-funded Magic Initiate cast.");
    const spell = discoverBattleActs(casterTurn).find(
      ({ subject }) =>
        subject.tag === "actionSpell" &&
        subject.mode.tag === "cast" &&
        subject.procedureRef === slotCast.procedureRef,
    );
    if (spell?.subject.tag !== "actionSpell")
      throw new Error("Expected the discovered feat cast.");
    const subject = spell.subject;
    const resolve = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state, subject, fills });
    const spellChoice = requireHole(spell.initialHoles, "targetChoice");
    const selectedPrimary = targetFill(spellChoice, spellTargetId);
    const target = reaction
      ? {
          ...selectedPrimary,
          spatialFacts: [
            ...(selectedPrimary.spatialFacts ?? []),
            ...reactionFacts(spellChoice, spellTargetId),
          ],
        }
      : selectedPrimary;
    const attack = requireResultHole(resolve([target]), "attackRoll");
    const critical = attackRollFill(attack, {
      total: 20 + attack.attackBonus,
      naturalD20: 20,
    });
    const damage = requireResultHole(resolve([target, critical]), "rolledDice");
    const primary = [
      target,
      critical,
      damageRollFillWithGroups(damage, [
        [1, 1, 1, 1, 1, 1, 1, 1],
        [1, 2],
      ]),
    ];
    const offered = resolve(primary);
    if (offered.tag !== "needsHoles")
      throw new Error(
        "Expected the Hunter decision before paying for the spell.",
      );
    const decision = requireResultHole(offered, "unitFeatureDecision");
    const casterSlots = (state: BattleState) => {
      const hunter = state.combatants.get(spellCasterId);
      if (hunter?.origin.kind !== "character")
        throw new Error("Expected the Hunter.");
      return hunter.origin.spellcasting?.spellSlots.find(
        (slot) => slot.spellLevel === 1,
      )?.expended;
    };
    expect(casterSlots(offered.state)).toBe(1);
    expect(canSpendAction(offered.state.currentTurnResources, "magic")).toBe(
      true,
    );
    expect(offered.state.combatants.get(spellTargetId)?.hp).toBe(20);
    const use = unitFeatureDecisionFill(decision, "use");
    const missed = attackRollFill(attack, {
      total: 1 + attack.attackBonus,
      naturalD20: 1,
    });
    expect(resolve([target, missed, use])).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
    });
    const choice = requireResultHole(
      resolve([...primary, use]),
      "targetChoice",
    );
    const feature = requireCharacterUnitProcedureRefForTest(
      session,
      spellCasterId,
      "synthetic_mark_echo",
    );
    const select = markedSecondaryTargetFill(choice, 30);
    const prefix = [...primary, use, select];
    const roll = requireResultHole(resolve(prefix), "rolledDice");
    const doubledSecondary = damageRollFillWithGroups(roll, [[2, 3]]);
    expect(resolve([...prefix, doubledSecondary])).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
    });
    const secondary = rolledDiceFill(roll, [3]);
    const direct = settleBattleRuntimeTransaction({
      session: casterTurn,
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject,
        fills: [...prefix, secondary],
      },
    });
    const pending = settleBattleRuntimeTransaction({
      session: casterTurn,
      transaction: null,
      operation: { kind: "ordinarySubject", subject, fills: prefix },
    });
    if (pending.tag !== "needsHoles")
      throw new Error("Expected a pending secondary damage roll.");
    const saved = retainBattleRuntimeContinuation(
      pending.resolution.session,
      pending.transaction,
    );
    if (Result.isFailure(saved)) throw new Error(saved.failure);
    const restored = restoreBattleRuntimeContinuation(
      structuredClone(saved.success),
    );
    if (Result.isFailure(restored)) throw new Error(restored.failure);
    const replayed = settleBattleRuntimeTransaction({
      ...restored.success,
      operation: { kind: "ordinarySubject", subject, fills: [secondary] },
    });
    function finish(result: typeof replayed, reopenPaid: boolean) {
      if (!reaction) {
        if (result.tag !== "settled")
          throw new Error("Expected the uninterrupted spell to settle.");
        return result.session.state;
      }
      if (
        result.tag !== "needsHoles" ||
        result.resolution.envelope.frontier.kind !== "interruptDecision"
      )
        throw new Error("Expected the paid primary after-damage Reaction.");
      const paid = result.resolution.session.state;
      expect(casterSlots(paid)).toBe(2);
      expect(canSpendAction(paid.currentTurnResources, "magic")).toBe(false);
      expect(paid.currentTurnResources.spellSlotUsesThisTurn).toHaveLength(1);
      expect(paid.combatants.get(spellTargetId)?.hp).toBe(9);
      expect(paid.combatants.get(secondTargetId)?.hp).toBe(20);
      expect(
        paid.combatants
          .get(spellTargetId)
          ?.activeEffects.some(
            (effect) => effect.kind === "nextAttackRollAgainstSelf",
          ),
      ).toBe(true);
      expect(paid.interruptStack.at(-1)).toMatchObject({
        kind: "interruptCheckpoint",
        frame: {
          trigger: "afterDamage",
          damagedId: spellTargetId,
          damageSourceId: spellCasterId,
          continuation: { kind: "afterDamageSequence" },
        },
      });
      const decision = result.resolution.envelope.frontier.decisionHole;
      expect(decision.eligibleResponders).toEqual([spellTargetId]);
      const operation = {
        kind: "interruptDecision" as const,
        fill: interruptDecisionFill(decision, {
          kind: "decline",
          responderId: spellTargetId,
        }),
      };
      const live = settleBattleRuntimeTransaction({
        session: result.resolution.session,
        transaction: result.transaction,
        operation,
      });
      if (live.tag !== "settled")
        throw new Error(
          "Expected the secondary damage after the primary reactor declined.",
        );
      if (!reopenPaid) return live.session.state;
      const save = retainBattleRuntimeContinuation(
        result.resolution.session,
        result.transaction,
      );
      if (Result.isFailure(save)) throw new Error(save.failure);
      const reopened = restoreBattleRuntimeContinuation(
        structuredClone(save.success),
      );
      if (Result.isFailure(reopened)) throw new Error(reopened.failure);
      const after = settleBattleRuntimeTransaction({
        ...reopened.success,
        operation,
      });
      if (after.tag !== "settled")
        throw new Error(
          "Expected secondary damage after restoring the paid primary window.",
        );
      expect(after.session.state).toEqual(live.session.state);
      return after.session.state;
    }
    const settled = finish(replayed, true);
    expect(settled).toEqual(finish(direct, false));
    expect(settled.combatants.get(spellTargetId)?.hp).toBe(9);
    expect(settled.combatants.get(secondTargetId)?.hp).toBe(17);
    expect(casterSlots(settled)).toBe(2);
    expect(canSpendAction(settled.currentTurnResources, "magic")).toBe(false);
    expect(settled.currentTurnResources.spellSlotUsesThisTurn).toHaveLength(1);
    expect(
      settled.currentTurnResources.markedDamageSecondaryTargetUses,
    ).toEqual([feature]);
  },
);
