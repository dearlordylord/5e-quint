import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import {
  characterLevel,
  proficiencyBonusForCharacterLevel,
} from "@dnd/shared/types";
import { classSpellListForSpellcastingClassRecord } from "@dnd/surface/surface/unit-catalog";
import { Result } from "effect";
import { expect, it, vi } from "vitest";
import {
  battleActUnitPresentation,
  discoverBattleActs,
} from "./battle-act-composition.ts";
import type { BattleProcedureRoute } from "./battle-procedure-route.ts";
import { currentInterruptCheckpoint } from "./battle-reducer/battle-snapshot.ts";
import { effectiveWalkSpeed } from "./battle-reducer/movement-speed.ts";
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
  settleBattleRuntimeTransactionWithProcedure,
  type BattlePendingTransaction,
  type BattleRuntimeTransactionOperation,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import {
  attackRollFill,
  battleId,
  cantripSpellInvocationRef,
  characterSeed,
  characterSpellInvocationRefForProcedureRefForTest,
  damageRollFill,
  damageRollFillWithGroups,
  findAct,
  findHole,
  interruptDecisionFill,
  movementFill,
  resource,
  startBattleSessionRight,
  supportedBattleUnitRef,
  testCharacterD20Statistics,
  testMovementPath,
  unitFeatureDecisionFill,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  interruptChoiceResponderId,
  type BattleDamageResult,
  type BattleFill,
  type BattleHole,
  type BattleState,
} from "./battle-state-execution.ts";
import { sameBattleSubject, type BattleSubject } from "./battle-subjects.ts";
import { damageSourceFactsAsAsked } from "./damage-source-facts.test-support.ts";
import { combatantId, type CombatantId } from "./identity.ts";
import { snapshotBattle } from "./index.ts";
import * as attackExecution from "./lab1349-paid-owner/candidate-attack-execution.ts";
import { resolveCoreReadiedSpell } from "./lab1349-paid-owner/candidate-ray.ts";
import { shieldRay } from "./lab1349-paid-owner/rule-ray.ts";
import {
  shieldUnitId,
  spikeGrowthUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  movementHazardTerrainAsAsked,
  spellAct,
  spellTargetFill,
  spikeGrowthAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

type TacticalShiftView = {
  readonly actor: string;
  readonly frontier: string;
  readonly pendingOwner: string;
  readonly hp: number;
  readonly maxHp: number;
  readonly tempHp: number;
  readonly speed: number;
  readonly regularMovementSpent: number;
  readonly normalMoveBudget: number;
  readonly movementCount: number;
  readonly movementCost: number;
  readonly bonusAvailable: boolean;
  readonly secondWindUses: number;
  readonly wizardReaction: boolean;
  readonly wizardReady: boolean;
  readonly wizardConcentrating: boolean;
  readonly druidConcentrating: boolean;
  readonly druidSlotsSpent: number;
  readonly wizardSlotsSpent: number;
  readonly receipt: {
    readonly source: string;
    readonly target: string;
    readonly amount: number;
    readonly hpLoss: number;
    readonly hit: boolean;
  };
};

const actions = {
  initOrdinaryHit: {},
  initBufferedHit: {},
  initNaturalMiss: {},
  doCastSpikeGrowth: {},
  doDruidEndTurn: {},
  doReadyRay: {},
  doWizardEndTurn: {},
  doOfferSecondWind: {},
  doRollHealing: { healingDie: mbtPickSchemas.int },
  doUseSecondWind: {},
  doChooseMoveFirst: {},
  doMoveThroughSpikes: {},
  doRollSpikeDamage: {
    firstSpikeDie: mbtPickSchemas.int,
    secondSpikeDie: mbtPickSchemas.int,
  },
  doReleaseRay: {},
  doTargetRay: {},
  doRestoreRay: {},
  doRejectRay: {},
  doCorrectRayAttack: { natural: mbtPickSchemas.int },
  doRollRayDamage: { cold: mbtPickSchemas.int },
  doFighterEndTurn: {},
} as const;

const D = combatantId("shift-quint-druid");
const W = combatantId("shift-quint-wizard");
const V = combatantId("shift-quint-second-wizard");
const F = combatantId("shift-quint-fighter");
const coreImplementationId = "lab1349/tactical-shift-core-ray-mbt";

function role(id: CombatantId | undefined) {
  if (id === D) return "Druid";
  if (id === W) return "Wizard";
  if (id === V) return "Wizard B";
  if (id === F) return "Fighter";
  throw new Error(`Unknown battle participant ${id}.`);
}

function damageReceipt(damage: BattleDamageResult | undefined) {
  return damage === undefined
    ? { source: "", target: "", amount: 0, hpLoss: 0, hit: false }
    : {
        source: role(damage.sourceId),
        target: role(damage.targetId),
        amount: damage.amount,
        hpLoss: damage.hpLoss,
        hit: damage.hit !== undefined,
      };
}

function shieldFromMagicInitiate() {
  const wizard = unitLibrary.requireUnit("class_wizard");
  const feat = unitLibrary.requireUnit("feat_magic_initiate_wizard");
  if (
    wizard.kind !== "class" ||
    wizard.className !== "wizard" ||
    wizard.spellcasting?.kind !== "wizard_spellcasting_creation" ||
    feat.kind !== "feat"
  )
    throw new Error("Expected canonical Wizard and Magic Initiate.");

  const shield = spellRecord(shieldUnitId);
  const cantrips = [
    spellRecord("ray_of_frost"),
    spellRecord("acid_splash"),
  ] as const;
  return {
    access: {
      source: {
        tag: "feat",
        sourceUnit: feat,
        spellList: {
          className: "wizard",
          ...classSpellListForSpellcastingClassRecord(wizard),
        },
      },
      spellcastingAbilityModifier: 3,
      cantrips,
      levelOneSpell: shield,
    },
    references: [feat, shield, ...cantrips].map((unit) => ({
      unit,
      supportProfiles: [],
    })),
    resource: {
      unit: feat,
      spellAccessFreeCast: { spellId: shield.id, count: 1 },
      usesRemaining: 1,
    },
  } as const;
}

function initialBattle(
  maxHp: number,
  tempHp: number,
  withDamageReaction = false,
  twoWizards = false,
  withShield = false,
) {
  const shield = withShield ? shieldFromMagicInitiate() : undefined;
  const wizard = (id: CombatantId, initiative: number) =>
    characterSeed({
      combatantId: id,
      initiative,
      attack: null,
      classLevels: [{ className: "wizard", level: 1 }],
      d20Statistics: testCharacterD20Statistics({ int: 16 }),
      spellcasting: wizardSpellcasting({
        cantrips: [spellRecord("ray_of_frost")],
        preparedSpells: [],
        spellSlots: [{ spellLevel: 1, count: 2 }],
      }),
    });
  return startBattleSessionRight({
    battleId: battleId("tactical-shift-spike-ray-quint"),
    combatants: [
      characterSeed({
        combatantId: D,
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
      wizard(W, 15),
      ...(twoWizards ? [wizard(V, 12)] : []),
      characterSeed({
        combatantId: F,
        initiative: 10,
        attack: null,
        classLevels: [
          { className: "fighter", level: 5 },
          ...(withDamageReaction
            ? [{ className: "warlock" as const, level: 1 }]
            : []),
        ],
        ...(withDamageReaction
          ? {
              d20Statistics: testCharacterD20Statistics({ str: 16, cha: 16 }),
              spellcasting: {
                ...wizardSpellcasting({
                  className: "warlock",
                  cantrips: [],
                  preparedSpells: [spellRecord("hellish_rebuke")],
                  spellSlots: [
                    { slotPool: "pactMagic", spellLevel: 1, count: 1 },
                  ],
                }),
                proficiencyBonus: proficiencyBonusForCharacterLevel(
                  characterLevel(6),
                ),
                spellAccesses: shield === undefined ? [] : [shield.access],
              },
            }
          : { d20Statistics: testCharacterD20Statistics({ dex: 16 }) }),
        currentHp: 22,
        maxHp,
        tempHp,
        resources: [
          resource(),
          ...(shield === undefined ? [] : [shield.resource]),
        ],
        characterUnitRefs: [
          ...(shield?.references ?? []),
          supportedBattleUnitRef(
            unitLibrary.requireUnit("fighter_tactical_shift"),
          ),
        ],
      }),
    ],
  });
}

function creature(session: BattleRuntimeSession, id: CombatantId) {
  const creature = session.state.combatants.get(id);
  if (creature?.origin.kind !== "character")
    throw new Error(`Expected ${role(id)}.`);
  return { ...creature, origin: creature.origin };
}

const rayResolver =
  (resolve: typeof resolveCoreReadiedSpell): BattleProcedureRoute["resolve"] =>
  ({ input, interruptRouteOptions }) => {
    const { subject } = input;
    if (
      subject.tag !== "runtimeCommand" ||
      subject.command !== "releaseReadiedSpell"
    ) {
      throw new Error("Expected the admitted Ready Ray release.");
    }
    return resolve({ ...input, subject }, interruptRouteOptions);
  };
const resolveRay = rayResolver(resolveCoreReadiedSpell);

function tacticalShiftFixture(
  withDamageReaction = false,
  twoWizards = false,
  resolveSelectedRay = resolveRay,
  withShield = false,
  implementationId = coreImplementationId,
) {
  return () => {
    let session: BattleRuntimeSession;
    let transaction: BattlePendingTransaction | null = null;
    let publishedFrontier:
      | Extract<
          BattleRuntimeTransactionResult,
          { tag: "needsHoles" }
        >["resolution"]["envelope"]["frontier"]
      | null = null;
    let movementCount = 0;
    let movementCost = 0;
    let secondWind: Extract<BattleSubject, { tag: "unitFeature" }> | null =
      null;
    let ray: Extract<
      BattleSubject,
      { tag: "runtimeCommand"; command: "releaseReadiedSpell" }
    > | null = null;
    let rayResolverCalls = 0;
    let rayDamage: BattleFill | undefined;
    let rayAttack: BattleFill | undefined;
    let firstResponse:
      | {
          session: BattleRuntimeSession;
          transaction: BattlePendingTransaction;
          decline: BattleRuntimeTransactionOperation;
        }
      | undefined;
    const selectedRay: BattleProcedureRoute["resolve"] = (args) => {
      rayResolverCalls++;
      return resolveSelectedRay(args);
    };

    function frontier() {
      if (transaction === null) return null;
      const pending = battlePendingTransactionEnvelopeForSession(
        transaction,
        session,
      );
      if (pending.tag !== "valid")
        throw new Error(`Expected a current frontier, got ${pending.tag}.`);
      return pending.envelope.frontier;
    }

    function ordinary() {
      const next = frontier();
      if (next?.kind !== "holes")
        throw new Error(`Expected ordinary questions, got ${next?.kind}.`);
      return next;
    }

    function hole<const Kind extends BattleHole["kind"]>(kind: Kind) {
      return findHole(ordinary().holes, kind);
    }

    function accept(result: BattleRuntimeTransactionResult) {
      if (result.tag !== "settled" && result.tag !== "needsHoles") {
        const message =
          result.resolution.tag === "invalid" ? result.resolution.message : "";
        throw new Error(
          `Expected an accepted operation, got ${result.tag}: ${message}`,
        );
      }
      session = result.resolution.session;
      transaction = result.tag === "settled" ? null : result.transaction;
      if (twoWizards || withShield) {
        publishedFrontier =
          result.tag === "needsHoles"
            ? result.resolution.envelope.frontier
            : null;
        expect(frontier()).toEqual(publishedFrontier);
      }
      if (result.resolution.tag === "resolved") {
        for (const move of result.resolution.movements ?? []) {
          expect(move).toMatchObject({ moverId: F, spendsTurnMovement: false });
          movementCount++;
          movementCost += move.movementCostFeet;
        }
      }
    }

    function submit(operation: BattleRuntimeTransactionOperation) {
      accept(
        settleBattleRuntimeTransaction({ session, transaction, operation }),
      );
    }

    function start(subject: BattleSubject, fills: readonly BattleFill[] = []) {
      expect(transaction).toBeNull();
      submit({ kind: "ordinarySubject", subject, fills });
    }

    function answer(fill: BattleFill) {
      submit({
        kind: "ordinarySubject",
        subject: ordinary().replaySubject,
        fills: [fill],
      });
    }

    function endTurn(actorId: CombatantId) {
      start(
        findAct(session, { tag: "runtimeCommand", command: "endTurn", actorId })
          .subject,
      );
    }

    function spikeArea() {
      const area = creature(session, D).activeEffects.find(
        ({ kind }) => kind === "areaMovementDistanceDamage",
      );
      if (area?.kind !== "areaMovementDistanceDamage")
        throw new Error("Expected the Druid's Spike Growth area.");
      return area;
    }

    function parentSpikeCheckpoint() {
      const owner = secondWind;
      if (owner === null) return undefined;
      for (const frame of session.state.interruptStack) {
        const checkpoint =
          frame.kind === "interruptCheckpoint" ? frame.frame : undefined;
        const continuation = checkpoint?.continuation;
        if (
          checkpoint?.trigger === "afterDamage" &&
          continuation?.kind === "afterDamageSequence" &&
          sameBattleSubject(continuation.subject, owner)
        ) {
          return { checkpoint, subject: continuation.subject };
        }
      }
      return undefined;
    }

    function assertPendingParent() {
      const parent = parentSpikeCheckpoint();
      if (parent === undefined)
        throw new Error(
          "Expected the original Second Wind to be waiting after Spike Growth.",
        );
      return parent.checkpoint;
    }

    function rebukeDecision() {
      const next = frontier();
      if (
        next?.kind !== "interruptDecision" ||
        next.trigger !== "afterDamage"
      ) {
        throw new Error("Expected the Fighter's response to Ray damage.");
      }
      return next;
    }

    function shieldDecision() {
      const next = frontier();
      if (next?.kind !== "interruptDecision" || next.trigger !== "attackHit")
        throw new Error("Expected the Fighter's Shield decision.");
      return next;
    }

    function* offeredReactions(decision: ReturnType<typeof shieldDecision>) {
      for (const choice of decision.choices) {
        if (
          choice.kind !== "nestedProcedure" ||
          choice.subject.command !== "castTriggeredReactionSpell" ||
          choice.subject.reactorId !== F
        )
          continue;
        const invocation = characterSpellInvocationRefForProcedureRefForTest(
          session,
          F,
          choice.subject.procedureRef,
        );
        yield { procedureRef: choice.subject.procedureRef, invocation };
      }
    }

    const fixture = {
      initOrdinaryHit: () => {
        session = initialBattle(
          40,
          0,
          withDamageReaction,
          twoWizards,
          withShield,
        );
      },
      initBufferedHit: () => {
        session = initialBattle(25, 2);
      },
      initNaturalMiss: () => {
        session = initialBattle(40, 0);
      },
      doCastSpikeGrowth() {
        const cast = spellAct({
          session,
          spellId: spikeGrowthUnitId,
          slotLevel: 2,
        });
        start(cast.subject, [
          spikeGrowthAreaFill(findHole(cast.initialHoles, "spellAreaChoice")),
        ]);
        expect(spikeArea().sourceProcedureRef).toBe(cast.subject.procedureRef);
      },
      doDruidEndTurn: () => endTurn(D),
      readyRay(caster: CombatantId) {
        start(
          findAct(session, {
            tag: "actionSpell",
            actorId: caster,
            invocation: cantripSpellInvocationRef(
              "ray_of_frost",
              "spellAttackDamage",
            ),
            // The table sees the step into the spikes and the injury that follows.
            mode: { tag: "ready", trigger: "afterDamage" },
          }).subject,
        );
      },
      endTurn,
      doWizardEndTurn: () => endTurn(W),
      doOfferSecondWind() {
        const offered = discoverBattleActs(session).find(
          (act) =>
            act.subject.tag === "unitFeature" &&
            battleActUnitPresentation(act)?.unitId === "fighter_second_wind",
        );
        if (offered?.subject.tag !== "unitFeature")
          throw new Error("Expected offered Second Wind.");
        secondWind = offered.subject;
        start(secondWind);
      },
      doRollHealing({ healingDie }: { readonly healingDie: number }) {
        const roll = hole("rolledDice");
        expect(roll.label).toBe("Self-healing (1d10)");
        answer(damageRollFill(roll, healingDie));
      },
      doUseSecondWind() {
        answer(unitFeatureDecisionFill(hole("unitFeatureDecision"), "use"));
      },
      doChooseMoveFirst() {
        answer(
          unitFeatureDecisionFill(hole("unitFeatureDecision"), "moveFirst"),
        );
      },
      doMoveThroughSpikes() {
        const movement = hole("movement");
        expect(movement.movementBudgetFeet).toBe(15);
        // Table observation: this whole five-foot step is inside these thorns.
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
      },
      doRollSpikeDamage({
        firstSpikeDie,
        secondSpikeDie,
      }: {
        readonly firstSpikeDie: number;
        readonly secondSpikeDie: number;
      }) {
        const roll = hole("rolledDice");
        expect(roll).toMatchObject({
          critical: false,
          areaMovementDistanceDamage: {
            sourceCombatantId: D,
            targetId: F,
            areaId: spikeArea().areaId,
            distanceFeet: 5,
            damage: { expr: { dice: 2, dieSize: 4 }, damageType: "piercing" },
          },
        });
        answer(
          damageRollFillWithGroups(roll, [[firstSpikeDie, secondSpikeDie]]),
        );
      },
      doReleaseRay() {
        assertPendingParent();
        const next = frontier();
        if (next?.kind !== "interruptDecision")
          throw new Error("Expected Ready after the Spike damage.");
        const [choice, ...otherChoices] = next.choices;
        expect(otherChoices).toEqual([]);
        if (
          choice?.kind !== "nestedProcedure" ||
          choice.subject.command !== "releaseReadiedSpell"
        ) {
          throw new Error("Expected an offered Ready Ray release.");
        }
        expect(interruptChoiceResponderId(choice)).toBe(W);
        ray = choice.subject;
        accept(
          settleBattleRuntimeTransactionWithProcedure({
            session,
            transaction,
            operation: {
              kind: "interruptDecision",
              fill: interruptDecisionFill(next.decisionHole, {
                kind: "resolve",
                responderId: W,
                choice: {
                  kind: "releaseReadiedSpell",
                  procedureRef: ray.procedureRef,
                  fills: [],
                },
              }),
            },
            procedure: { subject: ray, implementationId, resolve: selectedRay },
          }),
        );
      },
      targetRay(caster: CombatantId) {
        if (caster === W) {
          expect(ordinary().replaySubject).toEqual(ray);
        } else {
          expect(ordinary().replaySubject).toMatchObject({
            tag: "runtimeCommand",
            command: "releaseReadiedSpell",
            readiedSpellCasterId: caster,
          });
        }
        const targetHole = hole("targetChoice");
        const target = spellTargetFill(targetHole, "ray_of_frost", caster, F);
        answer(
          withDamageReaction
            ? {
                ...target,
                spatialFacts: [
                  ...(target.spatialFacts ?? []),
                  ...damageSourceFactsAsAsked(targetHole, {
                    nearSourceId: caster,
                    reactorIds: [F],
                    reactorSeesSource: true,
                  }),
                ],
              }
            : target,
        );
      },
      declineOuterSecondRay() {
        assertPendingParent();
        const decision = rebukeDecision();
        expect(decision.choices.map(interruptChoiceResponderId)).toContain(V);
        submit({
          kind: "interruptDecision",
          fill: interruptDecisionFill(decision.decisionHole, {
            kind: "decline",
            responderId: V,
          }),
        });
      },
      selectSecondRay() {
        const next = rebukeDecision();
        const checkpoint = currentInterruptCheckpoint(session.state);
        expect(
          checkpoint?.trigger === "afterDamage" && checkpoint.damageResult,
        ).toMatchObject({ sourceId: W, targetId: F, amount: 4 });
        if (transaction === null)
          throw new Error("Expected the native response to Wizard A's Ray.");
        firstResponse = {
          session,
          transaction,
          decline: {
            kind: "interruptDecision",
            fill: interruptDecisionFill(next.decisionHole, {
              kind: "decline",
              responderId: F,
            }),
          },
        };
        const choice = next.choices.find(
          (offered) =>
            offered.kind === "nestedProcedure" &&
            offered.subject.command === "releaseReadiedSpell" &&
            offered.subject.readiedSpellCasterId === V,
        );
        if (
          choice?.kind !== "nestedProcedure" ||
          choice.subject.command !== "releaseReadiedSpell"
        )
          throw new Error(
            "Expected Wizard B's held Ray after Wizard A damaged the Fighter.",
          );
        const subject = choice.subject;
        accept(
          settleBattleRuntimeTransaction({
            session,
            transaction,
            operation: {
              kind: "interruptDecision",
              fill: interruptDecisionFill(next.decisionHole, {
                kind: "resolve",
                responderId: V,
                choice: {
                  kind: "releaseReadiedSpell",
                  procedureRef: subject.procedureRef,
                  fills: [],
                },
              }),
            },
            interruptProcedureDeployment: {
              selectOfferedInterruptProcedure: (offered) =>
                sameBattleSubject(subject, offered)
                  ? implementationId
                  : undefined,
              dependencies: new Map([[implementationId, selectedRay]]),
            },
          }),
        );
      },
      restoreSecondRayAttack() {
        const pending = ordinary();
        const retained = Result.getOrThrow(
          retainBattleRuntimeContinuation(session, transaction),
        );
        ({ session, transaction } = Result.getOrThrow(
          restoreBattleRuntimeContinuation(
            structuredClone(retained),
            undefined,
            new Map([[implementationId, selectedRay]]),
          ),
        ));
        expect(ordinary()).toEqual(pending);
        expect(ordinary().replaySubject).toMatchObject({
          tag: "runtimeCommand",
          command: "releaseReadiedSpell",
          readiedSpellCasterId: V,
        });
      },
      rejectMissWithUnaskedDamage({ natural }: { readonly natural: number }) {
        const pending = ordinary();
        const before = session.state;
        if (rayDamage === undefined)
          throw new Error("Expected Wizard A's accepted damage fill.");
        const refused = settleBattleRuntimeTransaction({
          session,
          transaction,
          operation: {
            kind: "ordinarySubject",
            subject: pending.replaySubject,
            fills: [
              attackRollFill(hole("attackRoll"), {
                naturalD20: natural,
                total: natural + 5,
              }),
              rayDamage,
            ],
          },
        });
        if (refused.tag !== "invalid" || refused.transaction === null)
          throw new Error(
            `Expected refusal of unasked damage after a miss; got ${refused.tag}.`,
          );
        session = refused.resolution.session;
        transaction = refused.transaction;
        expect(session.state).toEqual(before);
        expect(ordinary()).toEqual(pending);
      },
      rejectPreviousResponse() {
        if (firstResponse === undefined)
          throw new Error("Expected Wizard A's original response pair.");
        const refused = settleBattleRuntimeTransaction({
          session: firstResponse.session,
          transaction: firstResponse.transaction,
          operation: firstResponse.decline,
        });
        expect(refused).toMatchObject({
          tag: "defect",
          issue: { tag: "foreignTransaction" },
        });
      },
      getNestedRayFrontier() {
        // The operation has to publish the matching prompt, as well as retain it.
        expect(frontier()).toEqual(publishedFrontier);
        const next = publishedFrontier;
        if (next?.kind === "holes") {
          const subject = next.replaySubject;
          if (
            subject.tag !== "runtimeCommand" ||
            subject.command !== "releaseReadiedSpell"
          )
            throw new Error("Expected an ordinary selected Ray question.");
          return `${role(subject.readiedSpellCasterId)}:${next.holes.map(({ kind }) => kind).join(",")}`;
        }
        if (next?.kind !== "interruptDecision") return "settled";
        const choices = next.choices.map(
          (choice) =>
            `${role(interruptChoiceResponderId(choice))}:${choice.kind === "nestedProcedure" ? choice.subject.command : choice.kind}`,
        );
        return [next.trigger, ...choices.sort()].join(":");
      },
      getSecondWizard() {
        return {
          secondWizardReaction: creature(session, V).reactionAvailable,
          secondWizardReady: session.state.readiedSpells.has(V),
          secondWizardConcentrating:
            creature(session, V).concentration !== null,
        };
      },
      doRestoreRay() {
        const attack = hole("attackRoll");
        const state = session.state;
        const before = frontier();
        const checkpoint = assertPendingParent();
        expect(checkpoint.activeInterrupt).toMatchObject({
          procedureRouteId: expect.any(String),
          subject: ray,
        });
        const retained = Result.getOrThrow(
          retainBattleRuntimeContinuation(session, transaction),
        );
        expect(
          restoreBattleRuntimeContinuation(structuredClone(retained)),
        ).toMatchObject({
          _tag: "Failure",
          failure: "The selected procedure dependency is unavailable.",
        });
        ({ session, transaction } = Result.getOrThrow(
          restoreBattleRuntimeContinuation(
            structuredClone(retained),
            undefined,
            new Map([[implementationId, selectedRay]]),
          ),
        ));
        expect(session.state).toEqual(state);
        expect(frontier()).toEqual(before);
        expect(hole("attackRoll")).toEqual(attack);
        expect(assertPendingParent().activeInterrupt).toEqual(
          checkpoint.activeInterrupt,
        );
      },
      doRejectRay() {
        const state = session.state;
        const before = frontier();
        const attack = hole("attackRoll");
        const refused = settleBattleRuntimeTransaction({
          session,
          transaction,
          operation: {
            kind: "ordinarySubject",
            subject: ordinary().replaySubject,
            fills: [attackRollFill(attack, { naturalD20: 15, total: 15.5 })],
          },
        });
        if (refused.tag !== "invalid" || refused.transaction === null)
          throw new Error("Expected refusal with the same pending Ray.");
        expect(refused.resolution.message).toContain(
          "outside the d20 attack-roll protocol",
        );
        session = refused.resolution.session;
        transaction = refused.transaction;
        expect(session.state).toEqual(state);
        expect(frontier()).toEqual(before);
      },
      doCorrectRayAttack({ natural }: { readonly natural: number }) {
        const attack = hole("attackRoll");
        expect(attack.attackBonus).toBe(5);
        const before = rayResolverCalls;
        rayAttack = attackRollFill(attack, {
          naturalD20: natural,
          total: natural + 5,
        });
        answer(rayAttack);
        expect(rayResolverCalls).toBeGreaterThan(before);
      },
      doRollRayDamage({ cold }: { readonly cold: number }) {
        const roll = hole("rolledDice");
        expect(roll.label).toBe("Spell damage (1d8-cold)");
        rayDamage = damageRollFill(roll, cold);
        answer(rayDamage);
      },
      restoreRebuke() {
        const pending = rebukeDecision();
        const retained = Result.getOrThrow(
          retainBattleRuntimeContinuation(session, transaction),
        );
        ({ session, transaction } = Result.getOrThrow(
          restoreBattleRuntimeContinuation(
            structuredClone(retained),
            undefined,
            new Map([[implementationId, selectedRay]]),
          ),
        ));
        expect(rebukeDecision()).toEqual(pending);
      },
      rejectStaleRayDamage() {
        const pending = rebukeDecision();
        if (ray === null || rayDamage === undefined) {
          throw new Error("Expected the accepted Ready Ray damage reply.");
        }
        const refused = settleBattleRuntimeTransaction({
          session,
          transaction,
          operation: {
            kind: "ordinarySubject",
            subject: ray,
            fills: [rayDamage],
          },
        });
        if (refused.tag !== "invalid" || refused.transaction === null) {
          throw new Error("Expected refusal with the same pending Rebuke.");
        }
        session = refused.resolution.session;
        transaction = refused.transaction;
        expect(rebukeDecision()).toEqual(pending);
      },
      declineRebuke() {
        submit({
          kind: "interruptDecision",
          fill: interruptDecisionFill(rebukeDecision().decisionHole, {
            kind: "decline",
            responderId: F,
          }),
        });
      },
      restoreShield() {
        const decision = shieldDecision();
        const state = session.state;
        const retained = Result.getOrThrow(
          retainBattleRuntimeContinuation(session, transaction),
        );
        ({ session, transaction } = Result.getOrThrow(
          restoreBattleRuntimeContinuation(
            structuredClone(retained),
            undefined,
            new Map([[implementationId, selectedRay]]),
          ),
        ));
        expect(session.state).toEqual(state);
        expect(shieldDecision()).toEqual(decision);
      },
      rejectStaleShieldAttack() {
        const decision = shieldDecision();
        const state = session.state;
        if (ray === null || rayAttack === undefined)
          throw new Error("Expected the accepted Ready Ray attack answer.");
        const refused = settleBattleRuntimeTransaction({
          session,
          transaction,
          operation: {
            kind: "ordinarySubject",
            subject: ray,
            fills: [rayAttack],
          },
        });
        if (refused.tag !== "invalid" || refused.transaction === null)
          throw new Error(
            `Expected a refusal with the Shield offer outstanding; got ${refused.tag}.`,
          );
        const returned = refused.resolution.envelope.frontier;
        if (returned.kind !== "interruptDecision")
          throw new Error("Refusal must return the pending Shield decision.");
        session = refused.resolution.session;
        transaction = refused.transaction;
        publishedFrontier = returned;
        expect(session.state).toEqual(state);
        expect(returned).toEqual(decision);
        expect(shieldDecision()).toEqual(returned);
      },
      answerShield(use: boolean) {
        const decision = shieldDecision();
        const freeCast = [...offeredReactions(decision)].find(
          ({ invocation }) =>
            invocation.spellId === shieldUnitId &&
            invocation.tag === "spellAccessFreeCast",
        );
        if (freeCast === undefined)
          throw new Error("Expected the offered Magic Initiate Shield cast.");
        submit({
          kind: "interruptDecision",
          fill: interruptDecisionFill(
            decision.decisionHole,
            use
              ? {
                  kind: "resolve",
                  responderId: F,
                  choice: {
                    kind: "castTriggeredReactionSpell",
                    procedureRef: freeCast.procedureRef,
                    fills: [],
                  },
                }
              : { kind: "decline", responderId: F },
          ),
        });
      },
      getShieldView() {
        expect(frontier()).toEqual(publishedFrontier);
        const next = publishedFrontier;
        const fighter = creature(session, F);
        const fighterSnapshot = snapshotBattle(session.state).combatants.find(
          ({ combatantId }) => combatantId === F,
        );
        const pool = session.context.characters
          .get(F)
          ?.resourceOwnership.find(
            ({ purpose }) =>
              purpose.tag === "spellAccessFreeCast" &&
              purpose.spellId === shieldUnitId,
          );
        const uses = fighter.origin.resources.find(
          ({ resourcePoolRef }) => resourcePoolRef === pool?.resourcePoolRef,
        )?.usesRemaining;
        const pactSlot = fighter.origin.spellcasting?.spellSlots.find(
          ({ slotPool }) => slotPool === "pactMagic",
        );
        if (
          fighterSnapshot === undefined ||
          uses === undefined ||
          pactSlot === undefined
        )
          throw new Error(
            "Expected the Fighter's AC, Shield free cast and Pact slot.",
          );
        const checkpoint = currentInterruptCheckpoint(session.state);
        const acceptedRoll =
          checkpoint?.trigger === "attackHit"
            ? checkpoint.attackRoll
            : undefined;
        const reactions =
          next?.kind === "interruptDecision" ? [...offeredReactions(next)] : [];
        return {
          armorClass: fighterSnapshot.armorClass,
          shieldUses: uses,
          pactSpent: pactSlot.expended,
          fighterReaction: fighter.reactionAvailable,
          acceptedTotal: acceptedRoll?.total ?? 0,
          acceptedNatural:
            acceptedRoll?.d20TestRoll.tag === "single"
              ? acceptedRoll.d20TestRoll.naturalD20
              : 0,
          offeredReactions: reactions
            .map(({ invocation }) => `${invocation.spellId}:${invocation.tag}`)
            .sort(),
        };
      },
      doFighterEndTurn: () => endTurn(F),
      getCurrentDamageReceipt() {
        const checkpoint = currentInterruptCheckpoint(session.state);
        return damageReceipt(
          checkpoint?.trigger === "afterDamage"
            ? checkpoint.damageResult
            : undefined,
        );
      },
      getState(): TacticalShiftView {
        const state = session.state;
        const snapshot = snapshotBattle(state);
        const currentActor = snapshot.currentActorId;
        const next = frontier();
        const fighter = creature(session, F);
        const wizard = creature(session, W);
        const druid = creature(session, D);
        const pool = session.context.characters
          .get(F)
          ?.resourceOwnership.find(
            ({ unit }) => unit.id === "fighter_second_wind",
          );
        const secondWindUses = fighter.origin.resources.find(
          ({ resourcePoolRef }) => resourcePoolRef === pool?.resourcePoolRef,
        )?.usesRemaining;
        if (secondWindUses === undefined) {
          throw new Error("Expected the Fighter's Second Wind use count.");
        }
        const slots = (actor: typeof wizard) => {
          if (actor.origin.spellcasting === undefined)
            throw new Error("Expected spell slot pools.");
          return actor.origin.spellcasting.spellSlots.reduce(
            (spent, slot) => spent + slot.expended,
            0,
          );
        };
        const parent = parentSpikeCheckpoint();
        const damage = parent?.checkpoint.damageResult;
        const pending =
          next?.kind === "holes"
            ? next.replaySubject
            : next?.kind === "interruptDecision"
              ? (parent?.subject ?? null)
              : null;
        const owner =
          pending === null
            ? ""
            : secondWind !== null && sameBattleSubject(pending, secondWind)
              ? "Second Wind"
              : ray !== null && sameBattleSubject(pending, ray)
                ? "Ready Ray"
                : "";
        const normalMove =
          next === null && currentActor === F
            ? findAct(session, {
                tag: "runtimeCommand",
                command: "move",
                actorId: F,
              })
            : null;
        return {
          actor: role(currentActor),
          frontier:
            next?.kind === "interruptDecision"
              ? [
                  next.trigger,
                  ...next.choices.map(
                    (choice) =>
                      `${role(interruptChoiceResponderId(choice))}:${choice.kind === "nestedProcedure" ? choice.subject.command : choice.kind}`,
                  ),
                ].join(":")
              : next?.kind === "holes"
                ? next.holes.map(({ kind }) => kind).join(",")
                : "settled",
          pendingOwner: owner,
          hp: fighter.hp,
          maxHp: fighter.maxHp,
          tempHp: fighter.tempHp,
          speed: effectiveWalkSpeed(state, fighter),
          regularMovementSpent: fighter.movementSpentFeet,
          normalMoveBudget:
            normalMove === null
              ? 0
              : findHole(normalMove.initialHoles, "movement")
                  .movementBudgetFeet,
          movementCount,
          movementCost,
          bonusAvailable: snapshot.turn.bonusActionQuotaAvailable,
          secondWindUses,
          wizardReaction: wizard.reactionAvailable,
          wizardReady: state.readiedSpells.has(W),
          wizardConcentrating: wizard.concentration !== null,
          druidConcentrating: druid.concentration !== null,
          druidSlotsSpent: slots(druid),
          wizardSlotsSpent: slots(wizard),
          receipt: damageReceipt(damage),
        };
      },
    };
    return {
      ...fixture,
      doReadyRay: () => fixture.readyRay(W),
      doTargetRay: () => fixture.targetRay(W),
    };
  };
}

function stringField(
  state: Readonly<Record<string, unknown>>,
  field: string,
): string {
  const value = state[field];
  if (typeof value !== "string") {
    throw new Error(`Expected string Quint field ${field}.`);
  }
  return value;
}

function decodeDamageReceipt(receipt: Readonly<Record<string, unknown>>) {
  return {
    source: stringField(receipt, "source"),
    target: stringField(receipt, "target"),
    hit: booleanField(receipt, "hit"),
    amount: numberFromQuintInt(receipt.amount, "amount"),
    hpLoss: numberFromQuintInt(receipt.hpLoss, "hpLoss"),
  };
}

function decodeView(raw: unknown): TacticalShiftView {
  const scene = quintRecordField(quintStateRecord(raw), "scene");
  const view = quintRecordField(scene, "view");
  const count = (field: string) => numberFromQuintInt(view[field], field);
  return {
    actor: stringField(view, "actor"),
    frontier: stringField(view, "frontier"),
    pendingOwner: stringField(view, "pendingOwner"),
    hp: count("hp"),
    maxHp: count("maxHp"),
    tempHp: count("tempHp"),
    speed: count("speed"),
    regularMovementSpent: count("regularMovementSpent"),
    normalMoveBudget: count("normalMoveBudget"),
    movementCount: count("movementCount"),
    movementCost: count("movementCost"),
    bonusAvailable: booleanField(view, "bonusAvailable"),
    secondWindUses: count("secondWindUses"),
    wizardReaction: booleanField(view, "wizardReaction"),
    wizardReady: booleanField(view, "wizardReady"),
    wizardConcentrating: booleanField(view, "wizardConcentrating"),
    druidConcentrating: booleanField(view, "druidConcentrating"),
    druidSlotsSpent: count("druidSlotsSpent"),
    wizardSlotsSpent: count("wizardSlotsSpent"),
    receipt: decodeDamageReceipt(quintRecordField(view, "receipt")),
  };
}

it.each([
  ["initOrdinaryHit", 17],
  ["initBufferedHit", 17],
  ["initNaturalMiss", 16],
] as const)(
  "matches Quint for Tactical Shift, Spike Growth and the restored Ready Ray (%s)",
  async (init, maxSteps) => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-tactical-shift-core-return.mbt.qnt",
      ),
      init,
      step: "step",
      driver: defineDriver(actions, tacticalShiftFixture()),
      maxSteps,
      needsAllSteps: true,
      stateCheck: stateCheck(decodeView, (expected, actual) => {
        expect(actual).toEqual(expected);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);

function fighterWorld(state: BattleState) {
  const fighter = state.combatants.get(F);
  if (fighter === undefined) throw new Error("Expected the Fighter.");
  return {
    hp: fighter.hp,
    speed: effectiveWalkSpeed(state, fighter),
    movementSpent: fighter.movementSpentFeet,
  };
}

const callerActions = {
  initRayDamageQuestion: {},
  doAnswerRayDamage: { cold: mbtPickSchemas.int },
  doRestoreRebuke: {},
  doRejectStaleRayDamage: {},
  doDeclineRebuke: {},
  doFighterEndTurn: {},
} as const;

function decodeCallerView(raw: unknown) {
  const view = quintRecordField(quintStateRecord(raw), "view");
  const count = (field: string) => numberFromQuintInt(view[field], field);
  return {
    actor: stringField(view, "actor"),
    frontier: stringField(view, "frontier"),
    hp: count("hp"),
    speed: count("speed"),
    movementCount: count("movementCount"),
    movementCost: count("movementCost"),
    normalMoveBudget: count("normalMoveBudget"),
    bonusAvailable: booleanField(view, "bonusAvailable"),
    secondWindUses: count("secondWindUses"),
    damageApplications: count("damageApplications"),
    currentDamage: decodeDamageReceipt(quintRecordField(view, "currentDamage")),
    parentReads: quintList(view.parentReads, "parentReads").map((read) => {
      const fields = quintStateRecord(read);
      return {
        hp: numberFromQuintInt(fields.hp, "parent read HP"),
        speed: numberFromQuintInt(fields.speed, "parent read Speed"),
        movementSpent: numberFromQuintInt(
          fields.movementSpent,
          "parent read regular movement spent",
        ),
      };
    }),
  };
}

it(
  "matches Quint when a Core caller waits for the Ready Ray response",
  async ({ onTestFinished }) => {
    const createFixture = tacticalShiftFixture(true);
    const execute = attackExecution.executeCandidateAttack;
    type Program = Parameters<typeof execute>[0];
    let parentReads: ReturnType<typeof decodeCallerView>["parentReads"] = [];
    let damageApplications = 0;

    function* parent(child: Program): Program {
      const result = yield* child;
      const world = (yield {
        kind: "read",
        query: fighterWorld,
      }) as ReturnType<typeof fighterWorld>;
      parentReads.push(world);
      return result;
    }

    // Compose the caller around the actual program that Runtime selected.
    const host = vi
      .spyOn(attackExecution, "executeCandidateAttack")
      .mockImplementation((child, state, applyDamage) =>
        execute(parent(child), state, (request) => {
          damageApplications++;
          return applyDamage(request);
        }),
      );
    onTestFinished(() => host.mockRestore());

    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-core-caller-ray-response.mbt.qnt",
      ),
      init: "initRayDamageQuestion",
      step: "step",
      driver: defineDriver(callerActions, () => {
        const fixture = createFixture();
        parentReads = [];
        damageApplications = 0;
        return {
          initRayDamageQuestion() {
            fixture.initOrdinaryHit();
            fixture.doCastSpikeGrowth();
            fixture.doDruidEndTurn();
            fixture.doReadyRay();
            fixture.doWizardEndTurn();
            fixture.doOfferSecondWind();
            fixture.doRollHealing({ healingDie: 3 });
            fixture.doUseSecondWind();
            fixture.doChooseMoveFirst();
            fixture.doMoveThroughSpikes();
            fixture.doRollSpikeDamage({ firstSpikeDie: 2, secondSpikeDie: 2 });
            fixture.doReleaseRay();
            fixture.doTargetRay();
            fixture.doCorrectRayAttack({ natural: 15 });
          },
          doAnswerRayDamage: fixture.doRollRayDamage,
          doRestoreRebuke: fixture.restoreRebuke,
          doRejectStaleRayDamage: fixture.rejectStaleRayDamage,
          doDeclineRebuke: fixture.declineRebuke,
          doFighterEndTurn: fixture.doFighterEndTurn,
          getState() {
            const {
              actor,
              frontier,
              hp,
              speed,
              movementCount,
              movementCost,
              normalMoveBudget,
              bonusAvailable,
              secondWindUses,
            } = fixture.getState();
            return {
              actor,
              frontier,
              hp,
              speed,
              movementCount,
              movementCost,
              normalMoveBudget,
              bonusAvailable,
              secondWindUses,
              damageApplications,
              currentDamage: fixture.getCurrentDamageReceipt(),
              parentReads,
            };
          },
        };
      }),
      maxSteps: 5,
      needsAllSteps: true,
      stateCheck: stateCheck(decodeCallerView, (expected, actual) => {
        expect(actual).toEqual(expected);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);

const nestedActions = {
  initMiss: {},
  initHit: {},
  doSelectSecondRay: {},
  doTargetSecondRay: {},
  doRestoreSecondRayAttack: {},
  doRejectMissWithUnaskedDamage: { natural: mbtPickSchemas.int },
  doMissSecondRay: { natural: mbtPickSchemas.int },
  doHitSecondRay: { natural: mbtPickSchemas.int },
  doRollSecondRayDamage: { cold: mbtPickSchemas.int },
  doRejectPreviousResponse: {},
  doRestoreSecondRayResponse: {},
  doDeclineSecondRayResponse: {},
  doDeclineFirstRayResponse: {},
  doFighterEndTurn: {},
} as const;

function decodeNestedView(raw: unknown) {
  const view = quintRecordField(quintStateRecord(raw), "view");
  const count = (field: string) => numberFromQuintInt(view[field], field);
  return {
    actor: stringField(view, "actor"),
    frontier: stringField(view, "frontier"),
    damageSource: stringField(view, "damageSource"),
    hp: count("hp"),
    speed: count("speed"),
    movementCount: count("movementCount"),
    movementCost: count("movementCost"),
    normalMoveBudget: count("normalMoveBudget"),
    bonusAvailable: booleanField(view, "bonusAvailable"),
    secondWindUses: count("secondWindUses"),
    wizardReaction: booleanField(view, "wizardReaction"),
    secondWizardReaction: booleanField(view, "secondWizardReaction"),
    secondWizardReady: booleanField(view, "secondWizardReady"),
    secondWizardConcentrating: booleanField(view, "secondWizardConcentrating"),
    druidConcentrating: booleanField(view, "druidConcentrating"),
    parentReads: quintList(view.parentReads, "parentReads").map((read) => {
      const fields = quintStateRecord(read);
      return {
        caster: stringField(fields, "caster"),
        hp: numberFromQuintInt(fields.hp, "parent read HP"),
        speed: numberFromQuintInt(fields.speed, "parent read Speed"),
        movementSpent: numberFromQuintInt(
          fields.movementSpent,
          "parent read movement spent",
        ),
      };
    }),
  };
}

for (const { init, maxSteps } of [
  { init: "initMiss", maxSteps: 6 },
  { init: "initHit", maxSteps: 9 },
] as const) {
  it(
    `matches Quint when two selected Core Ready Rays nest (${init})`,
    async ({ onTestFinished }) => {
      const execute = attackExecution.executeCandidateAttack;
      type Program = Parameters<typeof execute>[0];
      let parentReads: ReturnType<typeof decodeNestedView>["parentReads"] = [];
      let executingCaster: CombatantId | undefined;
      let admittedSecondCore = false;
      const fixtureForNestedRay = tacticalShiftFixture(
        init === "initHit",
        true,
        (args) => {
          const subject = args.input.subject;
          if (
            subject.tag !== "runtimeCommand" ||
            subject.command !== "releaseReadiedSpell"
          )
            throw new Error(
              "The selected route must execute an admitted Ready Ray.",
            );
          const previous = executingCaster;
          executingCaster = subject.readiedSpellCasterId;
          try {
            return resolveRay(args);
          } finally {
            executingCaster = previous;
          }
        },
      );

      function* caller(child: Program, caster: CombatantId): Program {
        const result = yield* child;
        const world = (yield {
          kind: "read",
          query: fighterWorld,
        }) as ReturnType<typeof fighterWorld>;
        parentReads.push({ caster: role(caster), ...world });
        return result;
      }

      const host = vi
        .spyOn(attackExecution, "executeCandidateAttack")
        .mockImplementation((child, state, applyDamage) => {
          const caster = executingCaster;
          if (caster === undefined)
            throw new Error("Expected the admitted Ready Ray caster.");
          if (caster === V) admittedSecondCore = true;
          // The miss checks the waiting A caller. A rejected terminal B prefix can
          // run disposable B computations, while both damage responses bind live callers.
          const program =
            caster === V && init === "initMiss" ? child : caller(child, caster);
          return execute(program, state, applyDamage);
        });
      onTestFinished(() => host.mockRestore());

      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-nested-core-ready-rays.mbt.qnt",
        ),
        init,
        step: "step",
        driver: defineDriver(nestedActions, () => {
          const fixture = fixtureForNestedRay();
          parentReads = [];
          admittedSecondCore = false;
          function start() {
            fixture.initOrdinaryHit();
            fixture.doCastSpikeGrowth();
            fixture.doDruidEndTurn();
            fixture.doReadyRay();
            fixture.doWizardEndTurn();
            fixture.readyRay(V);
            fixture.endTurn(V);
            fixture.doOfferSecondWind();
            fixture.doRollHealing({ healingDie: 3 });
            fixture.doUseSecondWind();
            fixture.doChooseMoveFirst();
            fixture.doMoveThroughSpikes();
            fixture.doRollSpikeDamage({ firstSpikeDie: 2, secondSpikeDie: 2 });
            fixture.declineOuterSecondRay();
            fixture.doReleaseRay();
            fixture.doTargetRay();
            fixture.doCorrectRayAttack({ natural: 15 });
            fixture.doRollRayDamage({ cold: 4 });
          }
          function secondAttack(picks: { readonly natural: number }) {
            admittedSecondCore = false;
            fixture.doCorrectRayAttack(picks);
            expect(admittedSecondCore).toBe(true);
          }
          return {
            initMiss: start,
            initHit: start,
            doSelectSecondRay: fixture.selectSecondRay,
            doTargetSecondRay: () => fixture.targetRay(V),
            doRestoreSecondRayAttack: fixture.restoreSecondRayAttack,
            doRejectMissWithUnaskedDamage: fixture.rejectMissWithUnaskedDamage,
            doMissSecondRay: secondAttack,
            doHitSecondRay: secondAttack,
            doRollSecondRayDamage: fixture.doRollRayDamage,
            doRejectPreviousResponse: fixture.rejectPreviousResponse,
            doRestoreSecondRayResponse: fixture.restoreRebuke,
            doDeclineSecondRayResponse: fixture.declineRebuke,
            doDeclineFirstRayResponse: fixture.declineRebuke,
            doFighterEndTurn: fixture.doFighterEndTurn,
            getState() {
              const {
                actor,
                hp,
                speed,
                movementCount,
                movementCost,
                normalMoveBudget,
                bonusAvailable,
                secondWindUses,
                wizardReaction,
                druidConcentrating,
              } = fixture.getState();
              const frontier = fixture.getNestedRayFrontier();
              return {
                actor,
                frontier,
                damageSource: frontier.startsWith("afterDamage:")
                  ? fixture.getCurrentDamageReceipt().source
                  : "",
                hp,
                speed,
                movementCount,
                movementCost,
                normalMoveBudget,
                bonusAvailable,
                secondWindUses,
                wizardReaction,
                ...fixture.getSecondWizard(),
                druidConcentrating,
                parentReads,
              };
            },
          };
        }),
        maxSteps,
        needsAllSteps: true,
        stateCheck: stateCheck(decodeNestedView, (expected, actual) => {
          expect(actual).toEqual(expected);
          return true;
        }),
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
}

const shieldActions = {
  initAcceptShield: {},
  initDeclineShield: {},
  doAnswerAttack: { natural: mbtPickSchemas.int },
  doRestoreShield: {},
  doRefuseStaleAttack: {},
  doAcceptShield: {},
  doDeclineShield: {},
  doAnswerCold: { cold: mbtPickSchemas.int },
  doDeclineRebuke: {},
  doFighterEndTurn: {},
} as const;

function decodeShieldView(raw: unknown) {
  const view = quintRecordField(quintStateRecord(raw), "view");
  const count = (field: string) => numberFromQuintInt(view[field], field);
  return {
    actor: stringField(view, "actor"),
    frontier: stringField(view, "frontier"),
    hp: count("hp"),
    speed: count("speed"),
    armorClass: count("armorClass"),
    shieldUses: count("shieldUses"),
    pactSpent: count("pactSpent"),
    fighterReaction: booleanField(view, "fighterReaction"),
    wizardReaction: booleanField(view, "wizardReaction"),
    druidConcentrating: booleanField(view, "druidConcentrating"),
    acceptedNatural: count("acceptedNatural"),
    acceptedTotal: count("acceptedTotal"),
    offeredReactions: quintSet(view["offeredReactions"], "offeredReactions")
      .map((offer) => {
        if (typeof offer !== "string")
          throw new Error("Expected string Quint reaction offer.");
        return offer;
      })
      .sort(),
    bonusAvailable: booleanField(view, "bonusAvailable"),
    secondWindUses: count("secondWindUses"),
    movementCount: count("movementCount"),
    movementCost: count("movementCost"),
    normalMoveBudget: count("normalMoveBudget"),
    regularMovementSpent: count("regularMovementSpent"),
  };
}

for (const { init, maxSteps, name, selected } of (
  [
    { init: "initAcceptShield", maxSteps: 5 },
    { init: "initDeclineShield", maxSteps: 7 },
  ] as const
).flatMap((run) => [
  {
    ...run,
    name: "Core",
    selected: { implementationId: coreImplementationId, resolve: resolveRay },
  },
  {
    ...run,
    name: "Shield from its rule file",
    selected: { ...shieldRay, resolve: rayResolver(shieldRay.resolve) },
  },
])) {
  it(
    `matches Quint for Shield against the same selected Ready Ray roll (${init}, ${name})`,
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-ready-ray-shield.mbt.qnt",
        ),
        init,
        step: "step",
        driver: defineDriver(shieldActions, () => {
          const fixture = tacticalShiftFixture(
            true,
            false,
            selected.resolve,
            true,
            selected.implementationId,
          )();
          function start() {
            fixture.initOrdinaryHit();
            fixture.doCastSpikeGrowth();
            fixture.doDruidEndTurn();
            fixture.doReadyRay();
            fixture.doWizardEndTurn();
            fixture.doOfferSecondWind();
            fixture.doRollHealing({ healingDie: 3 });
            fixture.doUseSecondWind();
            fixture.doChooseMoveFirst();
            fixture.doMoveThroughSpikes();
            fixture.doRollSpikeDamage({ firstSpikeDie: 2, secondSpikeDie: 2 });
            fixture.doReleaseRay();
            fixture.doTargetRay();
          }
          return {
            initAcceptShield: start,
            initDeclineShield: start,
            doAnswerAttack: fixture.doCorrectRayAttack,
            doRestoreShield: fixture.restoreShield,
            doRefuseStaleAttack: fixture.rejectStaleShieldAttack,
            doAcceptShield: () => fixture.answerShield(true),
            doDeclineShield: () => fixture.answerShield(false),
            doAnswerCold: fixture.doRollRayDamage,
            doDeclineRebuke: fixture.declineRebuke,
            doFighterEndTurn: fixture.doFighterEndTurn,
            getState() {
              const {
                actor,
                frontier,
                hp,
                speed,
                wizardReaction,
                druidConcentrating,
                bonusAvailable,
                secondWindUses,
                movementCount,
                movementCost,
                normalMoveBudget,
                regularMovementSpent,
              } = fixture.getState();
              return {
                actor,
                frontier,
                hp,
                speed,
                ...fixture.getShieldView(),
                wizardReaction,
                druidConcentrating,
                bonusAvailable,
                secondWindUses,
                movementCount,
                movementCost,
                normalMoveBudget,
                regularMovementSpent,
              };
            },
          };
        }),
        maxSteps,
        needsAllSteps: true,
        stateCheck: stateCheck(decodeShieldView, (expected, actual) => {
          expect(actual).toEqual(expected);
          return true;
        }),
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
}
