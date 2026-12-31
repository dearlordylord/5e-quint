import { discoverBattleActs, sameBattleSubject } from "./index.ts";
import {
  armorClass,
  abilityModifier,
} from "@dnd/shared-algebras/armor-class-algebra";
import { armorClassAgainstAttack } from "./battle-reducer/armor-class-collector.ts";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { expect, test } from "vitest";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import {
  settleBattleRuntimeTransaction,
  battlePendingTransactionEnvelopeForSession,
} from "./battle-runtime-transaction.ts";
import {
  castReactionSpell,
  reopenedCast,
} from "./spell-cast-reactions.test-support.ts";
import {
  defineDriver,
  quintStateRecord,
  quintField,
  numberFromQuintInt,
  booleanField,
  stringLiteralField,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  battleId,
  characterSeed,
  testCharacterD20Statistics,
  characterAttackSubjectForTest,
  fighterId,
  wizardId,
  startBattleSessionRight,
  recklessAttackFeature,
  supportedBattleUnitRef,
  unitLibrary,
  wizardSpellcasting,
  findHole,
  unitFeatureDecisionFill,
  interruptDecisionFill,
  simultaneousEffectOrderFill,
  triggeredUseDecisionFill,
  damageRollFillWithGroups,
} from "./battle-runtime.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleRuntimeTransactionResult,
} from "./index.ts";

const phases = ["roll", "shield", "damage", "done"] as const;
const brutals = ["available", "pending", "spent"] as const;
type Projection = {
  phase: (typeof phases)[number];
  hp: number;
  slot: number;
  reaction: boolean;
  brutal: (typeof brutals)[number];
  rolled: boolean;
  actionSpent: boolean;
  rejected: number;
  total: number;
};

function session() {
  const initial = startBattleSessionRight({
    battleId: battleId("c1-brutal-shield"),
    combatants: [
      characterSeed({
        combatantId: fighterId,
        initiative: 20,
        currentHp: 200,
        maxHp: 200,
        classLevels: [{ className: "barbarian", level: 9 }],
        unitFeatures: [recklessAttackFeature()],
        characterUnitRefs: [
          supportedBattleUnitRef(
            unitLibrary.requireUnit("barbarian_brutal_strike"),
          ),
        ],
      }),
      characterSeed({
        combatantId: wizardId,
        initiative: 10,
        d20Statistics: testCharacterD20Statistics({
          str: 16,
          dex: 10,
        }),
        currentHp: 200,
        maxHp: 200,
        spellcasting: wizardSpellcasting({
          preparedSpells: [spellRecord("shield")],
          spellSlots: [{ spellLevel: 1, count: 1 }],
        }),
      }),
    ],
  });
  const target = initial.state.combatants.get(wizardId);
  if (target?.origin.kind !== "character")
    throw new Error("Expected the Shield caster.");
  const base = {
    kind: "ability_sum",
    base: armorClass(10),
    abilityModifiers: ["dex"],
    source: "default_unarmored",
  } as const;
  const battle = battleRuntimeSessionWithState(initial, {
    ...initial.state,
    combatants: new Map(initial.state.combatants).set(wizardId, {
      ...target,
      armorClass: {
        ...target.armorClass,
        base,
        abilityModifiers: {
          ...target.armorClass.abilityModifiers,
          dex: abilityModifier(0),
        },
      },
      origin: {
        ...target.origin,
        unarmoredArmorClassBases: { shielded: base, unshielded: base },
      },
    }),
  });
  const defender = battle.state.combatants.get(wizardId);
  if (defender === undefined) throw new Error("Expected Shield caster.");
  expect(armorClassAgainstAttack(battle.state, defender, "none")).toBe(10);
  return battle;
}

