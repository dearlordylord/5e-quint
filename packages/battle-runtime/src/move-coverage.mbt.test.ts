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
  initSelectedDragged: beginning,
  initSelectedDraggedListed: beginning,
  initSelectedCarried: beginning,
  initSelectedTwoAreas: beginning,
  initSelectedTwoAreasListed: beginning,
  initResent: beginning,
  initResentListed: beginning,
  initWithdrawn: beginning,
  initWithdrawnListed: beginning,
  initReplaced: beginning,
  initReplacedListed: beginning,
  startMove: {},
  refuseShape: {},
  refuseReversedAreas: {},
  walkCovered: {},
  walkOneArea: {},
  walkClear: {},
  declineOpportunity: {},
  takeOpportunity: {},
  missMover: { natural: mbtPickSchemas.int },
  refuseDamage: twoDice,
  rollSpikes: twoDice,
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
  restoreSpikes: {},
  restoreResponse: {},
  restoreRayTarget: {},
  restoreRayAttack: {},
  restoreRayDice: {},
  restoreMissingPath: {},
  restoreMissingOffer: {},
  restoreMissingOgreRoll: {},
  restoreMissingSpikes: {},
  restoreMissingResponse: {},
  restoreMissingRayTarget: {},
  restoreMissingRayAttack: {},
  restoreMissingRayDice: {},
} as const;

type Shape = "covered" | "dragged" | "carried" | "twoAreas";
type Hosting = "resent" | "withdrawn" | "replaced";
type Implementation = "Core" | "Quiet";
const otherImplementation = { Core: "Quiet", Quiet: "Core" } as const;
const implementationId = (name: Implementation) =>
  `lab1349/move-coverage-${name}`;
type Scene = {
  readonly shape: Shape;
  readonly listed: boolean;
  /** What the host sends after the Move began. */
  readonly hosting: Hosting;
};
type TwoDice = { readonly first: number; readonly second: number };
type Frontier = BattleCheckpointFrontierEnvelope["frontier"];
type Interrupt = Extract<Frontier, { kind: "interruptDecision" }>;
type HazardSource = Extract<
  BattleAreaDifficultTerrainSource,
  { kind: "areaMovementDistanceDamage" }
>;
type Call = {
  readonly by: Implementation;
  readonly source: string;
  readonly target: string;
  readonly amount: number;
  /** False when the callee turned the damage down, or its damage did not land. */
  readonly applied: boolean;
};

