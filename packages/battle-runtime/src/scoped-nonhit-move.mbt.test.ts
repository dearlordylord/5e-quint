import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import {
  abilityModifier,
  defaultArmorClassState,
} from "@dnd/shared-algebras/armor-class-algebra";
import { Result } from "effect";
import { expect, it } from "vitest";
import type { BattleProcedureRoute } from "./battle-procedure-route.ts";
import { collectedArmorClass } from "./battle-reducer/armor-class-collector.ts";
import { currentInterruptCheckpoint } from "./battle-reducer/battle-snapshot.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { effectiveWalkSpeed } from "./battle-reducer/movement-speed.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintList,
  quintRecordField,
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
  attackRollFill,
  battleId,
  cantripSpellInvocationRef,
  characterSeed,
  damageRollFillWithGroups,
  findAct,
  findHole,
  interruptDecisionFill,
  movementFill,
  requireCharacterSpellProcedureRefForTest,
  startBattleSessionRight,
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

const DRUID = combatantId("ordinary-spike-druid");
const RAY = combatantId("ordinary-spike-ray");
const MOVER = combatantId("scoped-nonhit-mover");
const rayImplementation = "lab1349/scoped-nonhit-move-ray-mbt";
const moveImplementation = "lab1349/scoped-nonhit-move-mbt";

const actions = {
  init: {},
  castSpike: {},
  endDruid: {},
  readyRay: {},
  endRay: {},
  startFirst: {},
  enterFirst: {},
  rollFirstSpike: { first: mbtPickSchemas.int, second: mbtPickSchemas.int },
  declineFirst: {},
  releaseRay: {},
  targetRay: {},
  hitRay: { natural: mbtPickSchemas.int },
  rollCold: { cold: mbtPickSchemas.int },
  startSecond: {},
  enterSecond: {},
  rollSecondSpike: { first: mbtPickSchemas.int, second: mbtPickSchemas.int },
  endMover: {},
} as const;

type Frontier = BattleCheckpointFrontierEnvelope["frontier"];
type Interrupt = Extract<Frontier, { kind: "interruptDecision" }>;
type RayRelease = Extract<
  BattleSubject,
  { tag: "runtimeCommand"; command: "releaseReadiedSpell" }
>;
type SpikeAnswer = { readonly first: number; readonly second: number };

function name(id: CombatantId) {
  if (id === DRUID) return "Druid";
  if (id === RAY) return "Ray wizard";
  if (id === MOVER) return "Mover";
  throw Error(`Unexpected combatant ${id}.`);
}

function initialBattle() {
  const armor = defaultArmorClassState();
  return startBattleSessionRight({
    battleId: battleId("scoped-nonhit-move-quint"),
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
        currentHp: 8,
        maxHp: 8,
        classLevels: [{ className: "wizard", level: 1 }],
        d20Statistics: testCharacterD20Statistics({ con: 14, int: 16 }),
        spellcasting: wizardSpellcasting({
          cantrips: [spellRecord("ray_of_frost")],
          preparedSpells: [],
          spellSlots: [{ spellLevel: 1, count: 2 }],
        }),
      }),
      characterSeed({
        combatantId: MOVER,
        initiative: 10,
        currentHp: 22,
        maxHp: 22,
        tempHp: 4,
        attack: null,
        classLevels: [{ className: "wizard", level: 3 }],
        d20Statistics: testCharacterD20Statistics({ con: 14, dex: 16 }),
        armorClass: {
          ...armor,
          abilityModifiers: {
            ...armor.abilityModifiers,
            dex: abilityModifier(3),
          },
        },
      }),
    ],
  });
}

