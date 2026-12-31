import { expect, test } from "vitest";
import {
  battlePendingTransactionEnvelopeForSession,
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionOperation,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import type { BattleFill, BattleHole, BattleRuntimeSession } from "./index.ts";
import {
  attackRollFill,
  attackTargetFill,
  battleId,
  battleStateWithAllocatedEffectOccurrencesForTest,
  characterSeed,
  damageRollFillWithGroups,
  fighterAttackSubject,
  fighterId,
  findHole,
  goblinId,
  grappleOutcomeFill,
  grapplerUnitRefs,
  isFeatureSpeedModifierForTest,
  movementFill,
  recklessAttackFeature,
  requireCharacterUnitProcedureRefForTest,
  simultaneousEffectOrderFill,
  spellRecord,
  startBattleSessionRight,
  statBlockCreatureInit,
  supportedBattleUnitRef,
  testUnarmedStrikeDamageAttack,
  triggeredUseDecisionFill,
  unitFeatureDecisionFill,
  unitLibrary,
  wizardId,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { movementDeltaFeet, movementFeet } from "@dnd/shared/types";
import { effectiveWalkSpeed } from "./battle-reducer/movement-speed.ts";
import { castFlyAndAdvanceToCasterTurnForTest } from "./spell-effect-fixture.test-support.ts";
import { reopenedCast } from "./spell-cast-reactions.test-support.ts";

const CASES = ["weapon", "unarmed", "forceful", "hamstring"] as const;
type Case = (typeof CASES)[number];

function initialSession(kind: Case) {
  const brutal = unitLibrary.requireUnit("barbarian_brutal_strike");
  const initial = startBattleSessionRight({
    battleId: battleId(`q1-brutal-${kind}`),
    combatants: [
      characterSeed({
        initiative: 20,
        classLevels: [
          { className: "barbarian", level: 9 },
          ...(kind === "forceful"
            ? [{ className: "wizard" as const, level: 5 }]
            : []),
        ],
        unitFeatures: [recklessAttackFeature()],
        characterUnitRefs: [
          supportedBattleUnitRef(brutal),
          ...(kind === "forceful" ? grapplerUnitRefs() : []),
        ],
        ...(kind === "unarmed"
          ? {
              attack: null,
              unarmedStrike: testUnarmedStrikeDamageAttack(),
              selectedLoadout: {},
            }
          : {}),
        ...(kind === "forceful"
          ? {
              spellcasting: {
                ...wizardSpellcasting({
                  preparedSpells: [spellRecord("fly")],
                  spellSlots: [{ spellLevel: 3, count: 1 }],
                }),
                spellcastingSource: {
                  tag: "classSpellcasting" as const,
                  className: "wizard" as const,
                  abilityModifier: 3,
                },
              },
            }
          : {}),
      }),
      ...(kind === "forceful" || kind === "hamstring"
        ? [
            characterSeed({
              combatantId: wizardId,
              initiative: 15,
              ...(kind === "hamstring"
                ? {
                    classLevels: [
                      { className: "barbarian" as const, level: 9 },
                    ],
                    unitFeatures: [recklessAttackFeature()],
                    characterUnitRefs: [supportedBattleUnitRef(brutal)],
                  }
                : {}),
            }),
          ]
        : []),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
  if (kind === "forceful") {
    const cast = castFlyAndAdvanceToCasterTurnForTest({
      session: initial,
      casterId: fighterId,
      targetId: fighterId,
    });
    return battleRuntimeSessionWithState(initial, cast.state);
  }
  if (kind !== "hamstring") return initial;
  const { state } = battleStateWithAllocatedEffectOccurrencesForTest({
    state: initial.state,
    occurrences: [
      {
        kind: "activeEffect",
        ownerId: goblinId,
        effect: {
          kind: "speedModifier",
          sourceProcedureRef: requireCharacterUnitProcedureRefForTest(
            initial,
            wizardId,
            brutal.id,
          ),
          sourceCombatantId: wizardId,
          change: { kind: "delta", deltaFeet: movementDeltaFeet(-15) },
          overlap: { kind: "mostRecentOnly", feature: "hamstringBlow" },
          expiresAt: { kind: "startOfSourceTurn" },
        },
      },
    ],
  });
  return battleRuntimeSessionWithState(initial, state);
}

function table(initial: BattleRuntimeSession, saved: boolean, kind: Case) {
  let session = initial;
  let transaction: Parameters<
    typeof settleBattleRuntimeTransaction
  >[0]["transaction"] = null;
  let latest: BattleRuntimeTransactionResult;
  const subject = fighterAttackSubject(
    session.state,
    kind === "unarmed" || kind === "forceful" ? "Unarmed Strike" : "Longsword",
  );
  function accept(operation: BattleRuntimeTransactionOperation) {
    latest = settleBattleRuntimeTransaction({
      session,
      transaction,
      operation,
    });
    if (latest.tag !== "needsHoles" && latest.tag !== "settled")
      throw new Error(
        `Expected a legal transaction: ${JSON.stringify(latest)}`,
      );
    session =
      latest.tag === "settled" ? latest.session : latest.resolution.session;
    transaction = latest.tag === "needsHoles" ? latest.transaction : null;
    if (saved && transaction !== null)
      ({ session, transaction } = reopenedCast({ session, transaction }));
    return latest;
  }
  function holes() {
    if (transaction === null) throw new Error("Expected an unfinished attack.");
    const envelope = battlePendingTransactionEnvelopeForSession(
      transaction,
      session,
    );
    if (envelope.tag !== "valid" || envelope.envelope.frontier.kind !== "holes")
      throw new Error("Expected the owning transaction's ordinary questions.");
    return envelope.envelope.frontier.holes;
  }
  const answer = (...fills: readonly BattleFill[]) =>
    accept({ kind: "ordinarySubject", subject, fills });
  accept({ kind: "ordinarySubject", subject, fills: [] });
  return {
    answer,
    holes,
    hole<K extends BattleHole["kind"]>(kind: K) {
      return findHole(holes(), kind);
    },
    state: () => session.state,
    result: () => latest,
    refuse(fill: BattleFill) {
      const before = session.state;
      const asked = holes();
      const result = settleBattleRuntimeTransaction({
        session,
        transaction,
        operation: { kind: "ordinarySubject", subject, fills: [fill] },
      });
      expect(result.tag).toBe("invalid");
      if (result.tag !== "invalid") throw new Error("Expected refusal.");
      expect(result.resolution.session.state).toEqual(before);
      session = result.resolution.session;
      transaction = result.transaction;
      expect(holes()).toEqual(asked);
      if (saved && transaction !== null)
        ({ session, transaction } = reopenedCast({ session, transaction }));
    },
    endTurn() {
      if (latest.tag !== "settled") throw new Error("The attack must finish.");
      const act = latest.acts.find(
        ({ subject }) =>
          subject.tag === "runtimeCommand" && subject.command === "endTurn",
      );
      if (act === undefined) throw new Error("Expected the offered End Turn.");
      return accept({
        kind: "ordinarySubject",
        subject: act.subject,
        fills: [],
      });
    },
  };
}

for (const saved of [false, true]) {
  for (const hit of [false, true]) {
    test.each(CASES)(
      `ordinary transaction %s: ${hit ? "hit" : "miss"}, restored=${saved}`,
      (kind) => {
        const initial = initialSession(kind);
        const hp = Number(initial.state.combatants.get(goblinId)?.hp);
        const originalActor = initial.state.combatants.get(fighterId);
        if (originalActor?.origin.kind !== "character")
          throw new Error("Expected the Barbarian.");
        const slots = originalActor.origin.spellcasting?.spellSlots;
        if (kind === "forceful") expect(slots?.[0]?.expended).toBe(1);
        const played = table(initial, saved, kind);
        played.answer(
          attackTargetFill(played.hole("targetChoice"), fighterId, goblinId),
        );
        const decision = played.hole("unitFeatureDecision");
        expect(decision.label).toBe("Use Brutal Strike");
        played.answer(unitFeatureDecisionFill(decision, "use"));
        const roll = played.hole("attackRoll");
        const activation = roll.ongoingFeatureActivations?.[0];
        if (activation === undefined)
          throw new Error("Expected offered Reckless Attack.");
        const total = hit ? 15 : 7;
        const natural = total - Number(roll.attackBonus);
        expect(natural).toBeGreaterThanOrEqual(1);
        expect(natural).toBeLessThanOrEqual(20);
        const rollValue = {
          total,
          naturalD20: natural,
          activatedOngoingFeatureProcedureRef: activation.procedureRef,
        };
        played.refuse(
          attackRollFill(roll, { ...rollValue, rollMode: "advantage" }),
        );
        played.answer(
          attackRollFill(roll, { ...rollValue, rollMode: "normal" }),
        );
        if (hit) {
          const order = played.hole("simultaneousEffectOrder");
          played.answer(
            simultaneousEffectOrderFill(
              order,
              kind === "forceful"
                ? ["Punch and Grab", "Brutal Strike", "The attack's damage"]
                : undefined,
            ),
          );
          if (kind === "forceful") {
            const grab = played.hole("triggeredUseDecision");
            expect(grab.label).toBe("Punch and Grab");
            played.answer(triggeredUseDecisionFill(grab, "use"));
            expect(played.holes().map(({ kind }) => kind)).toEqual([
              "grappleOutcome",
            ]);
            played.answer(
              grappleOutcomeFill(played.hole("grappleOutcome"), false),
            );
          }
          const effect = played.hole("triggeredUseDecision");
          expect(effect).toMatchObject({
            label: "Brutal Strike",
            choices: ["forceful_blow", "hamstring_blow", "decline"],
          });
          played.refuse(triggeredUseDecisionFill(effect, "use"));
          played.answer(
            triggeredUseDecisionFill(
              effect,
              kind === "forceful"
                ? "forceful_blow"
                : kind === "hamstring"
                  ? "hamstring_blow"
                  : "decline",
            ),
          );
          if (kind === "forceful") {
            const move = played.hole("unitFeatureDecision");
            expect(move.label).toBe("Use Forceful Blow follow-up movement");
            played.answer(unitFeatureDecisionFill(move, "use"));
            const movement = played.hole("movement");
            expect(movement).toMatchObject({
              movementBudgetFeet: movementFeet(30),
              speedKinds: [
                { kind: "walk", movementBudgetFeet: movementFeet(15) },
                { kind: "fly", movementBudgetFeet: movementFeet(30) },
              ],
            });
            const moveFill = (distanceFeet: number) => {
              const fill = movementFill(movement, {
                distanceFeet,
                provokedOpportunityAttacks: [],
              });
              return {
                ...fill,
                value: {
                  speedKind: fill.value.speedKind,
                  path: fill.value.path,
                  provokedOpportunityAttacks:
                    fill.value.provokedOpportunityAttacks,
                  additionalSpeedSegments: [],
                  brutalStrikeForcefulBlow: {
                    kind: "brutalStrikeForcefulBlowStraightTowardTarget" as const,
                    targetId: goblinId,
                  },
                },
              };
            };
            played.refuse(moveFill(16));
            played.answer(moveFill(10));
          }
          const damage = played.hole("rolledDice");
          expect(damage).toMatchObject({
            attackDamageRiders: [
              expect.objectContaining({
                optional: false,
                damage: {
                  dice: 1,
                  dieSize: 10,
                  damageType:
                    kind === "unarmed" || kind === "forceful"
                      ? "bludgeoning"
                      : "slashing",
                },
              }),
            ],
          });
          played.answer(
            damageRollFillWithGroups(
              damage,
              kind === "unarmed" || kind === "forceful" ? [[1]] : [[1], [1]],
            ),
          );
        }
        const result = played.result();
        expect(result.tag).toBe("settled");
        expect(Number(played.state().combatants.get(goblinId)?.hp)).toBe(
          hp - (hit ? 5 : 0),
        );
        expect(played.state().currentTurnResources).toMatchObject({
          brutalStrike: { kind: "spent" },
          attackRollMadeThisTurn: true,
          actionTakenThisTurn: true,
        });
        expect(
          played.state().combatants.get(fighterId)?.movementSpentFeet,
        ).toBe(movementFeet(0));
        expect(played.state().grapples).toEqual([]);
        const actor = played.state().combatants.get(fighterId);
        if (actor?.origin.kind !== "character")
          throw new Error("Expected the same Barbarian.");
        expect(actor.origin.spellcasting?.spellSlots).toEqual(slots);
        expect(actor.reactionAvailable).toBe(originalActor.reactionAvailable);
        if (result.tag !== "settled")
          throw new Error("Expected completed attack.");
        expect(result.resolution.shovePushes ?? []).toHaveLength(
          hit && kind === "forceful" ? 1 : 0,
        );
        if (kind === "hamstring" && hit) {
          const target = played.state().combatants.get(goblinId);
          if (target === undefined)
            throw new Error("Expected Hamstring target.");
          expect(
            target.activeEffects.filter((effect) =>
              isFeatureSpeedModifierForTest(effect, "hamstringBlow"),
            ),
          ).toEqual([
            expect.objectContaining({
              sourceCombatantId: fighterId,
              sourceProcedureRef: requireCharacterUnitProcedureRefForTest(
                initial,
                fighterId,
                "barbarian_brutal_strike",
              ),
              change: { kind: "delta", deltaFeet: movementDeltaFeet(-15) },
              overlap: { kind: "mostRecentOnly", feature: "hamstringBlow" },
              expiresAt: { kind: "startOfSourceTurn" },
            }),
          ]);
          expect(effectiveWalkSpeed(played.state(), target)).toBe(
            movementFeet(15),
          );
          played.endTurn();
          played.endTurn();
          played.endTurn();
          expect(
            played
              .state()
              .combatants.get(goblinId)
              ?.activeEffects.some((effect) =>
                isFeatureSpeedModifierForTest(effect, "hamstringBlow"),
              ),
          ).toBe(false);
        } else {
          if (kind === "hamstring") {
            const target = played.state().combatants.get(goblinId);
            if (target === undefined)
              throw new Error("Expected prior Hamstring target.");
            expect(
              target.activeEffects.filter((effect) =>
                isFeatureSpeedModifierForTest(effect, "hamstringBlow"),
              ),
            ).toEqual([
              expect.objectContaining({ sourceCombatantId: wizardId }),
            ]);
            expect(effectiveWalkSpeed(played.state(), target)).toBe(
              movementFeet(15),
            );
          }
          played.endTurn();
        }
      },
    );
  }
}
