import { statBlockId } from "@dnd/shared/game-facts";
import { DieRollResult, movementFeet } from "@dnd/shared/types";
import { abilityModifier } from "@dnd/shared-algebras/armor-class-algebra";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { decodeCreatureImmunityDeclarationSync } from "@dnd/surface/surface/schema";
import { Result } from "effect";
import { expect, test, vi } from "vitest";
import {
  battleActUnitPresentation,
  discoverBattleActs,
} from "./battle-act-composition.ts";
import type {
  BattleProcedureDependencies,
  BattleProcedureRoute,
} from "./battle-procedure-route.ts";
import { currentInterruptCheckpoint } from "./battle-reducer/battle-snapshot.ts";
import { effectiveWalkSpeed } from "./battle-reducer/movement-speed.ts";
import * as spellDamage from "./battle-reducer/spells-damage-fills.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  battlePendingTransactionEnvelopeForSession,
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattleRuntimeContinuation,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  battleId,
  battleProcedureExecutionRefForTest,
  cantripSpellInvocationRef,
  characterSeed,
  damageRollFill,
  damageRollFillWithGroups,
  defaultArmorClassState,
  findAct,
  findHole,
  interruptDecisionFill,
  movementFill,
  readyDeclarationFillForTest,
  resource,
  startBattleSessionRight,
  statBlockAttackSubjectForTest,
  statBlockCreatureInit,
  statBlockCatalog,
  supportedBattleUnitRef,
  testCharacterD20Statistics,
  testMovementPath,
  transactionHoleForTest,
  transactionNextAnswerForTest,
  unitFeatureDecisionFill,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import type { BattleFill, BattleState } from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import { combatantId } from "./identity.ts";
import { initiativeScore, snapshotBattle } from "./index.ts";
import { resolveCoreReadiedSpell } from "./lab1349-paid-owner/candidate-ray.ts";
import type { MoveDamageCallee } from "./move-damage-deployment.ts";
import { resolveNonHitDamage } from "./non-hit-damage.ts";
import { spikeGrowthUnitId } from "./unit-profile-admission-catalog.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  movementHazardTerrainAsAsked,
  spellAct,
  spellTargetFill,
  spikeGrowthAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const druidId = combatantId("move-druid");
const rayWizardId = combatantId("move-ray-wizard");
const moverId = combatantId("move-turn-owner");
const childMoverId = combatantId("move-ready-fighter");
const ogreId = combatantId("move-ogre");
const implementationId = "lab1349/ordinary-move-core-ray";

const resolveCoreRay: BattleProcedureRoute["resolve"] = ({
  input,
  interruptRouteOptions,
}) => {
  const { subject } = input;
  if (
    subject.tag !== "runtimeCommand" ||
    subject.command !== "releaseReadiedSpell"
  )
    throw new Error("Expected the offered Ray release.");
  return resolveCoreReadiedSpell({ ...input, subject }, interruptRouteOptions);
};

function requireSettled(result: BattleRuntimeTransactionResult) {
  if (result.tag !== "settled")
    throw new Error(
      `Expected settlement, got ${result.tag}: ${result.resolution.tag === "invalid" ? result.resolution.message : ""}`,
    );
  return result;
}

function ordinary(subject: BattleSubject, ...fills: BattleFill[]) {
  return { kind: "ordinarySubject" as const, subject, fills };
}

function act(
  session: BattleRuntimeSession,
  subject: BattleSubject,
  ...fills: BattleFill[]
) {
  return settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: ordinary(subject, ...fills),
  });
}

function answer(
  result: BattleRuntimeTransactionResult,
  ...fills: BattleFill[]
) {
  if (
    result.tag !== "needsHoles" ||
    result.resolution.envelope.frontier.kind !== "holes"
  )
    throw new Error(`Expected an ordinary question, got ${result.tag}.`);
  return settleBattleRuntimeTransaction({
    ...transactionNextAnswerForTest(result),
    operation: ordinary(
      result.resolution.envelope.frontier.replaySubject,
      ...fills,
    ),
  });
}

function decision(result: BattleRuntimeTransactionResult, trigger: string) {
  if (result.tag !== "needsHoles")
    throw new Error(`Expected ${trigger} decision, got ${result.tag}.`);
  const frontier = result.resolution.envelope.frontier;
  if (frontier.kind !== "interruptDecision" || frontier.trigger !== trigger)
    throw new Error(
      `Expected ${trigger} decision, got ${frontier.kind === "interruptDecision" ? frontier.trigger : frontier.kind}.`,
    );
  return frontier;
}

function endTurn(session: BattleRuntimeSession, actorId: typeof moverId) {
  const end = findAct(session, {
    tag: "runtimeCommand",
    command: "endTurn",
    actorId,
  });
  return requireSettled(act(session, end.subject)).session;
}

function readyChild(session: BattleRuntimeSession, trigger: string) {
  const ready = findAct(session, {
    tag: "action",
    action: "ready",
    actorId: childMoverId,
  });
  const hole = findHole(ready.initialHoles, "readyDeclaration");
  const response = hole.responseChoices.find(({ kind }) => kind === "movement");
  if (response === undefined)
    throw new Error("Expected a Ready Movement declaration.");
  const declared = requireSettled(
    act(
      session,
      ready.subject,
      readyDeclarationFillForTest(hole, trigger, response),
    ),
  );
  return endTurn(endTurn(declared.session, childMoverId), ogreId);
}

function piercingImmuneMoverSeed(tempHp: number) {
  const base = assertStatBlockForTest(
    statBlockCatalog,
    statBlockId("stat_block_ogre"),
  );
  return statBlockCreatureInit({
    combatantId: moverId,
    initiative: 10,
    currentHp: 22,
    tempHp,
    statBlock: {
      ...base,
      statBlock: {
        ...base.statBlock,
        immunities: decodeCreatureImmunityDeclarationSync({
          damageTypes: ["piercing"],
        }),
      },
    },
  });
}

