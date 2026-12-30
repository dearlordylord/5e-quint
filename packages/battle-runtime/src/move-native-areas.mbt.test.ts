import { statBlockId } from "@dnd/shared/game-facts";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { difficultyClass, movementFeet } from "@dnd/shared/types";
import {
  abilityModifier,
  defaultArmorClassState,
} from "@dnd/shared-algebras/armor-class-algebra";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { Result } from "effect";
import { expect, it } from "vitest";
import { discoverBattleActs } from "./battle-act-composition.ts";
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
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  battleId,
  cantripSpellInvocationRef,
  characterSeed,
  damageRollFillWithGroups,
  findAct,
  findHole,
  heightenedStepOfTheWindCarryFillsForTest,
  interruptDecisionFill,
  monksFocusResource,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  requireCharacterSpellProcedureRefForTest,
  startBattleSessionRight,
  statBlockAttackSubjectForTest,
  statBlockCatalog,
  statBlockCreatureInit,
  supportedBattleUnitRef,
  testCharacterD20Statistics,
  testMovementPath,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import type { BattleCheckpointFrontierEnvelope } from "./battle-session-execution.ts";
import {
  interruptChoiceResponderId,
  type BattleAreaDifficultTerrainSource,
  type BattleFill,
  type BattleHole,
  type BattleMovementOutcome,
  type BattleState,
} from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import {
  battleAreaId,
  battleTablePositionId,
  combatantId,
  type CombatantId,
} from "./identity.ts";
import { spikeGrowthUnitId } from "./unit-profile-admission-catalog.test-support.ts";
import {
  spellAct,
  spellTargetFill,
  spikeGrowthAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const EARLIER = combatantId("move-native-earlier-druid");
const LATER = combatantId("move-native-later-druid");
const RAY = combatantId("move-native-ray");
const OGRE = combatantId("move-native-ogre");
const MOVER = combatantId("move-native-mover");
const PASSENGER = combatantId("move-native-passenger");

const NAMES: ReadonlyMap<CombatantId, string> = new Map([
  [EARLIER, "Earlier Druid"],
  [LATER, "Later Druid"],
  [RAY, "Ray wizard"],
  [OGRE, "Ogre"],
  [MOVER, "Mover"],
  [PASSENGER, "Passenger"],
]);

const beginning = { misses: mbtPickSchemas.bool } as const;
const actions = {
  initDraggedTravels: beginning,
  initDraggedTravelsListed: beginning,
  initDraggedMoverOnly: beginning,
  initDraggedMoverOnlyListed: beginning,
  initCarriedTravels: beginning,
  initCarriedMoverOnly: beginning,
  initSuccessive: beginning,
  initSuccessiveListed: beginning,
  initOverlapping: beginning,
  initOverlappingListed: beginning,
  startMove: {},
  reportBothAreas: {},
  reportReversedAreas: {},
  walk: {},
  declineOpportunity: {},
  takeOpportunity: {},
  missMover: { natural: mbtPickSchemas.int },
  orderMoverFirst: {},
  orderPassengerFirst: {},
  rollSpikes: { first: mbtPickSchemas.int, second: mbtPickSchemas.int },
  ignoreDamage: {},
  releaseRay: {},
  aimRay: {},
  hitWithRay: { natural: mbtPickSchemas.int },
  rollCold: { cold: mbtPickSchemas.int },
  endMover: {},
  rest: {},
  restorePath: {},
  restoreOffer: {},
  restoreOgreRoll: {},
  restoreOrder: {},
  restoreSpikes: {},
  restoreResponse: {},
  restoreRayTarget: {},
  restoreRayAttack: {},
  restoreRayDice: {},
} as const;

type Shape = "dragged" | "carried" | "successive" | "overlapping";
/** Whether a creature that another one drags or carries "travels" itself. */
type Reading = "travels" | "moverOnly";
type Scene = {
  readonly shape: Shape;
  readonly reading: Reading;
  readonly listed: boolean;
};
type Frontier = BattleCheckpointFrontierEnvelope["frontier"];
type Interrupt = Extract<Frontier, { kind: "interruptDecision" }>;
type HazardSource = Extract<
  BattleAreaDifficultTerrainSource,
  { kind: "areaMovementDistanceDamage" }
>;
function name(id: CombatantId) {
  const known = NAMES.get(id);
  if (known === undefined) throw Error(`Unexpected combatant ${id}.`);
  return known;
}

function druidSeed(id: CombatantId, initiative: number) {
  return characterSeed({
    combatantId: id,
    initiative,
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
  });
}

function initialBattle(shape: Shape) {
  const armor = defaultArmorClassState();
  const focus = monksFocusResource({ usesRemaining: 10 });
  return startBattleSessionRight({
    battleId: battleId("move-native-quint"),
    combatants: [
      druidSeed(EARLIER, 20),
      druidSeed(LATER, 18),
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
        combatantId: MOVER,
        initiative: 10,
        currentHp: 30,
        maxHp: 30,
        attack: null,
        d20Statistics: testCharacterD20Statistics({ con: 14, dex: 16 }),
        armorClass: {
          ...armor,
          abilityModifiers: {
            ...armor.abilityModifiers,
            dex: abilityModifier(3),
          },
        },
        ...(shape === "carried"
          ? {
              classLevels: [{ className: "monk", level: 10 }],
              resources: [focus],
              characterUnitRefs: [supportedBattleUnitRef(focus.unit)],
            }
          : { classLevels: [{ className: "fighter", level: 3 }] }),
      }),
      characterSeed({
        combatantId: PASSENGER,
        initiative: 5,
        currentHp: 12,
        maxHp: 12,
        attack: null,
        classLevels: [{ className: "fighter", level: 1 }],
      }),
    ],
    ...(shape === "dragged"
      ? {
          initialHandGrapples: [
            {
              grapplerId: MOVER,
              targetId: PASSENGER,
              escapeDc: difficultyClass(13),
            },
          ],
        }
      : {}),
  });
}

