import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.enemy-zero-hit-point-temporary-hit-points
import { describe, expect, test } from "vitest";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";

import { classLevel, damageAmount, Hp } from "@dnd/shared/types";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";

import {
  applyBattleHitPointDamage,
  assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest,
  attackRollFill,
  battleProcedureExecutionRefForTest,
  battleId,
  characterBattleFeatureInitForTest,
  characterSeed,
  combatantId,
  damageRollFill,
  damageRollFillWithGroups,
  discoverBattleActs,
  findHole,
  startBattleSessionRight,
  statBlockCreatureInit,
  testCharacterD20Statistics,
  targetFill,
  resolveBattleSubject,
  spellRecord,
  type BattleState,
  type CombatantId,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import type {
  BattleDamageRelationshipDecision,
  BattleFill,
} from "./battle-state-execution.ts";
import { applyPreparedSlotSpellDamage } from "./battle-reducer/spells-damage-fills.ts";
import {
  resolveDamageRelationshipApplication,
  type DamageRelationshipApplicationResolution,
} from "./battle-reducer/damage-relationship-decisions.ts";
import { damageRelationshipQuestionId } from "./battle-reducer/damage-relationship-question-id.ts";
import { applyChainedSpellDamage } from "./battle-reducer/spells-resolve-chained.ts";
import { orderedConcentrationSavingThrowHoles } from "./battle-reducer/ordered-concentration-saves.ts";
import type { BattleCreatureState } from "./index.ts";
import { battleEnemyZeroHitPointTemporaryHitPointsSupportForUnit } from "./unit-feature-support.ts";

type DarkOnesBlessingSupportProfile = Exclude<
  ReturnType<typeof battleEnemyZeroHitPointTemporaryHitPointsSupportForUnit>,
  null | "unsupported"
>;

const warlockId = combatantId("dark-ones-blessing-warlock");
const secondWarlockId = combatantId("dark-ones-blessing-second-warlock");
const allyId = combatantId("dark-ones-blessing-ally");
const enemyId = combatantId("dark-ones-blessing-enemy");
const otherEnemyId = combatantId("dark-ones-blessing-other-enemy");
const unitId = "warlock_dark_ones_blessing";
const unit = unitLibrary.requireUnit(unitId);
const supportProfile = requireDarkOnesBlessingSupportProfile();

describe("Dark One's Blessing zero-HP Temporary Hit Points", () => {
  test.each(["keepExisting", "replaceWithGranted"] as const)(
    "Burning Hands derives later zero-HP occurrence after %s receipt",
    (choice) => {
      const session = darkOnesBlessingSession({
        warlockCha: 16,
        warlockLevel: 3,
        warlockTempHp: 8,
        warlockHp: 3,
        secondWarlock: true,
        allyBurningHands: true,
      });
      const state = session.state;
      const act = spellAct({ session, spellId: "burning_hands", slotLevel: 1 });
      const save = findHole(act.initialHoles, "savingThrowOutcome");
      const base = savingThrowOutcomeFill(save, [
        { targetId: enemyId, succeeded: false, withoutRoll: true },
        { targetId: warlockId, succeeded: false, withoutRoll: true },
      ]);
      const fills: BattleFill[] = [
        {
          ...base,
          value: {
            ...base.value,
            area: {
              originAnchorId: allyId,
              affectedTargetIds: [enemyId, warlockId],
            },
          },
        },
      ];
      const replay = () =>
        resolveBattleSubject({ state, subject: act.subject, fills });
      const damagePending = replay();
      const damage = findHole(
        damagePending.tag === "needsHoles"
          ? battleResolutionHolesForTest(damagePending)
          : [],
        "rolledDice",
      );
      fills.push(damageRollFillWithGroups(damage, [[3, 3, 3]]));
      const firstPending = replay();
      expect(firstPending).toMatchObject({ tag: "needsHoles" });
      const first = findHole(
        firstPending.tag === "needsHoles"
          ? battleResolutionHolesForTest(firstPending)
          : [],
        "damageRelationshipDecisions",
      );
      expect(first.questions).toMatchObject([
        {
          beneficiaryId: warlockId,
          targetId: enemyId,
          targetWithinFeetOfBeneficiary: 10,
        },
        {
          beneficiaryId: secondWarlockId,
          targetId: enemyId,
          targetWithinFeetOfBeneficiary: 10,
        },
      ]);
      fills.push({
        kind: "damageRelationshipDecisions",
        holeId: first.holeId,
        answers: [
          { questionId: first.questions[0].questionId, answer: true },
          ...first.questions.slice(1).map((question) => ({
            questionId: question.questionId,
            answer: false,
          })),
        ],
      });
      const receiptPending = replay();
      const receipt = findHole(
        receiptPending.tag === "needsHoles"
          ? battleResolutionHolesForTest(receiptPending)
          : [],
        "temporaryHitPointChoice",
      );
      expect(receipt).toMatchObject({
        recipientId: warlockId,
        existingTemporaryHitPoints: 8,
        grantedTemporaryHitPoints: 6,
      });
      expect(tempHp(state, warlockId)).toBe(8);
      fills.push({
        kind: "temporaryHitPointChoice",
        holeId: receipt.holeId,
        value: choice,
      });
      let result = replay();
      if (choice === "replaceWithGranted") {
        const later = findHole(
          result.tag === "needsHoles"
            ? battleResolutionHolesForTest(result)
            : [],
          "damageRelationshipDecisions",
        );
        expect(later.questions.map((question) => question.targetId)).toEqual([
          warlockId,
        ]);
        fills.push({
          kind: "damageRelationshipDecisions",
          holeId: later.holeId,
          answers: [
            { questionId: later.questions[0].questionId, answer: true },
            ...later.questions.slice(1).map((question) => ({
              questionId: question.questionId,
              answer: true,
            })),
          ],
        });
        result = replay();
      }
      expect(result.tag).toBe("resolved");
      if (result.tag !== "resolved")
        throw new Error("Expected ordered Burning Hands damage settlement.");
      expect(result.state.combatants.get(warlockId)?.hp).toBe(
        choice === "keepExisting" ? 2 : 0,
      );
      expect(tempHp(result.state, secondWarlockId)).toBe(
        choice === "keepExisting" ? 0 : 6,
      );
      expect(result.state.currentTurnResources.actionResources).toHaveLength(0);
      expect(replay()).toEqual(result);
      expect(state.combatants.get(warlockId)?.hp).toBe(3);
    },
  );

  test.each([
    ["keepExisting", "replaceWithGranted", 6],
    ["replaceWithGranted", "keepExisting", 6],
  ] as const)(
    "nearby recipient settles ordered awards %s then %s",
    (firstChoice, secondChoice, expected) => {
      const state = darkOnesBlessingBattle({
        warlockCha: 16,
        warlockLevel: 3,
        warlockTempHp: 8,
      });
      const event = holeId("blessing-two-target-event");
      const targets = [enemyId, otherEnemyId].map((targetId) => ({
        targetId,
        damageAmount: damageAmount(5),
      }));
      const fills: BattleFill[] = [];
      const resolve = (): DamageRelationshipApplicationResolution => {
        let current = state;
        let result: DamageRelationshipApplicationResolution = {
          tag: "ok",
          state,
          decisions: undefined,
          consumedFills: [],
        };
        for (const { targetId, damageAmount } of targets) {
          const target = current.combatants.get(targetId);
          if (target === undefined) throw new Error("Expected target.");
          result = resolveDamageRelationshipApplication({
            application: {
              state: current,
              target,
              damageAmount,
              damageTypes: ["slashing"],
              deathFailuresAtZeroHp: 1,
              damageSourceId: allyId,
              saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
            },
            damageEventHoleId: event,
            fills,
            scope: {
              kind: "targets",
              targetIds: targets.map(({ targetId }) => targetId),
            },
          });
          if (result.tag !== "ok") return result;
          current = result.state;
        }
        return result;
      };
      const relationship = resolve();
      if (
        relationship.tag !== "needsHoles" ||
        relationship.holes[0].kind !== "damageRelationshipDecisions"
      )
        throw new Error("Expected enemy attestation.");
      const question = relationship.holes[0];
      expect(question.questions).toHaveLength(1);
      fills.push({
        kind: "damageRelationshipDecisions",
        holeId: question.holeId,
        answers: [
          { questionId: question.questions[0].questionId, answer: true },
          ...question.questions
            .slice(1)
            .map(({ questionId }) => ({ questionId, answer: true })),
        ],
      });
      const first = resolve();
      if (
        first.tag !== "needsHoles" ||
        first.holes[0].kind !== "temporaryHitPointChoice"
      )
        throw new Error("Expected first receipt.");
      expect(first.holes[0].existingTemporaryHitPoints).toBe(8);
      fills.push({
        kind: "temporaryHitPointChoice",
        holeId: first.holes[0].holeId,
        value: firstChoice,
      });
      const nextRelationship = resolve();
      if (
        nextRelationship.tag !== "needsHoles" ||
        nextRelationship.holes[0].kind !== "damageRelationshipDecisions"
      )
        throw new Error("Expected next target relationship.");
      const nextQuestion = nextRelationship.holes[0];
      expect(nextQuestion.holeId).not.toBe(question.holeId);
      fills.push({
        kind: "damageRelationshipDecisions",
        holeId: nextQuestion.holeId,
        answers: [
          { questionId: nextQuestion.questions[0].questionId, answer: true },
        ],
      });
      const second = resolve();
      if (
        second.tag !== "needsHoles" ||
        second.holes[0].kind !== "temporaryHitPointChoice"
      )
        throw new Error("Expected second receipt.");
      expect(second.holes[0].holeId).not.toBe(first.holes[0].holeId);
      expect(second.holes[0].existingTemporaryHitPoints).toBe(
        firstChoice === "keepExisting" ? 8 : 6,
      );
      fills.push({
        kind: "temporaryHitPointChoice",
        holeId: second.holes[0].holeId,
        value: secondChoice,
      });
      const accepted = resolve();
      if (accepted.tag !== "ok" || accepted.decisions === undefined)
        throw new Error("Expected admitted receipts.");
      const result = accepted.state;
      expect(tempHp(result, warlockId)).toBe(expected);
      expect(
        targets.map(({ targetId }) => result.combatants.get(targetId)?.hp),
      ).toEqual([0, 0]);
      expect(tempHp(state, warlockId)).toBe(8);
    },
  );

  test.each(["event", "target"] as const)(
    "ordinary Attack rejects absent %s relationship answers and settles hit decisions",
    (address) => {
      const session = darkOnesBlessingSession({
        warlockCha: 16,
        warlockLevel: 3,
      });
      const state = session.state;
      const act = discoverBattleActs(session).find(
        (candidate) =>
          candidate.subject.tag === "action" &&
          candidate.subject.action === "attack",
      );
      if (act?.subject.tag !== "action" || act.subject.action !== "attack") {
        throw new Error("Expected an ordinary Attack act.");
      }
      const target = findHole(act.initialHoles, "targetChoice");
      const targetChoice = targetFill(target, enemyId);
      const awaitingAttackRoll = resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [targetChoice],
      });
      const attackRoll = findHole(
        awaitingAttackRoll.tag === "needsHoles"
          ? battleResolutionHolesForTest(awaitingAttackRoll)
          : [],
        "attackRoll",
      );
      const attack = attackRollFill(attackRoll, {
        total: 20,
        naturalD20: 15,
      });
      expect(
        resolveBattleSubject({
          state,
          subject: act.subject,
          fills: [
            targetChoice,
            attackRollFill(attackRoll, { total: 1, naturalD20: 2 }),
            {
              kind: "damageRelationshipDecisions",
              holeId: holeId(
                `${String(attackRoll.holeId)}:relationships${address === "target" ? `:${JSON.stringify(enemyId)}` : ""}`,
              ),
              answers: [
                {
                  questionId: damageRelationshipQuestionId(["orphan"]),
                  answer: true,
                },
              ],
            },
          ],
        }),
      ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
      const awaitingDamage = resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [targetChoice, attack],
      });
      const damage = findHole(
        awaitingDamage.tag === "needsHoles"
          ? battleResolutionHolesForTest(awaitingDamage)
          : [],
        "rolledDice",
      );
      expect(
        resolveBattleSubject({
          state,
          subject: act.subject,
          fills: [targetChoice, attack, damageRollFill(damage, 1)],
        }),
      ).toMatchObject({ tag: "resolved" });
      const damageFill = damageRollFill(damage, 8);
      const awaitingDisposition = resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [targetChoice, attack, damageFill],
      });
      const disposition = findHole(
        awaitingDisposition.tag === "needsHoles"
          ? battleResolutionHolesForTest(awaitingDisposition)
          : [],
        "attackDamageDisposition",
      );
      const dispositionFill = {
        kind: "attackDamageDisposition",
        holeId: disposition.holeId,
        value: { kind: "ordinaryDamage" },
      } as const;
      const awaitingRelationship = resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [targetChoice, attack, damageFill, dispositionFill],
      });
      if (awaitingRelationship.tag !== "needsHoles") {
        throw new Error(
          `Expected Attack relationship holes, received ${awaitingRelationship.tag}${
            awaitingRelationship.tag === "invalid"
              ? `: ${awaitingRelationship.message}`
              : ""
          }.`,
        );
      }
      const relationship = findHole(
        battleResolutionHolesForTest(awaitingRelationship),
        "damageRelationshipDecisions",
      );
      if (relationship.kind !== "damageRelationshipDecisions") {
        throw new Error("Expected a damage relationship hole.");
      }
      assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest({
        snapshot: awaitingRelationship.snapshot,
        subject: act.subject,
        holes: battleResolutionHolesForTest(awaitingRelationship),
      });
      expect(relationship).toMatchObject({
        damageEventHoleId: damage.holeId,
        damageSourceId: warlockId,
        questions: [
          {
            kind: "enemyZeroHitPointTemporaryHitPoints",
            beneficiaryId: warlockId,
            targetId: enemyId,
            procedureRef: requireDarkOnesBlessingProcedureRef(state, warlockId),
          },
        ],
      });
      expect(relationship).not.toHaveProperty("targetIds");
      const relationshipAnswer = {
        questionId: relationship.questions[0].questionId,
        answer: true,
      } as const;

      expect(
        resolveBattleSubject({
          state,
          subject: act.subject,
          fills: [
            targetChoice,
            attack,
            damageFill,
            dispositionFill,
            {
              kind: "damageRelationshipDecisions",
              holeId: relationship.holeId,
              answers: [relationshipAnswer],
            },
            {
              kind: "damageRelationshipDecisions",
              holeId: holeId(`${String(attack.holeId)}:relationships`),
              answers: [relationshipAnswer],
            },
          ],
        }),
      ).toMatchObject({ tag: "invalid", reason: "invalidFill" });

      expect(
        resolveBattleSubject({
          state,
          subject: act.subject,
          fills: [
            targetChoice,
            attack,
            damageFill,
            dispositionFill,
            {
              kind: "damageRelationshipDecisions",
              holeId: relationship.holeId,
              answers: [relationshipAnswer],
            },
          ],
        }),
      ).toMatchObject({ tag: "resolved" });
    },
  );

  test.each([
    { initial: 0, choice: null, final: 6 },
    { initial: 8, choice: "keepExisting", final: 8 },
    { initial: 8, choice: "replaceWithGranted", final: 6 },
  ] as const)("Sacred Flame settles Blessing receipt $choice", (scenario) => {
    const sacredFlameId = "sacred_flame";
    const session = darkOnesBlessingSession({
      warlockCha: 16,
      warlockLevel: 3,
      preparedSpells: [spellRecord(sacredFlameId)],
      warlockTempHp: scenario.initial,
    });
    const state = session.state;
    const act = spellAct({ session, spellId: sacredFlameId });
    const target = findHole(act.initialHoles, "targetChoice");
    if (target.kind !== "targetChoice") {
      throw new Error("Expected a spell target hole.");
    }
    if (act.presentation.kind !== "spell") {
      throw new Error("Expected spell presentation selection.");
    }
    const targetChoice = targetFill(target, enemyId, [
      {
        kind: "spellTarget",
        casterId: warlockId,
        targetId: enemyId,
        sourceProcedureRef: act.presentation.procedureRef,
      },
    ]);
    const awaitingSave = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [targetChoice],
    });
    const save = findHole(
      awaitingSave.tag === "needsHoles"
        ? battleResolutionHolesForTest(awaitingSave)
        : [],
      "savingThrowOutcome",
    );
    if (save.kind !== "savingThrowOutcome") {
      throw new Error("Expected a saving-throw outcome hole.");
    }
    const saveFill = savingThrowOutcomeFill(save, [
      { targetId: enemyId, succeeded: false, withoutRoll: true as const },
    ]);
    const awaitingDamage = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [targetChoice, saveFill],
    });
    const damage = findHole(
      awaitingDamage.tag === "needsHoles"
        ? battleResolutionHolesForTest(awaitingDamage)
        : [],
      "rolledDice",
    );
    const damageFill = damageRollFill(damage, 5);
    const awaitingRelationship = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [targetChoice, saveFill, damageFill],
    });
    const relationship = findHole(
      awaitingRelationship.tag === "needsHoles"
        ? battleResolutionHolesForTest(awaitingRelationship)
        : [],
      "damageRelationshipDecisions",
    );
    if (relationship.kind !== "damageRelationshipDecisions") {
      throw new Error("Expected a spell damage relationship hole.");
    }

    const fills = [
      targetChoice,
      saveFill,
      damageFill,
      {
        kind: "damageRelationshipDecisions",
        holeId: relationship.holeId,
        answers: [
          { questionId: relationship.questions[0].questionId, answer: true },
        ],
      },
    ] satisfies import("./battle-state-execution.ts").BattleFill[];
    if (scenario.choice !== null) {
      const pending = resolveBattleSubject({
        state,
        subject: act.subject,
        fills,
      });
      expect(pending.tag).toBe("needsHoles");
      const receipt = findHole(
        pending.tag === "needsHoles"
          ? battleResolutionHolesForTest(pending)
          : [],
        "temporaryHitPointChoice",
      );
      const result = resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [
          ...fills,
          {
            kind: "temporaryHitPointChoice",
            holeId: receipt.holeId,
            value: scenario.choice,
          },
        ],
      });
      expect(result.tag).toBe("resolved");
      if (result.tag !== "resolved")
        throw new Error("Expected Sacred Flame settlement.");
      expect(tempHp(result.state, warlockId)).toBe(scenario.final);
      expect(result.state.combatants.get(enemyId)?.hp).toBe(0);
      expect(result.state.currentTurnResources.actionResources).toHaveLength(0);
      expect(tempHp(state, warlockId)).toBe(scenario.initial);
    } else {
      expect(
        resolveBattleSubject({ state, subject: act.subject, fills }),
      ).toMatchObject({ tag: "resolved" });
    }
  });

  test("grants Temporary Hit Points when the Warlock reduces an enemy to 0 Hit Points", () => {
    const result = damageEnemyToZero({
      damageSourceId: warlockId,
      targetId: enemyId,
      warlockCha: 16,
      warlockLevel: 3,
    });

    expect(tempHp(result, warlockId)).toBe(6);
  });

  test("grants Temporary Hit Points when another creature reduces an enemy within 10 feet to 0 Hit Points", () => {
    const result = damageEnemyToZero({
      damageSourceId: allyId,
      targetId: enemyId,
      warlockCha: 16,
      warlockLevel: 3,
    });

    expect(tempHp(result, warlockId)).toBe(6);
  });

  test("grants Temporary Hit Points when the damage source is not an enemy of the defeated target", () => {
    const result = damageEnemyToZero({
      damageSourceId: otherEnemyId,
      targetId: enemyId,
      warlockCha: 16,
      warlockLevel: 3,
    });

    expect(tempHp(result, warlockId)).toBe(6);
  });

  test("uses the event-scoped enemy decision for each defeated target", () => {
    const result = damageEnemyToZero({
      damageSourceId: allyId,
      targetId: otherEnemyId,
      warlockCha: 16,
      warlockLevel: 3,
      qualifies: true,
    });

    expect(tempHp(result, warlockId)).toBe(6);
  });

  test("prepared-slot spell damage threads its source into zero-HP awards", () => {
    const state = darkOnesBlessingBattle({
      warlockCha: 16,
      warlockLevel: 3,
    });
    const result = applyPreparedSlotSpellDamage(
      state,
      enemyId,
      { damageAmount: 5, damageTypes: ["slashing"] },
      {
        saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
        damageSourceId: allyId,
        spatialFacts: [],
        relationshipDecisions: [darkOnesBlessingEnemyDecision(enemyId)],
      },
    );

    expect(tempHp(result, warlockId)).toBe(6);
  });

  test("chained spell damage threads the caster as damage source into zero-HP awards", () => {
    const state = darkOnesBlessingBattle({
      warlockCha: 16,
      warlockLevel: 3,
    });
    const target = state.combatants.get(enemyId);
    if (target === undefined) {
      throw new Error("Expected chained-spell damage target.");
    }
    const result = applyChainedSpellDamage(
      state,
      target,
      { damageAmount: 5, damageTypes: ["slashing"] },
      false,
      {
        concentrationSavingThrow: undefined,
        damageDisposition: { kind: "ordinaryDamage" },
        linkedDefenseResistanceDamageShareConcentrationSavingThrows: [],
        saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
        damageSourceId: warlockId,
        spatialFacts: [],
        relationshipDecisions: [darkOnesBlessingEnemyDecision(enemyId)],
      },
    );

    expect(tempHp(result, warlockId)).toBe(6);
  });

  test("a concentrating Warlock that one damage drops after an enemy keeps its save (A229)", () => {
    const session = darkOnesBlessingSession({
      warlockCha: 16,
      warlockLevel: 3,
      warlockHp: 3,
    });
    const warlock = session.state.combatants.get(warlockId);
    const enemy = session.state.combatants.get(enemyId);
    if (warlock === undefined || enemy === undefined)
      throw new Error("Expected the Warlock and the enemy.");
    const concentrating = {
      ...warlock,
      concentration: {
        effectKind: "spellEffect" as const,
        sourceProcedureRef: battleProcedureExecutionRefForTest("hex"),
      },
    };
    const state: BattleState = {
      ...session.state,
      combatants: new Map(session.state.combatants).set(
        warlockId,
        concentrating,
      ),
    };
    const savers = (order: readonly BattleCreatureState[]) => {
      const saves = orderedConcentrationSavingThrowHoles({
        state,
        damages: order.map((target) => ({
          target,
          damageAmount: 5,
          damageTypes: ["fire"],
        })),
        fills: [],
        damageDispositions: new Map(),
        damageEventHoleId: holeId("damage"),
        sharedDispositionFills: [],
      });
      if (saves.tag === "invalid") throw new Error(saves.message);
      return saves.holes.map(({ kind, ...hole }) => [
        kind,
        "combatantId" in hole ? hole.combatantId : hole.targetId,
      ]);
    };

    expect(savers([enemy, concentrating])).toEqual([
      ["concentrationSavingThrow", warlockId],
    ]);
    expect(savers([concentrating, enemy])).toEqual([]);
  });

  test("rejects another creature's zero-HP event that doesn't qualify", () => {
    const result = damageEnemyToZero({
      damageSourceId: allyId,
      targetId: enemyId,
      warlockCha: 16,
      warlockLevel: 3,
      qualifies: false,
    });

    expect(tempHp(result, warlockId)).toBe(0);
  });

  test("rejects non-enemy zero-HP events", () => {
    const result = damageEnemyToZero({
      damageSourceId: allyId,
      targetId: otherEnemyId,
      warlockCha: 16,
      warlockLevel: 3,
      qualifies: false,
    });

    expect(tempHp(result, warlockId)).toBe(0);
  });

  test("evaluates enemy decisions independently for multiple beneficiaries", () => {
    const state = darkOnesBlessingBattle({
      warlockCha: 16,
      warlockLevel: 3,
      secondWarlock: true,
    });
    const target = state.combatants.get(enemyId);
    if (target === undefined) {
      throw new Error("Dark One's Blessing test target must exist.");
    }

    const result = applyBattleHitPointDamage({
      saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
      state,
      target,
      damageAmount: 5,
      damageTypes: ["slashing"],
      deathFailuresAtZeroHp: 1,
      damageSourceId: allyId,
      relationshipDecisions: [
        darkOnesBlessingEnemyDecision(enemyId, warlockId),
      ],
    });

    expect(tempHp(result, warlockId)).toBe(6);
    expect(tempHp(result, secondWarlockId)).toBe(0);
  });

  test("asks nothing about a dead Warlock", () => {
    const alive = darkOnesBlessingSession({
      warlockCha: 16,
      warlockLevel: 3,
      secondWarlock: true,
      allyBurningHands: true,
    });
    const warlock = alive.state.combatants.get(warlockId);
    if (warlock === undefined) throw new Error("Expected the Warlock.");
    const state = applyBattleHitPointDamage({
      saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
      state: alive.state,
      target: warlock,
      damageAmount: 1000,
      damageTypes: ["slashing"],
      deathFailuresAtZeroHp: 1,
    });
    expect(state.combatants.get(warlockId)?.zeroHpLifecycle).toMatchObject({
      deathSaves: { tag: "dead" },
    });
    const session = battleRuntimeSessionForTest({ ...alive, state });
    const act = spellAct({ session, spellId: "burning_hands", slotLevel: 1 });
    const save = findHole(act.initialHoles, "savingThrowOutcome");
    const base = savingThrowOutcomeFill(save, [
      { targetId: enemyId, succeeded: false, withoutRoll: true },
    ]);
    const fills: BattleFill[] = [
      {
        ...base,
        value: {
          ...base.value,
          area: { originAnchorId: allyId, affectedTargetIds: [enemyId] },
        },
      },
    ];
    const nextHoles = () => {
      const result = resolveBattleSubject({
        state,
        subject: act.subject,
        fills,
      });
      return result.tag === "needsHoles"
        ? battleResolutionHolesForTest(result)
        : [];
    };
    fills.push(
      damageRollFillWithGroups(findHole(nextHoles(), "rolledDice"), [
        [3, 3, 3],
      ]),
    );
    expect(
      findHole(nextHoles(), "damageRelationshipDecisions").questions,
    ).toMatchObject([{ beneficiaryId: secondWarlockId, targetId: enemyId }]);
  });

  test("applies the minimum Temporary Hit Point amount", () => {
    const result = damageEnemyToZero({
      damageSourceId: warlockId,
      targetId: enemyId,
      warlockCha: 1,
      warlockLevel: 3,
    });

    expect(tempHp(result, warlockId)).toBe(1);
  });

  test("uses ordinary Temporary Hit Point replacement behavior", () => {
    const lowerAward = damageEnemyToZero({
      damageSourceId: warlockId,
      targetId: enemyId,
      warlockCha: 16,
      warlockLevel: 3,
      warlockTempHp: 8,
      receipt: "keepExisting",
    });
    const higherAward = damageEnemyToZero({
      damageSourceId: warlockId,
      targetId: enemyId,
      warlockCha: 18,
      warlockLevel: 5,
      warlockTempHp: 4,
    });

    expect(tempHp(lowerAward, warlockId)).toBe(8);
    expect(tempHp(higherAward, warlockId)).toBe(9);
  });
});

