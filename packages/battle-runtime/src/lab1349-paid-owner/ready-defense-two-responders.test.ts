import { classLevel } from "@dnd/shared/types";
import { expect, test } from "vitest";
import { currentInterruptCheckpoint } from "../battle-reducer/battle-snapshot.ts";
import type { BattleRuntimeSession } from "../battle-runtime-context.ts";
import {
  battlePendingTransactionEnvelopeForSession,
  settleBattleRuntimeTransaction,
  settleBattleRuntimeTransactionWithProcedure,
  type BattleRuntimeTransactionResult,
} from "../battle-runtime-transaction.ts";
import {
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE,
  attackRollFill,
  bardicInspirationUnit,
  battleAbilityModifier,
  battleId,
  cantripSpellInvocationRef,
  characterBattleFeatureInitForTest,
  characterSeed,
  defaultArmorClassState,
  findAct,
  interruptDecisionFill,
  monkDeflectAttacksFocusResource,
  reactionModifierChoice,
  reactionModifierReductionRollFill,
  reactionModifierUnitRef,
  reactionModifierUnitRefWithProfile,
  startBattleSessionRight,
  testCharacterD20Statistics,
  transactionHoleForTest,
  transactionNextAnswerForTest,
  unitLibrary,
  wizardSpellcasting,
} from "../battle-runtime.test-support.ts";
import type { BattleFill } from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import { combatantId } from "../identity.ts";
import { spellTargetFill } from "../unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "../unit-profile-admission-spell-record.test-support.ts";
import { resolveCoreReadiedSpell } from "./candidate-ray.ts";

const readyWizard = combatantId("ready-wizard");
const turnWizard = combatantId("turn-wizard");
const monk = combatantId("monk");
const bard = combatantId("bard");
const ray = cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage");

function startBattle() {
  const deflect = unitLibrary.requireUnit("monk_deflect_attacks");
  const cuttingWords = unitLibrary.requireUnit("bard_cutting_words");
  const monkArmorClass = defaultArmorClassState();
  return startBattleSessionRight({
    battleId: battleId("ready-ray-deflect-and-cutting-words"),
    combatants: [
      ...([readyWizard, turnWizard] as const).map((combatantId, index) =>
        characterSeed({
          combatantId,
          displayName: index === 0 ? "Ready Wizard" : "Turn Wizard",
          initiative: index === 0 ? 20 : 15,
          classLevels: [{ className: "wizard", level: 1 }],
          attack: null,
          d20Statistics: testCharacterD20Statistics({ int: 16 }),
          spellcasting: wizardSpellcasting({
            cantrips: [spellRecord("ray_of_frost")],
            preparedSpells: [],
          }),
        }),
      ),
      characterSeed({
        combatantId: monk,
        displayName: "Monk",
        initiative: 10,
        classLevels: [{ className: "monk", level: 13 }],
        attack: null,
        currentHp: 30,
        maxHp: 30,
        d20Statistics: testCharacterD20Statistics({ dex: 16 }),
        armorClass: {
          ...monkArmorClass,
          abilityModifiers: {
            ...monkArmorClass.abilityModifiers,
            dex: battleAbilityModifier(3),
          },
        },
        resources: [monkDeflectAttacksFocusResource({ usesRemaining: 13 })],
        unitFeatures: [
          characterBattleFeatureInitForTest(deflect, [
            { className: "monk", level: classLevel(13) },
          ]),
        ],
        characterUnitRefs: [
          reactionModifierUnitRefWithProfile(
            deflect.id,
            ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE,
          ),
        ],
      }),
      characterSeed({
        combatantId: bard,
        displayName: "Lore Bard",
        initiative: 5,
        classLevels: [{ className: "bard", level: 3 }],
        attack: null,
        d20Statistics: testCharacterD20Statistics({ cha: 16 }),
        resources: [{ unit: bardicInspirationUnit(), usesRemaining: 1 }],
        unitFeatures: [
          characterBattleFeatureInitForTest(cuttingWords, [
            { className: "bard", level: classLevel(3) },
          ]),
        ],
        characterUnitRefs: [reactionModifierUnitRef(cuttingWords.id)],
      }),
    ],
  });
}

function startAct(session: BattleRuntimeSession, subject: BattleSubject) {
  return settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: { kind: "ordinarySubject", subject, fills: [] },
  });
}

