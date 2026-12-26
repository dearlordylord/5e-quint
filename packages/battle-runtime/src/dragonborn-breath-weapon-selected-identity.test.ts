import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import {
  battleResolutionHolesForTest,
  interruptDecisionFill,
  requireCharacterSpellProcedureRefForTest,
  spellSlotInvocationRef,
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
  HEROIC_INSPIRATION_AVAILABLE,
  NO_HEROIC_INSPIRATION,
} from "@dnd/shared/game-facts";
import { HEROIC_INSPIRATION_REROLL_EFFECT_KIND } from "./battle-state-execution.ts";
import { requireCharacterUnitProcedureRefForTest } from "./battle-runtime.test-support.ts";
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
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
} from "./battle-runtime-transaction.ts";
import { battleReducerStartRouteEvent } from "./index.ts";
import {
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  fighterExtraAttackUnitId,
  speciesDragonbornBreathWeaponUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  discoverBattleActs,
  discoverBattleActCandidates,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import {
  breathWeaponBattle,
  secondTargetId,
  rolledDiceFill,
  markedSecondaryTargetFill,
  reactionFacts,
} from "./dragonborn-breath-weapon.test-support.ts";

// KERNEL-COVERAGE: parity-witness BATTLE.DAMAGE.HEROIC_INSPIRATION_WEAPON_DAMAGE_DIE
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.attack-action-area-save-damage-replacement
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3MSPEC-03-DRAGONBORN-BREATH-WEAPON-RUNTIME species_dragonborn_breath_weapon
// UNIT-IDENTITY-REPLAY: L3MSPEC-03-DRAGONBORN-BREATH-WEAPON-RUNTIME species_dragonborn_breath_weapon doResolveBreathWeapon doOpenExtraAttackSlot doRejectMissingResource doRejectMismatchedArea doRejectInvalidDamageRoll

type BreathWeaponLastResult =
  | "init"
  | "resolved"
  | "openedExtraAttack"
  | "rejectMissingResource"
  | "rejectMismatchedArea"
  | "rejectInvalidDamageRoll";

type BreathWeaponProjection = {
  readonly targetHp: number;
  readonly secondTargetHp: number;
  readonly breathWeaponUsesRemaining: number;
  readonly actionResourcesRemaining: number;
  readonly lastResult: BreathWeaponLastResult;
};

defineSelectedIdentityReplayWitness({
  describeLabel: "Dragonborn Breath Weapon selected identity replay",
  taskId: "L3MSPEC-03-DRAGONBORN-BREATH-WEAPON-RUNTIME",
  initialProjection: projectBattleState(breathWeaponBattle().state, "init"),
  expectedInitialProjection: {
    targetHp: 20,
    secondTargetHp: 20,
    breathWeaponUsesRemaining: 3,
    actionResourcesRemaining: 1,
    lastResult: "init",
  },
  units: [
    {
      unitId: speciesDragonbornBreathWeaponUnitId,
      procedures: [
        {
          projectionAfter: {
            targetHp: 10,
            secondTargetHp: 15,
            breathWeaponUsesRemaining: 2,
            actionResourcesRemaining: 0,
            lastResult: "resolved",
          },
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
          projectionAfter: {
            targetHp: 10,
            secondTargetHp: 20,
            breathWeaponUsesRemaining: 2,
            actionResourcesRemaining: 1,
            lastResult: "openedExtraAttack",
          },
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
          projectionAfter: {
            targetHp: 20,
            secondTargetHp: 20,
            breathWeaponUsesRemaining: 0,
            actionResourcesRemaining: 1,
            lastResult: "rejectMissingResource",
          },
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
          projectionAfter: {
            targetHp: 20,
            secondTargetHp: 20,
            breathWeaponUsesRemaining: 3,
            actionResourcesRemaining: 1,
            lastResult: "rejectMismatchedArea",
          },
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
          projectionAfter: {
            targetHp: 20,
            secondTargetHp: 20,
            breathWeaponUsesRemaining: 3,
            actionResourcesRemaining: 1,
            lastResult: "rejectInvalidDamageRoll",
          },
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
    expectRefusal(
      secondBreath([...primary, unitFeatureDecisionFill(decision, "decline")]),
      ANSWER_TO_AN_EARLIER_MARK,
    );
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
    expectRefusal(apply([...use, select(31)]), SECOND_CREATURE_TOO_FAR);
    const target = [...use, select(30)];
    const dice = requireResultHole(apply(target), "rolledDice");
    expectRefusal(
      apply([...target, rolledDiceFill(dice, [6, 6])]),
      WRONG_NUMBER_OF_DICE,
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

const ANSWER_TO_AN_EARLIER_MARK = {
  reason: "invalidFill",
  message: "Answer the current marked damage decision.",
};

const SECOND_CREATURE_TOO_FAR = {
  reason: "invalidFill",
  message:
    "Secondary damage requires the Hunter’s sight and the distance from the marked creature to the chosen creature.",
};

const WRONG_NUMBER_OF_DICE = {
  reason: "invalidFill",
  message: "filled dice count does not match current phase",
};

const NOTHING_DAMAGED = {
  reason: "invalidFill",
  message:
    "Marked damage answers require the spell to deal damage to a marked creature.",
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
    expectRefusal(resolve([target, missed, use]), NOTHING_DAMAGED);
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
    expectRefusal(resolve([...prefix, doubledSecondary]), WRONG_NUMBER_OF_DICE);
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
