// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt unit-feature.cunning-strike
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { decodeMushroomCollections } from "@dnd/surface/surface/mushroom-collections";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import { Result } from "effect";
import { expect, it } from "vitest";
import publication from "../../surface/fixtures/hit-dice-relation.surface.json";
import { discoverBattleActs } from "./battle-act-composition.ts";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintField,
  quintRecordField,
  quintStateRecord,
  quintVariantTag,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  allyBesideTargetFactForTest,
  attackRollFill,
  attackTargetFill,
  battleId,
  characterSeed,
  damageRollFillWithGroups,
  fighterId,
  goblinId,
  requireCharacterUnitProcedureRefForTest,
  savingThrowOutcomeFill,
  sneakAttackFeature,
  sneakAttackUnitRefs,
  startBattleSessionRight,
  statBlockCreatureInit,
  syntheticClassFeatureForTest,
  testCharacterD20Statistics,
  testDaggerAttack,
  triggeredUseDecisionFill,
  wizardId,
} from "./battle-runtime.test-support.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  type BattlePendingTransaction,
  settleBattleRuntimeTransaction,
} from "./battle-runtime-transaction.ts";
import { currentBattleCheckpointFrontierEnvelope } from "./battle-session-execution.ts";
import type {
  BattleFill,
  BattleHole,
  BattleProcedureExecutionRef,
  BattleSubject,
} from "./index.ts";
import { requireHole } from "./unit-profile-admission-creature-fixture.test-support.ts";

const pools = {
  SneakAttack: "rogue_sneak_attack",
  ReefEdge: "synthetic_reef_edge",
  PlainEdge: "synthetic_plain_edge",
} as const;
type Pool = keyof typeof pools;

type PoolDice = readonly [pool: string, count: number, sides: number];

type SourcePoolsObservation = {
  readonly questions: readonly BattleHole["kind"][];
  readonly offeredRiders: readonly string[];
  readonly tripSource: readonly string[];
  readonly dice: readonly PoolDice[];
  readonly targetHp: number;
  readonly targetTempHp: number;
  readonly prone: boolean;
  readonly targetTurn: boolean;
};

const classLevels = [{ className: "rogue", level: 5 }] as const;
const syntheticFeatures = Result.getOrThrow(
  decodeMushroomCollections(publication),
).unitCollection.units.map((record) => {
  const unit = decodeUnitRecordSync({
    ...record,
    provenance: { kind: "synthetic-test", section: "hit-dice-relation" },
  });
  if (unit.kind !== "class_feature") {
    throw new Error(`Expected synthetic class feature ${unit.id}.`);
  }
  return syntheticClassFeatureForTest(unit, classLevels);
});

function openBattle(reverseRegistration: boolean): BattleRuntimeSession {
  const features = [
    sneakAttackFeature({ classLevel: 5 }),
    ...syntheticFeatures.map(({ feature }) => feature),
  ];
  const unitRefs = [
    ...sneakAttackUnitRefs(),
    ...syntheticFeatures.map(({ unitRef }) => unitRef),
  ];
  if (reverseRegistration) {
    features.reverse();
    unitRefs.reverse();
  }
  return startBattleSessionRight({
    battleId: battleId("cunning-strike-source-pools"),
    combatants: [
      characterSeed({
        displayName: "Source-pool Rogue",
        initiative: 20,
        classLevels,
        d20Statistics: testCharacterD20Statistics({ dex: 16 }),
        unitFeatures: features,
        characterUnitRefs: unitRefs,
        attack: testDaggerAttack(),
      }),
      statBlockCreatureInit({ initiative: 10, currentHp: 7, tempHp: 40 }),
      characterSeed({ combatantId: wizardId, initiative: 5 }),
    ],
  });
}

function admitPools(session: BattleRuntimeSession) {
  return Object.entries(pools).map(([name, unitId]) => ({
    name,
    ref: requireCharacterUnitProcedureRefForTest(session, fighterId, unitId),
  }));
}

function chooseTrip(
  hole: Extract<BattleHole, { kind: "cunningStrikeOption" }>,
) {
  const trip = hole.options.find(({ optionId }) => optionId === "trip");
  if (trip === undefined) throw Error("Expected an offered Trip option.");
  return trip;
}

const driverSchema = {
  initSourceDeclined: {},
  initTripDeclined: {},
  initTripPaidSaveFailed: {},
  initTripPaidSaveSucceeded: {},
  doOpenAttack: { reverseRegistration: mbtPickSchemas.bool },
  doSelectTarget: {},
  doHit: {},
  doChooseRiders: { useSource: mbtPickSchemas.bool },
  doChooseTrip: { useTrip: mbtPickSchemas.bool },
  doRollDamage: {
    weaponPip: mbtPickSchemas.int,
    reefPip: mbtPickSchemas.int,
  },
  doAnswerTripSave: { succeeds: mbtPickSchemas.bool },
  doEndTurn: {},
} as const;