/**
 * Every route by which a creature takes damage ends in `resolveHpDamage`, and each
 * call of it passes through this function. A writer that goes around it still shows
 * in the Hit Points that the calls and the dice do not explain.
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

function hitPoints(state: BattleState, id: CombatantId) {
  const target = state.combatants.get(id);
  if (target === undefined) throw Error(`Missing combatant ${id}.`);
  return Number(target.hp) + Number(target.tempHp);
}

type Play = {
  readonly session: BattleRuntimeSession;
  readonly transaction: BattlePendingTransaction | null;
};

function createDriver(spy: DamageSpy) {
  let session: BattleRuntimeSession;
  let transaction: BattlePendingTransaction | null = null;
  let frontier: Frontier | null = null;
  let movements: readonly BattleMovementOutcome[] = [];
  let scene: Scene;
  let pinned: Implementation | undefined;
  let hosting: Hosting = "resent";
  let refused = false;
  /** The same Move at its movement question, begun without a selection. */
  let nativeMove: Play | undefined;

  let calls: readonly Call[] = [];
  let calleeTurnsDown = false;
  let restoring = false;
  let writesInsideCallee = 0;
  let nativeWrites = 0;
  let unexplainedHp = 0;

  /**
   * The shared Core decision. Quiet applies the same damage, but its own result
   * offers no response.
   */
  function implement(by: Implementation): MoveDamageCallee {
    return (request, host) => {
      let applied = false;
      const answer = calleeTurnsDown
        ? ({ tag: "rejected" } as const)
        : resolveNonHitDamage(request, {
            ...host,
            respondToDamage:
              by === "Core" ? host.respondToDamage : host.withoutResponse,
            applyOnce(accepted) {
              const written = thornsWritten(spy);
              const result = host.applyOnce(accepted);
              const writes = thornsWritten(spy) - written;
              writesInsideCallee += writes;
              // A host that only reports success has not applied anything.
              applied =
                result !== undefined &&
                writes > 0 &&
                hitPoints(session.state, request.targetId) -
                  hitPoints(result.state, request.targetId) ===
                  Number(request.amount);
              return result;
            },
          });
      const call = {
        by,
        source: name(request.sourceId),
        target: name(request.targetId),
        amount: Number(request.amount),
        applied,
      };
      // The Runtime may ask again for damage that was turned down, since nothing
      // happened. To open a save it replays the damage that landed before.
      const known = restoring ? { ...call, applied: true } : call;
      const repeated =
        (restoring || !applied) &&
        JSON.stringify(calls.at(-1)) === JSON.stringify(known);
      if (!repeated) calls = [...calls, call];
      return answer;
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

  /**
   * Counts the damage that `play` wrote without the callee, and every Hit Point that
   * changed beyond what the callee applied in this very step and the Ray dealt.
   */
  function watching<Value>(
    play: () => Value,
    outcome: (value: Value) => { state: BattleState; cold: number },
  ) {
    const before = session.state;
    const written = thornsWritten(spy);
    const earlierCalls = calls.length;
    writesInsideCallee = 0;
    const value = play();
    if (pinned === undefined) return value;
    nativeWrites += thornsWritten(spy) - written - writesInsideCallee;
    const { state: after, cold } = outcome(value);
    for (const id of before.combatants.keys()) {
      const explained = calls
        .slice(earlierCalls)
        .filter(({ applied, target }) => applied && target === name(id))
        .reduce((sum, { amount }) => sum + amount, id === MOVER ? cold : 0);
      unexplainedHp += Math.abs(
        hitPoints(before, id) - hitPoints(after, id) - explained,
      );
    }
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

  function settle(operation: BattleRuntimeTransactionOperation, cold = 0) {
    if (pinned === undefined) return settleWith(operation, undefined);
    if (hosting === "resent")
      return settleWith(operation, deployment(pinned), cold);
    const other = otherImplementation[pinned];
    if (hosting === "replaced")
      return settleWith(operation, deployment(other), cold);
    // No Move holds a selection any more.
    if (transaction === null) return settleWith(operation, undefined, cold);
    // Without the pinned callee at hand the Runtime may refuse the step, or use a
    // callee that it kept. The state check sees whether another writer answered.
    const foreign = {
      implementationId: implementationId(other),
      dependencies: new Map([[implementationId(other), implement(other)]]),
    };
    for (const sent of [undefined, foreign]) {
      const before = save();
      const result = settleWith(operation, sent, cold);
      if (result.tag === "settled" || result.tag === "needsHoles")
        return result;
      // What the Runtime hands back is what the host goes on with.
      keepOpen(result, before);
    }
    return settleWith(operation, deployment(pinned), cold);
  }

  function settleWith(
    operation: BattleRuntimeTransactionOperation,
    moveDamageDeployment: Sent,
    cold = 0,
  ) {
    return watching(
      () =>
        settleBattleRuntimeTransaction({
          session,
          transaction,
          operation,
          ...(moveDamageDeployment === undefined
            ? {}
            : { moveDamageDeployment }),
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
      ({ tag, resolution }) => ({
        state: resolution.session.state,
        // A refused step rolls no damage of the Ray.
        cold: tag === "settled" || tag === "needsHoles" ? cold : 0,
      }),
    );
  }

  /**
   * After a refused step the host goes on with the battle and the open Move that the
   * Runtime hands back. Only a missing dependency hands back no Move, and the host
   * keeps its own. The save holds the battle, every answer so far and the selection,
   * so equal saves mean that nothing was lost.
   */
  function keepOpen(
    result: BattleRuntimeTransactionResult,
    before: ReturnType<typeof save>,
  ) {
    if (result.tag === "invalid" && result.transaction !== null)
      ({ transaction } = result);
    else if (
      result.tag !== "defect" ||
      result.issue.tag !== "selectedProcedureDependencyUnavailable"
    )
      throw Error(`Expected the question to stay open, got ${result.tag}.`);
    ({ session } = result.resolution);
    frontier = currentFrontier();
    expect(save()).toEqual(before);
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

  function ordinaryAnswer(fill: BattleFill): BattleRuntimeTransactionOperation {
    return {
      kind: "ordinarySubject",
      subject: ordinary().replaySubject,
      fills: [fill],
    };
  }

  function answer(fill: BattleFill, cold = 0) {
    adopt(settle(ordinaryAnswer(fill), cold));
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
    pinned = quiet ? "Quiet" : "Core";
  }

  function startMove() {
    const { subject } = findAct(session, {
      tag: "runtimeCommand",
      actorId: MOVER,
      command: "move",
    });
    const native = settleBattleRuntimeTransaction({
      session,
      transaction,
      operation: { kind: "ordinarySubject", subject, fills: [] },
    });
    if (native.tag !== "needsHoles")
      throw Error(`Expected the native movement question, got ${native.tag}.`);
    nativeMove = {
      session: native.resolution.session,
      transaction: native.transaction,
    };
    start(subject);
    hosting = scene.hosting;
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

  function uncoveredPath(areas: readonly [CombatantId, CombatantId]) {
    const { shape, listed } = scene;
    return path(shape === "twoAreas" ? areas : [EARLIER], {
      listed,
      dragging: shape === "dragged",
    });
  }

  /**
   * The refusal for coverage, told from any other by a comparison and not by its
   * wording: the Move that began without a selection accepts the very same answer at
   * the very same question. So neither the path, its distances nor its facts are at
   * fault. The walks after the refusal show that the selection itself still plays.
   */
  function refuseForCoverage(fill: BattleFill) {
    if (nativeMove === undefined) throw Error("Expected the native Move.");
    const operation = ordinaryAnswer(fill);
    const native = settleBattleRuntimeTransaction({ ...nativeMove, operation });
    if (native.tag !== "needsHoles" && native.tag !== "settled")
      throw Error("Expected the same answer to be lawful without a selection.");
    expectRefused(operation);
  }

  function expectRefused(operation: BattleRuntimeTransactionOperation) {
    if (pinned === undefined) throw Error("Expected a selected Move.");
    const before = save();
    const result = settleWith(operation, deployment(pinned));
    // Play that went on is adopted, for the state check to show.
    if (result.tag !== "invalid") {
      adopt(result);
      return;
    }
    keepOpen(result, before);
    refused = true;
  }

  /** The callee turns the damage down, so nobody deals it. */
  function refuseDamage({ first, second }: TwoDice) {
    calleeTurnsDown = true;
    try {
      expectRefused(ordinaryAnswer(damageDice(first, second)));
    } finally {
      calleeTurnsDown = false;
    }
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

  function open(
    saved: ReturnType<typeof save>,
    dependencies: MoveDamageDependencies,
  ) {
    restoring = true;
    try {
      return watching(
        () =>
          restoreBattleRuntimeContinuation(
            saved,
            undefined,
            rayDependencies,
            dependencies,
          ),
        (opened) => ({
          state: Result.isSuccess(opened)
            ? opened.success.session.state
            : session.state,
          cold: 0,
        }),
      );
    } finally {
      restoring = false;
    }
  }

  /** The saved pause, opened by the host that has the implementation. */
  function reopen(saved: ReturnType<typeof save>) {
    const before = { state: session.state, frontier: currentFrontier() };
    ({ session, transaction } = Result.getOrThrow(
      open(saved, moveDependencies),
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
    const result = open(saved, others);
    expect(saved).toEqual(untouched);
    reopen(saved);
    refused = Result.isFailure(result);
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

  const scenes = {
    initSelectedDragged: ["dragged", false, "resent"],
    initSelectedDraggedListed: ["dragged", true, "resent"],
    initSelectedCarried: ["carried", false, "resent"],
    initSelectedTwoAreas: ["twoAreas", false, "resent"],
    initSelectedTwoAreasListed: ["twoAreas", true, "resent"],
    initResent: ["covered", false, "resent"],
    initResentListed: ["covered", true, "resent"],
    initWithdrawn: ["covered", false, "withdrawn"],
    initWithdrawnListed: ["covered", true, "withdrawn"],
    initReplaced: ["covered", false, "replaced"],
    initReplacedListed: ["covered", true, "replaced"],
  } as const satisfies Record<string, readonly [Shape, boolean, Hosting]>;
  const initializer =
    (init: keyof typeof scenes) => (picks: { readonly quiet: boolean }) => {
      const [shape, listed, sceneHosting] = scenes[init];
      initialize({ shape, listed, hosting: sceneHosting }, picks);
    };

  return {
    initSelectedDragged: initializer("initSelectedDragged"),
    initSelectedDraggedListed: initializer("initSelectedDraggedListed"),
    initSelectedCarried: initializer("initSelectedCarried"),
    initSelectedTwoAreas: initializer("initSelectedTwoAreas"),
    initSelectedTwoAreasListed: initializer("initSelectedTwoAreasListed"),
    initResent: initializer("initResent"),
    initResentListed: initializer("initResentListed"),
    initWithdrawn: initializer("initWithdrawn"),
    initWithdrawnListed: initializer("initWithdrawnListed"),
    initReplaced: initializer("initReplaced"),
    initReplacedListed: initializer("initReplacedListed"),
    startMove,
    refuseShape: () => refuseForCoverage(uncoveredPath([EARLIER, LATER])),
    refuseReversedAreas: () =>
      refuseForCoverage(uncoveredPath([LATER, EARLIER])),
    walkCovered: () => answer(path([LATER], { listed: scene.listed })),
    walkOneArea: () => answer(path([EARLIER], { listed: scene.listed })),
    walkClear: () => answer(path([], { listed: scene.listed })),
    declineOpportunity: () => decline("opportunityAttack", OGRE),
    takeOpportunity,
    missMover: ({ natural }: { readonly natural: number }) =>
      rollD20(natural, 6),
    refuseDamage,
    rollSpikes: ({ first, second }: TwoDice) =>
      answer(damageDice(first, second)),
    ignoreDamage: () => decline("afterDamage", RAY),
    releaseRay,
    aimRay: () =>
      answer(spellTargetFill(hole("targetChoice"), "ray_of_frost", RAY, MOVER)),
    hitWithRay: ({ natural }: { readonly natural: number }) =>
      rollD20(natural, 5),
    rollCold: ({ cold }: { readonly cold: number }) =>
      answer(damageDice(cold), cold),
    endMover: () => endTurn(MOVER),
    rest() {},
    restorePath: restore,
    restoreOffer: restore,
    restoreOgreRoll: restore,
    restoreSpikes: restore,
    restoreResponse: restore,
    restoreRayTarget: restore,
    restoreRayAttack: restore,
    restoreRayDice: restore,
    restoreMissingPath: restoreMissing,
    restoreMissingOffer: restoreMissing,
    restoreMissingOgreRoll: restoreMissing,
    restoreMissingSpikes: restoreMissing,
    restoreMissingResponse: restoreMissing,
    restoreMissingRayTarget: restoreMissing,
    restoreMissingRayAttack: restoreMissing,
    restoreMissingRayDice: restoreMissing,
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
        calls: [...calls],
        nativeWrites,
        unexplainedHp,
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
    calls: quintList(view["calls"], "calls").map((item) => {
      const call = quintRecordField({ item }, "item");
      const by = string(call, "by");
      if (by !== "Core" && by !== "Quiet")
        throw Error(`Unknown implementation ${by}.`);
      return {
        by,
        source: string(call, "source"),
        target: string(call, "target"),
        amount: numberFromQuintInt(call["amount"], "amount"),
        applied: booleanField(call, "applied"),
      };
    }),
    nativeWrites: count("nativeWrites"),
    unexplainedHp: count("unexplainedHp"),
    ogreReaction: flag("ogreReaction"),
    rayReaction: flag("rayReaction"),
    rayHeld: flag("rayHeld"),
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

// Each scene has its own walk, so that a red one does not hide the others. 36 steps
// are one more than the longest walk; the model rests to pad a shorter one.
it.each([
  ["refuses a selected Move that drags a creature", "initSelectedDragged"],
  [
    "refuses a selected Move that drags a creature before the Ogre is asked",
    "initSelectedDraggedListed",
  ],
  ["refuses a selected Move that carries a creature", "initSelectedCarried"],
  ["refuses a selected Move through two areas", "initSelectedTwoAreas"],
  [
    "refuses a selected Move through two areas before the Ogre is asked",
    "initSelectedTwoAreasListed",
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
      maxSteps: 36,
      needsAllSteps: true,
      stateCheck: stateCheck(quintView, (expected, actual) => {
        expect(actual).toEqual(expected);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
