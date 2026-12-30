import { statBlockId } from "@dnd/shared/game-facts";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { movementFeet } from "@dnd/shared/types";
import {
  abilityModifier,
  defaultArmorClassState,
} from "@dnd/shared-algebras/armor-class-algebra";
import { decodeCreatureImmunityDeclarationSync } from "@dnd/surface/surface/schema";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { Result } from "effect";
import { afterEach, expect, it, vi } from "vitest";
import { discoverBattleActs } from "./battle-act-composition.ts";
import type { BattleProcedureRoute } from "./battle-procedure-route.ts";
import { collectedArmorClass } from "./battle-reducer/armor-class-collector.ts";
import { currentInterruptCheckpoint } from "./battle-reducer/battle-snapshot.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { effectiveWalkSpeed } from "./battle-reducer/movement-speed.ts";
import * as spellDamage from "./battle-reducer/spells-damage-fills.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintList,
  quintRecordField,
  quintSet,
  quintStateRecord,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  battlePendingTransactionEnvelopeForSession,
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattlePendingTransaction,
  type BattleRuntimeTransactionOperation,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  battleId,
  cantripSpellInvocationRef,
  characterSeed,
  damageRollFillWithGroups,
  findAct,
  findHole,
  interruptDecisionFill,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  readyDeclarationFillForTest,
  requireCharacterSpellProcedureRefForTest,
  startBattleSessionRight,
  statBlockAttackSubjectForTest,
  statBlockCatalog,
  statBlockCreatureInit,
  testCharacterD20Statistics,
  testMovementPath,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import type { BattleCheckpointFrontierEnvelope } from "./battle-session-execution.ts";