function createDriver() {
  return defineDriver(driverSchema, () => {
    let session = openBattle(false);
    let refs = admitPools(session);
    let checkpoint =
      currentBattleCheckpointFrontierEnvelope(session).checkpoint;
    let transaction: BattlePendingTransaction | null = null;
    let subject: BattleSubject | undefined;
    let holes: readonly BattleHole[] = [];
    let dice: readonly PoolDice[] = [];

    function poolName(ref: BattleProcedureExecutionRef): string {
      const pool = refs.find((candidate) => candidate.ref === ref);
      if (pool === undefined) throw Error(`Unexpected damage pool ${ref}.`);
      return pool.name;
    }

    function submit(fills: readonly BattleFill[]) {
      if (subject === undefined) throw Error("Expected an offered battle act.");
      const result = settleBattleRuntimeTransaction({
        session,
        transaction,
        operation: { kind: "ordinarySubject", subject, fills },
      });
      if (result.tag !== "needsHoles" && result.tag !== "settled") {
        const message =
          result.resolution.tag === "invalid" ? result.resolution.message : "";
        throw Error(`Attack operation ${result.tag}: ${message}`);
      }
      session = result.resolution.session;
      const envelope = result.resolution.envelope;
      checkpoint = envelope.checkpoint;
      const { frontier } = envelope;
      if (frontier.kind === "interruptDecision") {
        throw Error("Unexpected interrupt in the source-pool fixture.");
      }
      transaction = result.tag === "settled" ? null : result.transaction;
      holes = frontier.kind === "holes" ? frontier.holes : [];
      const damage = holes.find((hole) => hole.kind === "rolledDice");
      if (damage !== undefined && "attackDamageRiders" in damage) {
        dice = sortedPools(
          (damage.attackDamageRiders ?? []).map((rider) => [
            poolName(rider.procedureRef),
            rider.damage.dice,
            rider.damage.dieSize,
          ]),
        );
      }
    }

    function startAct(label: string, summary?: string) {
      subject = discoverBattleActs(session).find(
        (act) =>
          act.label === label &&
          (summary === undefined || act.summary.includes(summary)),
      )?.subject;
      submit([]);
    }

    return {
      initSourceDeclined() {},
      initTripDeclined() {},
      initTripPaidSaveFailed() {},
      initTripPaidSaveSucceeded() {},
      doOpenAttack({ reverseRegistration }) {
        if (reverseRegistration) {
          session = openBattle(true);
          refs = admitPools(session);
        }
        startAct("Attack", "Dagger");
      },
      doSelectTarget() {
        const hole = requireHole(holes, "targetChoice");
        submit([
          attackTargetFill(hole, fighterId, goblinId, undefined, [
            allyBesideTargetFactForTest(hole, goblinId, wizardId),
          ]),
        ]);
      },
      doHit() {
        submit([
          attackRollFill(requireHole(holes, "attackRoll"), {
            total: 15,
            naturalD20: 10,
          }),
        ]);
      },
      doChooseRiders({ useSource }) {
        submit(
          holes.map((hole) => {
            if (hole.kind !== "triggeredUseDecision") {
              throw Error(`Unexpected rider question ${hole.kind}.`);
            }
            const take = poolName(hole.useRef) !== "ReefEdge" || useSource;
            return triggeredUseDecisionFill(hole, take ? "use" : "decline");
          }),
        );
      },
      doChooseTrip({ useTrip }) {
        const hole = requireHole(holes, "cunningStrikeOption");
        expect(hole.actorId).toBe(fighterId);
        const { optionId, procedureRef } = chooseTrip(hole);
        submit([
          {
            kind: hole.kind,
            holeId: hole.holeId,
            value: useTrip
              ? { kind: "use", option: { optionId, procedureRef } }
              : { kind: "decline" },
          },
        ]);
      },
      doRollDamage({ weaponPip, reefPip }) {
        const hole = requireHole(holes, "rolledDice");
        if (!("damageDice" in hole) || !("attackDamageRiders" in hole)) {
          throw Error("Expected the weapon and named pools' damage dice.");
        }
        const pips: Record<Pool, number> = {
          SneakAttack: 2,
          ReefEdge: reefPip,
          PlainEdge: 3,
        };
        const riders = hole.attackDamageRiders ?? [];
        expect(hole.damageDice.groups).toEqual([
          { dice: 1, dieSize: 4 },
          ...riders.map(({ damage }) => ({ dice: damage.dice, dieSize: 6 })),
        ]);
        submit([
          damageRollFillWithGroups(hole, [
            [weaponPip],
            ...riders.map(({ procedureRef, damage }) => {
              const pool = poolName(procedureRef);
              if (!isPool(pool)) throw Error(`Unknown pool ${pool}.`);
              return Array.from({ length: damage.dice }, () => pips[pool]);
            }),
          ]),
        ]);
      },
      doAnswerTripSave({ succeeds }) {
        const hole = requireHole(holes, "savingThrowOutcome");
        expect(hole).toMatchObject({
          ability: "dex",
          dc: { kind: "fixed", dc: 14 },
          targetIds: [goblinId],
        });
        submit([
          savingThrowOutcomeFill(hole, [
            { targetId: goblinId, succeeded: succeeds, withoutRoll: true },
          ]),
        ]);
      },
      doEndTurn() {
        startAct("End Turn");
      },
      getState(): SourcePoolsObservation {
        const target = checkpoint.combatants.find(
          ({ combatantId }) => combatantId === goblinId,
        );
        if (target === undefined) throw Error("Expected the Trip target.");
        return {
          questions: holes.map(({ kind }) => kind).sort(),
          offeredRiders: holes
            .flatMap((hole) =>
              hole.kind === "triggeredUseDecision"
                ? [poolName(hole.useRef)]
                : [],
            )
            .sort(),
          tripSource: holes.flatMap((hole) =>
            hole.kind === "cunningStrikeOption"
              ? [poolName(chooseTrip(hole).sourceDamageRiderProcedureRef)]
              : [],
          ),
          dice,
          targetHp: Number(target.hp),
          targetTempHp: Number(target.tempHp),
          prone: target.conditions.includes("prone"),
          targetTurn: checkpoint.currentActorId === goblinId,
        };
      },
    };
  });
}