function table(saved: boolean) {
  let current = session();
  let transaction: Parameters<
    typeof settleBattleRuntimeTransaction
  >[0]["transaction"] = null;
  let latest: BattleRuntimeTransactionResult;
  let rejected = 0;
  let total = 0;
  const subject = characterAttackSubjectForTest(
    current.state,
    fighterId,
    "Longsword",
  );
  const commit = (
    operation: Parameters<
      typeof settleBattleRuntimeTransaction
    >[0]["operation"],
  ) => {
    const result = settleBattleRuntimeTransaction({
      session: current,
      transaction,
      operation,
    });
    if (result.tag !== "needsHoles" && result.tag !== "settled")
      throw new Error(`Unexpected refusal: ${JSON.stringify(result)}`);
    latest = result;
    if (result.tag === "settled") {
      current = result.session;
      transaction = null;
    } else {
      current = result.resolution.session;
      transaction = result.transaction;
      if (saved)
        ({ session: current, transaction } = reopenedCast({
          session: current,
          transaction,
        }));
    }
  };
  function frontier() {
    if (transaction === null) throw new Error("Expected pending questions.");
    const published = battlePendingTransactionEnvelopeForSession(
      transaction,
      current,
    );
    if (published.tag !== "valid")
      throw new Error("Expected the current owner's frontier.");
    return published.envelope.frontier;
  }
  const hole = <K extends BattleHole["kind"]>(kind: K) => {
    const asked = frontier();
    if (asked.kind !== "holes")
      throw new Error(`Expected an ordinary ${kind} question.`);
    return findHole(asked.holes, kind);
  };
  const answer = (fill: BattleFill | null = null) =>
    commit({ kind: "ordinarySubject", subject, answer: fill });
  const offered = discoverBattleActs(current).find((act) =>
    sameBattleSubject(act.subject, subject),
  );
  if (offered === undefined)
    throw new Error("Expected the authored attack offer");
  const targetQuestion = findHole(offered.initialHoles, "targetChoice");
  const initialState = current.state;
  const firstRefusal = settleBattleRuntimeTransaction({
    session: current,
    transaction: null,
    operation: {
      kind: "ordinarySubject",
      subject,
      answer: {
        kind: "concentrationSavingThrow",
        holeId: targetQuestion.holeId,
        value: { succeeded: true, withoutRoll: true },
      },
    },
  });
  expect(firstRefusal.tag).toBe("invalid");
  if (firstRefusal.tag !== "invalid" || firstRefusal.transaction === null)
    throw new Error("Expected an owner after the first refused answer");
  expect(firstRefusal.resolution.session.state).toEqual(initialState);
  current = firstRefusal.resolution.session;
  transaction = firstRefusal.transaction;
  if (saved)
    ({ session: current, transaction } = reopenedCast({
      session: current,
      transaction,
    }));
  expect(hole("targetChoice").holeId).toBe(targetQuestion.holeId);
  answer();
  answer(attackTargetFill(hole("targetChoice"), fighterId, wizardId));
  answer(unitFeatureDecisionFill(hole("unitFeatureDecision"), "use"));
  const roll = (value: number, mode: "normal" | "advantage") => {
    const asked = hole("attackRoll");
    const activation = asked.ongoingFeatureActivations?.[0];
    if (activation === undefined)
      throw new Error("Reckless must be available to this first roll.");
    const natural = value - Number(asked.attackBonus);
    expect(natural).toBeGreaterThanOrEqual(1);
    expect(natural).toBeLessThanOrEqual(20);
    return attackRollFill(asked, {
      total: value,
      naturalD20: natural,
      rollMode: mode,
      activatedOngoingFeatureProcedureRef: activation.procedureRef,
    });
  };
  return {
    invalid() {
      const before = current.state;
      const result = settleBattleRuntimeTransaction({
        session: current,
        transaction,
        operation: {
          kind: "ordinarySubject",
          subject,
          answer: roll(15, "advantage"),
        },
      });
      expect(result).toMatchObject({
        tag: "invalid",
        resolution: { reason: "invalidFill" },
      });
      expect(result.resolution.session.state).toEqual(before);
      if (result.tag !== "invalid")
        throw new Error("Expected the first Advantage answer to be refused.");
      current = result.resolution.session;
      transaction = result.transaction;
      if (saved && transaction !== null)
        ({ session: current, transaction } = reopenedCast({
          session: current,
          transaction,
        }));
      expect(hole("attackRoll")).toMatchObject({ kind: "attackRoll" });
      rejected++;
    },
    roll(value: number) {
      answer(roll(value, "normal"));
      total = value;
    },
    shield() {
      const asked = frontier();
      if (asked.kind !== "interruptDecision")
        throw new Error("Expected Shield's attackHit window.");
      commit({
        kind: "interruptDecision",
        fill: interruptDecisionFill(
          asked.decisionHole,
          castReactionSpell(wizardId, current.state),
        ),
      });
    },
    damage() {
      const order = simultaneousEffectOrderFill(
        hole("simultaneousEffectOrder"),
      );
      answer(order);
      const acceptedState = current.state;
      const refused = settleBattleRuntimeTransaction({
        session: current,
        transaction,
        operation: {
          kind: "ordinarySubject",
          subject,
          answer: {
            kind: "concentrationSavingThrow",
            holeId: order.holeId,
            value: { succeeded: true, withoutRoll: true },
          },
        },
      });
      expect(refused.tag).toBe("invalid");
      if (refused.tag !== "invalid")
        throw new Error("Expected the next answer to be refused");
      expect(refused.resolution.session.state).toEqual(acceptedState);
      current = refused.resolution.session;
      transaction = refused.transaction;
      if (transaction === null)
        throw new Error("Expected the accepted order owner");
      if (saved)
        ({ session: current, transaction } = reopenedCast({
          session: current,
          transaction,
        }));
      expect(hole("triggeredUseDecision").kind).toBe("triggeredUseDecision");
      answer(
        triggeredUseDecisionFill(
          hole("triggeredUseDecision"),
          "hamstring_blow",
        ),
      );
      const dice = hole("rolledDice");
      expect(dice).toMatchObject({
        attackDamageRiders: [
          expect.objectContaining({
            optional: false,
            damage: { dice: 1, dieSize: 10, damageType: "slashing" },
          }),
        ],
      });
      answer(damageRollFillWithGroups(dice, [[3], [3]]));
    },
    project(): Projection {
      const target = current.state.combatants.get(wizardId);
      if (
        target?.origin.kind !== "character" ||
        target.origin.spellcasting === undefined
      )
        throw new Error("Expected the Shield caster's slots.");
      const asked = transaction === null ? null : frontier();
      const phase =
        latest.tag === "settled"
          ? "done"
          : asked?.kind === "interruptDecision"
            ? "shield"
            : asked?.kind === "holes" &&
                asked.holes.some((h) => h.kind === "attackRoll")
              ? "roll"
              : "damage";
      return {
        phase,
        hp: Number(target.hp),
        slot: Number(target.origin.spellcasting.spellSlots[0].expended),
        reaction: target.reactionAvailable,
        brutal: current.state.currentTurnResources.brutalStrike.kind,
        rolled: current.state.currentTurnResources.attackRollMadeThisTurn,
        actionSpent: current.state.currentTurnResources.actionTakenThisTurn,
        rejected,
        total,
      };
    },
  };
}