function setUpMove(
  withChild: boolean,
  {
    withTacticalShift = false,
    moverTempHp = 0,
    piercingImmuneMover = false,
    childTrigger = "the mover visibly recoils from the thorns",
  } = {},
) {
  const armor = defaultArmorClassState();
  const initial = startBattleSessionRight({
    battleId: battleId("ordinary-move-spike-core-ray"),
    combatants: [
      characterSeed({
        combatantId: druidId,
        displayName: "Druid",
        initiative: 20,
        attack: null,
        classLevels: [{ className: "druid", level: 3 }],
        d20Statistics: testCharacterD20Statistics({ wis: 16 }),
        spellcasting: wizardSpellcasting({
          className: "druid",
          cantrips: [],
          preparedSpells: [spellRecord(spikeGrowthUnitId)],
          spellSlots: [
            { spellLevel: 1, count: 4 },
            { spellLevel: 2, count: 2 },
          ],
        }),
      }),
      characterSeed({
        combatantId: rayWizardId,
        displayName: "Ray Wizard",
        initiative: 15,
        attack: null,
        classLevels: [{ className: "wizard", level: 1 }],
        d20Statistics: testCharacterD20Statistics({ int: 16 }),
        spellcasting: wizardSpellcasting({
          cantrips: [spellRecord("ray_of_frost")],
          preparedSpells: [],
          spellSlots: [{ spellLevel: 1, count: 2 }],
        }),
      }),
      ...(withChild
        ? [
            characterSeed({
              combatantId: childMoverId,
              displayName: "Ready Fighter",
              initiative: 13,
              attack: null,
              classLevels: [{ className: "fighter", level: 1 }],
            }),
            {
              combatantId: ogreId,
              statBlock: assertStatBlockForTest(
                statBlockCatalog,
                statBlockId("stat_block_ogre"),
              ),
              unitCatalog: unitLibrary,
              initiative: initiativeScore(12),
              ammunitionStocks: [],
              conditions: [],
            },
          ]
        : []),
      piercingImmuneMover
        ? piercingImmuneMoverSeed(moverTempHp)
        : characterSeed({
            combatantId: moverId,
            displayName: withChild ? "Fighter" : "Mover",
            initiative: 10,
            attack: null,
            classLevels: [
              {
                className: withChild ? "fighter" : "wizard",
                level: withTacticalShift ? 5 : 3,
              },
            ],
            d20Statistics: testCharacterD20Statistics(
              withChild ? { con: 10, dex: 14 } : { con: 14, dex: 16 },
            ),
            currentHp: 22,
            tempHp: moverTempHp,
            maxHp: withTacticalShift ? 40 : 22,
            ...(withTacticalShift
              ? {
                  resources: [resource()],
                  characterUnitRefs: [
                    supportedBattleUnitRef(
                      unitLibrary.requireUnit("fighter_tactical_shift"),
                    ),
                  ],
                }
              : {}),
            armorClass: {
              ...armor,
              abilityModifiers: {
                ...armor.abilityModifiers,
                dex: abilityModifier(withChild ? 2 : 3),
              },
              ...(withChild
                ? {
                    base: {
                      kind: "armor",
                      category: "light",
                      formula: { kind: "light_dex", base: 11 },
                    },
                    armorTraining: new Set(["light" as const]),
                  }
                : {}),
            },
          }),
    ],
  });
  const cast = spellAct({
    session: initial,
    spellId: spikeGrowthUnitId,
    slotLevel: 2,
  });
  const grown = requireSettled(
    act(
      initial,
      cast.subject,
      spikeGrowthAreaFill(findHole(cast.initialHoles, "spellAreaChoice")),
    ),
  ).session;
  const wizardTurn = endTurn(grown, druidId);
  const ready = findAct(wizardTurn, {
    tag: "actionSpell",
    actorId: rayWizardId,
    invocation: cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
    mode: { tag: "ready", trigger: "afterDamage" },
  });
  const readied = requireSettled(act(wizardTurn, ready.subject)).session;
  const afterWizard = endTurn(readied, rayWizardId);
  const session = withChild
    ? readyChild(afterWizard, childTrigger)
    : afterWizard;
  expect(snapshotBattle(session.state).currentActorId).toBe(moverId);
  expect(
    snapshotBattle(session.state).combatants.find(
      ({ combatantId }) => combatantId === moverId,
    )?.armorClass,
  ).toBe(piercingImmuneMover ? 11 : 13);
  const spike = requireCombatant(session.state, druidId).activeEffects.find(
    (effect) =>
      effect.kind === "areaMovementDistanceDamage" &&
      effect.sourceProcedureRef === cast.subject.procedureRef,
  );
  if (spike?.kind !== "areaMovementDistanceDamage")
    throw new Error("Expected the Druid's live Spike Growth.");
  return { session, areaId: spike.areaId };
}

function throughSpike(
  session: BattleRuntimeSession,
  areaId: ReturnType<typeof setUpMove>["areaId"],
) {
  const move = findAct(session, {
    tag: "runtimeCommand",
    command: "move",
    actorId: moverId,
  });
  const hole = findHole(move.initialHoles, "movement");
  const fill = moveThroughSpikeFill(hole, areaId);
  const moved = act(session, move.subject, fill);
  const damage = spikeDamageFill(moved, areaId);
  return {
    result: answer(moved, damage),
    damage,
    subject: move.subject,
    terrain: fill.value.areaDifficultTerrain,
  };
}

function moveThroughSpikeFill(
  hole: Extract<Parameters<typeof movementFill>[0], { kind: "movement" }>,
  areaId: ReturnType<typeof setUpMove>["areaId"],
) {
  return movementFill(hole, {
    path: testMovementPath({
      distanceFeet: 5,
      difficultTerrain: "areaDifficultTerrain",
    }),
    provokedOpportunityAttacks: [],
    areaDifficultTerrain: movementHazardTerrainAsAsked(hole, {
      areaId,
      damageDistanceFeet: 5,
    }),
  });
}

function answerSpikeDamage(
  moved: BattleRuntimeTransactionResult,
  areaId: ReturnType<typeof setUpMove>["areaId"],
) {
  return answer(moved, spikeDamageFill(moved, areaId));
}

function spikeDamageFill(
  moved: BattleRuntimeTransactionResult,
  areaId: ReturnType<typeof setUpMove>["areaId"],
) {
  const dice = transactionHoleForTest(moved, "rolledDice");
  expect(dice).toMatchObject({
    critical: false,
    areaMovementDistanceDamage: {
      targetId: moverId,
      sourceCombatantId: druidId,
      areaId,
      distanceFeet: 5,
      damage: { expr: { dice: 2, dieSize: 4 }, damageType: "piercing" },
    },
  });
  return damageRollFillWithGroups(dice, [[2, 2]]);
}

function rayOffer(result: BattleRuntimeTransactionResult) {
  const frontier = decision(result, "afterDamage");
  const option = frontier.choices.find(
    (choice) =>
      choice.kind === "nestedProcedure" &&
      choice.subject.command === "releaseReadiedSpell" &&
      choice.subject.readiedSpellCasterId === rayWizardId,
  );
  if (
    option?.kind !== "nestedProcedure" ||
    option.subject.command !== "releaseReadiedSpell"
  )
    throw new Error("Expected the Wizard's Ready Ray offer.");
  return { subject: option.subject, decisionHole: frontier.decisionHole };
}

