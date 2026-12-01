import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { attackDamageInterruptionFrame } from "./battle-reducer/attack-damage-events.ts";
import { describe, expect, test } from "vitest";
import { Result, Schema } from "effect";
import {
  attackDamageHoleAfterHit,
  attackInitialTargetHole,
  attackRollFill,
  attackRollHoleAfterTarget,
  battleId,
  battleReactionRollOrDamageReductionSupportForUnit,
  characterSeed,
  cuttingWordsAttackOnlyUnit,
  cuttingWordsDamageOnlyUnit,
  cuttingWordsResource,
  damageRollFill,
  fighterId,
  findHole,
  goblinAttackSubject,
  holeId,
  Hp,
  interruptDecisionFill,
  reactionModifierChoice,
  requireHole,
  resistantSkeletonCreatureInit,
  resolveBattleInterrupt,
  resolveBattleSubject,
  battleFrontierInterruptDecisionForState,
  rolledDiceGroup,
  skeletonId,
  startBattleRight,
  statBlockCreatureInit,
  targetFill,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import {
  BattleCheckpointFrontierEnvelopeSchema,
  battleCheckpointFrontierEnvelope,
} from "./index.ts";

describe("battle runtime: Cutting Words", () => {
  test("full SRD Cutting Words is admitted with ability-check reactions supported", () => {
    expect(
      battleReactionRollOrDamageReductionSupportForUnit(
        unitLibrary.requireUnit("bard_cutting_words"),
      ),
    ).toBe("reactionRollOrDamageReduction");
  });

  test("Cutting Words attack-roll reduction can turn a hit into a miss and ignores stale damage fills", () => {
    const cuttingWordsAttackOnly = cuttingWordsAttackOnlyUnit();
    const state = startBattleRight({
      battleId: battleId("battle-cutting-words-attack-roll"),
      combatants: [
        statBlockCreatureInit({ initiative: 20 }),
        characterSeed({
          combatantId: fighterId,
          displayName: "Lore Bard",
          initiative: 10,
          classLevels: [{ className: "bard", level: 3 }],
          attack: null,
          resources: [cuttingWordsResource({ unit: cuttingWordsAttackOnly })],
          characterUnitRefs: [
            {
              unit: cuttingWordsAttackOnly,
              supportProfiles: ["reactionRollOrDamageReduction"],
            },
          ],
        }),
      ],
    });
    const subject = goblinAttackSubject(state, "Scimitar");
    const target = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    );
    const attackRoll = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [targetFill(target, fighterId)],
      }),
      "attackRoll",
    );
    const awaitingReaction = resolveBattleSubject({
      state,
      subject,
      fills: [
        targetFill(target, fighterId),
        attackRollFill(attackRoll, { total: 12, naturalD20: 10 }),
        {
          kind: "rolledDice",
          holeId: holeId("battle:attack:damage-result:1d6+2-slashing"),
          value: [rolledDiceGroup([6])],
        },
      ],
    });
    if (awaitingReaction.tag !== "needsHoles") {
      throw new Error("Expected Cutting Words attack-hit Reaction window.");
    }
    const choice = reactionModifierChoice(
      battleFrontierInterruptDecisionForState(awaitingReaction.state)!.choices,
      cuttingWordsAttackOnly.id,
      "attackRollReduction",
    );
    const encodedAttackRollFrontier = Schema.encodeSync(
      BattleCheckpointFrontierEnvelopeSchema,
    )(battleCheckpointFrontierEnvelope(awaitingReaction.state));
    expect(
      Result.isSuccess(
        Schema.decodeUnknownResult(BattleCheckpointFrontierEnvelopeSchema)(
          encodedAttackRollFrontier,
        ),
      ),
    ).toBe(true);
    if (encodedAttackRollFrontier.frontier.kind !== "interruptDecision") {
      throw new Error("Expected the encoded attack-roll Reaction frontier.");
    }
    expect(
      Result.isFailure(
        Schema.decodeUnknownResult(BattleCheckpointFrontierEnvelopeSchema)({
          ...encodedAttackRollFrontier,
          frontier: {
            ...encodedAttackRollFrontier.frontier,
            trigger: "attackDamage",
            decisionHole: {
              ...encodedAttackRollFrontier.frontier.decisionHole,
              trigger: "attackDamage",
            },
          },
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        Schema.decodeUnknownResult(BattleCheckpointFrontierEnvelopeSchema)({
          ...encodedAttackRollFrontier,
          frontier: {
            ...encodedAttackRollFrontier.frontier,
            choices: encodedAttackRollFrontier.frontier.choices.map(
              (candidate) =>
                candidate.kind === "reactionModifier" &&
                candidate.modifier.kind === "attackRollReduction"
                  ? {
                      ...candidate,
                      modifier: {
                        ...candidate.modifier,
                        kind: "abilityCheckReduction",
                      },
                    }
                  : candidate,
            ),
          },
        }),
      ),
    ).toBe(true);
    const resolved = resolveBattleInterrupt({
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
            modifierKind: "attackRollReduction",
            fills: [
              {
                kind: "rolledDice",
                holeId: choice.initialHoles[0]!.holeId,
                value: [rolledDiceGroup([3])],
              },
            ],
          },
        },
      ),
    });

    expect(resolved).toMatchObject({
      tag: "resolved",
      state: {
        combatants: expect.any(Map),
      },
    });
    if (resolved.tag !== "resolved") throw new Error("Expected resolved.");
    expect(resolved.state.combatants.get(fighterId)?.hp).toBe(Hp(12));
    const bard = resolved.state.combatants.get(fighterId);
    if (bard?.origin.kind !== "character") {
      throw new Error("Expected character Bard.");
    }
    expect(bard.origin.resources[0]?.usesRemaining).toBe(0);
  });

  test("Cutting Words damage-roll reduction applies before target damage adjustments", () => {
    const cuttingWordsDamageOnly = cuttingWordsDamageOnlyUnit();
    const state = startBattleRight({
      battleId: battleId("battle-cutting-words-damage-roll"),
      combatants: [
        statBlockCreatureInit({ initiative: 20 }),
        resistantSkeletonCreatureInit({ initiative: 10 }),
        characterSeed({
          combatantId: fighterId,
          displayName: "Lore Bard",
          initiative: 5,
          classLevels: [{ className: "bard", level: 3 }],
          attack: null,
          resources: [cuttingWordsResource({ unit: cuttingWordsDamageOnly })],
          characterUnitRefs: [
            {
              unit: cuttingWordsDamageOnly,
              supportProfiles: ["reactionRollOrDamageReduction"],
            },
          ],
        }),
      ],
    });
    const subject = goblinAttackSubject(state, "Scimitar");
    const target = attackInitialTargetHole(state, subject);
    const attackRoll = attackRollHoleAfterTarget(
      state,
      target,
      subject,
      skeletonId,
    );
    const damage = attackDamageHoleAfterHit(
      state,
      target,
      attackRoll,
      { total: 20, naturalD20: 15 },
      subject,
      skeletonId,
    );
    const awaitingReaction = resolveBattleSubject({
      state,
      subject,
      fills: [
        targetFill(target, skeletonId),
        attackRollFill(attackRoll, { total: 20, naturalD20: 15 }),
        damageRollFill(damage, 6),
      ],
    });
    if (awaitingReaction.tag !== "needsHoles") {
      throw new Error("Expected Cutting Words damage Reaction window.");
    }
    const checkpoint = awaitingReaction.state.interruptStack.at(-1);
    if (
      checkpoint?.kind !== "interruptCheckpoint" ||
      checkpoint.frame.trigger !== "attackDamage"
    ) {
      throw new Error("Expected an Attack Damage interruption checkpoint.");
    }
    const frame = checkpoint.frame.continuation;
    expect(frame).toMatchObject({
      kind: "attackDamage",
      participant: subject,
      target: { combatantId: skeletonId },
      attackResult: {
        total: 20,
        d20TestRoll: { tag: "single", naturalD20: 15 },
      },
      damageInput: { kind: "rolledDamage" },
      criticalConsequence: { kind: "nonCritical" },
      phase: "attackDamage",
      continuation: { damageDisposition: { kind: "ordinaryDamage" } },
    });
    expect(
      attackDamageInterruptionFrame({
        participant: frame.participant,
        targetId: frame.target.combatantId,
        targetSpatialFacts: frame.target.spatialFacts,
        attackResult: frame.attackResult,
        damageInput: frame.damageInput,
        critical: true,
        continuation: frame.continuation,
      }).criticalConsequence,
    ).toEqual({ kind: "criticalHit" });
    const choice = reactionModifierChoice(
      battleFrontierInterruptDecisionForState(awaitingReaction.state)!.choices,
      cuttingWordsDamageOnly.id,
      "damageRollReduction",
    );
    const encodedDamageRollFrontier = Schema.encodeSync(
      BattleCheckpointFrontierEnvelopeSchema,
    )(battleCheckpointFrontierEnvelope(awaitingReaction.state));
    expect(
      Result.isSuccess(
        Schema.decodeUnknownResult(BattleCheckpointFrontierEnvelopeSchema)(
          encodedDamageRollFrontier,
        ),
      ),
    ).toBe(true);
    if (encodedDamageRollFrontier.frontier.kind !== "interruptDecision") {
      throw new Error("Expected the encoded damage-roll Reaction frontier.");
    }
    expect(
      Result.isFailure(
        Schema.decodeUnknownResult(BattleCheckpointFrontierEnvelopeSchema)({
          ...encodedDamageRollFrontier,
          frontier: {
            ...encodedDamageRollFrontier.frontier,
            trigger: "attackHit",
            decisionHole: {
              ...encodedDamageRollFrontier.frontier.decisionHole,
              trigger: "attackHit",
            },
          },
        }),
      ),
    ).toBe(true);
    const resolved = resolveBattleInterrupt({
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
            modifierKind: "damageRollReduction",
            fills: [
              {
                kind: "rolledDice",
                holeId: choice.initialHoles[0]!.holeId,
                value: [rolledDiceGroup([3])],
              },
            ],
          },
        },
      ),
    });

    if (resolved.tag !== "resolved") throw new Error("Expected resolved.");
    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(Hp(11));
  });
});