function settled(result: BattleRuntimeTransactionResult): BattleRuntimeSession {
  if (result.tag !== "settled")
    throw new Error(`Expected settlement, got ${result.tag}.`);
  return result.session;
}

function answer(
  pending: BattleRuntimeTransactionResult,
  subject: BattleSubject,
  fill: BattleFill,
) {
  return settleBattleRuntimeTransaction({
    ...transactionNextAnswerForTest(pending),
    operation: { kind: "ordinarySubject", subject, fills: [fill] },
  });
}

function openSelectedReadyRay() {
  const session = startBattle();
  const ready = findAct(session, {
    tag: "actionSpell",
    actorId: readyWizard,
    invocation: ray,
    mode: { tag: "ready", trigger: "spellCast" },
  });
  const held = settled(startAct(session, ready.subject));
  const endTurn = findAct(held, {
    tag: "runtimeCommand",
    command: "endTurn",
    actorId: readyWizard,
  });
  const turn = settled(startAct(held, endTurn.subject));
  const cast = findAct(turn, {
    tag: "actionSpell",
    actorId: turnWizard,
    invocation: ray,
    mode: { tag: "cast" },
  });
  const castTargeting = startAct(turn, cast.subject);
  const castTarget = transactionHoleForTest(castTargeting, "targetChoice");
  const casting = answer(
    castTargeting,
    cast.subject,
    spellTargetFill(castTarget, "ray_of_frost", turnWizard, bard),
  );
  const frontier = casting.resolution.envelope.frontier;
  if (frontier.kind !== "interruptDecision" || frontier.trigger !== "spellCast")
    throw new Error("Expected the triggering spell to offer Ready.");
  const release = frontier.choices.find(
    (choice) =>
      choice.kind === "nestedProcedure" &&
      choice.subject.command === "releaseReadiedSpell" &&
      choice.subject.readiedSpellCasterId === readyWizard,
  );
  if (
    release?.kind !== "nestedProcedure" ||
    release.subject.command !== "releaseReadiedSpell"
  )
    throw new Error("Expected the Wizard's offered Ready Ray.");
  const { subject } = release;
  const targeting = settleBattleRuntimeTransactionWithProcedure({
    ...transactionNextAnswerForTest(casting),
    operation: {
      kind: "interruptDecision",
      fill: interruptDecisionFill(frontier.decisionHole, {
        kind: "resolve",
        responderId: readyWizard,
        choice: {
          kind: "releaseReadiedSpell",
          procedureRef: subject.procedureRef,
          fills: [],
        },
      }),
    },
    procedure: {
      subject,
      implementationId: "lab1349/ready-deflect-two-responders",
      resolve({ input, interruptRouteOptions }) {
        if (
          input.subject.tag !== "runtimeCommand" ||
          input.subject.command !== "releaseReadiedSpell"
        )
          throw new Error("Expected the selected Ready release.");
        return resolveCoreReadiedSpell(
          { ...input, subject: input.subject },
          interruptRouteOptions,
        );
      },
    },
  });
  return { subject, targeting };
}

function defenseView(result: BattleRuntimeTransactionResult) {
  const { session, envelope } = result.resolution;
  const monkState = session.state.combatants.get(monk);
  const bardState = session.state.combatants.get(bard);
  if (
    monkState?.origin.kind !== "character" ||
    bardState?.origin.kind !== "character"
  )
    throw new Error("Expected Monk and Bard characters.");
  const frame = currentInterruptCheckpoint(session.state);
  const reductions =
    frame?.trigger === "attackHit" && frame.continuation.kind === "replay"
      ? (frame.continuation.attackDamageReductions ?? [])
      : [];
  return {
    question:
      envelope.frontier.kind === "interruptDecision"
        ? envelope.frontier.trigger
        : envelope.frontier.kind,
    reactionChoices:
      envelope.frontier.kind === "interruptDecision"
        ? envelope.frontier.choices
            .filter((choice) => choice.kind === "reactionModifier")
            .map(
              ({ responderId, modifier }) => `${responderId}:${modifier.kind}`,
            )
            .sort()
        : [],
    monkHp: monkState.hp,
    monkReaction: monkState.reactionAvailable,
    monkFocus: monkState.origin.resources.map(
      ({ usesRemaining }) => usesRemaining,
    ),
    bardReaction: bardState.reactionAvailable,
    bardInspiration: bardState.origin.resources.map(
      ({ usesRemaining }) => usesRemaining,
    ),
    reductions: reductions.map(({ reactorId, reductionAmount }) => ({
      reactorId,
      reductionAmount,
    })),
  };
}