function playChildMovement(
  outer: BattleRuntimeTransactionResult,
  leavesOgreReach = true,
) {
  const parent = transactionNextAnswerForTest(outer);
  const report = discoverBattleActs(parent.session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "reportReadyTrigger" &&
      subject.readiedActorId === childMoverId,
  );
  if (report === undefined)
    throw new Error("Expected B's offered Ready trigger report.");
  const reported = settleBattleRuntimeTransaction({
    ...parent,
    operation: ordinary(report.subject),
  });
  const ready = decision(reported, "reportedReadyTrigger");
  expect(ready.choices).toContainEqual(
    expect.objectContaining({
      kind: "nestedProcedure",
      subject: expect.objectContaining({ command: "releaseReadiedMovement" }),
    }),
  );
  const release = settleBattleRuntimeTransaction({
    ...transactionNextAnswerForTest(reported),
    operation: {
      kind: "interruptDecision",
      fill: interruptDecisionFill(ready.decisionHole, {
        kind: "resolve",
        responderId: childMoverId,
        choice: { kind: "releaseReadiedMovement", fills: [] },
      }),
    },
  });
  const hole = transactionHoleForTest(release, "movement");
  const threatened = answer(
    release,
    movementFill(hole, {
      distanceFeet: 5,
      provokedOpportunityAttacks: leavesOgreReach
        ? [ogreThreat(parent.session.state)]
        : [],
    }),
  );
  if (leavesOgreReach)
    expect(
      decision(threatened, "opportunityAttack").decisionHole.eligibleResponders,
    ).toEqual([ogreId]);
  const returned = leavesOgreReach ? declineOgreAttack(threatened) : threatened;
  const state = returned.resolution.session.state;
  expect(requireCombatant(state, childMoverId)).toMatchObject({
    reactionAvailable: false,
    movementSpentFeet: 0,
    hp: requireCombatant(parent.session.state, childMoverId).hp,
  });
  expect(requireCombatant(state, ogreId).reactionAvailable).toBe(true);
  expect(state.readiedResponses.has(childMoverId)).toBe(false);
  return returned;
}

function ogreThreat(state: BattleState) {
  const attack = statBlockAttackSubjectForTest(
    state,
    ogreId,
    "Greatclub",
    "actions",
  );
  return {
    reactorId: ogreId,
    distanceFeet: movementFeet(5),
    ...attackExecutionSelectionForSubjectForTest(attack),
  };
}

function declineOgreAttack(result: BattleRuntimeTransactionResult) {
  const opportunity = decision(result, "opportunityAttack");
  return settleBattleRuntimeTransaction({
    ...transactionNextAnswerForTest(result),
    operation: {
      kind: "interruptDecision",
      fill: interruptDecisionFill(opportunity.decisionHole, {
        kind: "decline",
        responderId: ogreId,
      }),
    },
  });
}

function correctRestoredRay(
  outer: BattleRuntimeTransactionResult,
  verifyUniqueMove = false,
) {
  const ray = rayOffer(outer);
  const resolve = vi.fn(resolveCoreRay);
  const selectOfferedInterruptProcedure = vi.fn(() => implementationId);
  const dependencies = new Map([[implementationId, resolve]]);
  const release = settleBattleRuntimeTransaction({
    ...transactionNextAnswerForTest(outer),
    operation: {
      kind: "interruptDecision",
      fill: interruptDecisionFill(ray.decisionHole, {
        kind: "resolve",
        responderId: rayWizardId,
        choice: {
          kind: "releaseReadiedSpell",
          procedureRef: ray.subject.procedureRef,
          fills: [],
        },
      }),
    },
    interruptProcedureDeployment: {
      selectOfferedInterruptProcedure,
      dependencies,
    },
  });
  expect(selectOfferedInterruptProcedure).toHaveBeenCalledExactlyOnceWith(
    ray.subject,
  );
  const target = transactionHoleForTest(release, "targetChoice");
  const aimed = answer(
    release,
    spellTargetFill(target, "ray_of_frost", rayWizardId, moverId),
  );
  const aimedFrontier = aimed.resolution.envelope.frontier;
  if (
    aimedFrontier.kind !== "holes" ||
    !aimedFrontier.holes.some(({ kind }) => kind === "attackRoll")
  ) {
    const checkpoint = currentInterruptCheckpoint(
      aimed.resolution.session.state,
    );
    throw new Error(
      `Expected Ray attack roll, got ${JSON.stringify({
        tag: aimed.tag,
        frontier: aimedFrontier.kind,
        ...(aimedFrontier.kind === "holes"
          ? {
              replaySubject: aimedFrontier.replaySubject,
              pendingProcedure: aimedFrontier.pendingProcedure,
              holes: aimedFrontier.holes.map(({ kind, holeId }) => ({
                kind,
                holeId,
              })),
            }
          : {}),
        checkpoint:
          checkpoint === null
            ? null
            : {
                trigger: checkpoint.trigger,
                continuationKind: checkpoint.continuation.kind,
                continuationSubject:
                  "subject" in checkpoint.continuation
                    ? checkpoint.continuation.subject
                    : undefined,
                activeSubject: checkpoint.activeInterrupt?.subject,
              },
        selectionCalls: selectOfferedInterruptProcedure.mock.calls.length,
        coreResolverCalls: resolve.mock.calls.length,
      })}`,
    );
  }
  const attack = transactionHoleForTest(aimed, "attackRoll");
  expect(attack.attackBonus).toBe(5);
  const pending = transactionNextAnswerForTest(aimed);
  const retained = Result.getOrThrow(
    retainBattleRuntimeContinuation(pending.session, pending.transaction),
  );
  if (verifyUniqueMove)
    expectDuplicateOriginalMoveRefused(retained, dependencies);
  const restored = Result.getOrThrow(
    restoreBattleRuntimeContinuation(
      structuredClone(retained),
      undefined,
      dependencies,
    ),
  );
  if (restored.transaction === null)
    throw new Error("Expected the restored Ray question.");
  expect(restored.session.state).toEqual(pending.session.state);
  const envelope = battlePendingTransactionEnvelopeForSession(
    restored.transaction,
    restored.session,
  );
  if (envelope.tag !== "valid" || envelope.envelope.frontier.kind !== "holes")
    throw new Error("Expected the restored Ray roll frontier.");
  const current = envelope.envelope.frontier;
  expect(current.replaySubject).toEqual(ray.subject);
  const refused = settleBattleRuntimeTransaction({
    ...restored,
    operation: ordinary(
      current.replaySubject,
      attackRollFill(findHole(current.holes, "attackRoll"), {
        naturalD20: 2,
        total: 7,
        d20TestRerolls: [
          {
            kind: "reroll",
            effectKind: "missed_spell_attack_reroll",
            replacement: {
              total: 15,
              d20TestRoll: { tag: "single", naturalD20: DieRollResult(10) },
            },
          },
        ],
      }),
    ),
  });
  if (refused.tag !== "invalid" || refused.transaction === null)
    throw new Error(
      `Expected an unavailable Seeking Spell to leave a retry, got ${refused.tag}.`,
    );
  expect(refused.resolution.session.state).toEqual(restored.session.state);
  const retry = battlePendingTransactionEnvelopeForSession(
    refused.transaction,
    refused.resolution.session,
  );
  expect(retry).toEqual(envelope);
  if (retry.tag !== "valid" || retry.envelope.frontier.kind !== "holes")
    throw new Error("Expected the returned Ray roll frontier.");
  const corrected = retry.envelope.frontier;
  resolve.mockClear();
  const hit = settleBattleRuntimeTransaction({
    session: refused.resolution.session,
    transaction: refused.transaction,
    operation: ordinary(
      corrected.replaySubject,
      attackRollFill(findHole(corrected.holes, "attackRoll"), {
        naturalD20: 10,
        total: 15,
      }),
    ),
  });
  expect(resolve).toHaveBeenCalled();
  expect(selectOfferedInterruptProcedure).toHaveBeenCalledTimes(1);
  return hit;
}