const check = stateCheck(
  (raw: unknown): Projection => {
    const b = quintStateRecord(quintField(quintStateRecord(raw), "battle"));
    const n = (key: string) => numberFromQuintInt(quintField(b, key), key);
    return {
      phase: stringLiteralField(b, "phase", phases),
      hp: n("hp"),
      slot: n("slot"),
      reaction: booleanField(b, "reaction"),
      brutal: stringLiteralField(b, "brutal", brutals),
      rolled: booleanField(b, "rolled"),
      actionSpent: booleanField(b, "actionSpent"),
      rejected: n("rejected"),
      total: n("total"),
    };
  },
  (expected, actual) => {
    expect(actual).toEqual(expected);
    return true;
  },
);

test.each(
  [false, true].flatMap((saved) =>
    [false, true].map((hit) => ({ saved, hit })),
  ),
)(
  "Quint ordinary Brutal Strike through Shield %j",
  async ({ saved, hit }) => {
    const driver = defineDriver(
      {
        init: {},
        doInvalid: {},
        doHitRoll: {},
        doMissRoll: {},
        doShield: {},
        doDamage: {},
      },
      () => {
        let battle: ReturnType<typeof table>;
        return {
          init: () => {
            battle = table(saved);
          },
          doInvalid: () => battle.invalid(),
          doHitRoll: () => battle.roll(15),
          doMissRoll: () => battle.roll(14),
          doShield: () => battle.shield(),
          doDamage: () => battle.damage(),
          getState: () => battle.project(),
        };
      },
    );
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-brutal-shield.mbt.qnt",
      ),
      init: "init",
      step: hit ? "hitStep" : "missStep",
      maxSteps: hit ? 4 : 3,
      needsAllSteps: true,
      driver,
      stateCheck: check,
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