function damageEnemyToZero(input: {
  readonly damageSourceId: CombatantId;
  readonly targetId: CombatantId;
  readonly warlockCha: number;
  readonly warlockLevel: number;
  readonly warlockTempHp?: number;
  readonly qualifies?: boolean;
  readonly receipt?: "keepExisting" | "replaceWithGranted";
}): BattleState {
  const state = darkOnesBlessingBattle(input);
  const target = state.combatants.get(input.targetId);
  if (target === undefined) {
    throw new Error("Dark One's Blessing test target must exist.");
  }
  return applyBattleHitPointDamage({
    saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
    state,
    target,
    damageAmount: 5,
    damageTypes: ["slashing"],
    deathFailuresAtZeroHp: 1,
    damageSourceId: input.damageSourceId,
    ...(input.qualifies === false
      ? {}
      : {
          relationshipDecisions: [
            {
              ...darkOnesBlessingEnemyDecision(input.targetId),
              temporaryHitPointReceipt: {
                tag: "settled",
                choice: input.receipt ?? "replaceWithGranted",
              },
            },
          ],
        }),
  });
}

function darkOnesBlessingBattle(input: {
  readonly warlockCha: number;
  readonly warlockLevel: number;
  readonly warlockTempHp?: number;
  readonly secondWarlock?: true;
  readonly preparedSpells?: readonly ReturnType<typeof spellRecord>[];
}): BattleState {
  return darkOnesBlessingSession(input).state;
}