function expectDuplicateOriginalMoveRefused(
  retained: BattleRuntimeContinuation,
  dependencies: BattleProcedureDependencies,
) {
  const saved = structuredClone(retained);
  const current = saved.sessions[saved.currentSession];
  const entry = current?.state.interruptStack.at(-1);
  if (current === undefined || entry?.kind !== "interruptCheckpoint")
    throw new Error("Expected the retained Ray checkpoint.");
  const outcomes = entry.frame.objectOutcomes;
  const original = outcomes?.movements?.find(
    ({ spendsTurnMovement }) => spendsTurnMovement,
  );
  if (outcomes?.movements === undefined || original === undefined)
    throw new Error("Expected the retained original Move to duplicate.");
  const duplicated = {
    ...current,
    state: {
      ...current.state,
      interruptStack: [
        ...current.state.interruptStack.slice(0, -1),
        {
          ...entry,
          frame: {
            ...entry.frame,
            objectOutcomes: {
              ...outcomes,
              movements: [...outcomes.movements, original] as const,
            },
          },
        },
      ],
    },
  };
  const tampered = {
    ...saved,
    sessions: saved.sessions.map((session, index) =>
      index === saved.currentSession ? duplicated : session,
    ),
  };
  expect(
    restoreBattleRuntimeContinuation(tampered, undefined, dependencies),
  ).toEqual(
    Result.fail(
      "Saved movement outcomes require exactly one original Move for its actor and debit.",
    ),
  );
}

function expectMover(
  state: BattleState,
  hp: number,
  spent: number,
  speed: number,
) {
  const mover = requireCombatant(state, moverId);
  expect(mover).toMatchObject({ hp, movementSpentFeet: spent });
  expect(effectiveWalkSpeed(state, mover)).toBe(speed);
}

function expectCastingCosts(state: BattleState) {
  const druid = requireCombatant(state, druidId);
  const wizard = requireCombatant(state, rayWizardId);
  expect(druid.concentration).not.toBeNull();
  expect(wizard).toMatchObject({
    reactionAvailable: false,
    concentration: null,
  });
  expect(state.readiedSpells.has(rayWizardId)).toBe(false);
  if (druid.origin.kind !== "character" || wizard.origin.kind !== "character")
    throw new Error("Expected the scene's two player-controlled casters.");
  expect(druid.origin.spellcasting?.spellSlots).toEqual([
    expect.objectContaining({ spellLevel: 1, expended: 0 }),
    expect.objectContaining({ spellLevel: 2, expended: 1 }),
  ]);
  expect(wizard.origin.spellcasting?.spellSlots).toEqual([
    expect.objectContaining({ spellLevel: 1, expended: 0 }),
  ]);
}

test.for([
  { label: "direct Ray", withChild: false },
  { label: "nested Ready Move before Ray", withChild: true },
])("returns to the original Move through $label", ({ withChild }) => {
  const { session, areaId } = setUpMove(withChild);
  const first = throughSpike(session, areaId);
  const offer = rayOffer(first.result);
  const { session: pause } = transactionNextAnswerForTest(first.result);
  expectMover(pause.state, 18, 10, 30);
  expect(currentInterruptCheckpoint(pause.state)).toMatchObject({
    trigger: "afterDamage",
    damageResult: {
      sourceId: druidId,
      targetId: moverId,
      amount: 4,
      hpLoss: 4,
    },
    continuation: { kind: "afterDamageSequence", subject: first.subject },
  });
  expect(currentInterruptCheckpoint(pause.state)).not.toHaveProperty(
    "damageResult.hit",
  );

  const parent = withChild ? playChildMovement(first.result) : first.result;
  expect(rayOffer(parent)).toEqual(offer);
  expectMover(parent.resolution.session.state, 18, 10, 30);
  const hit = correctRestoredRay(parent);
  expectMover(hit.resolution.session.state, 18, 10, 30);
  const cold = transactionHoleForTest(hit, "rolledDice");
  const returned = requireSettled(answer(hit, damageRollFill(cold, 3)));
  expectMover(returned.session.state, 15, 10, 20);
  expectCastingCosts(returned.session.state);
  const moverOutcome = expect.objectContaining({
    moverId,
    movementCostFeet: 10,
    spendsTurnMovement: true,
    areaDifficultTerrain: first.terrain,
  });
  expect(returned.resolution.movements).toEqual(
    withChild
      ? [
          moverOutcome,
          expect.objectContaining({
            moverId: childMoverId,
            movementCostFeet: 5,
            spendsTurnMovement: false,
          }),
        ]
      : [moverOutcome],
  );

  const second = requireSettled(throughSpike(returned.session, areaId).result);
  expectMover(second.session.state, 11, 20, 20);
  expect(second.resolution.movements).toEqual([moverOutcome]);
  const ended = endTurn(second.session, moverId);
  expect(snapshotBattle(ended.state).currentActorId).toBe(druidId);
  expect(requireCombatant(ended.state, moverId).hp).toBe(11);
  expect(
    effectiveWalkSpeed(ended.state, requireCombatant(ended.state, moverId)),
  ).toBe(20);
  expectCastingCosts(ended.state);
});

test("offers Ready after Spike Growth consumes only Temporary HP in native Move", () => {
  const { session, areaId } = setUpMove(false, { moverTempHp: 4 });
  expect(requireCombatant(session.state, moverId).tempHp).toBe(4);
  const crossing = throughSpike(session, areaId);
  const pause = crossing.result.resolution.session;
  expectMover(pause.state, 22, 10, 30);
  expect(requireCombatant(pause.state, moverId).tempHp).toBe(0);
  expect(rayOffer(crossing.result).decisionHole.eligibleResponders).toEqual([
    rayWizardId,
  ]);
  expect(currentInterruptCheckpoint(pause.state)).toMatchObject({
    trigger: "afterDamage",
    damageResult: {
      sourceId: druidId,
      targetId: moverId,
      amount: 4,
      hpLoss: 0,
    },
    continuation: { kind: "afterDamageSequence", subject: crossing.subject },
  });
  expect(currentInterruptCheckpoint(pause.state)).not.toHaveProperty(
    "damageResult.hit",
  );
  expect(pause.state.readiedSpells.has(rayWizardId)).toBe(true);
  expect(requireCombatant(pause.state, rayWizardId).reactionAvailable).toBe(
    true,
  );
  const druid = requireCombatant(pause.state, druidId);
  expect(druid.concentration).not.toBeNull();
  if (druid.origin.kind !== "character") throw new Error("Expected the Druid.");
  expect(druid.origin.spellcasting?.spellSlots).toContainEqual(
    expect.objectContaining({ spellLevel: 2, expended: 1 }),
  );
});

