// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.reaction-hellish-rebuke battle.spell-access-source-scoped-casting
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.REACTION_CASTING_TIME BATTLE.SPELL_ACCESS.SOURCE_SCOPED_CASTING
//
// Plays a Tiefling's Hellish Rebuke in production battles, paid for with the free
// cast or a Spell Slot. battle-runtime-hellish-rebuke.mbt.qnt says what is left out.
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { describe, expect, it } from "vitest";
import {
  answered,
  askedHole,
  begun,
  commandAct,
  openedPlay,
  submitToBattle,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintField,
  quintRecordField,
  quintSet,
  quintStateRecord,
  quintVariantTag,
  quintVariantValue,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  battleFrontierInterruptDecisionForState,
  characterSpellInvocationRefForProcedureRefForTest,
  interruptDecisionFill,
} from "./battle-runtime.test-support.ts";
import { damageSourceFactsAsAsked } from "./damage-source-facts.test-support.ts";
import {
  discoverBattleActs,
  type BattleFill,
  type BattleRuntimeSession,
  type BattleState,
} from "./index.ts";
import { infernalTiefling } from "./infernal-tiefling.test-support.ts";
import {
  spellCasterId as damagerId,
  spellTargetId as tieflingId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
  requireCombatant,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { singleTargetSavingThrowOutcomeFill } from "./unit-profile-admission-spell-fill.test-support.ts";

const MAX_STEPS = 20;
const DAMAGER_HIT_POINTS = 40;
/** The Tiefling takes 1 damage a round. */
const TIEFLING_HIT_POINTS = 40;
const DIE_FACE = 2;
const SLOT_LEVELS = [1, 2] as const;

const PAYMENTS = ["free cast", "level 1 slot", "level 2 slot"] as const;
type Payment = (typeof PAYMENTS)[number];

const driverSchema = {
  init: {},
  doHit: {
    seesDamager: mbtPickSchemas.bool,
    slotSpentEarlier: mbtPickSchemas.bool,
  },
  doRebuke: {
    payment: mbtPickSchemas.unknown,
    saveSucceeded: mbtPickSchemas.bool,
  },
  doDecline: {},
  doNextRound: {},
} as const;

function createHellishRebukeDriver() {
  return defineDriver(driverSchema, () => {
    let table = openedTable();
    return {
      init: () => {
        table = openedTable();
      },
      doHit: (hit) => {
        table = afterHit(table, hit);
      },
      doRebuke: ({ payment, saveSucceeded }) => {
        table = afterRebuke(table, quintPayment(payment), saveSucceeded);
      },
      doDecline: () => {
        table = afterDecision(table, {
          kind: "decline",
          responderId: tieflingId,
        });
      },
      doNextRound: () => {
        table = { session: afterRound(table.session), window: null };
      },
      getState: () => projection(table),
    };
  });
}

type Transaction = NonNullable<Parameters<typeof submitToBattle>[1]>;
type Table = {
  readonly session: BattleRuntimeSession;
  /** The attack that waits for the Tiefling's decision. */
  readonly window: Transaction | null;
};

const openedTable = (): Table => {
  const tiefling = infernalTiefling(
    SLOT_LEVELS.map((spellLevel) => ({ spellLevel, count: 1 })),
  );
  return {
    session: spellBattle({
      casterHp: DAMAGER_HIT_POINTS,
      casterMaxHp: DAMAGER_HIT_POINTS,
      targetHp: TIEFLING_HIT_POINTS,
      targetMaxHp: TIEFLING_HIT_POINTS,
      targetClassLevels: tiefling.classLevels,
      targetUnitRefs: tiefling.characterUnitRefs,
      targetResources: tiefling.resources,
      targetSpellcasting: tiefling.spellcasting,
    }),
    window: null,
  };
};

function afterHit(
  { session }: Table,
  {
    seesDamager,
    slotSpentEarlier,
  }: { readonly seesDamager: boolean; readonly slotSpentEarlier: boolean },
): Table {
  const started = openedPlay(
    slotSpentEarlier ? withSlotSpentThisTurn(session) : session,
  );
  const attack = discoverBattleActs(started.session).find(
    ({ subject }) => subject.tag === "action" && subject.action === "attack",
  );
  if (attack === undefined) throw new Error("Expected the damager's attack.");
  const asked = begun(started, attack);
  const target = askedHole(asked, "targetChoice");
  const aimed = answered(
    asked,
    attackTargetFill(
      target,
      damagerId,
      tieflingId,
      // With nothing left to pay with, the battle asks about no damage source.
      target.damageTakenReactionRequests === undefined
        ? []
        : damageSourceFactsAsAsked(target, {
            nearSourceId: damagerId,
            reactorIds: [tieflingId],
            reactorSeesSource: seesDamager,
          }),
    ),
  );
  if (aimed.pending === null) throw new Error("Expected an Attack Roll.");
  return afterSubmission(
    submitToBattle(aimed.session, aimed.pending.transaction, {
      kind: "ordinarySubject",
      subject: attack.subject,
      fills: [
        attackRollFill(askedHole(aimed, "attackRoll"), {
          total: 17,
          naturalD20: 15,
        }),
      ],
    }),
  );
}

/** Drawn, not played: the Quint module says what it stands for. */
function withSlotSpentThisTurn(
  session: BattleRuntimeSession,
): BattleRuntimeSession {
  const { state } = session;
  return battleRuntimeSessionForTest({
    context: session.context,
    state: {
      ...state,
      currentTurnResources: {
        ...state.currentTurnResources,
        spellSlotUsesThisTurn: [{ kind: "committed", combatantId: tieflingId }],
        levelOnePlusSpellCastsThisTurn: [tieflingId],
      },
    },
  });
}

function afterRebuke(
  table: Table,
  payment: Payment,
  saveSucceeded: boolean,
): Table {
  const choice = offeredRebukes(table.session).find(
    (offered) => offered.payment === payment,
  );
  if (choice === undefined) throw new Error(`Expected the ${payment}.`);
  return afterDecision(table, {
    kind: "resolve",
    responderId: tieflingId,
    choice: {
      kind: "castTriggeredReactionSpell",
      procedureRef: choice.procedureRef,
      fills: choice.holes.map((hole): BattleFill => {
        if (hole.kind === "savingThrowOutcome")
          return singleTargetSavingThrowOutcomeFill(
            hole,
            damagerId,
            saveSucceeded,
          );
        if (hole.kind === "rolledDice")
          return damageRollFillWithGroups(hole, [
            Array.from({ length: askedDice(hole) }, () => DIE_FACE),
          ]);
        throw new Error(`Unexpected question: ${hole.kind}.`);
      }),
    },
  });
}

/** The number of d10s that the battle asks for, which it says in its label. */
function askedDice({ label }: { readonly label: string }): number {
  const dice = /\((\d+)d10-fire\)$/.exec(label)?.[1];
  if (dice === undefined) throw new Error(`Unexpected damage roll: ${label}.`);
  return Number(dice);
}

function afterDecision(
  { session, window }: Table,
  value: Extract<BattleFill, { readonly kind: "interruptDecision" }>["value"],
): Table {
  if (window === null) throw new Error("Expected an open Reaction window.");
  return afterSubmission(
    submitToBattle(session, window, {
      kind: "interruptDecision",
      fill: interruptDecisionFill(
        openDecision(session.state).decisionHole,
        value,
      ),
    }),
  );
}

function afterSubmission(result: ReturnType<typeof submitToBattle>): Table {
  if (result.tag === "settled")
    return { session: result.session, window: null };
  if (result.tag === "needsHoles")
    return {
      session: result.resolution.session,
      window: result.transaction,
    };
  throw new Error(
    result.tag === "invalid"
      ? `Refused: ${result.resolution.message}`
      : `Defect: ${JSON.stringify(result.issue)}`,
  );
}

/** The damager's turn ends, then the Tiefling's, which only rests. */
function afterRound(session: BattleRuntimeSession): BattleRuntimeSession {
  return turnEnded(turnEnded(openedPlay(session))).session;
}

function turnEnded(play: BattlePlay): BattlePlay {
  const act = commandAct(play, "endTurn");
  if (act === undefined) throw new Error("Expected the end of a turn.");
  return begun(play, act);
}

function openDecision(state: BattleState) {
  const decision = battleFrontierInterruptDecisionForState(state);
  if (decision === null) throw new Error("Expected an open Reaction window.");
  return decision;
}

/** What the open window offers the Tiefling, which has no other Reaction. */
function offeredRebukes(session: BattleRuntimeSession) {
  return openDecision(session.state).choices.map((choice) => {
    if (
      choice.kind !== "nestedProcedure" ||
      choice.subject.command !== "castTriggeredReactionSpell"
    )
      throw new Error(`Unexpected Reaction: ${JSON.stringify(choice)}.`);
    const { procedureRef } = choice.subject;
    return {
      procedureRef,
      holes: choice.initialHoles,
      payment: paymentOf(session, procedureRef),
    };
  });
}

function paymentOf(
  session: BattleRuntimeSession,
  procedureRef: Parameters<
    typeof characterSpellInvocationRefForProcedureRefForTest
  >[2],
): Payment {
  const invocation = characterSpellInvocationRefForProcedureRefForTest(
    session,
    tieflingId,
    procedureRef,
  );
  if (invocation.tag === "spellAccessFreeCast") return "free cast";
  if (invocation.tag === "spellSlot") return slotPayment(invocation.slotLevel);
  throw new Error(`Unexpected payment: ${invocation.tag}.`);
}

function slotPayment(slotLevel: number): Payment {
  const payment = PAYMENTS.find((name) => name === `level ${slotLevel} slot`);
  if (payment === undefined)
    throw new Error(`Unexpected slot level: ${slotLevel}.`);
  return payment;
}

type Projection = {
  readonly offered: readonly Payment[];
  readonly freeCastsLeft: number;
  readonly slotsLeft: readonly number[];
  readonly slotSpentThisTurn: boolean;
  readonly levelOnePlusCastThisTurn: boolean;
  readonly reactionAvailable: boolean;
  readonly damagerHitPoints: number;
};

function projection({ session, window }: Table): Projection {
  const { state } = session;
  const tiefling = requireCombatant(state, tieflingId);
  if (tiefling.origin.kind !== "character")
    throw new Error("Expected the Tiefling to be a character.");
  const [freeCast] = tiefling.origin.resources;
  if (freeCast?.usesRemaining === undefined)
    throw new Error("Expected the free cast of Fiendish Legacy.");
  return {
    offered:
      window === null
        ? []
        : offeredRebukes(session)
            .map(({ payment }) => payment)
            .sort(),
    freeCastsLeft: Number(freeCast.usesRemaining),
    slotsLeft: (tiefling.origin.spellcasting?.spellSlots ?? []).map(
      ({ count, expended }) => Number(count) - Number(expended),
    ),
    slotSpentThisTurn: state.currentTurnResources.spellSlotUsesThisTurn.some(
      ({ combatantId }) => combatantId === tieflingId,
    ),
    levelOnePlusCastThisTurn:
      state.currentTurnResources.levelOnePlusSpellCastsThisTurn.includes(
        tieflingId,
      ),
    reactionAvailable: tiefling.reactionAvailable,
    damagerHitPoints: Number(requireCombatant(state, damagerId).hp),
  };
}

function quintPayment(raw: unknown): Payment {
  if (quintVariantTag(raw, "payment") === "FreeLongRestPayment")
    return "free cast";
  const slot = quintStateRecord(quintVariantValue(raw, "OrdinarySlotPayment"));
  return slotPayment(numberFromQuintInt(slot["slotLevel"], "slotLevel"));
}

function quintProjection(raw: unknown): Projection {
  const state = quintStateRecord(raw);
  const resources = quintRecordField(state, "qResources");
  const [freeCastsExpended] = quintMapValues(resources, "freeCastExpended");
  if (freeCastsExpended === undefined)
    throw new Error("Expected one free cast.");
  return {
    offered: quintSet(quintField(state, "qOffered"), "qOffered")
      .map(quintPayment)
      .sort(),
    freeCastsLeft: 1 - freeCastsExpended,
    slotsLeft: quintMapValues(resources, "ordinarySlotUsesRemaining"),
    slotSpentThisTurn: booleanField(state, "qSlotSpentThisTurn"),
    levelOnePlusCastThisTurn: booleanField(state, "qLevelOnePlusCastThisTurn"),
    reactionAvailable:
      numberFromQuintInt(resources["actionsRemaining"], "actionsRemaining") > 0,
    damagerHitPoints: numberFromQuintInt(
      state["qDamagerHitPoints"],
      "qDamagerHitPoints",
    ),
  };
}

/** The values in the order of their keys, which are slot levels or a single key. */
function quintMapValues(
  record: Readonly<Record<string, unknown>>,
  field: string,
): readonly number[] {
  const values = quintField(record, field);
  if (!(values instanceof Map)) throw new Error(`Expected the map ${field}.`);
  return [...values]
    .sort(([left], [right]) => Number(left) - Number(right))
    .map(([, value]) => numberFromQuintInt(value, field));
}

describe("Hellish Rebuke payment MBT", () => {
  it(
    "matches production battles against bounded random MBT traces",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-hellish-rebuke.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createHellishRebukeDriver(),
        maxSteps: MAX_STEPS,
        stateCheck: stateCheck(quintProjection, (spec, runtime) => {
          expect(runtime).toEqual(spec);
          return true;
        }),
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