import {
  interruptChoiceResponderId,
  type BattleFill,
  type BattleHole,
  type BattleMovementOutcome,
} from "./battle-state-execution.ts";
import { sameBattleSubject, type BattleSubject } from "./battle-subjects.ts";
import { combatantId, type CombatantId } from "./identity.ts";
import { resolveCoreReadiedSpell } from "./lab1349-paid-owner/candidate-ray.ts";
import type { MoveDamageCallee } from "./move-damage-deployment.ts";
import { resolveNonHitDamage } from "./non-hit-damage.ts";
import { spikeGrowthUnitId } from "./unit-profile-admission-catalog.test-support.ts";
import {
  movementHazardTerrainAsAsked,
  spellAct,
  spellTargetFill,
  spikeGrowthAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const DRUID = combatantId("move-selection-druid");
const RAY = combatantId("move-selection-ray");
const OGRE = combatantId("move-selection-ogre");
const RUNNER = combatantId("move-selection-runner");
const MOVER = combatantId("move-selection-mover");
const rayImplementation = "lab1349/move-selection-ray-mbt";
const moveImplementation = "lab1349/move-selection-mbt";

const NAMES: ReadonlyMap<CombatantId, string> = new Map([
  [DRUID, "Druid"],
  [RAY, "Ray wizard"],
  [OGRE, "Ogre"],
  [RUNNER, "Runner"],
  [MOVER, "Mover"],
]);

const table = {
  tempHp: mbtPickSchemas.int,
  immune: mbtPickSchemas.bool,
} as const;
const twoDice = {
  first: mbtPickSchemas.int,
  second: mbtPickSchemas.int,
} as const;
const d20 = { natural: mbtPickSchemas.int } as const;

const actions = {
  initAbsent: table,
  initSpent: table,
  initDrawn: table,
  initDeclined: table,
  initMissed: table,
  initHit: table,
  startMove: {},
  enterUnlisted: {},
  listSpentOgre: {},
  enterPastReadyOgre: {},
  declineOpportunity: {},
  drawOpportunity: {},
  takeOpportunity: {},
  missMover: d20,
  hitMover: d20,
  rollOgreDamage: twoDice,
  declineAfterOgre: {},
  releaseAfterOgre: {},
  refuseSpike: twoDice,
  settleSpike: twoDice,
  declineAfterSpike: {},
  releaseAfterSpike: {},
  targetRay: {},
  missRay: d20,
  hitRay: d20,
  rollCold: { cold: mbtPickSchemas.int },
  endMover: {},
  rest: {},
  restorePath: {},
  restoreOpportunity: {},
  restoreOgreRoll: {},
  restoreOgreDice: {},
  restoreOgreResponse: {},
  restoreSpike: {},
  restoreSpikeResponse: {},
  restoreRayTarget: {},
  restoreRayRoll: {},
  restoreRayDice: {},
} as const;

type Table = { readonly tempHp: number; readonly immune: boolean };
type TwoDice = { readonly first: number; readonly second: number };
type D20 = { readonly natural: number };
type Frontier = BattleCheckpointFrontierEnvelope["frontier"];
type Interrupt = Extract<Frontier, { kind: "interruptDecision" }>;
type RayRelease = Extract<
  BattleSubject,
  { tag: "runtimeCommand"; command: "releaseReadiedSpell" }
>;
type Application = {
  readonly source: string;
  readonly target: string;
  readonly amount: number;
};

/** The one function that writes this Move's damage, whoever asks for it. */
const spyOnDamageWriter = () =>
  vi.spyOn(spellDamage, "applyPreparedSlotSpellDamageWithResult");
type DamageWriter = ReturnType<typeof spyOnDamageWriter>;

function name(id: CombatantId) {
  const known = NAMES.get(id);
  if (known === undefined) throw Error(`Unexpected combatant ${id}.`);
  return known;
}

function moverSeed({ tempHp, immune }: Table) {
  if (immune) {
    const ogre = assertStatBlockForTest(
      statBlockCatalog,
      statBlockId("stat_block_ogre"),
    );
    return statBlockCreatureInit({
      combatantId: MOVER,
      initiative: 10,
      currentHp: 22,
      tempHp,
      statBlock: {
        ...ogre,
        statBlock: {
          ...ogre.statBlock,
          immunities: decodeCreatureImmunityDeclarationSync({
            damageTypes: ["piercing"],
          }),
        },
      },
    });
  }
  const armor = defaultArmorClassState();
  return characterSeed({
    combatantId: MOVER,
    initiative: 10,
    currentHp: 22,
    maxHp: 22,
    tempHp,
    attack: null,
    classLevels: [{ className: "wizard", level: 3 }],
    d20Statistics: testCharacterD20Statistics({ con: 14, dex: 16 }),
    armorClass: {
      ...armor,
      abilityModifiers: { ...armor.abilityModifiers, dex: abilityModifier(3) },
    },
  });
}

function initialBattle(mover: Table) {
  return startBattleSessionRight({
    battleId: battleId("move-selection-quint"),
    combatants: [
      characterSeed({
        combatantId: DRUID,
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
        combatantId: RAY,
        initiative: 15,
        attack: null,
        classLevels: [{ className: "wizard", level: 1 }],
        d20Statistics: testCharacterD20Statistics({ con: 14, int: 16 }),
        spellcasting: wizardSpellcasting({
          cantrips: [spellRecord("ray_of_frost")],
          preparedSpells: [],
          spellSlots: [{ spellLevel: 1, count: 2 }],
        }),
      }),
      statBlockCreatureInit({
        combatantId: OGRE,
        initiative: 12,
        statBlock: assertStatBlockForTest(
          statBlockCatalog,
          statBlockId("stat_block_ogre"),
        ),
      }),
      characterSeed({
        combatantId: RUNNER,
        initiative: 11,
        attack: null,
        classLevels: [{ className: "fighter", level: 1 }],
      }),
      moverSeed(mover),
    ],
  });
}

function createDriver(writer: DamageWriter) {
  let session: BattleRuntimeSession;
  let transaction: BattlePendingTransaction | null = null;
  let frontier: Frontier | null = null;
  let movements: readonly BattleMovementOutcome[] = [];
  let raySubject: RayRelease | undefined;

  let calleeRefuses = false;
  let asked: readonly Application[] = [];
  let applied: readonly Application[] = [];
  let writesInsideCallee = 0;
  let nativeWrites = 0;

  function record(
    known: readonly Application[],
    request: Parameters<MoveDamageCallee>[0],
  ) {
    const application = {
      source: name(request.sourceId),
      target: name(request.targetId),
      amount: Number(request.amount),
    };
    // Evaluation and restoration may ask again for the same application.
    return known.some(
      ({ source, target, amount }) =>
        source === application.source &&
        target === application.target &&
        amount === application.amount,
    )
      ? known
      : [...known, application];
  }

  /** The shared Core decision, or a refusal that applies nothing. */
  const callee: MoveDamageCallee = (request, host) => {
    asked = record(asked, request);
    if (calleeRefuses) return { tag: "rejected" };
    return resolveNonHitDamage(request, {
      ...host,
      applyOnce(accepted) {
        const before = writer.mock.calls.length;
        const result = host.applyOnce(accepted);
        writesInsideCallee += writer.mock.calls.length - before;
        if (result !== undefined) applied = record(applied, result.receipt);
        expect(host.applyOnce(accepted)).toBeUndefined();
        return result;
      },
    });
  };
  const moveDependencies = new Map([[moveImplementation, callee]]);

  const resolveRay: BattleProcedureRoute["resolve"] = ({
    input,
    interruptRouteOptions,
  }) => {
    const { subject } = input;
    if (
      subject.tag !== "runtimeCommand" ||
      subject.command !== "releaseReadiedSpell"
    )
      throw Error("Expected the offered Ready Ray in the Core resolver.");
    return resolveCoreReadiedSpell(
      { ...input, subject },
      interruptRouteOptions,
    );
  };
  const rayDependencies = new Map([[rayImplementation, resolveRay]]);

  /** Counts the damage that `play` wrote without the callee. */
  function watchingWrites<Value>(play: () => Value) {
    const before = writer.mock.calls.length;
    writesInsideCallee = 0;
    const value = play();
    nativeWrites += writer.mock.calls.length - before - writesInsideCallee;
    return value;
  }

  function creature(id: CombatantId) {
    const value = session.state.combatants.get(id);
    if (value === undefined) throw Error(`Missing combatant ${id}.`);
    return value;
  }

  function slotsSpent(id: CombatantId) {
    const { origin } = creature(id);
    if (origin.kind !== "character" || origin.spellcasting === undefined)
      throw Error(`Missing ${name(id)}'s spell slot pools.`);
    return origin.spellcasting.spellSlots.reduce(
      (total, slot) => total + slot.expended,
      0,
    );
  }

  function currentFrontier() {
    if (transaction === null) throw Error("Expected a pending transaction.");
    const view = battlePendingTransactionEnvelopeForSession(
      transaction,
      session,
    );
    if (view.tag !== "valid")
      throw Error(`Unreadable pending frontier: ${view.tag}.`);
    return view.envelope.frontier;
  }

  function settle(operation: BattleRuntimeTransactionOperation) {
    return watchingWrites(() =>
      settleBattleRuntimeTransaction({
        session,
        transaction,
        operation,
        moveDamageDeployment: {
          implementationId: moveImplementation,
          dependencies: moveDependencies,
        },
        interruptProcedureDeployment: {
          dependencies: rayDependencies,
          selectOfferedInterruptProcedure: (subject) =>
            subject.tag === "runtimeCommand" &&
            subject.command === "releaseReadiedSpell"
              ? rayImplementation
              : undefined,
        },
      }),
    );
  }

  function adopt(result: BattleRuntimeTransactionResult) {
    if (result.tag !== "settled" && result.tag !== "needsHoles") {
      const detail =
        result.resolution.tag === "invalid" ? result.resolution.message : "";
      throw Error(`Expected accepted play, got ${result.tag}: ${detail}`);
    }
    session = result.resolution.session;
    transaction = result.tag === "needsHoles" ? result.transaction : null;
    frontier = result.resolution.envelope.frontier;
    movements =
      result.resolution.tag === "resolved"
        ? (result.resolution.movements ?? [])
        : [];
    if (transaction !== null) expect(currentFrontier()).toEqual(frontier);
  }

  function start(subject: BattleSubject, fills: readonly BattleFill[] = []) {
    expect(transaction).toBeNull();
    adopt(settle({ kind: "ordinarySubject", subject, fills }));
  }

  function endTurn(actorId: CombatantId) {
    start(
      findAct(session, { tag: "runtimeCommand", actorId, command: "endTurn" })
        .subject,
    );
  }

  function ordinary() {
    if (frontier?.kind !== "holes")
      throw Error(`Expected a question, got ${frontier?.kind}.`);
    return frontier;
  }

  function hole<const Kind extends BattleHole["kind"]>(kind: Kind) {
    return findHole(ordinary().holes, kind);
  }

  function answerWith(fill: BattleFill) {
    return settle({
      kind: "ordinarySubject",
      subject: ordinary().replaySubject,
      fills: [fill],
    });
  }

  function answer(fill: BattleFill) {
    adopt(answerWith(fill));
  }

  function rollD20(natural: number, attackBonus: number) {
    const attack = hole("attackRoll");
    expect(attack.attackBonus).toBe(attackBonus);
    answer(
      attackRollFill(attack, {
        naturalD20: natural,
        total: natural + attackBonus,
      }),
    );
  }

  function offer(trigger: Interrupt["trigger"], responderId: CombatantId) {
    if (frontier?.kind !== "interruptDecision" || frontier.trigger !== trigger)
      throw Error(`Expected ${trigger}, got ${frontier?.kind}.`);
    expect(frontier.decisionHole.eligibleResponders).toEqual([responderId]);
    return frontier;
  }

  function decline(trigger: Interrupt["trigger"], responderId: CombatantId) {
    const { decisionHole } = offer(trigger, responderId);
    adopt(
      settle({
        kind: "interruptDecision",
        fill: interruptDecisionFill(decisionHole, {
          kind: "decline",
          responderId,
        }),
      }),
    );
  }

  function ogreThreat() {
    return {
      reactorId: OGRE,
      distanceFeet: movementFeet(5),
      ...attackExecutionSelectionForSubjectForTest(
        statBlockAttackSubjectForTest(
          session.state,
          OGRE,
          "Greatclub",
          "actions",
        ),
      ),
    };
  }

  function takeOpportunity() {
    const { choices, decisionHole } = offer("opportunityAttack", OGRE);
    const [choice] = choices;
    if (choice === undefined) throw Error("Expected the Ogre's attack.");
    adopt(
      settle({
        kind: "interruptDecision",
        fill: interruptDecisionFill(decisionHole, {
          kind: "resolve",
          responderId: OGRE,
          choice: opportunityAttackProcedureSelectionForTest(choice),
        }),
      }),
    );
  }

  function beginMove(actorId: CombatantId) {
    start(
      findAct(session, { tag: "runtimeCommand", actorId, command: "move" })
        .subject,
    );
  }

  /** The Runner leaves the Ogre's reach on clear ground, and the Ogre misses. */
  function runPastOgre() {
    answer(
      movementFill(hole("movement"), {
        distanceFeet: 5,
        provokedOpportunityAttacks: [ogreThreat()],
      }),
    );
    takeOpportunity();
    rollD20(2, 6);
    expect(creature(OGRE).reactionAvailable).toBe(false);
  }

  function spendOgreReaction() {
    beginMove(RUNNER);
    runPastOgre();
    expect(transaction).toBeNull();
  }

  function readyRunner() {
    const ready = findAct(session, {
      tag: "action",
      action: "ready",
      actorId: RUNNER,
    });
    const declaration = findHole(ready.initialHoles, "readyDeclaration");
    const movement = declaration.responseChoices.find(
      ({ kind }) => kind === "movement",
    );
    if (movement === undefined) throw Error("Expected Ready movement.");
    start(ready.subject, [
      readyDeclarationFillForTest(
        declaration,
        "the Mover starts to step out of the Ogre's reach",
        movement,
      ),
    ]);
  }

  function drawOpportunity() {
    offer("opportunityAttack", OGRE);
    const report = discoverBattleActs(session).find(
      ({ subject }) =>
        subject.tag === "runtimeCommand" &&
        subject.command === "reportReadyTrigger" &&
        subject.readiedActorId === RUNNER,
    );
    if (report === undefined) throw Error("Expected the Runner's trigger.");
    adopt(
      settle({ kind: "ordinarySubject", subject: report.subject, fills: [] }),
    );
    const { decisionHole } = offer("reportedReadyTrigger", RUNNER);
    adopt(
      settle({
        kind: "interruptDecision",
        fill: interruptDecisionFill(decisionHole, {
          kind: "resolve",
          responderId: RUNNER,
          choice: { kind: "releaseReadiedMovement", fills: [] },
        }),
      }),
    );
    runPastOgre();
    expect(creature(RUNNER).reactionAvailable).toBe(false);
  }

  function initialize(mover: Table, prepareOgre: () => void = () => undefined) {
    session = initialBattle(mover);
    expect(Number(collectedArmorClass(session.state, creature(MOVER)))).toBe(
      mover.immune ? 11 : 13,
    );
    const cast = spellAct({
      session,
      spellId: spikeGrowthUnitId,
      slotLevel: 2,
    });
    start(cast.subject, [
      spikeGrowthAreaFill(findHole(cast.initialHoles, "spellAreaChoice")),
    ]);
    endTurn(DRUID);
    start(
      findAct(session, {
        tag: "actionSpell",
        actorId: RAY,
        procedureRef: requireCharacterSpellProcedureRefForTest(
          session,
          RAY,
          cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
        ),
        mode: { tag: "ready", trigger: "afterDamage" },
      }).subject,
    );
    endTurn(RAY);
    endTurn(OGRE);
    prepareOgre();
    endTurn(RUNNER);
    movements = [];
  }

  function path(listed: boolean) {
    const movement = hole("movement");
    const area = creature(DRUID).activeEffects.find(
      ({ kind }) => kind === "areaMovementDistanceDamage",
    );
    if (area?.kind !== "areaMovementDistanceDamage")
      throw Error("Expected the Druid's active Spike Growth.");
    return movementFill(movement, {
      path: testMovementPath({
        distanceFeet: 5,
        difficultTerrain: "areaDifficultTerrain",
      }),
      provokedOpportunityAttacks: listed ? [ogreThreat()] : [],
      areaDifficultTerrain: movementHazardTerrainAsAsked(movement, {
        areaId: area.areaId,
        damageDistanceFeet: 5,
      }),
    });
  }

  /** A refused answer leaves its question open. */
  function keepAsking(
    result: Extract<BattleRuntimeTransactionResult, { tag: "invalid" }>,
  ) {
    if (result.transaction === null)
      throw Error("Expected the refused answer's question to stay open.");
    session = result.resolution.session;
    transaction = result.transaction;
    frontier = currentFrontier();
  }

  function listSpentOgre() {
    const result = answerWith(path(true));
    if (result.tag !== "invalid")
      throw Error("Expected the Ogre without a Reaction to be refused.");
    keepAsking(result);
  }

  function rollDice(...dice: readonly number[]) {
    return damageRollFillWithGroups(hole("rolledDice"), [dice]);
  }

  function refuseSpike({ first, second }: TwoDice) {
    const fill = rollDice(first, second);
    calleeRefuses = true;
    const result = (() => {
      try {
        return answerWith(fill);
      } finally {
        calleeRefuses = false;
      }
    })();
    // Play that went on without the callee is adopted, for the state check to show.
    if (result.tag === "invalid") keepAsking(result);
    else adopt(result);
  }

  function releaseRay() {
    const { choices, decisionHole } = offer("afterDamage", RAY);
    const [choice] = choices;
    if (
      choice?.kind !== "nestedProcedure" ||
      choice.subject.command !== "releaseReadiedSpell"
    )
      throw Error("Expected the offered Ready Ray.");
    raySubject = choice.subject;
    adopt(
      settle({
        kind: "interruptDecision",
        fill: interruptDecisionFill(decisionHole, {
          kind: "resolve",
          responderId: RAY,
          choice: {
            kind: "releaseReadiedSpell",
            procedureRef: raySubject.procedureRef,
            fills: [],
          },
        }),
      }),
    );
  }

  function restore() {
    if (transaction === null) throw Error("Expected a pause to save.");
    const before = { state: session.state, frontier: currentFrontier() };
    const saved = structuredClone(
      Result.getOrThrow(retainBattleRuntimeContinuation(session, transaction)),
    );
    ({ session, transaction } = watchingWrites(() =>
      Result.getOrThrow(
        restoreBattleRuntimeContinuation(
          saved,
          undefined,
          rayDependencies,
          moveDependencies,
        ),
      ),
    ));
    frontier = currentFrontier();
    expect({ state: session.state, frontier }).toEqual(before);
  }

  function questionView() {
    if (frontier === null || frontier.kind === "acts")
      return { question: "acts", owner: "" };
    if (frontier.kind === "interruptDecision") {
      const responders = new Set(
        frontier.choices.map(interruptChoiceResponderId),
      );
      expect(responders.size).toBe(1);
      const [responder] = responders;
      if (responder === undefined) throw Error("Expected a responder.");
      return { question: frontier.trigger, owner: name(responder) };
    }
    const { replaySubject, holes } = frontier;
    const owner = questionOwner(replaySubject);
    const [first] = holes;
    if (first.kind !== "rolledDice") return { question: first.kind, owner };
    if ("areaMovementDistanceDamage" in first) {
      expect(first).toMatchObject({
        critical: false,
        areaMovementDistanceDamage: {
          sourceCombatantId: DRUID,
          targetId: MOVER,
          distanceFeet: 5,
          damage: { expr: { dice: 2, dieSize: 4 }, damageType: "piercing" },
        },
      });
      return { question: "spikeDice", owner };
    }
    return {
      question: owner === "Ready Ray" ? "coldDice" : "attackDice",
      owner,
    };
  }

  function questionOwner(subject: BattleSubject) {
    if (raySubject !== undefined && sameBattleSubject(subject, raySubject))
      return "Ready Ray";
    if (subject.tag === "runtimeCommand" && subject.command === "move") {
      expect(subject.actorId).toBe(MOVER);
      return "Move";
    }
    if (
      subject.tag === "runtimeCommand" &&
      subject.command === "opportunityAttack"
    ) {
      expect(subject.reactorId).toBe(OGRE);
      return "Ogre";
    }
    throw Error(`Unexpected question from ${JSON.stringify(subject)}.`);
  }

  function receipt() {
    if (
      frontier?.kind !== "interruptDecision" ||
      frontier.trigger !== "afterDamage"
    )
      return undefined;
    const checkpoint = currentInterruptCheckpoint(session.state);
    if (checkpoint?.trigger !== "afterDamage")
      throw Error("Expected the damage checkpoint.");
    const { damageResult } = checkpoint;
    // An attack's response need not carry a receipt; the Move's own must.
    if (damageResult === undefined || damageResult.hit !== undefined)
      return undefined;
    expect(damageResult.targetId).toBe(MOVER);
    return damageResult;
  }

  return {
    initAbsent: (mover: Table) => initialize(mover),
    initSpent: (mover: Table) => initialize(mover, spendOgreReaction),
    initDrawn: (mover: Table) => initialize(mover, readyRunner),
    initDeclined: (mover: Table) => initialize(mover),
    initMissed: (mover: Table) => initialize(mover),
    initHit: (mover: Table) => initialize(mover),
    startMove: () => beginMove(MOVER),
    enterUnlisted: () => answer(path(false)),
    listSpentOgre,
    enterPastReadyOgre: () => answer(path(true)),
    declineOpportunity: () => decline("opportunityAttack", OGRE),
    drawOpportunity,
    takeOpportunity,
    missMover: ({ natural }: D20) => rollD20(natural, 6),
    hitMover: ({ natural }: D20) => rollD20(natural, 6),
    rollOgreDamage: ({ first, second }: TwoDice) =>
      answer(rollDice(first, second)),
    declineAfterOgre: () => decline("afterDamage", RAY),
    releaseAfterOgre: releaseRay,
    refuseSpike,
    settleSpike: ({ first, second }: TwoDice) =>
      answer(rollDice(first, second)),
    declineAfterSpike: () => decline("afterDamage", RAY),
    releaseAfterSpike: releaseRay,
    targetRay: () =>
      answer(spellTargetFill(hole("targetChoice"), "ray_of_frost", RAY, MOVER)),
    missRay: ({ natural }: D20) => rollD20(natural, 5),
    hitRay: ({ natural }: D20) => rollD20(natural, 5),
    rollCold: ({ cold }: { readonly cold: number }) => answer(rollDice(cold)),
    endMover: () => endTurn(MOVER),
    rest() {},
    restorePath: restore,
    restoreOpportunity: restore,
    restoreOgreRoll: restore,
    restoreOgreDice: restore,
    restoreOgreResponse: restore,
    restoreSpike: restore,
    restoreSpikeResponse: restore,
    restoreRayTarget: restore,
    restoreRayRoll: restore,
    restoreRayDice: restore,
    getState() {
      const mover = creature(MOVER);
      const ray = creature(RAY);
      const damage = receipt();
      return {
        actor: name(currentActorId(session.state)),
        ...questionView(),
        hp: Number(mover.hp),
        tempHp: Number(mover.tempHp),
        speed: Number(effectiveWalkSpeed(session.state, mover)),
        movementSpent: Number(mover.movementSpentFeet),
        movements: movements.map(
          ({ moverId, movementCostFeet, spendsTurnMovement }) => ({
            mover: name(moverId),
            cost: Number(movementCostFeet),
            spendsTurnMovement,
          }),
        ),
        receiptSource:
          damage?.sourceId === undefined ? "" : name(damage.sourceId),
        receiptAmount: Number(damage?.amount ?? 0),
        receiptLoss: Number(damage?.hpLoss ?? 0),
        calleeAsked: inOrder(asked),
        calleeApplied: inOrder(applied),
        nativeWrites,
        ogreReaction: creature(OGRE).reactionAvailable,
        rayReaction: ray.reactionAvailable,
        rayCanRelease:
          session.state.readiedSpells.has(RAY) && ray.reactionAvailable,
        rayConcentrating: ray.concentration !== null,
        raySlotsSpent: slotsSpent(RAY),
        druidConcentrating: creature(DRUID).concentration !== null,
        druidSlotsSpent: slotsSpent(DRUID),
      };
    },
  };
}

/** Sets compare without an order; every application here differs by its amount. */
function inOrder(applications: readonly Application[]) {
  return [...applications].sort((a, b) => a.amount - b.amount);
}

function quintView(raw: unknown) {
  const scene = quintRecordField(quintStateRecord(raw), "scene");
  const view = quintRecordField(scene, "view");
  const count = (key: string) => numberFromQuintInt(view[key], key);
  const flag = (key: string) => booleanField(view, key);
  function string(value: unknown, key: string) {
    if (typeof value !== "string")
      throw Error(`Expected a Quint string at ${key}.`);
    return value;
  }
  const applications = (key: string) =>
    inOrder(
      quintSet(view[key], key).map((item) => {
        const application = quintRecordField({ item }, "item");
        return {
          source: string(application["source"], "source"),
          target: string(application["target"], "target"),
          amount: numberFromQuintInt(application["amount"], "amount"),
        };
      }),
    );
  return {
    actor: string(view["actor"], "actor"),
    question: string(view["question"], "question"),
    owner: string(view["owner"], "owner"),
    hp: count("hp"),
    tempHp: count("tempHp"),
    speed: count("speed"),
    movementSpent: count("movementSpent"),
    movements: quintList(view["movements"], "movements").map((item) => {
      const move = quintRecordField({ item }, "item");
      return {
        mover: string(move["mover"], "mover"),
        cost: numberFromQuintInt(move["cost"], "cost"),
        spendsTurnMovement: booleanField(move, "spendsTurnMovement"),
      };
    }),
    receiptSource: string(view["receiptSource"], "receiptSource"),
    receiptAmount: count("receiptAmount"),
    receiptLoss: count("receiptLoss"),
    calleeAsked: applications("calleeAsked"),
    calleeApplied: applications("calleeApplied"),
    nativeWrites: count("nativeWrites"),
    ogreReaction: flag("ogreReaction"),
    rayReaction: flag("rayReaction"),
    rayCanRelease: flag("rayCanRelease"),
    rayConcentrating: flag("rayConcentrating"),
    raySlotsSpent: count("raySlotsSpent"),
    druidConcentrating: flag("druidConcentrating"),
    druidSlotsSpent: count("druidSlotsSpent"),
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

// Each way has its own walk, so that a red one does not hide the others. The step
// counts are the longest walks; the model rests to pad a shorter one.
it.each([
  ["without an Opportunity Attack", "initAbsent", 16],
  ["past an Ogre whose Reaction is spent", "initSpent", 18],
  ["past an Ogre whose attack another creature draws", "initDrawn", 18],
  ["past an Ogre that declines to attack", "initDeclined", 18],
  ["past an Ogre that attacks and misses", "initMissed", 20],
  ["past an Ogre that attacks and hits", "initHit", 24],
] as const)(
  "asks the selected callee for every damage of a Move %s",
  async (_label, init, maxSteps) => {
    const writer = spyOnDamageWriter();
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-move-selection.mbt.qnt",
      ),
      init,
      step: "step",
      invariants: ["selectionSafety"],
      driver: defineDriver(actions, () => createDriver(writer)),
      maxSteps,
      needsAllSteps: true,
      stateCheck: stateCheck(quintView, (expected, actual) => {
        expect(actual).toEqual(expected);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