function createDriver() {
  let session: BattleRuntimeSession;
  let transaction: BattlePendingTransaction | null = null;
  let frontier: Frontier | null = null;
  let movements: readonly BattleMovementOutcome[] = [];
  let scene: Scene;
  let refused = false;

  function creature(id: CombatantId) {
    const value = session.state.combatants.get(id);
    if (value === undefined) throw Error(`Missing combatant ${id}.`);
    return value;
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

  const settle = (operation: BattleRuntimeTransactionOperation) =>
    settleBattleRuntimeTransaction({ session, transaction, operation });

  function adopt(result: BattleRuntimeTransactionResult) {
    if (result.tag !== "settled" && result.tag !== "needsHoles") {
      const detail =
        result.resolution.tag === "invalid" ? result.resolution.message : "";
      throw Error(`Expected accepted play, got ${result.tag}: ${detail}`);
    }
    refused = false;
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

  function ordinaryAnswer(fill: BattleFill): BattleRuntimeTransactionOperation {
    return {
      kind: "ordinarySubject",
      subject: ordinary().replaySubject,
      fills: [fill],
    };
  }

  function answer(fill: BattleFill) {
    adopt(settle(ordinaryAnswer(fill)));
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

  const damageDice = (...dice: readonly number[]) =>
    damageRollFillWithGroups(hole("rolledDice"), [dice]);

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

  function castSpikeGrowth(caster: CombatantId) {
    const cast = spellAct({
      session,
      spellId: spikeGrowthUnitId,
      slotLevel: 2,
    });
    start(cast.subject, [
      spikeGrowthAreaFill(
        findHole(cast.initialHoles, "spellAreaChoice"),
        battleAreaId(`move-native-spikes-of-${caster}`),
      ),
    ]);
  }

  /** The Mover's Step of the Wind, which takes the Passenger along. */
  function carryPassenger() {
    const focus = discoverBattleActs(session).find(
      ({ subject }) =>
        subject.tag === "monkFocusOption" &&
        subject.option === "stepOfTheWind" &&
        subject.mode === "focusDisengageDash" &&
        subject.speedKind === "walk",
    );
    if (focus === undefined) throw Error("Expected the Step of the Wind.");
    start(
      focus.subject,
      heightenedStepOfTheWindCarryFillsForTest(
        { state: session.state, subject: focus.subject },
        PASSENGER,
      ),
    );
  }

  function initialize(initial: Scene) {
    scene = initial;
    session = initialBattle(scene.shape);
    castSpikeGrowth(EARLIER);
    endTurn(EARLIER);
    castSpikeGrowth(LATER);
    endTurn(LATER);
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
    if (scene.shape === "carried") carryPassenger();
    movements = [];
  }

  function startMove() {
    start(
      findAct(session, {
        tag: "runtimeCommand",
        actorId: MOVER,
        command: "move",
      }).subject,
    );
  }

  function hazardSource(caster: CombatantId): HazardSource {
    const area = creature(caster).activeEffects.find(
      ({ kind }) => kind === "areaMovementDistanceDamage",
    );
    if (area?.kind !== "areaMovementDistanceDamage")
      throw Error(`Expected ${name(caster)}'s active Spike Growth.`);
    const { effectRef, sourceProcedureRef, areaId } = area;
    return {
      kind: "areaMovementDistanceDamage",
      effectRef,
      sourceProcedureRef,
      areaId,
      sourceCombatantId: caster,
      damageDistanceFeet: movementFeet(5),
    };
  }

  function threats(listed: boolean) {
    return listed
      ? [
          {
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
          },
        ]
      : [];
  }

  /** The table's reading decides whether the thorns hurt the carried creature. */
  function carriedAlong(crossed: readonly CombatantId[]) {
    const carried = hole("movement").carriedCreature;
    if (carried === undefined) return {};
    const [first, ...rest] =
      scene.reading === "travels" ? crossed.map(hazardSource) : [];
    return {
      carriedCreaturePlacement: {
        ...carried,
        destinationId: battleTablePositionId("move-native-destination"),
        areaCrossing:
          first === undefined
            ? ("none" as const)
            : {
                kind: "movementDistanceDamage" as const,
                sources: [first, ...rest] as const,
              },
      },
    };
  }

  function path(
    crossed: readonly CombatantId[],
    { listed = false, dragging = false } = {},
  ) {
    const step = {
      distanceFeet: 5,
      draggedGrappledTargetIds: dragging ? [PASSENGER] : [],
    };
    const [first, ...rest] = crossed.map(() => ({
      ...step,
      difficultTerrain: "areaDifficultTerrain" as const,
    }));
    const fill = movementFill(hole("movement"), {
      path:
        first === undefined
          ? testMovementPath(step)
          : testMovementPath(first, ...rest),
      provokedOpportunityAttacks: threats(listed),
      ...(first === undefined
        ? {}
        : {
            areaDifficultTerrain: {
              kind: "areaDifficultTerrain",
              sources: crossed.map(hazardSource),
            },
          }),
    });
    const { value } = fill;
    if (value.brutalStrikeForcefulBlow !== undefined)
      throw Error("Expected an ordinary Move.");
    return { ...fill, value: { ...value, ...carriedAlong(crossed) } };
  }

  /**
   * The answer for a dragged creature is the same in both readings: it has no fact
   * for whether the thorns hurt that creature.
   */
  function shapedPath() {
    const { shape, listed } = scene;
    return path(
      shape === "successive"
        ? [EARLIER, LATER]
        : [shape === "overlapping" ? LATER : EARLIER],
      { listed, dragging: shape === "dragged" },
    );
  }

  /**
   * The same 5 feet, reported as hurting the Mover in both areas. The path has only 5
   * feet in the thorns, which is how the Runtime sees that the two overlap.
   */
  function reportBothAreas(areas: readonly CombatantId[]) {
    const fill = path([LATER], { listed: scene.listed });
    const { areaDifficultTerrain } = fill.value;
    if (areaDifficultTerrain === undefined) throw Error("Expected the area.");
    const before = save();
    const result = settle(
      ordinaryAnswer({
        ...fill,
        value: {
          ...fill.value,
          areaDifficultTerrain: {
            ...areaDifficultTerrain,
            sources: areas.map(hazardSource),
          },
        },
      }),
    );
    // Play that went on is adopted, for the state check to show.
    if (result.tag !== "invalid") {
      adopt(result);
      return;
    }
    if (result.transaction === null)
      throw Error("Expected the refused answer's question to stay open.");
    session = result.resolution.session;
    transaction = result.transaction;
    frontier = currentFrontier();
    expect(save()).toEqual(before);
    refused = true;
  }

  /** The Mover's player orders what one step does to both. */
  function orderDamage(damagedIds: readonly [CombatantId, CombatantId]) {
    const { kind, holeId } = hole("simultaneousDamageOrder");
    answer({ kind, holeId, value: { damagedIds } });
  }

  function releaseRay() {
    const { choices, decisionHole } = offer("afterDamage", RAY);
    const [choice] = choices;
    if (
      choice?.kind !== "nestedProcedure" ||
      choice.subject.command !== "releaseReadiedSpell"
    )
      throw Error("Expected the offered Ready Ray.");
    adopt(
      settle({
        kind: "interruptDecision",
        fill: interruptDecisionFill(decisionHole, {
          kind: "resolve",
          responderId: RAY,
          choice: {
            kind: "releaseReadiedSpell",
            procedureRef: choice.subject.procedureRef,
            fills: [],
          },
        }),
      }),
    );
  }

  function save() {
    if (transaction === null) throw Error("Expected a pause to save.");
    return structuredClone(
      Result.getOrThrow(retainBattleRuntimeContinuation(session, transaction)),
    );
  }

  function restore() {
    const before = { state: session.state, frontier: currentFrontier() };
    ({ session, transaction } = Result.getOrThrow(
      restoreBattleRuntimeContinuation(save()),
    ));
    frontier = currentFrontier();
    refused = false;
    expect({ state: session.state, frontier }).toEqual(before);
  }

  function questionView() {
    const none = { rollSource: "", rollTarget: "" };
    if (frontier === null || frontier.kind === "acts")
      return { question: "acts", owner: "", ...none };
    if (frontier.kind === "interruptDecision") {
      const [responder, ...rest] = new Set(
        frontier.choices.map(interruptChoiceResponderId),
      );
      if (responder === undefined || rest.length > 0)
        throw Error("Expected one responder.");
      return { question: frontier.trigger, owner: name(responder), ...none };
    }
    const { replaySubject, holes } = frontier;
    const owner = questionOwner(replaySubject);
    const [first, ...others] = holes;
    if (others.length > 0)
      throw Error(`Expected one question, also got ${others[0]?.kind}.`);
    if (first.kind === "simultaneousDamageOrder") {
      expect(first.actorId).toBe(MOVER);
      expect(new Set(first.damagedIds)).toEqual(new Set([MOVER, PASSENGER]));
    }
    if (first.kind !== "rolledDice" || !("areaMovementDistanceDamage" in first))
      return { question: first.kind, owner, ...none };
    const damage = first.areaMovementDistanceDamage;
    expect(damage).toMatchObject({
      distanceFeet: 5,
      damage: { expr: { dice: 2, dieSize: 4 }, damageType: "piercing" },
    });
    return {
      question: first.kind,
      owner,
      rollSource: name(damage.sourceCombatantId),
      rollTarget: name(damage.targetId),
    };
  }

  const initializer =
    (shape: Shape, reading: Reading, { listed = false } = {}) =>
    () =>
      initialize({ shape, reading, listed });
  const listed = { listed: true };

  return {
    initDraggedTravels: initializer("dragged", "travels"),
    initDraggedTravelsListed: initializer("dragged", "travels", listed),
    initDraggedMoverOnly: initializer("dragged", "moverOnly"),
    initDraggedMoverOnlyListed: initializer("dragged", "moverOnly", listed),
    initCarriedTravels: initializer("carried", "travels"),
    initCarriedMoverOnly: initializer("carried", "moverOnly"),
    initSuccessive: initializer("successive", "travels"),
    initSuccessiveListed: initializer("successive", "travels", listed),
    initOverlapping: initializer("overlapping", "travels"),
    initOverlappingListed: initializer("overlapping", "travels", listed),
    startMove,
    reportBothAreas: () => reportBothAreas([EARLIER, LATER]),
    reportReversedAreas: () => reportBothAreas([LATER, EARLIER]),
    walk: () => answer(shapedPath()),
    declineOpportunity: () => decline("opportunityAttack", OGRE),
    takeOpportunity,
    missMover: ({ natural }: { readonly natural: number }) =>
      rollD20(natural, 6),
    orderMoverFirst: () => orderDamage([MOVER, PASSENGER]),
    orderPassengerFirst: () => orderDamage([PASSENGER, MOVER]),
    rollSpikes: ({
      first,
      second,
    }: {
      readonly first: number;
      readonly second: number;
    }) => answer(damageDice(first, second)),
    ignoreDamage: () => decline("afterDamage", RAY),
    releaseRay,
    aimRay: () =>
      answer(spellTargetFill(hole("targetChoice"), "ray_of_frost", RAY, MOVER)),
    hitWithRay: ({ natural }: { readonly natural: number }) =>
      rollD20(natural, 5),
    rollCold: ({ cold }: { readonly cold: number }) => answer(damageDice(cold)),
    endMover: () => endTurn(MOVER),
    rest() {},
    restorePath: restore,
    restoreOffer: restore,
    restoreOgreRoll: restore,
    restoreOrder: restore,
    restoreSpikes: restore,
    restoreResponse: restore,
    restoreRayTarget: restore,
    restoreRayAttack: restore,
    restoreRayDice: restore,
    getState() {
      const mover = creature(MOVER);
      const passenger = creature(PASSENGER);
      const ray = creature(RAY);
      return {
        actor: name(currentActorId(session.state)),
        ...questionView(),
        refused,
        moverHp: Number(mover.hp),
        passengerHp: Number(passenger.hp),
        speed: Number(effectiveWalkSpeed(session.state, mover)),
        movementSpent: Number(mover.movementSpentFeet),
        passengerSpent: Number(passenger.movementSpentFeet),
        movements: movements.map((movement) => {
          expect(movement.moverId).toBe(MOVER);
          return {
            cost: Number(movement.movementCostFeet),
            carries: movement.carriedCreature !== undefined,
          };
        }),
        ogreReaction: creature(OGRE).reactionAvailable,
        rayReaction: ray.reactionAvailable,
        rayHeld: session.state.readiedSpells.has(RAY),
      };
    },
  };
}

/** Whose answer the question waits for. */
function questionOwner(subject: BattleSubject) {
  if (subject.tag === "runtimeCommand") {
    if (subject.command === "move") return name(subject.actorId);
    if (subject.command === "opportunityAttack") return name(subject.reactorId);
    if (subject.command === "releaseReadiedSpell")
      return name(subject.readiedSpellCasterId);
  }
  throw Error(`Unexpected question from ${JSON.stringify(subject)}.`);
}

function quintView(raw: unknown) {
  const view = quintRecordField(
    quintRecordField(quintStateRecord(raw), "scene"),
    "view",
  );
  const count = (key: string) => numberFromQuintInt(view[key], key);
  const flag = (key: string) => booleanField(view, key);
  const string = (from: Readonly<Record<string, unknown>>, key: string) => {
    const value = from[key];
    if (typeof value !== "string")
      throw Error(`Expected a Quint string at ${key}.`);
    return value;
  };
  return {
    actor: string(view, "actor"),
    question: string(view, "question"),
    owner: string(view, "owner"),
    rollSource: string(view, "rollSource"),
    rollTarget: string(view, "rollTarget"),
    refused: flag("refused"),
    moverHp: count("moverHp"),
    passengerHp: count("passengerHp"),
    speed: count("speed"),
    movementSpent: count("movementSpent"),
    passengerSpent: count("passengerSpent"),
    movements: quintList(view["movements"], "movements").map((item) => {
      const move = quintRecordField({ item }, "item");
      return {
        cost: numberFromQuintInt(move["cost"], "cost"),
        carries: booleanField(move, "carries"),
      };
    }),
    ogreReaction: flag("ogreReaction"),
    rayReaction: flag("rayReaction"),
    rayHeld: flag("rayHeld"),
  };
}

// Each scene has its own walk, so that a red one does not hide the others. 25 steps
// are one more than the longest walk; the model rests to pad a shorter one.
it.each([
  [
    "hurts a dragged creature too, if it travels (reading Travels)",
    "initDraggedTravels",
  ],
  [
    "hurts a dragged creature too past the Ogre (reading Travels)",
    "initDraggedTravelsListed",
  ],
  [
    "hurts only the creature that drags (reading MoverOnly)",
    "initDraggedMoverOnly",
  ],
  [
    "hurts only the creature that drags past the Ogre (reading MoverOnly)",
    "initDraggedMoverOnlyListed",
  ],
  [
    "hurts a carried creature too, if it travels (reading Travels)",
    "initCarriedTravels",
  ],
  [
    "hurts only the creature that carries (reading MoverOnly)",
    "initCarriedMoverOnly",
  ],
  ["lets a Reaction answer the first of two areas", "initSuccessive"],
  [
    "lets a Reaction answer the first of two areas past the Ogre",
    "initSuccessiveListed",
  ],
  ["rolls once where two areas overlap", "initOverlapping"],
  ["rolls once where two areas overlap past the Ogre", "initOverlappingListed"],
] as const)(
  "%s",
  async (_label, init) => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-move-native-areas.mbt.qnt",
      ),
      init,
      step: "step",
      invariants: ["nativeAreasSafety"],
      driver: defineDriver(actions, createDriver),
      maxSteps: 25,
      needsAllSteps: true,
      stateCheck: stateCheck(quintView, (expected, actual) => {
        expect(actual).toEqual(expected);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