test("selected Ready Ray does not publish unsupported Deflect Energy while Cutting Words is still pending", () => {
  const { subject, targeting } = openSelectedReadyRay();
  const target = transactionHoleForTest(targeting, "targetChoice");
  const rolling = answer(
    targeting,
    subject,
    spellTargetFill(target, "ray_of_frost", readyWizard, monk),
  );
  const roll = transactionHoleForTest(rolling, "attackRoll");
  expect(roll.attackBonus).toBe(5);
  const hit = answer(
    rolling,
    subject,
    attackRollFill(roll, { total: 20, naturalD20: 15 }),
  );
  const window = hit.resolution.envelope.frontier;
  if (window.kind !== "interruptDecision" || window.trigger !== "attackHit")
    throw new Error("Expected the selected Ray's attack-hit window.");
  const deflect = reactionModifierChoice(
    window.choices,
    "monk_deflect_attacks",
    "attackDamageReduction",
  );
  expect(deflect).toMatchObject({
    responderId: monk,
    modifier: {
      reduction: { kind: "rolled", flatModifier: 16, dieSize: 10 },
    },
  });
  expect(deflect.sightRequirement).toBeUndefined();
  const cuttingWords = reactionModifierChoice(
    window.choices,
    "bard_cutting_words",
    "attackRollReduction",
  );
  expect(cuttingWords).toMatchObject({
    responderId: bard,
    sightRequirement: { targetId: readyWizard, withinFeet: 60 },
  });
  const before = defenseView(hit);
  expect(before).toEqual({
    question: "attackHit",
    reactionChoices: [
      `${bard}:attackRollReduction`,
      `${monk}:attackDamageReduction`,
    ],
    monkHp: 30,
    monkReaction: true,
    monkFocus: [13],
    bardReaction: true,
    bardInspiration: [1],
    reductions: [],
  });

  const after = settleBattleRuntimeTransaction({
    ...transactionNextAnswerForTest(hit),
    operation: {
      kind: "interruptDecision",
      fill: interruptDecisionFill(window.decisionHole, {
        kind: "resolve",
        responderId: deflect.responderId,
        choice: {
          kind: "reactionRollOrDamageReduction",
          procedureRef: deflect.modifier.procedureRef,
          modifierKind: "attackDamageReduction",
          fills: [reactionModifierReductionRollFill(deflect, 4)],
        },
      }),
    },
  });
  expect({
    refused: after.tag === "invalid" || after.tag === "defect",
    sameSession: after.resolution.session === hit.resolution.session,
    ...defenseView(after),
  }).toEqual({ refused: true, sameSession: true, ...before });
  if (after.tag !== "invalid" || after.transaction === null)
    throw new Error("Expected a refused modifier with a usable retry.");
  expect(after.resolution.reason).toBe("unsupportedActOption");
  const beforePair = transactionNextAnswerForTest(hit);
  expect(
    battlePendingTransactionEnvelopeForSession(
      after.transaction,
      after.resolution.session,
    ),
  ).toEqual(
    battlePendingTransactionEnvelopeForSession(
      beforePair.transaction,
      beforePair.session,
    ),
  );

  const declined = settleBattleRuntimeTransaction({
    session: after.resolution.session,
    transaction: after.transaction,
    operation: {
      kind: "interruptDecision",
      fill: interruptDecisionFill(window.decisionHole, {
        kind: "decline",
        responderId: monk,
      }),
    },
  });
  expect(defenseView(declined)).toEqual({
    ...before,
    reactionChoices: [`${bard}:attackRollReduction`],
  });
  const bardWindow = declined.resolution.envelope.frontier;
  if (bardWindow.kind !== "interruptDecision")
    throw new Error("Expected Cutting Words to remain available.");
  const damage = settleBattleRuntimeTransaction({
    ...transactionNextAnswerForTest(declined),
    operation: {
      kind: "interruptDecision",
      fill: interruptDecisionFill(bardWindow.decisionHole, {
        kind: "decline",
        responderId: bard,
      }),
    },
  });
  transactionHoleForTest(damage, "rolledDice");
  expect(defenseView(damage)).toEqual({
    ...before,
    question: "holes",
    reactionChoices: [],
  });
});