function darkOnesBlessingSession(input: {
  readonly warlockCha: number;
  readonly warlockLevel: number;
  readonly warlockTempHp?: number;
  readonly secondWarlock?: true;
  readonly warlockHp?: number;
  readonly allyBurningHands?: true;
  readonly preparedSpells?: readonly ReturnType<typeof spellRecord>[];
}): BattleRuntimeSession {
  return startBattleSessionRight({
    battleId: battleId("dark-ones-blessing-battle"),
    combatants: [
      characterSeed({
        combatantId: warlockId,
        displayName: "Warlock",
        initiative: 20,
        classLevels: [{ className: "warlock", level: input.warlockLevel }],
        characterUnitRefs: [
          {
            unit,
            supportProfiles: [supportProfile],
          },
        ],
        unitFeatures: [
          characterBattleFeatureInitForTest(unit, [
            { className: "warlock", level: classLevel(input.warlockLevel) },
          ]),
        ],
        knownLanguages: ["Common"],
        d20Statistics: testCharacterD20Statistics({ cha: input.warlockCha }),
        spellcasting:
          input.preparedSpells === undefined
            ? undefined
            : {
                ...wizardSpellcasting({
                  cantrips: input.preparedSpells,
                  preparedSpells: [],
                }),
                spellcastingSource: {
                  tag: "classSpellcasting",
                  className: "warlock",
                  abilityModifier: 3,
                },
              },
        tempHp: input.warlockTempHp ?? 0,
        ...(input.warlockHp === undefined
          ? {}
          : { currentHp: input.warlockHp }),
      }),
      ...(input.secondWarlock === true
        ? [
            characterSeed({
              combatantId: secondWarlockId,
              displayName: "Second Warlock",
              initiative: 18,
              classLevels: [
                { className: "warlock", level: input.warlockLevel },
              ],
              characterUnitRefs: [
                {
                  unit,
                  supportProfiles: [supportProfile],
                },
              ],
              unitFeatures: [
                characterBattleFeatureInitForTest(unit, [
                  {
                    className: "warlock",
                    level: classLevel(input.warlockLevel),
                  },
                ]),
              ],
              knownLanguages: ["Common"],
              d20Statistics: testCharacterD20Statistics({
                cha: input.warlockCha,
              }),
            }),
          ]
        : []),
      characterSeed({
        combatantId: allyId,
        displayName: "Ally",
        initiative: input.allyBurningHands ? 25 : 15,
        spellcasting: input.allyBurningHands
          ? wizardSpellcasting({
              cantrips: [],
              preparedSpells: [spellRecord("burning_hands")],
              spellSlots: [{ spellLevel: 1, count: 1 }],
            })
          : undefined,
      }),
      statBlockCreatureInit({
        combatantId: enemyId,
        initiative: 10,
        currentHp: 5,
      }),
      statBlockCreatureInit({
        combatantId: otherEnemyId,
        initiative: 5,
        currentHp: 5,
      }),
    ],
  });
}

