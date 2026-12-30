// One readied Ray of Frost against a creature with Shield, released while
// another Wizard casts a Ray of its own at the same creature. That second Ray
// is always native, so it shows what the first one left behind.
import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import { Result } from "effect";
import { armorClassAgainstAttack } from "../battle-reducer/armor-class-collector.ts";
import { currentActorId } from "../battle-reducer/creature-state-leaves.ts";
import type { BattleProcedureRoute } from "../battle-procedure-route.ts";
import type { BattleRuntimeSession } from "../battle-runtime-context.ts";
import { battleRuntimeSessionForTest } from "../battle-runtime-session.test-support.ts";
import {
  battlePendingTransactionEnvelopeForSession,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattlePendingTransaction,
  type BattleRuntimeTransactionOperation,
  type BattleRuntimeTransactionResult,
} from "../battle-runtime-transaction.ts";
import {
  attackRollFill,
  bardicInspirationUnit,
  battleId,
  cantripSpellInvocationRef,
  characterBattleFeatureInitForTest,
  characterSeed,
  damageRollFillWithGroups,
  findAct,
  findHole,
  interruptDecisionFill,
  reactionModifierChoice,
  reactionModifierReductionRollFill,
  reactionModifierUnitRef,
  spellSlotInvocationRef,
  startBattleSessionRight,
  testCharacterD20Statistics,
  unitLibrary,
  wizardSpellcasting,
} from "../battle-runtime.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleInterruptProcedureSelection,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import { combatantId, type CombatantId } from "../identity.ts";
import { classLevel, movementFeet } from "@dnd/shared/types";
import {
  POINT_IN_PLAIN_VIEW,
  spellTargetFill,
} from "../unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "../unit-profile-admission-spell-record.test-support.ts";
import type { resolveCoreReadiedSpell } from "./candidate-ray.ts";

export const READY = combatantId("ready-wizard");
export const TURN = combatantId("turn-wizard");
export const DEFENDER = combatantId("defender");
export const BARD = combatantId("bard");
export const COUNTERSPELLER = combatantId("counterspeller");

export type RayImplementation = {
  readonly implementationId: string;
  readonly resolve: typeof resolveCoreReadiedSpell;
};
type FightOptions = {
  readonly ray: RayImplementation;
  /** What the server has, when that is not the selected implementation. */
  readonly installed?: RayImplementation;
  readonly shieldSlots?: number;
  readonly reactionSpent?: boolean;
  readonly bard?: boolean;
  readonly counterspeller?: boolean;
  readonly unseenAttacker?: boolean;
  readonly turnSpell?: "ray_of_frost" | "magic_missile";
};

const ray = cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage");

