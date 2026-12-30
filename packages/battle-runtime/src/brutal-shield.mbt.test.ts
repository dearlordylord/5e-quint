import { armorClassAgainstAttack } from "./battle-reducer/armor-class-collector.ts";
import { Result } from "effect";
import * as orderedHit from "./ordered-hit.ts";
import * as retainedAttack from "./ordinary-attack-core.ts";
import * as attackResolution from "./battle-reducer/attack-resolution.ts";
import { invalidResult } from "./battle-reducer/result-helpers.ts";
import type { ResumeInterruptContinuation } from "./battle-reducer/interrupt-lifecycle.ts";
import {
  armorClass,
  abilityModifier,
} from "@dnd/shared-algebras/armor-class-algebra";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { expect, test, vi, afterEach } from "vitest";
import * as brutal from "./battle-reducer/brutal-strike-attack-roll.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import {
  settleBattleRuntimeTransaction,
  battlePendingTransactionEnvelopeForSession,
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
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

afterEach(() => vi.restoreAllMocks());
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

function session(baseAc: 10 | 12 = 10) {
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
          dex: baseAc === 10 ? 10 : 14,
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
          dex: abilityModifier(baseAc === 10 ? 0 : 2),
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
  expect(armorClassAgainstAttack(battle.state, defender, "none")).toBe(baseAc);
  return battle;
}