test("refuses a retained Spike Growth whose casting is missing", () => {
  const { session, areaId } = setUpMove(false);
  const saved = Result.getOrThrow(
    retainBattleRuntimeContinuation(session, null),
  );
  expect(
    Result.isSuccess(restoreBattleRuntimeContinuation(structuredClone(saved))),
  ).toBe(true);
  const missingCasting = battleProcedureExecutionRefForTest(
    "missing-spike-casting",
  );
  const inconsistent = {
    ...saved,
    sessions: saved.sessions.map((retained) => {
      const druid = requireCombatant(retained.state, druidId);
      return {
        ...retained,
        state: {
          ...retained.state,
          combatants: new Map(retained.state.combatants).set(druidId, {
            ...druid,
            activeEffects: druid.activeEffects.map((effect) =>
              effect.kind === "areaMovementDistanceDamage" &&
              effect.areaId === areaId
                ? { ...effect, sourceProcedureRef: missingCasting }
                : effect,
            ),
          }),
        },
      };
    }),
  };
  expect(restoreBattleRuntimeContinuation(inconsistent)).toEqual(
    Result.fail("Saved lasting spell has no retained casting."),
  );
});

test("retains the scoped Move damage callee through Ready and a fresh crossing", () => {
  const { session, areaId } = setUpMove(false, { moverTempHp: 4 });
  const applications: { hp: number; tempHp: number }[] = [];
  let poison = false;
  let checkDuplicate = true;
  const implementationId = "lab1349/non-hit-move-damage";
  const callee: MoveDamageCallee = (request, host) => {
    if (poison) return { tag: "rejected" };
    return resolveNonHitDamage(request, {
      ...host,
      applyOnce(accepted) {
        const applied = host.applyOnce(accepted);
        if (applied !== undefined) {
          const mover = requireCombatant(applied.state, moverId);
          applications.push({ hp: mover.hp, tempHp: mover.tempHp });
        }
        if (checkDuplicate) expect(host.applyOnce(accepted)).toBeUndefined();
        return applied;
      },
    });
  };
  const dependencies = new Map([[implementationId, callee]]);
  const moveDamageDeployment = { implementationId, dependencies };
  function settle(input: Parameters<typeof settleBattleRuntimeTransaction>[0]) {
    return settleBattleRuntimeTransaction({ ...input, moveDamageDeployment });
  }
  function beginMove(current: BattleRuntimeSession) {
    const move = findAct(current, {
      tag: "runtimeCommand",
      command: "move",
      actorId: moverId,
    });
    const fill = moveThroughSpikeFill(
      findHole(move.initialHoles, "movement"),
      areaId,
    );
    return {
      moved: settle({
        session: current,
        transaction: null,
        operation: ordinary(move.subject, fill),
      }),
      subject: move.subject,
    };
  }
  function reply(
    result: BattleRuntimeTransactionResult,
    ...fills: BattleFill[]
  ) {
    const { session, transaction } = transactionNextAnswerForTest(result);
    const frontier = result.resolution.envelope.frontier;
    if (frontier.kind !== "holes")
      throw new Error("Expected an ordinary question.");
    return settle({
      session,
      transaction,
      operation: ordinary(frontier.replaySubject, ...fills),
    });
  }
  const first = beginMove(session);
  const dice = spikeDamageFill(first.moved, areaId);
  const firstResponse = reply(first.moved, dice);
  const firstState = firstResponse.resolution.session.state;
  expectMover(firstState, 22, 10, 30);
  expect(requireCombatant(firstState, moverId).tempHp).toBe(0);
  const firstOffer = rayOffer(firstResponse);
  const firstPause = transactionNextAnswerForTest(firstResponse);
  expect(currentInterruptCheckpoint(firstState)).toMatchObject({
    damageResult: {
      sourceId: druidId,
      targetId: moverId,
      amount: 4,
      hpLoss: 0,
    },
  });
  expect(applications).toEqual([{ hp: 22, tempHp: 0 }]);
  const saved = Result.getOrThrow(
    retainBattleRuntimeContinuation(firstPause.session, firstPause.transaction),
  );
  expect(restoreBattleRuntimeContinuation(structuredClone(saved))).toEqual(
    Result.fail("The selected Move damage dependency is unavailable."),
  );
  applications.length = 0;
  const writer = vi.spyOn(
    spellDamage,
    "applyPreparedSlotSpellDamageWithResult",
  );
  const restored = (() => {
    try {
      const result = Result.getOrThrow(
        restoreBattleRuntimeContinuation(
          structuredClone(saved),
          undefined,
          undefined,
          dependencies,
        ),
      );
      const writes = writer.mock.calls.map(([state]) => {
        const mover = requireCombatant(state, moverId);
        return { hp: mover.hp, tempHp: mover.tempHp };
      });
      expect(writes).toEqual([{ hp: 22, tempHp: 4 }]);
      return result;
    } finally {
      writer.mockRestore();
    }
  })();
  if (restored.transaction === null)
    throw new Error("Expected the restored Ready decision.");
  expect(applications).toEqual([{ hp: 22, tempHp: 0 }]);
  expect(restored.session.state).toEqual(firstPause.session.state);
  expect(
    battlePendingTransactionEnvelopeForSession(
      restored.transaction,
      restored.session,
    ),
  ).toEqual(
    battlePendingTransactionEnvelopeForSession(
      firstPause.transaction,
      firstPause.session,
    ),
  );
  const refused = settle({
    ...restored,
    operation: ordinary(first.subject, dice),
  });
  if (refused.tag !== "invalid" || refused.transaction === null)
    throw new Error(
      "Expected the duplicate answer to preserve the Ready decision.",
    );
  expect(refused.resolution.session.state).toEqual(firstPause.session.state);
  const refusedEnvelope = battlePendingTransactionEnvelopeForSession(
    refused.transaction,
    refused.resolution.session,
  );
  expect(refusedEnvelope).toEqual({
    tag: "valid",
    envelope: refused.resolution.envelope,
  });
  expect(refusedEnvelope).toEqual(
    battlePendingTransactionEnvelopeForSession(
      firstPause.transaction,
      firstPause.session,
    ),
  );
  const returned = requireSettled(
    settle({
      session: refused.resolution.session,
      transaction: refused.transaction,
      operation: {
        kind: "interruptDecision",
        fill: interruptDecisionFill(firstOffer.decisionHole, {
          kind: "decline",
          responderId: rayWizardId,
        }),
      },
    }),
  );
  expect(applications).toEqual([{ hp: 22, tempHp: 0 }]);
  expectMover(returned.session.state, 22, 10, 30);
  expect(returned.resolution.movements).toEqual([
    expect.objectContaining({
      moverId,
      movementCostFeet: 10,
      spendsTurnMovement: true,
    }),
  ]);
  expect(returned.session.state.readiedSpells.has(rayWizardId)).toBe(true);
  checkDuplicate = false;

  const control = beginMove(returned.session);
  poison = true;
  const poisoned = reply(control.moved, spikeDamageFill(control.moved, areaId));
  expect(poisoned.tag).toBe("invalid");
  if (poisoned.resolution.tag !== "invalid")
    throw new Error("Expected the poison callee to refuse.");
  expect(poisoned.resolution.message).toBe(
    "The prepared Move damage application was refused.",
  );
  expectMover(poisoned.resolution.session.state, 22, 10, 30);
  expect(applications).toEqual([{ hp: 22, tempHp: 0 }]);
  poison = false;

  const second = beginMove(returned.session);
  const secondResponse = reply(
    second.moved,
    spikeDamageFill(second.moved, areaId),
  );
  const ray = rayOffer(secondResponse);
  expectMover(secondResponse.resolution.session.state, 18, 20, 30);
  expect(
    currentInterruptCheckpoint(secondResponse.resolution.session.state),
  ).toMatchObject({
    damageResult: {
      sourceId: druidId,
      targetId: moverId,
      amount: 4,
      hpLoss: 4,
    },
  });
  const release = settle({
    ...transactionNextAnswerForTest(secondResponse),
    operation: {
      kind: "interruptDecision",
      fill: interruptDecisionFill(ray.decisionHole, {
        kind: "resolve",
        responderId: rayWizardId,
        choice: {
          kind: "releaseReadiedSpell",
          procedureRef: ray.subject.procedureRef,
          fills: [],
        },
      }),
    },
  });
  const target = transactionHoleForTest(release, "targetChoice");
  const aimed = reply(
    release,
    spellTargetFill(target, "ray_of_frost", rayWizardId, moverId),
  );
  const attack = transactionHoleForTest(aimed, "attackRoll");
  const hit = reply(
    aimed,
    attackRollFill(attack, { naturalD20: 10, total: 15 }),
  );
  const finished = requireSettled(
    reply(hit, damageRollFill(transactionHoleForTest(hit, "rolledDice"), 4)),
  );
  expectMover(finished.session.state, 14, 20, 20);
  expectCastingCosts(finished.session.state);
  expect(finished.resolution.movements).toEqual(returned.resolution.movements);
  expect(applications).toEqual([
    { hp: 22, tempHp: 0 },
    { hp: 18, tempHp: 0 },
  ]);
  expect(
    snapshotBattle(endTurn(finished.session, moverId).state).currentActorId,
  ).toBe(druidId);
});