function sortedPools(dice: readonly PoolDice[]): readonly PoolDice[] {
  return [...dice].sort(([first], [second]) => first.localeCompare(second));
}

function isPool(name: string): name is Pool {
  return Object.hasOwn(pools, name);
}

const questionsByPhase = {
  Fresh: [],
  TargetNeeded: ["targetChoice"],
  AttackRollNeeded: ["attackRoll"],
  RidersNeeded: [
    "triggeredUseDecision",
    "triggeredUseDecision",
    "triggeredUseDecision",
  ],
  TripChoiceNeeded: ["cunningStrikeOption"],
  DamageRollNeeded: ["rolledDice"],
  TripSaveNeeded: ["savingThrowOutcome"],
  AttackComplete: [],
  NextTurn: [],
} as const;

function isPhase(phase: string): phase is keyof typeof questionsByPhase {
  return Object.hasOwn(questionsByPhase, phase);
}

function normalizeQuintState(raw: unknown): SourcePoolsObservation {
  const hit = quintRecordField(quintStateRecord(raw), "hit");
  const phase = quintVariantTag(quintField(hit, "phase"));
  const dice = quintField(hit, "dice");
  if (!isPhase(phase) || !(dice instanceof Map)) {
    throw Error("Expected the source-pool phase and damage dice in Quint.");
  }
  const byPool: PoolDice[] = [...dice].map(([pool, rawDamage]) => {
    const damage = quintStateRecord(rawDamage);
    return [
      quintVariantTag(pool),
      numberFromQuintInt(quintField(damage, "count"), "count"),
      numberFromQuintInt(quintField(damage, "sides"), "sides"),
    ];
  });
  return {
    questions: questionsByPhase[phase],
    offeredRiders:
      phase === "RidersNeeded" ? byPool.map(([pool]) => pool).sort() : [],
    tripSource:
      phase === "TripChoiceNeeded"
        ? [quintVariantTag(quintField(hit, "source"))]
        : [],
    dice: sortedPools(byPool.filter(([, count]) => count > 0)),
    targetHp: numberFromQuintInt(quintField(hit, "targetHp"), "targetHp"),
    targetTempHp: numberFromQuintInt(
      quintField(hit, "targetTempHp"),
      "targetTempHp",
    ),
    prone: booleanField(hit, "prone"),
    targetTurn: phase === "NextTurn",
  };
}

it.each([
  { name: "declining Reef Edge", choice: "sourceDeclined", steps: 6 },
  { name: "declining Trip", choice: "tripDeclined", steps: 7 },
  {
    name: "paying Trip and failing the save",
    choice: "tripSaveFailed",
    steps: 8,
  },
  {
    name: "paying Trip and succeeding on the save",
    choice: "tripSaveSucceeded",
    steps: 8,
  },
])(
  "keeps Trip's exact damage pool when $name",
  async ({ choice, steps }) => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-cunning-strike-source-pools.mbt.qnt",
      ),
      init:
        choice === "sourceDeclined"
          ? "initSourceDeclined"
          : choice === "tripDeclined"
            ? "initTripDeclined"
            : choice === "tripSaveFailed"
              ? "initTripPaidSaveFailed"
              : "initTripPaidSaveSucceeded",
      step: "step",
      maxSteps: steps,
      needsAllSteps: true,
      driver: createDriver(),
      stateCheck: stateCheck(normalizeQuintState, (spec, runtime) => {
        expect(runtime).toEqual(spec);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
