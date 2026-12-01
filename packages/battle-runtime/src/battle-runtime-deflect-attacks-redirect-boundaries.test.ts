import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { statBlockId } from "@dnd/shared/game-facts";
import { Integer, PositiveInteger, classLevel } from "@dnd/shared/types";
import { Result, Schema } from "effect";
import { assert, describe, expect, test } from "vitest";

import {
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE,
  Hp,
  attackInitialTargetHole,
  attackRollFill,
  battleSubjectUsesOnlyStatBlockDamageComponentNotationForTest,
  attackRollHoleAfterTarget,
  battleRuntimeContextForStateForTest,
  battleId,
  characterBattleFeatureInitForTest,
  characterSeed,
  damageRollFill,
  damageRollFillWithGroups,
  discoverBattleActs,
  fighterId,
  findHole,
  goblinAttackSubject,
  goblinId,
  goblinScimitarHitReactionSetup,
  interruptDecisionFill,
  monkDeflectAttacksFocusResource,
  nonSpellExecutableProcedureEntry,
  reactionModifierChoice,
  battleFrontierInterruptDecisionForState,
  reactionModifierReductionRollFill,
  reactionModifierUnitRefWithProfile,
  requireHole,
  resolveBattleInterrupt,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  skeletonId,
  startBattleRight,
  statBlockAttackSubjectForTest,
  statBlockCreatureInit,
  statBlockRecord,
  targetFill,
  unitFeatureDecisionFill,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import { damageTypeChoiceFill } from "./unit-profile-admission-spell-fill.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { ReactionRollOrDamageReductionProcedureExecutionSchema } from "./battle-reducer/procedure-execution-codecs.ts";
import {
  BattleCheckpointFrontierEnvelopeSchema,
  battleCheckpointFrontierEnvelope,
} from "./index.ts";

describe("battle runtime: Deflect Attacks redirect boundaries", () => {
  test("encodes attack damage eligibility as a strict flat union", () => {
    const schema = ReactionRollOrDamageReductionProcedureExecutionSchema;
    const modifier = {
      kind: "attackDamageReduction",
      reduction: {
        kind: "dicePlusAbilityModifierPlusClassLevel",
        dieSize: 10,
        ability: "dex",
      },
    };
    const execution = {
      kind: "reactionRollOrDamageReduction",
      classLevel: 13,
    };

    const monk = deflectAttacksBattle({ monkLevel: 13 }).combatants.get(
      fighterId,
    );
    const focus =
      monk?.origin.kind === "character" ? monk.origin.resources[0] : undefined;
    if (focus === undefined) throw new Error("Expected the bound Focus pool.");
    const zeroDamageRedirect = {
      spends: { resourcePoolRef: focus.resourcePoolRef, amount: 1 },
      save: {
        ability: "dex",
        dc: { kind: "abilityPlusProficiency", base: 8, ability: "wis" },
      },
      damage: {
        dice: { dice: 2, dieSize: 10 },
        ability: "dex",
        damageType: "sameTypeDealtByAttack",
      },
      targetGate: {
        melee: "visibleWithin5Feet",
        ranged: "visibleWithin60FeetWithoutTotalCover",
      },
    };

    for (const eligibility of [
      {},
      { damageIncludes: [] },
      { damageIncludes: ["slashing"] },
      {
        damageIncludes: ["slashing"],
        acceptsAnyDamageType: true,
        zeroDamageRedirect,
      },
    ]) {
      const encoded = {
        ...execution,
        modifiers: [{ ...modifier, ...eligibility }],
      };
      expect(
        Schema.encodeSync(schema)(Schema.decodeUnknownSync(schema)(encoded)),
      ).toEqual(encoded);
    }

    for (const eligibility of [
      { acceptsAnyDamageType: true, zeroDamageRedirect },
      { damageIncludes: [], acceptsAnyDamageType: true, zeroDamageRedirect },
      {
        damageIncludes: ["slashing"],
        acceptsAnyDamageType: false,
        zeroDamageRedirect,
      },
      {
        damageFilter: { listedTypes: ["slashing"], acceptsAnyDamageType: true },
      },
      { damageIncludes: ["slashing"], acceptsAnyDamageType: true },
      {
        damageIncludes: ["slashing"],
        acceptsAnyDamageType: true,
        reduction: { kind: "halfDamage" },
        zeroDamageRedirect,
      },
    ]) {
      expect(
        Result.isFailure(
          Schema.decodeUnknownResult(schema)({
            ...execution,
            modifiers: [{ ...modifier, ...eligibility }],
          }),
        ),
      ).toBe(true);
    }
  });

  test.each([
    { monkLevel: 12, rogueLevel: false, offered: false },
    { monkLevel: 12, rogueLevel: true, offered: false },
    { monkLevel: 13, rogueLevel: false, offered: true },
  ])(
    "Force hit admission at Monk $monkLevel (Rogue level present: $rogueLevel)",
    ({ monkLevel, rogueLevel, offered }) => {
      const state = deflectAttacksBattle({
        monkLevel,
        rogueLevel,
        attacker: forceAttacker(),
      });
      const subject = statBlockAttackSubjectForTest(
        state,
        goblinId,
        "Force Strike",
        "actions",
      );
      const target = attackInitialTargetHole(state, subject);
      const attackRoll = attackRollHoleAfterTarget(
        state,
        target,
        subject,
        fighterId,
      );
      const result = resolveBattleSubject({
        state,
        subject,
        fills: [
          targetFill(target, fighterId),
          attackRollFill(attackRoll, { total: 20, naturalD20: 15 }),
        ],
      });
      if (result.tag !== "needsHoles") {
        throw new Error(`Expected attack continuation, got ${result.tag}.`);
      }
      const decision = battleFrontierInterruptDecisionForState(result.state);
      if (!offered) requireHole(result, "rolledDice");
      const choices = decision?.choices ?? [];
      expect(
        choices.some(
          (choice) =>
            choice.kind === "reactionModifier" &&
            choice.modifier.kind === "attackDamageReduction",
        ),
      ).toBe(offered);
    },
  );

  test.each([
    {
      name: "Scimitar",
      notation: "static",
      outcome: "damage",
      forceVulnerability: false,
      redirectedTargetHp: 2,
    },
    {
      name: "Force Strike",
      notation: "static",
      outcome: "damage",
      forceVulnerability: true,
      redirectedTargetHp: 0,
    },
    {
      name: "Force Strike",
      notation: "rolled",
      outcome: "damage",
      forceVulnerability: true,
      redirectedTargetHp: 0,
    },
    {
      name: "Force Strike",
      notation: "rolled",
      outcome: "damage",
      forceVulnerability: false,
      redirectedTargetHp: 2,
    },
    ...(["static", "rolled"] as const).flatMap((notation) =>
      (["decline", "save", "fail"] as const).map((outcome) => ({
        name: "Force Strike" as const,
        notation,
        forceVulnerability: outcome === "fail",
        redirectedTargetHp: 0,
        outcome,
      })),
    ),
  ] as const)(
    "$notation $name reaches redirect ($outcome, Force vulnerability: $forceVulnerability)",
    ({ name, notation, forceVulnerability, redirectedTargetHp, outcome }) => {
      const unit = unitLibrary.requireUnit("monk_deflect_attacks");
      const force = name === "Force Strike";
      const state = deflectAttacksBattle(
        force
          ? {
              monkLevel: 13,
              attacker: forceAttacker(outcome !== "damage"),
              forceVulnerability,
            }
          : undefined,
      );
      const subject = discoverBattleActs(
        battleRuntimeSessionForTest({
          state,
          context: battleRuntimeContextForStateForTest(state),
        }),
      ).find(
        (act) =>
          act.subject.tag === "action" &&
          act.subject.action === "attack" &&
          battleSubjectUsesOnlyStatBlockDamageComponentNotationForTest(
            act.subject,
            notation,
          ) &&
          act.presentation.kind === "attack" &&
          act.presentation.name === name,
      )?.subject;
      if (
        subject?.tag !== "action" ||
        subject.action !== "attack" ||
        !battleSubjectUsesOnlyStatBlockDamageComponentNotationForTest(
          subject,
          notation,
        )
      ) {
        throw new Error(`Expected the discovered ${notation} ${name} attack.`);
      }
      const target = attackInitialTargetHole(state, subject);
      const attackRoll = attackRollHoleAfterTarget(
        state,
        target,
        subject,
        fighterId,
      );
      const prefixFills = [
        targetFill(target, fighterId),
        attackRollFill(attackRoll, { total: 19, naturalD20: 15 }),
      ];
      const awaitingReaction = resolveBattleSubject({
        state,
        subject,
        fills: prefixFills,
      });
      if (awaitingReaction.tag !== "needsHoles") {
        throw new Error(
          `Expected the attack-hit Reaction window, got ${awaitingReaction.tag}${
            awaitingReaction.tag === "invalid"
              ? `: ${awaitingReaction.message}`
              : ""
          }.`,
        );
      }
      const choice = reactionModifierChoice(
        battleFrontierInterruptDecisionForState(awaitingReaction.state)!
          .choices,
        unit.id,
        "attackDamageReduction",
      );
      expect(choice.modifier).toMatchObject({
        zeroDamageRedirect: expect.objectContaining({ saveAbility: "dex" }),
      });
      const encoded = Schema.encodeSync(BattleCheckpointFrontierEnvelopeSchema)(
        battleCheckpointFrontierEnvelope(awaitingReaction.state),
      );
      expect(
        Result.isSuccess(
          Schema.decodeUnknownResult(BattleCheckpointFrontierEnvelopeSchema)(
            encoded,
          ),
        ),
      ).toBe(true);
      if (encoded.frontier.kind !== "interruptDecision") {
        throw new Error(
          "Expected the encoded Deflect Attacks Reaction frontier.",
        );
      }
      expect(
        Result.isFailure(
          Schema.decodeUnknownResult(BattleCheckpointFrontierEnvelopeSchema)({
            ...encoded,
            frontier: {
              ...encoded.frontier,
              trigger: "attackDamage",
              decisionHole: {
                ...encoded.frontier.decisionHole,
                trigger: "attackDamage",
              },
            },
          }),
        ),
      ).toBe(true);
      const afterReaction = resolveBattleInterrupt({
        state: awaitingReaction.state,
        fill: interruptDecisionFill(
          findHole(
            battleResolutionHolesForTest(awaitingReaction),
            "interruptDecision",
          ),
          {
            kind: "resolve",
            responderId: fighterId,
            choice: {
              kind: "reactionRollOrDamageReduction",
              procedureRef: choice.modifier.procedureRef,
              modifierKind: "attackDamageReduction",
              fills: [reactionModifierReductionRollFill(choice, 10)],
            },
          },
        ),
      });
      if (
        afterReaction.tag !== "needsHoles" ||
        choice.modifier.kind !== "attackDamageReduction" ||
        choice.modifier.zeroDamageRedirect === undefined
      ) {
        throw new Error(
          "Expected Deflect Attacks continuation and Focus cost.",
        );
      }
      const { resourcePoolRef } = choice.modifier.zeroDamageRedirect.spends;
      function monkFocus(current: typeof state) {
        const monk = current.combatants.get(fighterId);
        if (monk?.origin.kind !== "character") {
          throw new Error("Expected the redirecting Monk.");
        }
        return monk.origin.resources.find(
          (resource) => resource.resourcePoolRef === resourcePoolRef,
        )?.usesRemaining;
      }

      expect(state.combatants.get(fighterId)?.reactionAvailable).toBe(true);
      expect(
        afterReaction.state.combatants.get(fighterId)?.reactionAvailable,
      ).toBe(false);
      expect(monkFocus(afterReaction.state)).toBe(3);
      const redirectPrefix =
        notation === "rolled"
          ? [
              ...prefixFills,
              damageRollFillWithGroups(
                requireHole(afterReaction, "rolledDice"),
                outcome === "damage" ? [[4]] : [[4], [4]],
              ),
            ]
          : prefixFills;
      const awaitingRedirect =
        notation === "rolled"
          ? resolveBattleSubject({
              state: afterReaction.state,
              subject,
              fills: redirectPrefix,
            })
          : afterReaction;
      if (awaitingRedirect.tag !== "needsHoles") {
        throw new Error("Expected Deflect Attacks redirect holes.");
      }
      expect(monkFocus(awaitingRedirect.state)).toBe(3);
      expect(awaitingRedirect.state.combatants.get(fighterId)?.hp).toBe(Hp(12));
      expect(awaitingRedirect.state.combatants.get(skeletonId)?.hp).toBe(
        state.combatants.get(skeletonId)?.hp,
      );
      const decision = requireHole(awaitingRedirect, "unitFeatureDecision");
      expect(battleResolutionHolesForTest(awaitingRedirect)).toEqual([
        decision,
      ]);
      expect(decision.choices).toEqual(["use", "decline"]);
      const electionFills = [
        ...redirectPrefix,
        unitFeatureDecisionFill(
          decision,
          outcome === "decline" ? "decline" : "use",
        ),
      ];
      const afterElection = resolveBattleSubject({
        state: awaitingRedirect.state,
        subject,
        fills: electionFills,
      });
      function expectNoDamageOrSpend(settled: typeof state) {
        expect(monkFocus(settled)).toBe(3);
        expect(settled.combatants.get(fighterId)).toMatchObject({
          hp: Hp(12),
          reactionAvailable: false,
        });
        expect(settled.combatants.get(skeletonId)?.hp).toBe(
          state.combatants.get(skeletonId)?.hp,
        );
      }
      if (outcome === "decline") {
        expect(afterElection).toMatchObject({ tag: "resolved" });
        assert(afterElection.tag === "resolved");
        expectNoDamageOrSpend(afterElection.state);
        return;
      }

      assert(afterElection.tag === "needsHoles");
      const redirectTarget = targetFill(
        requireHole(afterElection, "targetChoice"),
        skeletonId,
        [
          {
            kind: "meleeRedirectTargetWithin5Feet",
            sourceId: fighterId,
            targetId: skeletonId,
          },
        ],
      );
      const awaitingSave = resolveBattleSubject({
        state: afterElection.state,
        subject,
        fills: [...electionFills, redirectTarget],
      });
      assert(awaitingSave.tag === "needsHoles");
      const save = savingThrowOutcomeFill(
        requireHole(awaitingSave, "savingThrowOutcome"),
        [
          {
            targetId: skeletonId,
            succeeded: outcome === "save",
            withoutRoll: true,
          },
        ],
      );
      const afterSave = resolveBattleSubject({
        state: awaitingSave.state,
        subject,
        fills: [...electionFills, redirectTarget, save],
      });
      let resolved = afterSave;
      if (outcome === "fail") {
        assert(afterSave.tag === "needsHoles");
        const type = requireHole(afterSave, "damageTypeChoice");
        expect(battleResolutionHolesForTest(afterSave)).toEqual([type]);
        expect(type.sourceProcedureRef).toEqual(choice.modifier.procedureRef);
        expect(new Set(type.choices)).toEqual(new Set(["force", "cold"]));
        expectNoDamageOrSpend(afterSave.state);
        const failedSavePrefix = [...electionFills, redirectTarget, save];
        const unrelatedType = resolveBattleSubject({
          state: afterSave.state,
          subject,
          fills: [...failedSavePrefix, damageTypeChoiceFill(type, "fire")],
        });
        expect(unrelatedType).toMatchObject({
          tag: "invalid",
          reason: "invalidFill",
          snapshot: afterSave.snapshot,
        });
        const tableFills = [
          ...failedSavePrefix,
          damageTypeChoiceFill(type, "force"),
        ];
        const awaitingDice = resolveBattleSubject({
          state: afterSave.state,
          subject,
          fills: tableFills,
        });
        assert(awaitingDice.tag === "needsHoles");
        const dice = requireHole(awaitingDice, "rolledDice");
        expect(battleResolutionHolesForTest(awaitingDice)).toEqual([dice]);
        expectNoDamageOrSpend(awaitingDice.state);
        resolved = resolveBattleSubject({
          state: awaitingDice.state,
          subject,
          fills: [...tableFills, damageRollFillWithGroups(dice, [[4, 4]])],
        });
      }
      if (outcome === "damage") {
        assert(afterSave.tag === "needsHoles");
        const redirectDamage = damageRollFillWithGroups(
          requireHole(afterSave, "rolledDice"),
          [[4, 4]],
        );
        resolved = resolveBattleSubject({
          state: afterSave.state,
          subject,
          fills: [...electionFills, redirectTarget, save, redirectDamage],
        });
        expect(
          resolveBattleSubject({
            state: awaitingRedirect.state,
            subject,
            fills: [...redirectPrefix, redirectTarget, save, redirectDamage],
          }),
        ).toEqual(resolved);
      }

      expect(resolved).toMatchObject({ tag: "resolved" });
      if (resolved.tag !== "resolved") return;
      expect(resolved.state.combatants.get(fighterId)?.hp).toBe(Hp(12));
      expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(
        outcome === "save"
          ? state.combatants.get(skeletonId)?.hp
          : Hp(redirectedTargetHp),
      );
      expect(resolved.state.combatants.get(fighterId)?.reactionAvailable).toBe(
        false,
      );
      expect(monkFocus(resolved.state)).toBe(2);
    },
  );

  test("zero damage resolves without redirect facts when the Monk has no Focus Points", () => {
    const unit = unitLibrary.requireUnit("monk_deflect_attacks");
    const state = deflectAttacksBattle({ focusUsesRemaining: 0 });
    const setup = goblinScimitarHitReactionSetup(state);
    if (setup.result.tag !== "needsHoles") {
      throw new Error("Expected Deflect Attacks Reaction window.");
    }
    const choice = reactionModifierChoice(
      battleFrontierInterruptDecisionForState(setup.result.state)!.choices,
      unit.id,
      "attackDamageReduction",
    );
    const afterReaction = resolveBattleInterrupt({
      state: setup.result.state,
      fill: interruptDecisionFill(
        findHole(
          battleResolutionHolesForTest(setup.result),
          "interruptDecision",
        ),
        {
          kind: "resolve",
          responderId: fighterId,
          choice: {
            kind: "reactionRollOrDamageReduction",
            procedureRef: choice.modifier.procedureRef,
            modifierKind: "attackDamageReduction",
            fills: [reactionModifierReductionRollFill(choice, 10)],
          },
        },
      ),
    });
    if (afterReaction.tag !== "needsHoles") {
      throw new Error("Expected attack damage roll.");
    }
    const damage = requireHole(afterReaction, "rolledDice");

    const resolved = resolveBattleSubject({
      state: afterReaction.state,
      subject: setup.subject,
      fills: [...setup.prefixFills, damageRollFill(damage, 6)],
    });

    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") return;
    expect(resolved.state.combatants.get(fighterId)?.hp).toBe(Hp(12));
  });

  test("a ranged Deflect Attacks redirect accepts its ranged spatial witness", () => {
    const unit = unitLibrary.requireUnit("monk_deflect_attacks");
    const state = deflectAttacksBattle();
    const subject = goblinAttackSubject(state, "Shortbow");
    const target = attackInitialTargetHole(state, subject);
    const attackRoll = attackRollHoleAfterTarget(
      state,
      target,
      subject,
      fighterId,
    );
    const prefixFills = [
      targetFill(target, fighterId),
      attackRollFill(attackRoll, { total: 20, naturalD20: 15 }),
    ];
    const awaitingReaction = resolveBattleSubject({
      state,
      subject,
      fills: prefixFills,
    });
    if (awaitingReaction.tag !== "needsHoles") {
      throw new Error("Expected Deflect Attacks Reaction window.");
    }
    const choice = reactionModifierChoice(
      battleFrontierInterruptDecisionForState(awaitingReaction.state)!.choices,
      unit.id,
      "attackDamageReduction",
    );
    const afterReaction = resolveBattleInterrupt({
      state: awaitingReaction.state,
      fill: interruptDecisionFill(
        findHole(
          battleResolutionHolesForTest(awaitingReaction),
          "interruptDecision",
        ),
        {
          kind: "resolve",
          responderId: fighterId,
          choice: {
            kind: "reactionRollOrDamageReduction",
            procedureRef: choice.modifier.procedureRef,
            modifierKind: "attackDamageReduction",
            fills: [reactionModifierReductionRollFill(choice, 10)],
          },
        },
      ),
    });
    if (afterReaction.tag !== "needsHoles") {
      throw new Error("Expected Shortbow damage roll.");
    }
    const damage = requireHole(afterReaction, "rolledDice");
    const awaitingRedirect = resolveBattleSubject({
      state: afterReaction.state,
      subject,
      fills: [...prefixFills, damageRollFill(damage, 6)],
    });
    if (awaitingRedirect.tag !== "needsHoles") {
      throw new Error("Expected Deflect Attacks redirect holes.");
    }

    const redirectPrefix = [
      ...prefixFills,
      damageRollFill(damage, 6),
      unitFeatureDecisionFill(
        requireHole(awaitingRedirect, "unitFeatureDecision"),
        "use",
      ),
    ];
    const awaitingTarget = resolveBattleSubject({
      state: awaitingRedirect.state,
      subject,
      fills: redirectPrefix,
    });
    assert(awaitingTarget.tag === "needsHoles");
    const selectedTarget = targetFill(
      requireHole(awaitingTarget, "targetChoice"),
      skeletonId,
      [
        {
          kind: "rangedRedirectTargetWithin60FeetWithoutTotalCover",
          sourceId: fighterId,
          targetId: skeletonId,
        },
      ],
    );
    const awaitingSave = resolveBattleSubject({
      state: awaitingTarget.state,
      subject,
      fills: [...redirectPrefix, selectedTarget],
    });
    assert(awaitingSave.tag === "needsHoles");
    const failedSave = savingThrowOutcomeFill(
      requireHole(awaitingSave, "savingThrowOutcome"),
      [{ targetId: skeletonId, succeeded: false, withoutRoll: true }],
    );
    const awaitingDice = resolveBattleSubject({
      state: awaitingSave.state,
      subject,
      fills: [...redirectPrefix, selectedTarget, failedSave],
    });
    assert(awaitingDice.tag === "needsHoles");
    const resolved = resolveBattleSubject({
      state: awaitingDice.state,
      subject,
      fills: [
        ...redirectPrefix,
        selectedTarget,
        failedSave,
        damageRollFillWithGroups(requireHole(awaitingDice, "rolledDice"), [
          [5, 5],
        ]),
      ],
    });

    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") return;
    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(Hp(0));
  });

  test("redirect choices retain the Monk and omit a creature already defeated", () => {
    const state = deflectAttacksBattle({ defeatedRedirectTarget: true });
    const setup = goblinScimitarHitReactionSetup(state);
    if (setup.result.tag !== "needsHoles") {
      throw new Error("Expected Deflect Attacks Reaction window.");
    }
    const unit = unitLibrary.requireUnit("monk_deflect_attacks");
    const choice = reactionModifierChoice(
      battleFrontierInterruptDecisionForState(setup.result.state)!.choices,
      unit.id,
      "attackDamageReduction",
    );
    const afterReaction = resolveBattleInterrupt({
      state: setup.result.state,
      fill: interruptDecisionFill(
        findHole(
          battleResolutionHolesForTest(setup.result),
          "interruptDecision",
        ),
        {
          kind: "resolve",
          responderId: fighterId,
          choice: {
            kind: "reactionRollOrDamageReduction",
            procedureRef: choice.modifier.procedureRef,
            modifierKind: "attackDamageReduction",
            fills: [reactionModifierReductionRollFill(choice, 10)],
          },
        },
      ),
    });
    if (afterReaction.tag !== "needsHoles") {
      throw new Error("Expected attack damage roll.");
    }
    const damage = requireHole(afterReaction, "rolledDice");
    const awaitingRedirect = resolveBattleSubject({
      state: afterReaction.state,
      subject: setup.subject,
      fills: [...setup.prefixFills, damageRollFill(damage, 6)],
    });
    if (awaitingRedirect.tag !== "needsHoles") {
      throw new Error("Expected Deflect Attacks redirect holes.");
    }

    const awaitingTarget = resolveBattleSubject({
      state: awaitingRedirect.state,
      subject: setup.subject,
      fills: [
        ...setup.prefixFills,
        damageRollFill(damage, 6),
        unitFeatureDecisionFill(
          requireHole(awaitingRedirect, "unitFeatureDecision"),
          "use",
        ),
      ],
    });
    const redirectTarget = requireHole(awaitingTarget, "targetChoice");
    expect(redirectTarget.choices).toHaveLength(2);
    expect(redirectTarget.choices).toEqual(
      expect.arrayContaining([goblinId, fighterId]),
    );
    expect(redirectTarget.choices).not.toContain(skeletonId);
  });
});

function forceAttacker(mixed = false): ReturnType<typeof statBlockRecord> {
  const base = statBlockRecord();
  return {
    ...base,
    id: statBlockId("stat_block_deflect_force_fixture"),
    name: "Force Strike Fixture",
    provenance: {
      kind: "synthetic-test",
      section: "Deflect eligibility fixture",
    },
    statBlock: {
      ...base.statBlock,
      actions: [
        nonSpellExecutableProcedureEntry(1, {
          kind: "attack_roll",
          attackAbility: "dex",
          attackBonus: { kind: "literal", value: Integer(4) },
          attackType: "melee",
          reachFeet: PositiveInteger(5),
          name: "Force Strike",
          onHit: [
            {
              kind: "damage",
              damageType: "force",
              amount: {
                kind: "fixed",
                expr: { dice: PositiveInteger(1), dieSize: 6 },
                static: PositiveInteger(5),
              },
            },
            ...(mixed
              ? [
                  {
                    kind: "damage",
                    damageType: "cold",
                    amount: {
                      kind: "fixed",
                      expr: { dice: PositiveInteger(1), dieSize: 6 },
                      static: PositiveInteger(5),
                    },
                  } as const,
                ]
              : []),
          ],
        }),
      ],
    },
  };
}

function deflectAttacksBattle(input?: {
  readonly monkLevel?: number;
  readonly rogueLevel?: boolean;
  readonly attacker?: ReturnType<typeof statBlockRecord>;
  readonly focusUsesRemaining?: number;
  readonly forceVulnerability?: boolean;
  readonly defeatedRedirectTarget?: boolean;
}) {
  const unit = unitLibrary.requireUnit("monk_deflect_attacks");
  const redirectTarget = statBlockRecord();
  const classLevels = [
    { className: "monk", level: classLevel(input?.monkLevel ?? 3) },
    ...(input?.rogueLevel === true
      ? [{ className: "rogue", level: classLevel(1) } as const]
      : []),
  ] as const;
  return startBattleRight({
    battleId: battleId("battle-deflect-attacks-redirect-boundaries"),
    combatants: [
      statBlockCreatureInit({
        initiative: 20,
        ...(input?.attacker === undefined ? {} : { statBlock: input.attacker }),
      }),
      statBlockCreatureInit({
        combatantId: skeletonId,
        statBlockName: "Redirect target",
        ...(input?.forceVulnerability === true
          ? {
              statBlock: {
                ...redirectTarget,
                statBlock: {
                  ...redirectTarget.statBlock,
                  vulnerabilities: { kind: "fixed", damageTypes: ["force"] },
                },
              },
            }
          : {}),
        initiative: 15,
        ...(input?.defeatedRedirectTarget === true ? { currentHp: 0 } : {}),
      }),
      characterSeed({
        combatantId: fighterId,
        displayName: "Monk",
        initiative: 10,
        classLevels,
        attack: null,
        resources: [
          monkDeflectAttacksFocusResource({
            usesRemaining: input?.focusUsesRemaining ?? 3,
          }),
        ],
        unitFeatures: [characterBattleFeatureInitForTest(unit, classLevels)],
        characterUnitRefs: [
          reactionModifierUnitRefWithProfile(
            unit.id,
            ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE,
          ),
        ],
      }),
    ],
  });
}