test.for([
  { label: "positive HP loss", immune: false, tempHp: 0, amount: 4, hp: 18 },
  {
    label: "zero damage from immunity",
    immune: true,
    tempHp: 4,
    amount: 0,
    hp: 22,
  },
])(
  "shares the non-hit decision for $label",
  ({ immune, tempHp, amount, hp }) => {
    const { session, areaId } = setUpMove(false, {
      moverTempHp: tempHp,
      piercingImmuneMover: immune,
    });
    const implementationId = "lab1349/non-hit-move-damage";
    const applied: number[] = [];
    const callee: MoveDamageCallee = (request, host) =>
      resolveNonHitDamage(request, {
        ...host,
        applyOnce(input) {
          const result = host.applyOnce(input);
          if (result) applied.push(result.receipt.amount);
          return result;
        },
      });
    const moveDamageDeployment = {
      implementationId,
      dependencies: new Map([[implementationId, callee]]),
    };
    const move = findAct(session, {
      tag: "runtimeCommand",
      command: "move",
      actorId: moverId,
    });
    const movement = moveThroughSpikeFill(
      findHole(move.initialHoles, "movement"),
      areaId,
    );
    const crossing = settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: ordinary(move.subject, movement),
      moveDamageDeployment,
    });
    const result = settleBattleRuntimeTransaction({
      ...transactionNextAnswerForTest(crossing),
      operation: ordinary(move.subject, spikeDamageFill(crossing, areaId)),
      moveDamageDeployment,
    });
    expect(
      requireCombatant(result.resolution.session.state, moverId),
    ).toMatchObject({
      hp,
      tempHp,
      movementSpentFeet: 10,
    });
    expect(applied).toEqual([amount]);
    if (immune) {
      expect(requireSettled(result).resolution.movements).toEqual([
        expect.objectContaining({ moverId, movementCostFeet: 10 }),
      ]);
    } else {
      rayOffer(result);
    }
  },
);

test.for([
  { label: "no Opportunity Attack", leavesOgreReach: false },
  { label: "a declined Opportunity Attack", leavesOgreReach: true },
])(
  "never answers for the selected Move callee after $label",
  ({ leavesOgreReach }) => {
    const { session, areaId } = setUpMove(true);
    const implementationId = "lab1349/refusing-move-damage";
    const callee = vi.fn<MoveDamageCallee>(() => ({ tag: "rejected" }));
    const moveDamageDeployment = {
      implementationId,
      dependencies: new Map([[implementationId, callee]]),
    };
    const move = findAct(session, {
      tag: "runtimeCommand",
      command: "move",
      actorId: moverId,
    });
    const fill = moveThroughSpikeFill(
      findHole(move.initialHoles, "movement"),
      areaId,
    );
    const moved = settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: ordinary(move.subject, {
        ...fill,
        value: {
          ...fill.value,
          provokedOpportunityAttacks: leavesOgreReach
            ? [ogreThreat(session.state)]
            : [],
        },
      }),
      moveDamageDeployment,
    });
    const opportunity = leavesOgreReach
      ? decision(moved, "opportunityAttack")
      : undefined;
    const asked =
      opportunity === undefined
        ? moved
        : settleBattleRuntimeTransaction({
            ...transactionNextAnswerForTest(moved),
            operation: {
              kind: "interruptDecision",
              fill: interruptDecisionFill(opportunity.decisionHole, {
                kind: "decline",
                responderId: ogreId,
              }),
            },
            moveDamageDeployment,
          });
    const dice = spikeDamageFill(asked, areaId);
    const pause = transactionNextAnswerForTest(asked);
    const saved = Result.getOrThrow(
      retainBattleRuntimeContinuation(pause.session, pause.transaction),
    );
    expect(saved.pendingReplay?.operations[0]).toMatchObject({
      moveDamageImplementationId: implementationId,
    });
    const frontier = asked.resolution.envelope.frontier;
    if (frontier.kind !== "holes")
      throw new Error("Expected the Spike damage question.");
    const settled = settleBattleRuntimeTransaction({
      ...pause,
      operation: ordinary(frontier.replaySubject, dice),
      moveDamageDeployment,
    });
    expect({
      calleeAsked: callee.mock.calls.length > 0,
      result: settled.tag,
      moverHp: requireCombatant(settled.resolution.session.state, moverId).hp,
    }).toEqual({ calleeAsked: true, result: "invalid", moverHp: 22 });
  },
);

