import { statBlockId, unitId } from "@dnd/shared/game-facts";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { movementFeet } from "@dnd/shared/types";
import { abilityModifier } from "@dnd/shared-algebras/armor-class-algebra";
import { Option, Result } from "effect";
import { expect, it } from "vitest";
import {
  battleActUnitPresentation,
  discoverBattleActs,
} from "./battle-act-composition.ts";
import type { BattleProcedureRoute } from "./battle-procedure-route.ts";
import { collectedArmorClass } from "./battle-reducer/armor-class-collector.ts";
import {
  snapshotBattle,
  currentInterruptCheckpoint,
} from "./battle-reducer/battle-snapshot.ts";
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
  damageRollFill,
  damageRollFillWithGroups,
  findAct,
  findHole,
  interruptDecisionFill,
  movementFill,
  readyDeclarationFillForTest,
  requireCharacterSpellProcedureRefForTest,
  resource,
  startBattleSessionRight,
  statBlockCatalog,
  statBlockCreatureInit,
  supportedBattleUnitRef,
  testCharacterD20Statistics,
  testMovementPath,
  unitFeatureDecisionFill,
  unitLibrary,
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
import { battleObjectId, combatantId, type CombatantId } from "./identity.ts";
import { resolveCoreReadiedSpell } from "./lab1349-paid-owner/candidate-ray.ts";
import { spikeGrowthUnitId } from "./unit-profile-admission-catalog.test-support.ts";
import { lightArmorClassState } from "./unit-profile-admission-feature-fixture.test-support.ts";
import {
  movementHazardTerrainAsAsked,
  spellAct,
  spellTargetFill,
  spikeGrowthAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const DRUID = combatantId("movement-order-druid");
const RAY = combatantId("movement-order-ray");
const FIGHTER = combatantId("movement-order-fighter");
const CHILD = combatantId("movement-order-ready-mover");
const OGRE = combatantId("movement-order-ogre");
const rayImplementation = "lab1349/movement-order-core-ray-mbt";

const actions = {
  initTactical: {},
  initPrePath: {},
  castSpike: {},
  endDruid: {},
  readyRay: {},
  endRay: {},
  readyChild: {},
  endChild: {},
  endOgre: {},
  startTactical: {},
  rollHealing: { die: mbtPickSchemas.int },
  useShift: {},
  chooseMoveFirst: {},
  startOrdinary: {},
  enterFirst: {},
  rollFirstSpike: { first: mbtPickSchemas.int, second: mbtPickSchemas.int },
  reportChild: {},
  releaseChild: {},
  enterChild: {},
  declineChildOpportunity: {},
  declineParentOpportunity: {},
  releaseRay: {},
  targetRay: {},
  restoreRay: {},
  rejectSeeking: {},
  correctRay: { natural: mbtPickSchemas.int },
  rollCold: { cold: mbtPickSchemas.int },
  startSecond: {},
  enterSecond: {},
  rollSecondSpike: { first: mbtPickSchemas.int, second: mbtPickSchemas.int },
  endFighter: {},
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
  if (id === FIGHTER) return "Fighter";
  if (id === CHILD) return "Ready mover";
  if (id === OGRE) return "Ogre";
  throw Error(`Unexpected combatant ${id}.`);
}

const hpRolls = { tactical: [3, 3, 4, 4], prePath: [6, 6] } as const;

function initialBattle(tactical: boolean) {
  const armor = lightArmorClassState();
  const rolls = tactical ? hpRolls.tactical : hpRolls.prePath;
  const maxHp = rolls.reduce((sum, roll) => sum + roll, 10);
  const ogre = Option.getOrThrow(
    statBlockCatalog.getStatBlock(statBlockId("stat_block_ogre")),
  );
  return startBattleSessionRight({
    battleId: battleId("movement-return-order-quint"),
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
        initiative: 18,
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
        combatantId: CHILD,
        initiative: 16,
        currentHp: 10,
        maxHp: 10,
        attack: null,
        classLevels: [{ className: "fighter", level: 1 }],
        d20Statistics: testCharacterD20Statistics({ con: 10 }),
      }),
      statBlockCreatureInit({
        combatantId: OGRE,
        initiative: 14,
        statBlock: ogre,
      }),
      characterSeed({
        combatantId: FIGHTER,
        initiative: 10,
        currentHp: maxHp,
        maxHp,
        attack: null,
        classLevels: [{ className: "fighter", level: tactical ? 5 : 3 }],
        d20Statistics: testCharacterD20Statistics({ con: 10, dex: 14 }),
        armorClass: {
          ...armor,
          abilityModifiers: {
            ...armor.abilityModifiers,
            dex: abilityModifier(2),
          },
        },
        selectedLoadout: {
          armor: {
            itemId: battleObjectId("armor:movement-order-leather"),
            unitId: unitId("armor_leather"),
          },
        },
        resources: [resource()],
        characterUnitRefs: tactical
          ? [
              supportedBattleUnitRef(
                unitLibrary.requireUnit("fighter_tactical_shift"),
              ),
            ]
          : [],
      }),
    ],
  });
}