function createDriver() {
  let session: BattleRuntimeSession;
  const mover = MOVER;
  let transaction: BattlePendingTransaction | null = null;
  let frontier: Frontier | null = null;
  let movements: readonly BattleMovementOutcome[] = [];
  let originalMove: BattleSubject | undefined;
  let firstDice: BattleFill | undefined;
  let raySubject: RayRelease | undefined;
  let selectedRay = false;
  let rayCalls = 0;

  function creature(id: CombatantId) {
    const value = session.state.combatants.get(id);
    if (value === undefined) throw Error(`Missing ${name(id)}.`);
    return value;
  }

  function slotUse(id: CombatantId, level?: number) {
    const { origin } = creature(id);
    if (origin.kind !== "character" || origin.spellcasting === undefined)
      throw Error(`Missing ${name(id)}'s spell slot pools.`);
    return origin.spellcasting.spellSlots
      .filter((slot) => level === undefined || slot.spellLevel === level)
      .reduce((total, slot) => total + slot.expended, 0);
  }

  function initialize() {
    session = initialBattle();
    expect(collectedArmorClass(session.state, creature(mover))).toBe(13);
    expect(creature(mover).tempHp).toBe(4);
  }

  const resolveRay: BattleProcedureRoute["resolve"] = ({
    input,
    interruptRouteOptions,
  }) => {
    const { subject } = input;
    if (
      subject.tag !== "runtimeCommand" ||
      subject.command !== "releaseReadiedSpell" ||
      raySubject === undefined ||
      !sameBattleSubject(subject, raySubject)
    )
      throw Error(
        "Expected the offered Ready Ray in the selected Core resolver.",
      );
    rayCalls++;
    return resolveCoreReadiedSpell(
      { ...input, subject },
      interruptRouteOptions,
    );
  };
  const dependencies = new Map([[rayImplementation, resolveRay]]);

  let moveCalls = 0;
  const resolveMove: MoveDamageCallee = (request, host) => {
    moveCalls++;
    return resolveNonHitDamage(request, host);
  };
  const moveDependencies = new Map([[moveImplementation, resolveMove]]);

  function submit(operation: BattleRuntimeTransactionOperation) {
    return settleBattleRuntimeTransaction({
      session,
      transaction,
      operation,
      moveDamageDeployment: {
        implementationId: moveImplementation,
        dependencies: moveDependencies,
      },
      interruptProcedureDeployment: {
        dependencies,
        selectOfferedInterruptProcedure(subject) {
          if (
            subject.tag !== "runtimeCommand" ||
            subject.command !== "releaseReadiedSpell"
          )
            return undefined;
          if (
            selectedRay ||
            raySubject === undefined ||
            !sameBattleSubject(subject, raySubject)
          )
            throw Error("Only the original offered Ray may select Core.");
          selectedRay = true;
          return rayImplementation;
        },
      },
    });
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

  function accept(result: BattleRuntimeTransactionResult) {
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
    accept(submit({ kind: "ordinarySubject", subject, fills }));
  }

  function end(actorId: CombatantId) {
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

  function interrupt(trigger?: Interrupt["trigger"]) {
    if (
      frontier?.kind !== "interruptDecision" ||
      (trigger !== undefined && frontier.trigger !== trigger)
    )
      throw Error(
        `Expected ${trigger ?? "an interrupt"}; got ${frontier?.kind === "interruptDecision" ? frontier.trigger : frontier?.kind}.`,
      );
    return frontier;
  }

  function hole<const Kind extends BattleHole["kind"]>(kind: Kind) {
    return findHole(ordinary().holes, kind);
  }

  function answerOperation(
    fill: BattleFill,
  ): BattleRuntimeTransactionOperation {
    return {
      kind: "ordinarySubject",
      subject: ordinary().replaySubject,
      fills: [fill],
    };
  }

  function answer(fill: BattleFill) {
    accept(submit(answerOperation(fill)));
  }

  function startMove() {
    const { subject } = findAct(session, {
      tag: "runtimeCommand",
      actorId: mover,
      command: "move",
    });
    start(subject);
    return subject;
  }

  function spikeArea() {
    const area = creature(DRUID).activeEffects.find(
      ({ kind }) => kind === "areaMovementDistanceDamage",
    );
    if (area?.kind !== "areaMovementDistanceDamage")
      throw Error("Expected the Druid's active Spike Growth.");
    return area;
  }

  function enterSpikeArea() {
    const movement = hole("movement");
    expect(movement.actorId).toBe(mover);
    answer(
      movementFill(movement, {
        path: testMovementPath({
          distanceFeet: 5,
          difficultTerrain: "areaDifficultTerrain",
        }),
        provokedOpportunityAttacks: [],
        areaDifficultTerrain: movementHazardTerrainAsAsked(movement, {
          areaId: spikeArea().areaId,
          damageDistanceFeet: 5,
        }),
      }),
    );
  }

  function answerSpike({ first, second }: SpikeAnswer) {
    const fill = damageRollFillWithGroups(hole("rolledDice"), [
      [first, second],
    ]);
    const priorCalls = moveCalls;
    answer(fill);
    expect(moveCalls - priorCalls).toBe(1);
    return fill;
  }

  function parentOffer() {
    const choice = interrupt("afterDamage");
    expect(choice.choices).toHaveLength(1);
    const checkpoint = currentInterruptCheckpoint(session.state);
    expect(originalMove).toBeDefined();
    expect(checkpoint).toMatchObject({
      trigger: "afterDamage",
      continuation: { subject: originalMove },
    });
    if (checkpoint?.trigger !== "afterDamage")
      throw Error("Expected the damage checkpoint for the original Move.");
    return { offered: choice, receipt: checkpoint.damageResult };
  }

  function questionView() {
    if (frontier === null || frontier.kind === "acts")
      return { question: "acts", owner: "" };
    if (frontier.kind === "interruptDecision") {
      const { choices, trigger } = frontier;
      const responders = new Set(choices.map(interruptChoiceResponderId));
      expect(responders.size).toBe(1);
      return {
        question: trigger,
        owner: name(interruptChoiceResponderId(choices[0])),
      };
    }
    const { replaySubject, holes } = frontier;
    const [asked] = holes;
    if (asked.kind === "rolledDice") {
      if ("areaMovementDistanceDamage" in asked) {
        expect(replaySubject).toMatchObject({
          tag: "runtimeCommand",
          command: "move",
          actorId: mover,
        });
        expect(asked).toMatchObject({
          critical: false,
          areaMovementDistanceDamage: {
            sourceCombatantId: DRUID,
            targetId: mover,
            areaId: spikeArea().areaId,
            distanceFeet: 5,
            damage: { expr: { dice: 2, dieSize: 4 }, damageType: "piercing" },
          },
        });
        return { question: "spikeDice", owner: "Move" };
      }
      expect(replaySubject).toEqual(raySubject);
      expect(asked.label).toBe("Spell damage (1d8-cold)");
      return { question: "coldDice", owner: "Ready Ray" };
    }
    if (asked.kind === "movement") {
      expect(asked.actorId).toBe(mover);
      expect(replaySubject).toMatchObject({
        tag: "runtimeCommand",
        command: "move",
        actorId: mover,
      });
      return { question: asked.kind, owner: "Move" };
    }
    expect(replaySubject).toEqual(raySubject);
    return { question: asked.kind, owner: "Ready Ray" };
  }

  return {
    init: initialize,
    castSpike() {
      const cast = spellAct({
        session,
        spellId: spikeGrowthUnitId,
        slotLevel: 2,
      });
      start(cast.subject, [
        spikeGrowthAreaFill(findHole(cast.initialHoles, "spellAreaChoice")),
      ]);
      expect(slotUse(DRUID, 2)).toBe(1);
    },
    endDruid: () => end(DRUID),
    readyRay() {
      const procedureRef = requireCharacterSpellProcedureRefForTest(
        session,
        RAY,
        cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
      );
      start(
        findAct(session, {
          tag: "actionSpell",
          actorId: RAY,
          procedureRef,
          mode: { tag: "ready", trigger: "afterDamage" },
        }).subject,
      );
      expect(session.state.currentTurnResources.actionTakenThisTurn).toBe(true);
    },
    endRay: () => end(RAY),
    startFirst() {
      originalMove = startMove();
      expect(hole("movement").movementBudgetFeet).toBe(30);
    },
    enterFirst: enterSpikeArea,
    rollFirstSpike(dice: SpikeAnswer) {
      firstDice = answerSpike(dice);
    },
    declineFirst() {
      // Retention and rejected duplicate answers are Runtime protocol checks.
      if (!transaction || !firstDice || !originalMove)
        throw Error("Expected retained Move A and its used damage answer.");
      const before = currentFrontier();
      const priorState = session.state;
      const retained = Result.getOrThrow(
        retainBattleRuntimeContinuation(session, transaction),
      );
      expect(
        restoreBattleRuntimeContinuation(structuredClone(retained)),
      ).toEqual(
        Result.fail("The selected Move damage dependency is unavailable."),
      );
      const priorCalls = moveCalls;
      ({ session, transaction } = Result.getOrThrow(
        restoreBattleRuntimeContinuation(
          structuredClone(retained),
          undefined,
          dependencies,
          moveDependencies,
        ),
      ));
      expect(moveCalls - priorCalls).toBe(1);
      expect(session.state).toEqual(priorState);
      expect(currentFrontier()).toEqual(before);
      const refused = submit({
        kind: "ordinarySubject",
        subject: originalMove,
        fills: [firstDice],
      });
      if (refused.tag !== "invalid" || refused.transaction === null)
        throw Error("Expected refusal of the already consumed dice.");
      session = refused.resolution.session;
      transaction = refused.transaction;
      frontier = currentFrontier();
      expect(session.state).toEqual(priorState);
      expect(frontier).toEqual(before);
      const { offered } = parentOffer();
      const restoredCalls = moveCalls;
      accept(
        submit({
          kind: "interruptDecision",
          fill: interruptDecisionFill(offered.decisionHole, {
            kind: "decline",
            responderId: RAY,
          }),
        }),
      );
      expect(moveCalls).toBe(restoredCalls);
    },
    releaseRay() {
      const { offered } = parentOffer();
      const [choice] = offered.choices;
      if (
        choice?.kind !== "nestedProcedure" ||
        choice.subject.command !== "releaseReadiedSpell" ||
        choice.subject.readiedSpellCasterId !== RAY
      )
        throw Error("No offered Ready Ray for A.");
      raySubject = choice.subject;
      accept(
        submit({
          kind: "interruptDecision",
          fill: interruptDecisionFill(offered.decisionHole, {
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
      expect(selectedRay).toBe(true);
      expect(rayCalls).toBeGreaterThan(0);
    },
    targetRay() {
      answer(spellTargetFill(hole("targetChoice"), "ray_of_frost", RAY, mover));
    },
    hitRay({ natural }: { readonly natural: number }) {
      const attack = hole("attackRoll");
      expect(attack.attackBonus).toBe(5);
      const before = rayCalls;
      answer(
        attackRollFill(attack, {
          naturalD20: natural,
          total: natural + 5,
        }),
      );
      expect(rayCalls).toBeGreaterThan(before);
    },
    rollCold({ cold }: { readonly cold: number }) {
      answer(damageRollFillWithGroups(hole("rolledDice"), [[cold]]));
      expect(transaction).toBeNull();
      expect(session.state.readiedSpells.has(RAY)).toBe(false);
    },
    startSecond() {
      originalMove = startMove();
      expect(hole("movement").movementBudgetFeet).toBe(20);
    },
    enterSecond: enterSpikeArea,
    rollSecondSpike(dice: SpikeAnswer) {
      answerSpike(dice);
    },
    endMover: () => end(mover),
    getState() {
      const ray = creature(RAY);
      const target = creature(mover);
      const receipt =
        frontier?.kind === "interruptDecision"
          ? parentOffer().receipt
          : undefined;
      return {
        actor: name(currentActorId(session.state)),
        ...questionView(),
        hp: Number(target.hp),
        tempHp: Number(target.tempHp),
        receiptSource:
          receipt?.sourceId === undefined ? "" : name(receipt.sourceId),
        receiptTarget: receipt ? name(receipt.targetId) : "",
        receiptAmount: Number(receipt?.amount ?? 0),
        receiptLoss: Number(receipt?.hpLoss ?? 0),
        receiptHasHit: receipt?.hit !== undefined,
        speed: Number(effectiveWalkSpeed(session.state, target)),
        movementSpent: Number(target.movementSpentFeet),
        movements: movements.map(
          ({ moverId, movementCostFeet, spendsTurnMovement }) => ({
            mover: name(moverId),
            cost: Number(movementCostFeet),
            spendsTurnMovement,
          }),
        ),
        druidConcentrating: creature(DRUID).concentration !== null,
        druidSlotsSpent: slotUse(DRUID),
        rayCanRelease:
          session.state.readiedSpells.has(RAY) && ray.reactionAvailable,
        rayReaction: ray.reactionAvailable,
        rayConcentrating: ray.concentration !== null,
        raySlotsSpent: slotUse(RAY),
      };
    },
  };
}

function quintView(raw: unknown) {
  const scene = quintRecordField(quintStateRecord(raw), "scene");
  const view = quintRecordField(scene, "view");
  const count = (key: string) => numberFromQuintInt(view[key], key);
  function string(value: unknown, key: string) {
    if (typeof value !== "string")
      throw Error(`Expected a Quint string at ${key}.`);
    return value;
  }
  return {
    actor: string(view.actor, "actor"),
    question: string(view.question, "question"),
    owner: string(view.owner, "owner"),
    hp: count("hp"),
    tempHp: count("tempHp"),
    receiptSource: string(view.receiptSource, "receiptSource"),
    receiptTarget: string(view.receiptTarget, "receiptTarget"),
    receiptAmount: count("receiptAmount"),
    receiptLoss: count("receiptLoss"),
    receiptHasHit: booleanField(view, "receiptHasHit"),
    speed: count("speed"),
    movementSpent: count("movementSpent"),
    movements: quintList(view.movements, "movements").map((item) => {
      const move = quintRecordField({ item }, "item");
      return {
        mover: string(move.mover, "mover"),
        cost: numberFromQuintInt(move.cost, "cost"),
        spendsTurnMovement: booleanField(move, "spendsTurnMovement"),
      };
    }),
    druidConcentrating: booleanField(view, "druidConcentrating"),
    druidSlotsSpent: count("druidSlotsSpent"),
    rayCanRelease: booleanField(view, "rayCanRelease"),
    rayReaction: booleanField(view, "rayReaction"),
    rayConcentrating: booleanField(view, "rayConcentrating"),
    raySlotsSpent: count("raySlotsSpent"),
  };
}

it(
  "matches Quint for selected non-hit Move, decline, fresh Move and Core Ray",
  async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-scoped-nonhit-move.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: defineDriver(actions, createDriver),
      maxSteps: 16,
      needsAllSteps: true,
      stateCheck: stateCheck(quintView, (expected, actual) => {
        expect(actual).toEqual(expected);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