test("restores pending Spike before the same new crossing", () => {
  const { session, areaId } = setUpMove(false);
  const first = throughSpike(session, areaId);
  const firstOffer = rayOffer(first.result);
  const pending = transactionNextAnswerForTest(first.result);
  const applied = pending.session.state;
  expectMover(applied, 18, 10, 30);
  const receipt = {
    sourceId: druidId,
    targetId: moverId,
    amount: 4,
    hpLoss: 4,
  };
  expect(currentInterruptCheckpoint(applied)).toMatchObject({
    damageResult: receipt,
    continuation: { kind: "afterDamageSequence", subject: first.subject },
  });
  expect(currentInterruptCheckpoint(applied)?.trigger).toBe("afterDamage");
  expect(currentInterruptCheckpoint(applied)).not.toHaveProperty(
    "damageResult.hit",
  );

  const retained = Result.getOrThrow(
    retainBattleRuntimeContinuation(pending.session, pending.transaction),
  );
  const restore = () =>
    restoreBattleRuntimeContinuation(structuredClone(retained));
  const apply = spellDamage.applyPreparedSlotSpellDamageWithResult;
  const applications: { before: number; substituted: number; after: number }[] =
    [];
  const appliedMover = requireCombatant(applied, moverId);
  if (appliedMover.positiveHpUnconscious !== null)
    throw new Error("Expected a conscious mover after Spike damage.");
  const damageControl = vi
    .spyOn(spellDamage, "applyPreparedSlotSpellDamageWithResult")
    .mockImplementation((state, targetId, damage, context) => {
      const before = requireCombatant(state, targetId).hp;
      const combatants = new Map(state.combatants).set(targetId, {
        ...requireCombatant(state, targetId),
        positiveHpUnconscious: appliedMover.positiveHpUnconscious,
        hp: appliedMover.hp,
      });
      const result = apply({ ...state, combatants }, targetId, damage, context);
      applications.push({
        before,
        substituted: appliedMover.hp,
        after: requireCombatant(result.state, targetId).hp,
      });
      return result;
    });
  try {
    const controlled = restore();
    expect(applications).toEqual([{ before: 22, substituted: 18, after: 14 }]);
    expect(controlled).toEqual(
      Result.fail(
        "Saved pending Battle transaction differs from its replayed predecessor.",
      ),
    );
  } finally {
    damageControl.mockRestore();
  }

  const restored = Result.getOrThrow(restore());
  if (restored.transaction === null)
    throw new Error("Expected the restored Spike response.");
  expect(restored.session.state).toEqual(applied);
  const envelope = battlePendingTransactionEnvelopeForSession(
    restored.transaction,
    restored.session,
  );
  expect(envelope).toEqual(
    battlePendingTransactionEnvelopeForSession(
      pending.transaction,
      pending.session,
    ),
  );

  const refused = settleBattleRuntimeTransaction({
    ...restored,
    operation: ordinary(first.subject, first.damage),
  });
  if (refused.tag !== "invalid" || refused.transaction === null)
    throw new Error(
      "Expected the repeated Spike roll to leave the response pending.",
    );
  expect(refused.resolution.session.state).toEqual(applied);
  const retry = battlePendingTransactionEnvelopeForSession(
    refused.transaction,
    refused.resolution.session,
  );
  expect(retry).toEqual(envelope);
  if (
    retry.tag !== "valid" ||
    retry.envelope.frontier.kind !== "interruptDecision"
  )
    throw new Error("Expected the restored Ready decision.");
  const declined = requireSettled(
    settleBattleRuntimeTransaction({
      session: refused.resolution.session,
      transaction: refused.transaction,
      operation: {
        kind: "interruptDecision",
        fill: interruptDecisionFill(retry.envelope.frontier.decisionHole, {
          kind: "decline",
          responderId: rayWizardId,
        }),
      },
    }),
  );
  expectMover(declined.session.state, 18, 10, 30);
  expect(
    requireCombatant(declined.session.state, rayWizardId).reactionAvailable,
  ).toBe(true);
  expect(declined.session.state.readiedSpells.has(rayWizardId)).toBe(true);
  const moverOutcome = expect.objectContaining({
    moverId,
    movementCostFeet: 10,
    spendsTurnMovement: true,
    areaDifficultTerrain: first.terrain,
  });
  expect(declined.resolution.movements).toEqual([moverOutcome]);

  const second = throughSpike(declined.session, areaId);
  const secondState = second.result.resolution.session.state;
  expectMover(secondState, 14, 20, 30);
  expect(second.subject).toEqual(first.subject);
  expect(second.damage).toEqual(first.damage);
  expect(rayOffer(second.result).subject).toEqual(firstOffer.subject);
  expect(currentInterruptCheckpoint(secondState)).toMatchObject({
    trigger: "afterDamage",
    damageResult: receipt,
    continuation: { kind: "afterDamageSequence", subject: second.subject },
  });
  expect(currentInterruptCheckpoint(secondState)).not.toHaveProperty(
    "damageResult.hit",
  );

  const hit = correctRestoredRay(second.result);
  expectMover(hit.resolution.session.state, 14, 20, 30);
  const cold = transactionHoleForTest(hit, "rolledDice");
  const returned = requireSettled(answer(hit, damageRollFill(cold, 4)));
  expectMover(returned.session.state, 10, 20, 20);
  expect(returned.resolution.movements).toEqual([moverOutcome]);
  expectCastingCosts(returned.session.state);
  const ended = endTurn(returned.session, moverId);
  expect(snapshotBattle(ended.state).currentActorId).toBe(druidId);
  expect(requireCombatant(ended.state, moverId).hp).toBe(10);
  expectCastingCosts(ended.state);
});

function tacticalShiftThroughSpike(
  session: BattleRuntimeSession,
  areaId: ReturnType<typeof setUpMove>["areaId"],
) {
  const secondWind = discoverBattleActs(session).find(
    (act) => battleActUnitPresentation(act)?.unitId === "fighter_second_wind",
  );
  if (secondWind === undefined)
    throw new Error("Expected offered Second Wind.");
  const healing = act(
    session,
    secondWind.subject,
    damageRollFill(findHole(secondWind.initialHoles, "rolledDice"), 3),
  );
  const use = answer(
    healing,
    unitFeatureDecisionFill(
      transactionHoleForTest(healing, "unitFeatureDecision"),
      "use",
    ),
  );
  const order = answer(
    use,
    unitFeatureDecisionFill(
      transactionHoleForTest(use, "unitFeatureDecision"),
      "moveFirst",
    ),
  );
  const move = transactionHoleForTest(order, "movement");
  expect(move.movementBudgetFeet).toBe(15);
  const moved = answer(order, moveThroughSpikeFill(move, areaId));
  return {
    result: answerSpikeDamage(moved, areaId),
    subject: secondWind.subject,
  };
}