function createDriver() {
  let session: BattleRuntimeSession;
  let tactical: boolean;
  let transaction: BattlePendingTransaction | null = null;
  let frontier: Frontier | null = null;
  let movements: readonly BattleMovementOutcome[] = [];
  let originalMove: BattleSubject | undefined;
  let parentOpportunity: Interrupt | undefined;
  let originalOffer: Interrupt | undefined;
  let raySubject: RayRelease | undefined;
  let selectedRay = false;
  let rayCalls = 0;
  let hpAfterCoreRay: number | undefined;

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

  function initialize(tacticalShift: boolean) {
    tactical = tacticalShift;
    session = initialBattle(tactical);
    const fighter = creature(FIGHTER);
    const startHp = tactical ? 24 : 22;
    expect(fighter).toMatchObject({ hp: startHp, maxHp: startHp, tempHp: 0 });
    expect(fighter.origin).toMatchObject({
      kind: "character",
      classLevels: [{ className: "fighter", level: tactical ? 5 : 3 }],
    });
    expect(collectedArmorClass(session.state, fighter)).toBe(13);
    expect(secondWindUses()).toBe(tactical ? 3 : 2);
  }

  function secondWindUses() {
    const { origin } = creature(FIGHTER);
    const pool = session.context.characters
      .get(FIGHTER)
      ?.resourceOwnership.find(({ unit }) => unit.id === "fighter_second_wind");
    if (origin.kind !== "character" || pool === undefined)
      throw Error("Expected the Fighter's canonical Second Wind pool.");
    const remaining = origin.resources.find(
      ({ resourcePoolRef }) => resourcePoolRef === pool.resourcePoolRef,
    )?.usesRemaining;
    if (remaining === undefined)
      throw Error("Expected the Fighter's finite Second Wind ledger.");
    return remaining;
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
    const result = resolveCoreReadiedSpell(
      { ...input, subject },
      interruptRouteOptions,
    );
    if (
      result.tag === "resolved" &&
      input.fills.some((fill) => fill.kind === "rolledDice")
    ) {
      hpAfterCoreRay = result.state.combatants.get(FIGHTER)?.hp;
    }
    return result;
  };
  const dependencies = new Map([[rayImplementation, resolveRay]]);

  function submit(operation: BattleRuntimeTransactionOperation) {
    return settleBattleRuntimeTransaction({
      session,
      transaction,
      operation,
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
      actorId: FIGHTER,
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

  function enterSpikeArea(provokes: boolean) {
    const movement = hole("movement");
    expect(movement.actorId).toBe(FIGHTER);
    answer(
      movementFill(movement, {
        path: testMovementPath({
          distanceFeet: 5,
          difficultTerrain: "areaDifficultTerrain",
        }),
        provokedOpportunityAttacks: provokes
          ? [{ reactorId: OGRE, distanceFeet: movementFeet(5) }]
          : [],
        areaDifficultTerrain: movementHazardTerrainAsAsked(movement, {
          areaId: spikeArea().areaId,
          damageDistanceFeet: 5,
        }),
      }),
    );
  }

  function answerSpike({ first, second }: SpikeAnswer) {
    answer(damageRollFillWithGroups(hole("rolledDice"), [[first, second]]));
  }

  function parentOffer() {
    const choice = interrupt("afterDamage");
    expect(choice.choices).toHaveLength(1);
    const checkpoint = currentInterruptCheckpoint(session.state);
    expect(originalMove).toBeDefined();
    expect(checkpoint).toMatchObject({
      trigger: "afterDamage",
      continuation: { subject: originalMove },
      damageResult: {
        sourceId: DRUID,
        targetId: FIGHTER,
        amount: 4,
        hpLoss: 4,
      },
    });
    if (checkpoint?.trigger !== "afterDamage")
      throw Error("Expected the damage checkpoint for the original Move.");
    expect(checkpoint.damageResult).not.toHaveProperty("hit");
    return choice;
  }

  function opportunityFor(target: CombatantId) {
    const offered = interrupt("opportunityAttack");
    expect(offered.choices.length).toBeGreaterThan(0);
    for (const choice of offered.choices) {
      expect(interruptChoiceResponderId(choice)).toBe(OGRE);
      expect(choice).toMatchObject({
        kind: "nestedProcedure",
        subject: { command: "opportunityAttack" },
      });
    }
    expect(currentInterruptCheckpoint(session.state)).toMatchObject({
      trigger: "opportunityAttack",
      moverId: target,
    });
    return offered;
  }

  function declineOgre(target: CombatantId) {
    const offered = opportunityFor(target);
    accept(
      submit({
        kind: "interruptDecision",
        fill: interruptDecisionFill(offered.decisionHole, {
          kind: "decline",
          responderId: OGRE,
        }),
      }),
    );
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
    if (asked.kind === "unitFeatureDecision") {
      expect(replaySubject).toEqual(originalMove);
      return { question: "featureDecision", owner: "Second Wind" };
    }
    if (asked.kind === "rolledDice") {
      if ("areaMovementDistanceDamage" in asked) {
        const owner =
          replaySubject.tag === "unitFeature" ? "Second Wind" : "Move";
        expect(replaySubject.actorId).toBe(FIGHTER);
        if (owner === "Second Wind")
          expect(replaySubject).toEqual(originalMove);
        expect(asked).toMatchObject({
          critical: false,
          areaMovementDistanceDamage: {
            sourceCombatantId: DRUID,
            targetId: FIGHTER,
            areaId: spikeArea().areaId,
            distanceFeet: 5,
            damage: { expr: { dice: 2, dieSize: 4 }, damageType: "piercing" },
          },
        });
        return { question: "spikeDice", owner };
      }
      if (replaySubject.tag === "unitFeature") {
        expect(replaySubject).toEqual(originalMove);
        expect(asked.label).toBe("Self-healing (1d10)");
        return { question: "healingDice", owner: "Second Wind" };
      }
      expect(replaySubject).toEqual(raySubject);
      expect(asked.label).toBe("Spell damage (1d8-cold)");
      return { question: "coldDice", owner: "Ready Ray" };
    }
    if (asked.kind === "movement") {
      if (asked.actorId === CHILD) {
        expect(replaySubject).toMatchObject({
          tag: "runtimeCommand",
          command: "releaseReadiedMovement",
          readiedMovementActorId: CHILD,
        });
        return { question: asked.kind, owner: "Ready movement" };
      }
      expect(asked.actorId).toBe(FIGHTER);
      if (replaySubject.tag === "unitFeature") {
        expect(replaySubject).toEqual(originalMove);
        return { question: asked.kind, owner: "Second Wind" };
      }
      expect(replaySubject).toMatchObject({
        tag: "runtimeCommand",
        command: "move",
        actorId: FIGHTER,
      });
      return { question: asked.kind, owner: "Move" };
    }
    expect(replaySubject).toEqual(raySubject);
    return { question: asked.kind, owner: "Ready Ray" };
  }

  return {
    initTactical: () => initialize(true),
    initPrePath: () => initialize(false),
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
    readyChild() {
      const ready = findAct(session, {
        tag: "action",
        actorId: CHILD,
        action: "ready",
      });
      const declaration = findHole(ready.initialHoles, "readyDeclaration");
      const response = declaration.responseChoices.find(
        ({ kind }) => kind === "movement",
      );
      if (response === undefined) throw Error("Ready did not offer Movement.");
      start(ready.subject, [
        readyDeclarationFillForTest(
          declaration,
          tactical
            ? "The Fighter visibly recoils from the first thorn injury."
            : "The Fighter raises a hand just before stepping out of the Ogre's reach.",
          response,
        ),
      ]);
      expect(session.state.currentTurnResources.actionTakenThisTurn).toBe(true);
    },
    endChild: () => end(CHILD),
    endOgre: () => end(OGRE),
    startTactical() {
      const offered = discoverBattleActs(session).find(
        (act) =>
          act.subject.tag === "unitFeature" &&
          battleActUnitPresentation(act)?.unitId === "fighter_second_wind",
      );
      if (offered?.subject.tag !== "unitFeature")
        throw Error("Expected the Fighter's offered Second Wind.");
      originalMove = offered.subject;
      start(originalMove);
    },
    rollHealing({ die }: { readonly die: number }) {
      answer(damageRollFill(hole("rolledDice"), die));
    },
    useShift() {
      answer(unitFeatureDecisionFill(hole("unitFeatureDecision"), "use"));
    },
    chooseMoveFirst() {
      answer(unitFeatureDecisionFill(hole("unitFeatureDecision"), "moveFirst"));
      expect(hole("movement").movementBudgetFeet).toBe(15);
    },
    startOrdinary() {
      originalMove = startMove();
      expect(hole("movement").movementBudgetFeet).toBe(30);
    },
    enterFirst() {
      // In the pre-path scene the Fighter leaves the Ogre's reach toward the
      // centre of Spike Growth. The Ogre stands at the edge of the area.
      enterSpikeArea(!tactical);
      if (!tactical) parentOpportunity = opportunityFor(FIGHTER);
    },
    rollFirstSpike(dice: SpikeAnswer) {
      answerSpike(dice);
      originalOffer = parentOffer();
    },
    reportChild() {
      const report = findAct(session, {
        tag: "runtimeCommand",
        actorId: FIGHTER,
        command: "reportReadyTrigger",
        readiedActorId: CHILD,
      });
      expect(report.initialHoles).toHaveLength(0);
      accept(
        submit({ kind: "ordinarySubject", subject: report.subject, fills: [] }),
      );
    },
    releaseChild() {
      const offered = interrupt("reportedReadyTrigger");
      const [choice] = offered.choices;
      if (
        choice?.kind !== "nestedProcedure" ||
        choice.subject.command !== "releaseReadiedMovement" ||
        choice.subject.readiedMovementActorId !== CHILD
      )
        throw Error("No offered Ready movement for B.");
      accept(
        submit({
          kind: "interruptDecision",
          fill: interruptDecisionFill(offered.decisionHole, {
            kind: "resolve",
            responderId: CHILD,
            choice: { kind: "releaseReadiedMovement", fills: [] },
          }),
        }),
      );
    },
    enterChild() {
      // Clear ground. The table sees B leave the Ogre's five-foot reach.
      answer(
        movementFill(hole("movement"), {
          distanceFeet: 5,
          provokedOpportunityAttacks: [
            { reactorId: OGRE, distanceFeet: movementFeet(5) },
          ],
        }),
      );
      opportunityFor(CHILD);
    },
    declineChildOpportunity() {
      declineOgre(CHILD);
      const returned = tactical ? parentOffer() : opportunityFor(FIGHTER);
      const original = tactical ? originalOffer : parentOpportunity;
      expect(original).toBeDefined();
      expect(returned.choices).toEqual(original?.choices);
      expect(returned.decisionHole.holeId).toEqual(
        original?.decisionHole.holeId,
      );
      expect(creature(CHILD).movementSpentFeet).toBe(0);
      expect(session.state.readiedResponses.has(CHILD)).toBe(false);
    },
    declineParentOpportunity() {
      declineOgre(FIGHTER);
      expect(ordinary().replaySubject).toEqual(originalMove);
    },
    releaseRay() {
      const offered = parentOffer();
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
      answer(
        spellTargetFill(hole("targetChoice"), "ray_of_frost", RAY, FIGHTER),
      );
    },
    restoreRay() {
      const before = ordinary();
      const retained = Result.getOrThrow(
        retainBattleRuntimeContinuation(session, transaction),
      );
      ({ session, transaction } = Result.getOrThrow(
        restoreBattleRuntimeContinuation(
          structuredClone(retained),
          undefined,
          dependencies,
        ),
      ));
      frontier = currentFrontier();
      expect(frontier).toEqual(before);
    },
    rejectSeeking() {
      const before = ordinary();
      const refused = submit(
        answerOperation(
          attackRollFill(hole("attackRoll"), {
            naturalD20: 10,
            total: 15,
            d20TestRerolls: [
              { kind: "decline", effectKind: "missed_spell_attack_reroll" },
            ],
          }),
        ),
      );
      if (refused.tag !== "invalid" || refused.transaction === null)
        throw Error("Expected refusal with the live Ray transaction.");
      expect(refused.resolution.message).toContain(
        "Seeking Spell rerolls are not available",
      );
      session = refused.resolution.session;
      transaction = refused.transaction;
      frontier = refused.resolution.envelope.frontier;
      expect(frontier).toEqual(before);
      expect(currentFrontier()).toEqual(frontier);
    },
    correctRay({ natural }: { readonly natural: number }) {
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
      expect(hpAfterCoreRay).toBe(tactical ? 17 : 15);
      expect(transaction).toBeNull();
      expect(session.state.readiedSpells.has(RAY)).toBe(false);
    },
    startSecond() {
      startMove();
      expect(hole("movement").movementBudgetFeet).toBe(tactical ? 20 : 10);
    },
    enterSecond() {
      enterSpikeArea(false);
    },
    rollSecondSpike(dice: SpikeAnswer) {
      answerSpike(dice);
      expect(transaction).toBeNull();
    },
    endFighter: () => end(FIGHTER),
    getState() {
      const ray = creature(RAY);
      const target = creature(FIGHTER);
      const readyMover = session.state.combatants.get(CHILD);
      return {
        actor: name(currentActorId(session.state)),
        ...questionView(),
        hp: Number(target.hp),
        speed: Number(effectiveWalkSpeed(session.state, target)),
        spent: Number(target.movementSpentFeet),
        movements: movements.map(
          ({ moverId, movementCostFeet, spendsTurnMovement }) => ({
            mover: name(moverId),
            cost: Number(movementCostFeet),
            spendsTurnMovement,
          }),
        ),
        druidConcentrating: creature(DRUID).concentration !== null,
        druidSlots: slotUse(DRUID),
        rayReady: session.state.readiedSpells.has(RAY) && ray.reactionAvailable,
        rayReaction: ray.reactionAvailable,
        rayConcentrating: ray.concentration !== null,
        raySlots: slotUse(RAY),
        childReady:
          session.state.readiedResponses.has(CHILD) &&
          readyMover?.reactionAvailable === true,
        childReaction: readyMover?.reactionAvailable ?? false,
        ogreReaction: creature(OGRE).reactionAvailable,
        secondWindUses: secondWindUses(),
        bonusActionAvailable: snapshotBattle(session.state).turn
          .bonusActionQuotaAvailable,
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
    speed: count("speed"),
    spent: count("spent"),
    movements: quintList(view.movements, "movements").map((item) => {
      const move = quintRecordField({ item }, "item");
      return {
        mover: string(move.mover, "mover"),
        cost: numberFromQuintInt(move.cost, "cost"),
        spendsTurnMovement: booleanField(move, "spendsTurnMovement"),
      };
    }),
    druidConcentrating: booleanField(view, "druidConcentrating"),
    druidSlots: count("druidSlots"),
    rayReady: booleanField(view, "rayReady"),
    rayReaction: booleanField(view, "rayReaction"),
    rayConcentrating: booleanField(view, "rayConcentrating"),
    raySlots: count("raySlots"),
    childReady: booleanField(view, "childReady"),
    childReaction: booleanField(view, "childReaction"),
    ogreReaction: booleanField(view, "ogreReaction"),
    secondWindUses: count("secondWindUses"),
    bonusActionAvailable: booleanField(view, "bonusActionAvailable"),
  };
}

it.each([
  ["initTactical", 27],
  ["initPrePath", 25],
] as const)(
  "matches Quint for movement order around a restored Ready Ray (%s)",
  async (init, maxSteps) => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-movement-return-order.mbt.qnt",
      ),
      init,
      step: "step",
      driver: defineDriver(actions, createDriver),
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