function darkOnesBlessingEnemyDecision(
  targetId: CombatantId,
  beneficiaryId: CombatantId = warlockId,
): Extract<
  BattleDamageRelationshipDecision,
  {
    readonly kind: "enemyZeroHitPointTemporaryHitPoints";
    readonly qualifies: true;
  }
> {
  const state = darkOnesBlessingBattle({ warlockCha: 16, warlockLevel: 3 });
  const beneficiary = state.combatants.get(beneficiaryId);
  if (beneficiary?.origin.kind !== "character") {
    throw new Error("Dark One's Blessing beneficiary must be a character.");
  }
  const procedureRef = requireDarkOnesBlessingProcedureRef(
    state,
    beneficiaryId,
  );
  return {
    kind: "enemyZeroHitPointTemporaryHitPoints",
    beneficiaryId,
    targetId,
    procedureRef,
    qualifies: true,
    temporaryHitPointReceipt: { tag: "settled", choice: "replaceWithGranted" },
  };
}

function requireDarkOnesBlessingProcedureRef(
  state: BattleState,
  beneficiaryId: CombatantId,
) {
  const beneficiary = state.combatants.get(beneficiaryId);
  if (beneficiary?.origin.kind !== "character") {
    throw new Error("Dark One's Blessing beneficiary must be a character.");
  }
  const binding = beneficiary.origin.execution.procedureBindings.find(
    (candidate) =>
      candidate.procedure.kind === "unitFeature" &&
      candidate.procedure.execution.kind ===
        "enemyZeroHitPointTemporaryHitPoints",
  );
  if (binding === undefined) {
    throw new Error("Expected Dark One's Blessing mechanical procedure.");
  }
  return binding.procedureRef;
}

function requireDarkOnesBlessingSupportProfile(): DarkOnesBlessingSupportProfile {
  const profile = battleEnemyZeroHitPointTemporaryHitPointsSupportForUnit(unit);
  if (profile === null || profile === "unsupported") {
    throw new Error("Dark One's Blessing support profile is required.");
  }
  return profile;
}

function tempHp(state: BattleState, combatantId: CombatantId): number {
  return Number(state.combatants.get(combatantId)?.tempHp ?? Hp(0));
}