function startFight(options: FightOptions): BattleRuntimeSession {
  const cuttingWords = unitLibrary.requireUnit("bard_cutting_words");
  const wizard = (
    id: CombatantId,
    initiative: number,
    prepared: readonly string[],
    slots: Parameters<typeof wizardSpellcasting>[0] = {},
    level = 1,
  ) =>
    characterSeed({
      combatantId: id,
      displayName: id,
      initiative,
      classLevels: [{ className: "wizard", level }],
      attack: null,
      currentHp: 30,
      maxHp: 30,
      d20Statistics: testCharacterD20Statistics({ int: 16 }),
      spellcasting: wizardSpellcasting({
        cantrips: [spellRecord("ray_of_frost")],
        preparedSpells: prepared.map((spell) => spellRecord(spell)),
        ...slots,
      }),
    });
  const session = startBattleSessionRight({
    battleId: battleId("rule-ray-fight"),
    combatants: [
      wizard(READY, 20, []),
      wizard(TURN, 15, ["magic_missile"], {
        spellSlots: [{ spellLevel: 1, count: 1 }],
      }),
      wizard(DEFENDER, 10, ["shield"], {
        spellSlots: [{ spellLevel: 1, count: options.shieldSlots ?? 2 }],
      }),
      ...(options.bard === true
        ? [
            characterSeed({
              combatantId: BARD,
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
          ]
        : []),
      ...(options.counterspeller === true
        ? [
            wizard(
              COUNTERSPELLER,
              1,
              ["counterspell"],
              { spellSlots: [{ spellLevel: 3, count: 1 }] },
              5,
            ),
          ]
        : []),
    ],
  });
  if (options.reactionSpent !== true) return session;
  const defender = session.state.combatants.get(DEFENDER);
  assert(defender);
  return battleRuntimeSessionForTest({
    ...session,
    state: {
      ...session.state,
      combatants: new Map(session.state.combatants).set(DEFENDER, {
        ...defender,
        reactionAvailable: false,
      }),
    },
  });
}

export function rayFight(options: FightOptions) {
  let session = startFight(options);
  let transaction: BattlePendingTransaction | null = null;
  let calls = 0;
  const { implementationId } = options.ray;
  const resolver =
    ({ resolve }: RayImplementation): BattleProcedureRoute["resolve"] =>
    ({ input, interruptRouteOptions }) => {
      const { subject } = input;
      assert(
        subject.tag === "runtimeCommand" &&
          subject.command === "releaseReadiedSpell",
      );
      calls += 1;
      return resolve({ ...input, subject }, interruptRouteOptions);
    };
  const installed = (one: RayImplementation) =>
    new Map([[one.implementationId, resolver(one)]]);
  const dependencies = installed(options.installed ?? options.ray);

  function accept(result: BattleRuntimeTransactionResult) {
    assert(
      result.tag === "needsHoles" || result.tag === "settled",
      `Refused: ${result.resolution.tag === "invalid" ? result.resolution.message : result.tag}`,
    );
    session = result.resolution.session;
    transaction = result.tag === "needsHoles" ? result.transaction : null;
  }
  const submit = (operation: BattleRuntimeTransactionOperation) =>
    settleBattleRuntimeTransaction({
      session,
      transaction,
      operation,
      interruptProcedureDeployment: {
        dependencies,
        selectOfferedInterruptProcedure: (subject) =>
          subject.tag === "runtimeCommand" &&
          subject.command === "releaseReadiedSpell"
            ? implementationId
            : undefined,
      },
    });

  function frontier() {
    if (transaction === null) return undefined;
    const pending = battlePendingTransactionEnvelopeForSession(
      transaction,
      session,
    );
    assert(pending.tag === "valid", pending.tag);
    return pending.envelope.frontier;
  }
  function holes() {
    const now = frontier();
    assert(now?.kind === "holes", `Expected a question, got ${now?.kind}`);
    return now;
  }
  function window() {
    const now = frontier();
    assert(
      now?.kind === "interruptDecision",
      `Expected a Reaction window, got ${now?.kind}`,
    );
    return now;
  }
  /** The table has nothing to report about a casting unless a scene says so. */
  function skipCastingFacts() {
    for (;;) {
      const now = frontier();
      if (now?.kind !== "holes") return;
      const facts = now.holes.find(({ kind }) => kind === "targetSpatialFacts");
      if (facts === undefined) return;
      accept(
        submit({
          kind: "ordinarySubject",
          subject: now.replaySubject,
          fills: [
            {
              kind: "targetSpatialFacts",
              holeId: facts.holeId,
              spatialFacts: [],
            },
          ],
        }),
      );
    }
  }
  function answer(fill: BattleFill) {
    accept(
      submit({
        kind: "ordinarySubject",
        subject: holes().replaySubject,
        fills: [fill],
      }),
    );
    skipCastingFacts();
  }
  function start(subject: BattleSubject) {
    accept(submit({ kind: "ordinarySubject", subject, fills: [] }));
    skipCastingFacts();
  }
  const hole = <Kind extends BattleHole["kind"]>(kind: Kind) =>
    findHole(holes().holes, kind);
  function decide(
    responderId: CombatantId,
    choice?: BattleInterruptProcedureSelection,
  ) {
    accept(
      submit({
        kind: "interruptDecision",
        fill: interruptDecisionFill(
          window().decisionHole,
          choice === undefined
            ? { kind: "decline", responderId }
            : { kind: "resolve", responderId, choice },
        ),
      }),
    );
  }
  function castChoice(reactorId: CombatantId) {
    const choice = window().choices.find(
      (one) =>
        one.kind === "nestedProcedure" &&
        one.subject.command === "castTriggeredReactionSpell" &&
        one.subject.reactorId === reactorId,
    );
    assert(
      choice?.kind === "nestedProcedure" &&
        choice.subject.command === "castTriggeredReactionSpell",
      `${reactorId} is offered no spell`,
    );
    return { choice, procedureRef: choice.subject.procedureRef };
  }
  function creature(id: CombatantId) {
    const found = session.state.combatants.get(id);
    assert(found?.origin.kind === "character");
    return { ...found, origin: found.origin };
  }
  const endTurn = () =>
    start(
      findAct(session, {
        tag: "runtimeCommand",
        command: "endTurn",
        actorId: currentActorId(session.state),
      }).subject,
    );
  const castAtDefender = (
    casterId: CombatantId,
    mode: Extract<BattleSubject, { tag: "actionSpell" }>["mode"],
  ) =>
    start(
      findAct(session, {
        tag: "actionSpell",
        actorId: casterId,
        invocation: ray,
        mode,
      }).subject,
    );
  function target(casterId: CombatantId, unseen = false) {
    const fill = spellTargetFill(
      hole("targetChoice"),
      "ray_of_frost",
      casterId,
      DEFENDER,
    );
    answer(
      unseen
        ? {
            ...fill,
            spatialFacts: [
              ...(fill.spatialFacts ?? []),
              {
                kind: "attackTargetCannotSeeAttacker",
                attackerId: casterId,
                targetId: DEFENDER,
              },
            ],
          }
        : fill,
    );
  }
  /** Three darts, all at the defender. */
  function throwDarts() {
    start(
      findAct(session, {
        tag: "actionSpell",
        actorId: TURN,
        invocation: spellSlotInvocationRef(
          "magic_missile",
          1,
          "repeatedDamageAllocation",
        ),
        mode: { tag: "cast" },
      }).subject,
    );
    const { holeId, allocationCount, sourceProcedureRef } = hole(
      "spellTargetAllocation",
    );
    answer({
      kind: "spellTargetAllocation",
      holeId,
      value: { allocations: [{ targetId: DEFENDER, count: allocationCount }] },
      spatialFacts: [
        {
          kind: "spellTarget",
          casterId: TURN,
          targetId: DEFENDER,
          sourceProcedureRef,
        },
      ],
    });
  }

  return {
    /** Ready, end the turn, cast the native Ray and release the held one. */
    openRayRoll() {
      castAtDefender(READY, { tag: "ready", trigger: "spellCast" });
      endTurn();
      if (options.turnSpell === "magic_missile") throwDarts();
      else {
        castAtDefender(TURN, { tag: "cast" });
        target(TURN);
      }
      const release = window().choices.find(
        (one) =>
          one.kind === "nestedProcedure" &&
          one.subject.command === "releaseReadiedSpell",
      );
      assert(
        release?.kind === "nestedProcedure" &&
          release.subject.command === "releaseReadiedSpell",
      );
      decide(READY, {
        kind: "releaseReadiedSpell",
        procedureRef: release.subject.procedureRef,
        fills: [],
      });
      target(READY, options.unseenAttacker);
    },
    roll(natural: number) {
      const question = hole("attackRoll");
      assert.equal(question.attackBonus, 5);
      const mode = question.rollMode ?? "normal";
      answer(
        attackRollFill(question, {
          total: natural + 5,
          ...(mode === "normal"
            ? { naturalD20: natural }
            : {
                rollMode: mode,
                rolledD20s: { first: natural, second: natural },
              }),
        }),
      );
      return mode;
    },
    damage(...dice: readonly number[]) {
      answer(damageRollFillWithGroups(hole("rolledDice"), [dice]));
    },
    castShield(counterspellerSees = false) {
      const { choice, procedureRef } = castChoice(DEFENDER);
      const facts = choice.initialHoles.find(
        ({ kind }) => kind === "targetSpatialFacts",
      );
      const [request] =
        facts?.kind === "targetSpatialFacts" &&
        "spellCastReactionRequests" in facts
          ? (facts.spellCastReactionRequests ?? [])
          : [];
      decide(DEFENDER, {
        kind: "castTriggeredReactionSpell",
        procedureRef,
        fills:
          facts === undefined
            ? []
            : [
                {
                  kind: "targetSpatialFacts",
                  holeId: facts.holeId,
                  spatialFacts:
                    request === undefined
                      ? []
                      : [
                          {
                            kind: "spellCasterWithinReactionRange",
                            reactorId: request.reactorId,
                            casterId: request.casterId,
                            sourceProcedureRef: request.sourceProcedureRef,
                            rangeFeet: movementFeet(60),
                            reactorCanSeeCaster: counterspellerSees,
                          },
                        ],
                },
              ],
      });
    },
    counterspell(shieldSaves: boolean) {
      const { choice, procedureRef } = castChoice(COUNTERSPELLER);
      const save = findHole(choice.initialHoles, "savingThrowOutcome");
      decide(COUNTERSPELLER, {
        kind: "castTriggeredReactionSpell",
        procedureRef,
        fills: [
          ...choice.initialHoles.flatMap((one): BattleFill[] =>
            one.kind === "targetSpatialFacts"
              ? [
                  {
                    kind: "targetSpatialFacts",
                    holeId: one.holeId,
                    spatialFacts: [],
                  },
                ]
              : [],
          ),
          {
            kind: "savingThrowOutcome",
            holeId: save.holeId,
            value: {
              outcomes: [
                {
                  targetId: DEFENDER,
                  succeeded: shieldSaves,
                  withoutRoll: true,
                },
              ],
            },
          },
        ],
      });
    },
    cutWords(die: number) {
      const choice = reactionModifierChoice(
        window().choices,
        "bard_cutting_words",
        "attackRollReduction",
      );
      decide(BARD, {
        kind: "reactionRollOrDamageReduction",
        procedureRef: choice.modifier.procedureRef,
        modifierKind: "attackRollReduction",
        fills: [reactionModifierReductionRollFill(choice, die)],
        sightFacts: POINT_IN_PLAIN_VIEW,
      });
    },
    decline: (id: CombatantId) => decide(id),
    endTurn,
    castAtDefender(casterId: CombatantId) {
      castAtDefender(casterId, { tag: "cast" });
      target(casterId);
    },
    /** What a holder of another implementation is told about this save. */
    refusalOf(another: RayImplementation) {
      const saved = Result.getOrThrow(
        retainBattleRuntimeContinuation(session, transaction),
      );
      const reopened = restoreBattleRuntimeContinuation(
        structuredClone(saved),
        undefined,
        installed(another),
      );
      return Result.isFailure(reopened) ? reopened.failure : "reopened";
    },
    /** Saves, and goes on from the save as another holder of it would. */
    restart() {
      const before = frontier();
      const { state } = session;
      const saved = Result.getOrThrow(
        retainBattleRuntimeContinuation(session, transaction),
      );
      const reopen = (known: typeof dependencies) =>
        restoreBattleRuntimeContinuation(
          structuredClone(saved),
          undefined,
          known,
        );
      const withoutRay = reopen(new Map());
      const restored = Result.getOrThrow(reopen(dependencies));
      ({ session, transaction } = restored);
      assert(isDeepStrictEqual(session.state, state));
      assert(isDeepStrictEqual(frontier(), before));
      return Result.isFailure(withoutRay) ? withoutRay.failure : "reopened";
    },
    calls: () => calls,
    subject: () => holes().replaySubject,
    view() {
      const defender = creature(DEFENDER);
      const now = frontier();
      const slots = defender.origin.spellcasting?.spellSlots ?? [];
      return {
        turn: currentActorId(session.state),
        asks:
          now === undefined || now.kind === "acts"
            ? "acts"
            : now.kind === "holes"
              ? now.holes.map(({ kind }) => kind).join()
              : now.trigger,
        offers:
          now?.kind === "interruptDecision"
            ? now.choices
                .map((choice) =>
                  choice.kind === "reactionModifier"
                    ? `${choice.responderId}:${choice.modifier.kind}`
                    : `${"reactorId" in choice.subject ? choice.subject.reactorId : ""}:${choice.subject.command}`,
                )
                .sort()
            : [],
        armorClass: armorClassAgainstAttack(session.state, defender, "none"),
        hp: Number(defender.hp),
        reaction: defender.reactionAvailable,
        slotsSpent: slots.reduce((sum, { expended }) => sum + expended, 0),
      };
    },
    session: () => session,
  };
}