function expectSecondWindCost(session: BattleRuntimeSession) {
  const fighter = requireCombatant(session.state, moverId);
  const pool = session.context.characters
    .get(moverId)
    ?.resourceOwnership.find(({ unit }) => unit.id === "fighter_second_wind");
  if (fighter.origin.kind !== "character" || pool === undefined)
    throw new Error("Expected the Fighter's Second Wind pool.");
  expect(fighter.origin.resources).toContainEqual(
    expect.objectContaining({
      resourcePoolRef: pool.resourcePoolRef,
      usesRemaining: 2,
    }),
  );
  expect(snapshotBattle(session.state).turn.bonusActionQuotaAvailable).toBe(
    false,
  );
}

test("returns Tactical Shift's earlier movement before the nested Ready Move", () => {
  const { session, areaId } = setUpMove(true, { withTacticalShift: true });
  const tactical = tacticalShiftThroughSpike(session, areaId);
  const ray = rayOffer(tactical.result);
  const pause = transactionNextAnswerForTest(tactical.result).session;
  expectMover(pause.state, 18, 0, 30);
  expectSecondWindCost(pause);
  expect(currentInterruptCheckpoint(pause.state)?.continuation).toMatchObject({
    kind: "afterDamageSequence",
    subject: tactical.subject,
    completion: { kind: "bonusActionHealingMovement" },
  });
  const parent = playChildMovement(tactical.result);
  expect(rayOffer(parent)).toEqual(ray);
  expectMover(parent.resolution.session.state, 18, 0, 30);
  const hit = correctRestoredRay(parent);
  const cold = transactionHoleForTest(hit, "rolledDice");
  const returned = requireSettled(answer(hit, damageRollFill(cold, 3)));
  expectMover(returned.session.state, 23, 0, 20);
  expectSecondWindCost(returned.session);
  expectCastingCosts(returned.session.state);
  expect(returned.resolution.movements).toEqual([
    expect.objectContaining({
      moverId,
      movementCostFeet: 10,
      spendsTurnMovement: false,
    }),
    expect.objectContaining({
      moverId: childMoverId,
      movementCostFeet: 5,
      spendsTurnMovement: false,
    }),
  ]);
  const next = requireSettled(throughSpike(returned.session, areaId).result);
  expectMover(next.session.state, 19, 10, 20);
  expectSecondWindCost(next.session);
  expect(next.resolution.movements).toEqual([
    expect.objectContaining({
      moverId,
      movementCostFeet: 10,
      spendsTurnMovement: true,
    }),
  ]);
  expect(
    snapshotBattle(endTurn(next.session, moverId).state).currentActorId,
  ).toBe(druidId);
});

test("restores ordinary Move ownership with an earlier Ready movement in the result", () => {
  const { session, areaId } = setUpMove(true, {
    childTrigger: "the Fighter starts to step out of the Ogre's reach",
  });
  const move = findAct(session, {
    tag: "runtimeCommand",
    command: "move",
    actorId: moverId,
  });
  const hole = findHole(move.initialHoles, "movement");
  const moveFill = moveThroughSpikeFill(hole, areaId);
  // Ogre reaches both creatures at opposite sides of Spike Growth's edge.
  // B moves away on clear ground while the Fighter's path stays in the area.
  const pendingMove = act(session, move.subject, {
    ...moveFill,
    value: {
      ...moveFill.value,
      provokedOpportunityAttacks: [ogreThreat(session.state)],
    },
  });
  const firstOffer = decision(pendingMove, "opportunityAttack");
  expect(firstOffer.decisionHole.eligibleResponders).toEqual([ogreId]);
  expectMover(pendingMove.resolution.session.state, 22, 0, 30);

  const afterChild = playChildMovement(pendingMove);
  const resumedOffer = decision(afterChild, "opportunityAttack");
  expect(resumedOffer.decisionHole).toEqual(firstOffer.decisionHole);
  expectMover(afterChild.resolution.session.state, 22, 0, 30);

  const spike = declineOgreAttack(afterChild);
  const damaged = answerSpikeDamage(spike, areaId);
  expectMover(damaged.resolution.session.state, 18, 10, 30);
  const spikeCheckpoint = currentInterruptCheckpoint(
    damaged.resolution.session.state,
  );
  expect(spikeCheckpoint?.continuation).toMatchObject({
    kind: "afterDamageSequence",
    subject: move.subject,
  });
  expect(spikeCheckpoint?.objectOutcomes?.movements).toMatchObject([
    { moverId: childMoverId, movementCostFeet: 5, spendsTurnMovement: false },
    { moverId, movementCostFeet: 10, spendsTurnMovement: true },
  ]);
  const hit = correctRestoredRay(damaged, true);
  const cold = transactionHoleForTest(hit, "rolledDice");
  const returned = requireSettled(answer(hit, damageRollFill(cold, 3)));
  expectMover(returned.session.state, 15, 10, 20);
  expectCastingCosts(returned.session.state);
  expect(returned.resolution.movements).toEqual([
    expect.objectContaining({
      moverId: childMoverId,
      movementCostFeet: 5,
      spendsTurnMovement: false,
    }),
    expect.objectContaining({
      moverId,
      movementCostFeet: 10,
      spendsTurnMovement: true,
    }),
  ]);
  const second = requireSettled(throughSpike(returned.session, areaId).result);
  expectMover(second.session.state, 11, 20, 20);
  expect(second.resolution.movements).toEqual([
    expect.objectContaining({
      moverId,
      movementCostFeet: 10,
      spendsTurnMovement: true,
    }),
  ]);
  expect(
    snapshotBattle(endTurn(second.session, moverId).state).currentActorId,
  ).toBe(druidId);
});

test("reports a nested Ready Move without an Opportunity Attack", () => {
  const { session, areaId } = setUpMove(true);
  const first = throughSpike(session, areaId).result;
  const offer = rayOffer(first);
  // B's whole path is on clear ground and outside the Ogre's reach.
  const parent = playChildMovement(first, false);
  expect(rayOffer(parent)).toEqual(offer);
  expectMover(parent.resolution.session.state, 18, 10, 30);
  const hit = correctRestoredRay(parent);
  const cold = transactionHoleForTest(hit, "rolledDice");
  const returned = requireSettled(answer(hit, damageRollFill(cold, 3)));
  expectMover(returned.session.state, 15, 10, 20);
  expectCastingCosts(returned.session.state);
  expect(returned.resolution.movements).toEqual([
    expect.objectContaining({
      moverId,
      movementCostFeet: 10,
      spendsTurnMovement: true,
    }),
    expect.objectContaining({
      moverId: childMoverId,
      movementCostFeet: 5,
      spendsTurnMovement: false,
    }),
  ]);
});