function table(saved: boolean, retained = false, baseAc: 10 | 12 = 10) {
  let current = session(baseAc);
  const submittedRolls: {
    total: number;
    bonus: number;
    natural: number;
    mode: string;
  }[] = [];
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
    ordinaryProcedureReturn?: ResumeInterruptContinuation,
  ) => {
    const result = settleBattleRuntimeTransaction({
      session: current,
      transaction,
      operation,
      ...(retained ? { ordinaryAttackCore: true as const } : {}),
      ...(ordinaryProcedureReturn === undefined
        ? {}
        : { ordinaryProcedureReturn }),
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
  const currentFrontier = () => {
    if (transaction === null) throw new Error("Expected pending questions.");
    const published = battlePendingTransactionEnvelopeForSession(
      transaction,
      current,
    );
    if (published.tag !== "valid")
      throw new Error(
        `Expected the current owner's questions: ${published.tag}`,
      );
    return published.envelope.frontier;
  };
  const hole = <K extends BattleHole["kind"]>(kind: K) => {
    const frontier = currentFrontier();
    if (frontier.kind !== "holes")
      throw new Error(`Expected an ordinary ${kind} question.`);
    return findHole(frontier.holes, kind);
  };
  const answer = (...fills: readonly BattleFill[]) =>
    commit({ kind: "ordinarySubject", subject, fills });
  answer();
  answer(attackTargetFill(hole("targetChoice"), fighterId, wizardId));
  answer(unitFeatureDecisionFill(hole("unitFeatureDecision"), "use"));
  const roll = (value: number, mode: "normal" | "advantage") => {
    const asked = hole("attackRoll");
    const activation = asked.ongoingFeatureActivations?.[0];
    if (activation === undefined)
      throw new Error("Reckless must be available to this first roll.");
    // The unchanged Quint model uses AC10; only the supplied total is translated.
    const physicalTotal = value + baseAc - 10;
    const natural = physicalTotal - Number(asked.attackBonus);
    submittedRolls.push({
      total: physicalTotal,
      bonus: Number(asked.attackBonus),
      natural,
      mode,
    });
    expect(natural).toBeGreaterThan(1);
    expect(natural).toBeLessThan(20);
    return attackRollFill(asked, {
      total: physicalTotal,
      naturalD20: natural,
      rollMode: mode,
      activatedOngoingFeatureProcedureRef: activation.procedureRef,
    });
  };
  const shieldOperation = () => {
    if (
      latest.tag !== "needsHoles" ||
      latest.resolution.envelope.frontier.kind !== "interruptDecision"
    )
      throw new Error("Expected Shield's attackHit window.");
    return {
      kind: "interruptDecision" as const,
      fill: interruptDecisionFill(
        latest.resolution.envelope.frontier.decisionHole,
        castReactionSpell(wizardId, current.state),
      ),
    };
  };
  return {
    observedRolls() {
      return submittedRolls;
    },
    pending() {
      return { session: current, transaction, subject };
    },
    shieldOperation,
    published() {
      return latest;
    },
    invalid() {
      const before = current.state;
      const result = settleBattleRuntimeTransaction({
        session: current,
        transaction,
        ...(retained ? { ordinaryAttackCore: true as const } : {}),
        operation: {
          kind: "ordinarySubject",
          subject,
          fills: [roll(15, "advantage")],
        },
      });
      expect(result).toMatchObject({
        tag: "invalid",
        resolution: { reason: "invalidFill" },
      });
      expect(result.resolution.session.state).toEqual(before);
      if (result.tag !== "invalid")
        throw new Error("Expected the first Advantage answer to be refused.");
      expect(result.resolution.message).toMatch(
        /Brutal Strike requires Advantage to forgo/,
      );
      rejected++;
    },
    roll(value: number) {
      answer(roll(value, "normal"));
      total = value;
    },
    shield(ordinaryProcedureReturn?: ResumeInterruptContinuation) {
      commit(shieldOperation(), ordinaryProcedureReturn);
    },
    order() {
      answer(simultaneousEffectOrderFill(hole("simultaneousEffectOrder")));
    },
    invalidOrderTail() {
      const before = transaction;
      const order = simultaneousEffectOrderFill(
        hole("simultaneousEffectOrder"),
      );
      const refused = settleBattleRuntimeTransaction({
        session: current,
        transaction,
        ...(retained ? { ordinaryAttackCore: true as const } : {}),
        operation: {
          kind: "ordinarySubject",
          subject,
          fills: [
            order,
            {
              kind: "concentrationSavingThrow",
              holeId: order.holeId,
              value: { succeeded: true, withoutRoll: true },
            },
          ],
        },
      });
      expect(refused).toMatchObject({
        tag: "invalid",
        resolution: {
          reason: "invalidFill",
          message: expect.stringMatching(
            /No open question asks for this Concentration/,
          ),
        },
      });
      if (refused.tag !== "invalid" || refused.transaction === null)
        throw new Error("Expected the accepted order's retry owner.");
      expect(refused.transaction).not.toBe(before);
      expect(refused.resolution.envelope.frontier.kind).toBe("holes");
      if (refused.resolution.envelope.frontier.kind !== "holes")
        throw new Error("Expected questions after the accepted order.");
      const continuation = retainBattleRuntimeContinuation(
        refused.resolution.session,
        refused.transaction,
      );
      if (Result.isFailure(continuation)) throw new Error(continuation.failure);
      const kept = continuation.success.pending?.fills ?? [];
      expect(kept).toContainEqual(order);
      expect(kept.some(({ kind }) => kind === "attackRoll")).toBe(true);
      expect(kept.some(({ kind }) => kind === "targetChoice")).toBe(true);
      console.log("D2 retry retained prefix", {
        saved,
        retained,
        fills: kept.map(({ kind, holeId }) => ({ kind, holeId })),
        offered: refused.resolution.envelope.frontier.holes.map(
          ({ kind }) => kind,
        ),
      });
      latest = refused;
      current = refused.resolution.session;
      transaction = refused.transaction;
      if (saved)
        ({ session: current, transaction } = reopenedCast({
          session: current,
          transaction,
        }));
    },
    damage() {
      const frontier = currentFrontier();
      if (
        frontier.kind === "holes" &&
        frontier.holes.some((h) => h.kind === "simultaneousEffectOrder")
      )
        answer(simultaneousEffectOrderFill(hole("simultaneousEffectOrder")));
      answer(
        triggeredUseDecisionFill(
          hole("triggeredUseDecision"),
          "hamstring_blow",
        ),
      );
      const dice = hole("rolledDice");
      expect(dice.label).toMatch(/1d8\+1d10\+3/);
      answer(damageRollFillWithGroups(dice, [[3], [3]]));
    },
    project(): Projection {
      const target = current.state.combatants.get(wizardId);
      if (
        target?.origin.kind !== "character" ||
        target.origin.spellcasting === undefined
      )
        throw new Error("Expected the Shield caster's slots.");
      const phase =
        latest.tag === "settled"
          ? "done"
          : latest.tag === "needsHoles" &&
              latest.resolution.envelope.frontier.kind === "interruptDecision"
            ? "shield"
            : latest.tag === "needsHoles" &&
                latest.resolution.envelope.frontier.kind === "holes" &&
                latest.resolution.envelope.frontier.holes.some(
                  (h) => h.kind === "attackRoll",
                )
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
  ([10, 12] as const).flatMap((baseAc) =>
    [false, true].flatMap((retained) =>
      [false, true].flatMap((saved) =>
        [false, true].map((hit) => ({ baseAc, retained, saved, hit })),
      ),
    ),
  ),
)(
  "E1 Quint ordinary retained attack through Shield %j",
  async ({ baseAc, retained, saved, hit }) => {
    let observed: ReturnType<typeof table> | undefined;
    const shared = vi.spyOn(orderedHit, "resolveOrderedHit");
    const selected = vi.spyOn(retainedAttack, "startOrdinaryAttackCore");
    const validator = vi.spyOn(brutal, "brutalStrikeAttackRollIssue");
    const selection = vi.spyOn(brutal, "brutalStrikeOnAttackRoll");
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
            battle = table(saved, retained, baseAc);
            observed = battle;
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
    console.info("E1 legal Shield boundary", {
      baseAc,
      retained,
      saved,
      hit,
      rolls: observed?.observedRolls(),
    });
    if (retained) {
      expect(selected).toHaveBeenCalled();
      expect(
        selection.mock.calls.some(
          ([input]) => input.state.currentTurnResources.attackRollMadeThisTurn,
        ),
      ).toBe(false);
    } else expect(selected).not.toHaveBeenCalled();
    expect(shared).not.toHaveBeenCalled();
    expect(validator).toHaveBeenCalled();
    const inputs = validator.mock.calls.map(([input]) => ({
      pending: input.state.currentTurnResources.brutalStrike.kind,
      rolled: input.state.currentTurnResources.attackRollMadeThisTurn,
      activation: input.activation !== null,
      requiredMode: input.requiredRollMode,
      d20: input.attackRoll.d20TestRoll.tag,
    }));
    expect(
      inputs.some(
        (input) =>
          input.pending === "available" &&
          input.activation &&
          input.d20 === "multiple",
      ),
    ).toBe(true);
    expect(
      inputs.some(
        (input) =>
          input.pending === "available" &&
          input.activation &&
          input.d20 === "single",
      ),
    ).toBe(true);
    console.info("C1 validator entries", {
      initial: inputs.filter((input) => !input.rolled).length,
      returned: inputs.filter((input) => input.rolled).length,
      returnedWithoutActivation: inputs.filter(
        (input) => input.rolled && !input.activation,
      ).length,
    });
  },
  MBT_TEST_TIMEOUT_MS,
);

test.each(
  [false, true].flatMap((saved) => [14, 15].map((total) => ({ saved, total }))),
)(
  "D1 ordinary owner receives the actual Shield return %j",
  ({ saved, total }) => {
    const battle = table(saved);
    battle.invalid();
    battle.roll(total);
    const hitCheck = vi.spyOn(
      attackResolution,
      "attackRollHitsWithCriticalThreshold",
    );
    const returnToOwner = vi.fn<ResumeInterruptContinuation>((returned) => {
      expect(returned.handledInterruptOccurrence.trigger).toBe("attackHit");
      expect(returned.state.interruptStack).toHaveLength(0);
      const target = returned.state.combatants.get(wizardId);
      expect(target?.reactionAvailable).toBe(false);
      if (target?.origin.kind !== "character")
        throw new Error("Expected Shield caster.");
      expect(target.origin.spellcasting?.spellSlots[0].expended).toBe(1);
      expect(returned.state.currentTurnResources.brutalStrike.kind).toBe(
        "pending",
      );
      expect(returned.state.currentTurnResources.attackRollMadeThisTurn).toBe(
        true,
      );
      return invalidResult(
        returned.state,
        "invalidFill",
        "D1 owner handback reached",
      );
    });
    expect(() => battle.shield(returnToOwner)).toThrow(
      /D1 owner handback reached/,
    );
    expect(returnToOwner).toHaveBeenCalledOnce();
    expect(hitCheck).not.toHaveBeenCalled();
  },
);

test("D1 client copy cannot corrupt the original retained continuation", () => {
  const battle = table(false, true);
  battle.invalid();
  battle.roll(15);
  const original = battle.published();
  const clientCopy = { ...original, resolution: { ...original.resolution } };
  const sabotage = () => {
    throw new Error("Client replaced the canonical continuation");
  };
  for (const symbol of Object.getOwnPropertySymbols(clientCopy.resolution)) {
    const candidate: unknown = Reflect.get(clientCopy.resolution, symbol);
    if (
      candidate !== null &&
      typeof candidate === "object" &&
      "answer" in candidate
    )
      Reflect.set(candidate, "returnFromInterrupt", sabotage);
  }
  // A client may add its own similarly named field; it cannot replace the owner's behavior.
  Object.defineProperty(
    clientCopy.resolution,
    Symbol("ordinaryAttackExecution"),
    {
      value: { answer: sabotage, returnFromInterrupt: sabotage },
    },
  );
  battle.shield();
  battle.damage();
  expect(battle.project()).toMatchObject({
    phase: "done",
    hp: 191,
    slot: 1,
    reaction: false,
    brutal: "spent",
    actionSpent: true,
  });
  expect(
    Object.getOwnPropertySymbols(original.resolution).map(
      (symbol) => symbol.description,
    ),
  ).not.toContain("ordinaryAttackExecution");
});

test.each([false, true])(
  "D2 foreign retained token cannot answer the original Shield window, restored=%s",
  (saved) => {
    const original = table(saved, true);
    const foreign = table(saved, true);
    original.roll(15);
    foreign.roll(15);
    const pending = original.pending();
    const result = settleBattleRuntimeTransaction({
      ...pending,
      transaction: foreign.pending().transaction,
      operation: original.shieldOperation(),
      ordinaryAttackCore: true,
    });
    expect(result).toMatchObject({
      tag: "defect",
      issue: { tag: "transactionSessionMismatch" },
    });
    original.shield();
    original.damage();
    expect(original.project()).toMatchObject({
      phase: "done",
      hp: 191,
      slot: 1,
    });
  },
);

test.each([false, true])(
  "D2 consumed Shield return cannot run again on its original retained owner, restored=%s",
  (saved) => {
    const battle = table(saved, true);
    battle.roll(15);
    const pending = battle.pending();
    const operation = battle.shieldOperation();
    battle.shield();
    battle.damage();
    const result = settleBattleRuntimeTransaction({
      ...pending,
      operation,
      ordinaryAttackCore: true,
    });
    expect(result).toMatchObject({
      tag: "defect",
      issue: { tag: "foreignTransaction" },
    });
    expect(battle.project()).toMatchObject({
      phase: "done",
      hp: 191,
      slot: 1,
      reaction: false,
      brutal: "spent",
      actionSpent: true,
    });
  },
);

test.each(["accepted-roll", "reaction-cost"] as const)(
  "D2 retained restoration rejects changed %s in the owning history",
  (changed) => {
    const battle = table(false, true);
    battle.roll(15);
    battle.shield();
    const pending = battle.pending();
    const retained = retainBattleRuntimeContinuation(
      pending.session,
      pending.transaction,
    );
    if (Result.isFailure(retained)) throw new Error(retained.failure);
    const saved = retained.success;
    if (saved.pending === null)
      throw new Error("Expected the attack's damage question.");
    let changedSave = saved;
    if (changed === "accepted-roll") {
      expect(
        saved.pending.fills.some((fill) => fill.kind === "attackRoll"),
      ).toBe(true);
      changedSave = {
        ...saved,
        pending: {
          ...saved.pending,
          fills: saved.pending.fills.filter(
            (fill) => fill.kind !== "attackRoll",
          ),
        },
      };
    } else {
      changedSave = {
        ...saved,
        sessions: saved.sessions.map((session, index) => {
          if (index !== saved.currentSession) return session;
          const caster = session.state.combatants.get(wizardId);
          if (caster === undefined) throw new Error("Expected Shield caster.");
          expect(caster.reactionAvailable).toBe(false);
          return {
            ...session,
            state: {
              ...session.state,
              combatants: new Map(session.state.combatants).set(wizardId, {
                ...caster,
                reactionAvailable: true,
              }),
            },
          };
        }),
      };
    }
    expect(
      Result.isFailure(restoreBattleRuntimeContinuation(changedSave)),
    ).toBe(true);
    expect(Result.isSuccess(restoreBattleRuntimeContinuation(saved))).toBe(
      true,
    );
    battle.damage();
    expect(battle.project()).toMatchObject({
      phase: "done",
      hp: 191,
      slot: 1,
      reaction: false,
    });
  },
);

test.each(
  [false, true].flatMap((saved) =>
    [false, true].flatMap((retained) =>
      [false, true].map((invalidTail) => ({ saved, retained, invalidTail })),
    ),
  ),
)(
  "D2 accepted order and legal correction, restored=$saved retained=$retained invalidTail=$invalidTail",
  ({ saved, retained, invalidTail }) => {
    const battle = table(saved, retained);
    battle.roll(15);
    battle.shield();
    const rollSelection = vi.spyOn(brutal, "brutalStrikeOnAttackRoll");
    if (invalidTail) battle.invalidOrderTail();
    else battle.order();
    battle.damage();
    // Restore deliberately reconstructs the accepted roll from recorded inputs.
    if (retained && !saved) expect(rollSelection).not.toHaveBeenCalled();
    expect(battle.project()).toMatchObject({
      phase: "done",
      hp: 191,
      slot: 1,
      reaction: false,
      brutal: "spent",
      actionSpent: true,
    });
  },
);
