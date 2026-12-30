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
import { afterEach, expect, it, vi } from "vitest";
import { discoverBattleActs } from "./battle-act-composition.ts";
import type { BattleProcedureRoute } from "./battle-procedure-route.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { effectiveWalkSpeed } from "./battle-reducer/movement-speed.ts";
import * as heads from "./battle-reducer/multiple-heads.ts";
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
import { resolveCoreReadiedSpell } from "./lab1349-paid-owner/candidate-ray.ts";
import type {
  MoveDamageCallee,
  MoveDamageDependencies,
} from "./move-damage-deployment.ts";
import { resolveNonHitDamage } from "./non-hit-damage.ts";
import { spikeGrowthUnitId } from "./unit-profile-admission-catalog.test-support.ts";
import {
  spellAct,
  spellTargetFill,
  spikeGrowthAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const EARLIER = combatantId("move-coverage-earlier-druid");
const LATER = combatantId("move-coverage-later-druid");
const RAY = combatantId("move-coverage-ray");
const OGRE = combatantId("move-coverage-ogre");
const MOVER = combatantId("move-coverage-mover");
const PASSENGER = combatantId("move-coverage-passenger");
const rayImplementation = "lab1349/move-coverage-ray-mbt";

const NAMES: ReadonlyMap<CombatantId, string> = new Map([
  [EARLIER, "Earlier Druid"],
  [LATER, "Later Druid"],
  [RAY, "Ray wizard"],
  [OGRE, "Ogre"],
  [MOVER, "Mover"],
  [PASSENGER, "Passenger"],
]);

const beginning = {
  misses: mbtPickSchemas.bool,
  quiet: mbtPickSchemas.bool,
} as const;
const twoDice = {
  first: mbtPickSchemas.int,
  second: mbtPickSchemas.int,
} as const;
const actions = {
  initNativeDragged: beginning,
  initNativeDraggedListed: beginning,
  initNativeCarried: beginning,
  initNativeSuccessive: beginning,
  initNativeSuccessiveListed: beginning,
  initNativeOverlapping: beginning,
  initNativeOverlappingListed: beginning,
  initSelectedDragged: beginning,
  initSelectedDraggedListed: beginning,
  initSelectedCarried: beginning,
  initSelectedSuccessive: beginning,
  initSelectedSuccessiveListed: beginning,
  initResent: beginning,
  initResentListed: beginning,
  initWithdrawn: beginning,
  initWithdrawnListed: beginning,
  initReplaced: beginning,
  initReplacedListed: beginning,
  startMove: {},
  refuseShape: {},
  reportBothAreas: {},
  walkUnlisted: {},
  walkPastOgre: {},
  walkOneArea: {},
  walkClear: {},
  declineOpportunity: {},
  takeOpportunity: {},
  missMover: { natural: mbtPickSchemas.int },
  rollSpikes: twoDice,
  ignoreDamage: {},
  releaseRay: { natural: mbtPickSchemas.int, cold: mbtPickSchemas.int },
  endMover: {},
  rest: {},
  restorePath: {},
  restoreOffer: {},
  restoreOgreRoll: {},
  restoreSpikes: {},
  restoreResponse: {},
  restoreMissingPath: {},
  restoreMissingOffer: {},
  restoreMissingOgreRoll: {},
  restoreMissingSpikes: {},
  restoreMissingResponse: {},
} as const;

type Shape = "dragged" | "carried" | "successive" | "overlapping";
type Hosting = "resent" | "withdrawn" | "replaced";
type Implementation = "Core" | "Quiet";
const otherImplementation = { Core: "Quiet", Quiet: "Core" } as const;
const implementationId = (name: Implementation) =>
  `lab1349/move-coverage-${name}`;
type Scene = {
  readonly shape: Shape;
  readonly listed: boolean;
  /** What the host sends after the Move began; undefined plays natively. */
  readonly hosting: Hosting | undefined;
};
type TwoDice = { readonly first: number; readonly second: number };
type Frontier = BattleCheckpointFrontierEnvelope["frontier"];
type Interrupt = Extract<Frontier, { kind: "interruptDecision" }>;
type HazardSource = Extract<
  BattleAreaDifficultTerrainSource,
  { kind: "areaMovementDistanceDamage" }
>;
type Application = {
  readonly by: Implementation;
  readonly source: string;
  readonly target: string;
  readonly amount: number;
};

/**
 * Every route by which a creature takes damage ends in `resolveHpDamage`, and each
 * call of it passes through this function. So it also sees a damage writer that the
 * Move does not use today.
 */
const spyOnDamage = () => vi.spyOn(heads, "creatureHeadsAfterDamage");
type DamageSpy = ReturnType<typeof spyOnDamage>;

/** Only the thorns deal Piercing damage: the Greatclub is Bludgeoning, the Ray Cold. */
const thornsWritten = (spy: DamageSpy) =>
  spy.mock.calls.filter(([, { damageTypes }]) =>
    damageTypes.includes("piercing"),
  ).length;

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
    battleId: battleId("move-coverage-quint"),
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
        currentHp: 22,
        maxHp: 22,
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

function createDriver(spy: DamageSpy) {
  let session: BattleRuntimeSession;
  let transaction: BattlePendingTransaction | null = null;
  let frontier: Frontier | null = null;
  let movements: readonly BattleMovementOutcome[] = [];
  let scene: Scene;
  let pinned: Implementation | undefined;
  let hosting: Hosting = "resent";
  let refused = false;

  let asked: readonly Application[] = [];
  let applied: readonly Application[] = [];
  let writesInsideCallee = 0;
  let nativeWrites = 0;

  /** Evaluation and restoration may ask again for the same application. */
  function record(known: readonly Application[], application: Application) {
    return known.some((one) => sameApplication(one, application))
      ? known
      : [...known, application];
  }

  function application(
    by: Implementation,
    request: Parameters<MoveDamageCallee>[0],
  ): Application {
    return {
      by,
      source: name(request.sourceId),
      target: name(request.targetId),
      amount: Number(request.amount),
    };
  }

  function pool(state: BattleState, id: CombatantId) {
    const target = state.combatants.get(id);
    if (target === undefined) throw Error(`Missing combatant ${id}.`);
    return Number(target.hp) + Number(target.tempHp);
  }

  /**
   * The shared Core decision. Quiet applies the same damage, but its own result
   * offers no response.
   */
  function implement(by: Implementation): MoveDamageCallee {
    return (request, host) => {
      asked = record(asked, application(by, request));
      return resolveNonHitDamage(request, {
        ...host,
        respondToDamage:
          by === "Core" ? host.respondToDamage : host.withoutResponse,
        applyOnce(accepted) {
          const written = thornsWritten(spy);
          const result = host.applyOnce(accepted);
          const writes = thornsWritten(spy) - written;
          writesInsideCallee += writes;
          // A host that only reports success leaves this application out.
          if (
            result !== undefined &&
            writes > 0 &&
            pool(session.state, request.targetId) -
              pool(result.state, request.targetId) ===
              Number(request.amount)
          )
            applied = record(applied, application(by, result.receipt));
          return result;
        },
      });
    };
  }
  const moveDependencies: MoveDamageDependencies = new Map([
    [implementationId("Core"), implement("Core")],
    [implementationId("Quiet"), implement("Quiet")],
  ]);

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

  /** Counts the damage that `play` wrote without the selected callee. */
  function watchingWrites<Value>(play: () => Value) {
    const before = thornsWritten(spy);
    writesInsideCallee = 0;
    const value = play();
    if (pinned !== undefined)
      nativeWrites += thornsWritten(spy) - before - writesInsideCallee;
    return value;
  }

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

  type Sent = Parameters<
    typeof settleBattleRuntimeTransaction
  >[0]["moveDamageDeployment"];

  function deployment(implementation: Implementation): NonNullable<Sent> {
    return {
      implementationId: implementationId(implementation),
      dependencies: moveDependencies,
    };
  }

  const openFrontier = () =>
    transaction === null ? frontier : currentFrontier();

  function settle(operation: BattleRuntimeTransactionOperation) {
    if (pinned === undefined) return settleWith(operation, undefined);
    if (hosting === "resent") return settleWith(operation, deployment(pinned));
    const other = otherImplementation[pinned];
    if (hosting === "replaced") return settleWith(operation, deployment(other));
    // Without the pinned callee at hand the Runtime may refuse the step, or use a
    // callee that it kept. The state check sees whether another writer answered.
    const foreign = {
      implementationId: implementationId(other),
      dependencies: new Map([[implementationId(other), implement(other)]]),
    };
    for (const sent of [undefined, foreign]) {
      const before = { state: session.state, frontier };
      const result = settleWith(operation, sent);
      if (result.tag === "settled" || result.tag === "needsHoles")
        return result;
      expect({ state: session.state, frontier: openFrontier() }).toEqual(
        before,
      );
    }
    return settleWith(operation, deployment(pinned));
  }

  function settleWith(
    operation: BattleRuntimeTransactionOperation,
    moveDamageDeployment: Sent,
  ) {
    return watchingWrites(() =>
      settleBattleRuntimeTransaction({
        session,
        transaction,
        operation,
        ...(moveDamageDeployment === undefined ? {} : { moveDamageDeployment }),
        ...(pinned === undefined
          ? {}
          : {
              interruptProcedureDeployment: {
                dependencies: rayDependencies,
                selectOfferedInterruptProcedure: (subject) =>
                  subject.tag === "runtimeCommand" &&
                  subject.command === "releaseReadiedSpell"
                    ? rayImplementation
                    : undefined,
              },
            }),
      }),
    );
  }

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

  function rollDice(...dice: readonly number[]) {
    answer(damageRollFillWithGroups(hole("rolledDice"), [dice]));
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
        battleAreaId(`move-coverage-spikes-of-${caster}`),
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

  function initialize(initial: Scene, { quiet }: { readonly quiet: boolean }) {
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
    if (scene.hosting !== undefined) pinned = quiet ? "Quiet" : "Core";
  }

  function startMove() {
    start(
      findAct(session, {
        tag: "runtimeCommand",
        actorId: MOVER,
        command: "move",
      }).subject,
    );
    hosting = scene.hosting ?? "resent";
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

  function carriedAlong(crossed: readonly CombatantId[]) {
    const carried = hole("movement").carriedCreature;
    if (carried === undefined) return {};
    const [first, ...rest] = crossed.map(hazardSource);
    return {
      carriedCreaturePlacement: {
        ...carried,
        destinationId: battleTablePositionId("move-coverage-destination"),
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

  function shapedPath() {
    const { shape, listed } = scene;
    return path(
      shape === "successive"
        ? [EARLIER, LATER]
        : [shape === "overlapping" ? LATER : EARLIER],
      { listed, dragging: shape === "dragged" },
    );
  }

  /** The same 5 feet, reported as hurting the Mover in both areas. */
  function bothAreasPath() {
    const fill = path([LATER], { listed: scene.listed });
    const { areaDifficultTerrain } = fill.value;
    if (areaDifficultTerrain === undefined) throw Error("Expected the area.");
    return {
      ...fill,
      value: {
        ...fill.value,
        areaDifficultTerrain: {
          ...areaDifficultTerrain,
          sources: [EARLIER, LATER].map(hazardSource),
        },
      },
    };
  }

  /** A refused answer leaves its question open and the whole table as it was. */
  function expectRefusal(fill: BattleFill) {
    const before = { state: session.state, frontier };
    const result = answerWith(fill);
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
    expect({ state: session.state, frontier }).toEqual(before);
    refused = true;
  }

  function releaseRay({ natural, cold }: { natural: number; cold: number }) {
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
    // The Move is still unsettled while its response asks these questions.
    expectMissingRefused();
    answer(spellTargetFill(hole("targetChoice"), "ray_of_frost", RAY, MOVER));
    expectMissingRefused();
    rollD20(natural, 5);
    expectMissingRefused();
    rollDice(cold);
  }

  function save() {
    if (transaction === null) throw Error("Expected a pause to save.");
    return structuredClone(
      Result.getOrThrow(retainBattleRuntimeContinuation(session, transaction)),
    );
  }

  /** The saved pause, opened by the host that has the implementation. */
  function reopen(saved: ReturnType<typeof save>) {
    const before = { state: session.state, frontier: currentFrontier() };
    ({ session, transaction } = watchingWrites(() =>
      Result.getOrThrow(
        restoreBattleRuntimeContinuation(
          saved,
          undefined,
          pinned === undefined ? undefined : rayDependencies,
          pinned === undefined ? undefined : moveDependencies,
        ),
      ),
    ));
    frontier = currentFrontier();
    refused = false;
    expect({ state: session.state, frontier }).toEqual(before);
  }

  const restore = () => reopen(save());

  /** Another host has the Ray's implementation, but not the Move's. */
  function restoreMissing() {
    if (pinned === undefined) throw Error("Expected a selected Move.");
    const saved = save();
    const untouched = structuredClone(saved);
    const others = new Map(moveDependencies);
    others.delete(implementationId(pinned));
    const result = watchingWrites(() =>
      restoreBattleRuntimeContinuation(
        saved,
        undefined,
        rayDependencies,
        others,
      ),
    );
    expect(saved).toEqual(untouched);
    reopen(saved);
    refused = Result.isFailure(result);
  }

  function expectMissingRefused() {
    if (pinned === undefined) return;
    restoreMissing();
    expect(refused).toBe(true);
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
    if (replaySubject.tag !== "runtimeCommand")
      throw Error(`Unexpected question from ${JSON.stringify(replaySubject)}.`);
    const owner = replaySubject.command === "move" ? "Move" : "Ogre";
    const [first] = holes;
    if (first.kind !== "rolledDice")
      return { question: first.kind, owner, ...none };
    if (!("areaMovementDistanceDamage" in first))
      throw Error("Expected the roll of the thorns' damage.");
    const damage = first.areaMovementDistanceDamage;
    expect(damage).toMatchObject({
      distanceFeet: 5,
      damage: { expr: { dice: 2, dieSize: 4 }, damageType: "piercing" },
    });
    return {
      question: "spikeDice",
      owner,
      rollSource: name(damage.sourceCombatantId),
      rollTarget: name(damage.targetId),
    };
  }

  const scenes = {
    initNativeDragged: ["dragged", false, undefined],
    initNativeDraggedListed: ["dragged", true, undefined],
    initNativeCarried: ["carried", false, undefined],
    initNativeSuccessive: ["successive", false, undefined],
    initNativeSuccessiveListed: ["successive", true, undefined],
    initNativeOverlapping: ["overlapping", false, undefined],
    initNativeOverlappingListed: ["overlapping", true, undefined],
    initSelectedDragged: ["dragged", false, "resent"],
    initSelectedDraggedListed: ["dragged", true, "resent"],
    initSelectedCarried: ["carried", false, "resent"],
    initSelectedSuccessive: ["successive", false, "resent"],
    initSelectedSuccessiveListed: ["successive", true, "resent"],
    initResent: ["overlapping", false, "resent"],
    initResentListed: ["overlapping", true, "resent"],
    initWithdrawn: ["overlapping", false, "withdrawn"],
    initWithdrawnListed: ["overlapping", true, "withdrawn"],
    initReplaced: ["overlapping", false, "replaced"],
    initReplacedListed: ["overlapping", true, "replaced"],
  } as const satisfies Record<
    string,
    readonly [Shape, boolean, Hosting | undefined]
  >;
  const initializer =
    (init: keyof typeof scenes) => (picks: { readonly quiet: boolean }) => {
      const [shape, listed, sceneHosting] = scenes[init];
      initialize({ shape, listed, hosting: sceneHosting }, picks);
    };

  return {
    initNativeDragged: initializer("initNativeDragged"),
    initNativeDraggedListed: initializer("initNativeDraggedListed"),
    initNativeCarried: initializer("initNativeCarried"),
    initNativeSuccessive: initializer("initNativeSuccessive"),
    initNativeSuccessiveListed: initializer("initNativeSuccessiveListed"),
    initNativeOverlapping: initializer("initNativeOverlapping"),
    initNativeOverlappingListed: initializer("initNativeOverlappingListed"),
    initSelectedDragged: initializer("initSelectedDragged"),
    initSelectedDraggedListed: initializer("initSelectedDraggedListed"),
    initSelectedCarried: initializer("initSelectedCarried"),
    initSelectedSuccessive: initializer("initSelectedSuccessive"),
    initSelectedSuccessiveListed: initializer("initSelectedSuccessiveListed"),
    initResent: initializer("initResent"),
    initResentListed: initializer("initResentListed"),
    initWithdrawn: initializer("initWithdrawn"),
    initWithdrawnListed: initializer("initWithdrawnListed"),
    initReplaced: initializer("initReplaced"),
    initReplacedListed: initializer("initReplacedListed"),
    startMove,
    refuseShape: () => expectRefusal(shapedPath()),
    reportBothAreas: () => expectRefusal(bothAreasPath()),
    walkUnlisted: () => answer(shapedPath()),
    walkPastOgre: () => answer(shapedPath()),
    walkOneArea: () => answer(path([EARLIER])),
    walkClear: () => answer(path([])),
    declineOpportunity: () => decline("opportunityAttack", OGRE),
    takeOpportunity,
    missMover: ({ natural }: { readonly natural: number }) =>
      rollD20(natural, 6),
    rollSpikes: ({ first, second }: TwoDice) => rollDice(first, second),
    ignoreDamage: () => decline("afterDamage", RAY),
    releaseRay,
    endMover: () => endTurn(MOVER),
    rest() {},
    restorePath: restore,
    restoreOffer: restore,
    restoreOgreRoll: restore,
    restoreSpikes: restore,
    restoreResponse: restore,
    restoreMissingPath: restoreMissing,
    restoreMissingOffer: restoreMissing,
    restoreMissingOgreRoll: restoreMissing,
    restoreMissingSpikes: restoreMissing,
    restoreMissingResponse: restoreMissing,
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
        calleeAsked: inOrder(asked),
        calleeApplied: inOrder(applied),
        nativeWrites,
        ogreReaction: creature(OGRE).reactionAvailable,
        rayReaction: ray.reactionAvailable,
        rayHeld: session.state.readiedSpells.has(RAY),
      };
    },
  };
}

function sameApplication(one: Application, other: Application) {
  return JSON.stringify(one) === JSON.stringify(other);
}

/** Sets compare without an order. */
function inOrder(applications: readonly Application[]) {
  return applications
    .map(({ by, source, target, amount }) => ({ by, source, target, amount }))
    .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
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
  const applications = (key: string) =>
    inOrder(
      quintSet(view[key], key).map((item) => {
        const one = quintRecordField({ item }, "item");
        const by = string(one, "by");
        if (by !== "Core" && by !== "Quiet")
          throw Error(`Unknown implementation ${by}.`);
        return {
          by,
          source: string(one, "source"),
          target: string(one, "target"),
          amount: numberFromQuintInt(one["amount"], "amount"),
        };
      }),
    );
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
    calleeAsked: applications("calleeAsked"),
    calleeApplied: applications("calleeApplied"),
    nativeWrites: count("nativeWrites"),
    ogreReaction: flag("ogreReaction"),
    rayReaction: flag("rayReaction"),
    rayHeld: flag("rayHeld"),
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

// Each scene has its own walk, so that a red one does not hide the others. 21 steps
// are one more than the longest walk; the model rests to pad a shorter one.
it.each([
  [
    "natively drags a Grappled creature through the thorns",
    "initNativeDragged",
  ],
  [
    "natively drags a Grappled creature past the Ogre through the thorns",
    "initNativeDraggedListed",
  ],
  ["natively carries a creature through the thorns", "initNativeCarried"],
  ["natively crosses two areas", "initNativeSuccessive"],
  ["natively crosses two areas past the Ogre", "initNativeSuccessiveListed"],
  ["natively rolls once where two areas overlap", "initNativeOverlapping"],
  [
    "natively rolls once where two areas overlap past the Ogre",
    "initNativeOverlappingListed",
  ],
  ["refuses a selected Move that drags a creature", "initSelectedDragged"],
  [
    "refuses a selected Move that drags a creature before the Ogre is asked",
    "initSelectedDraggedListed",
  ],
  ["refuses a selected Move that carries a creature", "initSelectedCarried"],
  ["refuses a selected Move through two areas", "initSelectedSuccessive"],
  [
    "refuses a selected Move through two areas before the Ogre is asked",
    "initSelectedSuccessiveListed",
  ],
  ["plays a covered Move with its callee", "initResent"],
  ["plays a covered Move with its callee past the Ogre", "initResentListed"],
  ["keeps the callee once the host stops sending it", "initWithdrawn"],
  [
    "keeps the callee past the Ogre once the host stops sending it",
    "initWithdrawnListed",
  ],
  ["keeps the callee once the host names another", "initReplaced"],
  [
    "keeps the callee past the Ogre once the host names another",
    "initReplacedListed",
  ],
] as const)(
  "%s",
  async (_label, init) => {
    const spy = spyOnDamage();
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-move-coverage.mbt.qnt",
      ),
      init,
      step: "step",
      invariants: ["coverageSafety"],
      driver: defineDriver(actions, () => {
        spy.mockClear();
        return createDriver(spy);
      }),
      maxSteps: 21,
      needsAllSteps: true,
      stateCheck: stateCheck(quintView, (expected, actual) => {
        expect(actual).toEqual(expected);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
