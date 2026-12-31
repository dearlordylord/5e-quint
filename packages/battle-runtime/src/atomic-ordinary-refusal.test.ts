import { Result } from "effect";
import { expect, test } from "vitest";
import {
  abilityModifier,
  armorClass,
} from "@dnd/shared-algebras/armor-class-algebra";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import { armorClassAgainstAttack } from "./battle-reducer/armor-class-collector.ts";
import {
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
} from "./battle-runtime-transaction.ts";
import {
  discoverBattleActs,
  sameBattleSubject,
  type BattleFill,
  type BattleHole,
} from "./index.ts";
import {
  castReactionSpell,
  reopenedCast,
} from "./spell-cast-reactions.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  battleId,
  characterSeed,
  characterAttackSubjectForTest,
  damageRollFillWithGroups,
  fighterId,
  interruptDecisionFill,
  recklessAttackFeature,
  simultaneousEffectOrderFill,
  spellRecord,
  startBattleSessionRight,
  supportedBattleUnitRef,
  testCharacterD20Statistics,
  triggeredUseDecisionFill,
  unitFeatureDecisionFill,
  unitLibrary,
  wizardId,
  wizardSpellcasting,
  findHole,
} from "./battle-runtime.test-support.ts";
type Input = Parameters<typeof settleBattleRuntimeTransaction>[0];
type Step = ReturnType<typeof settleBattleRuntimeTransaction>;
function initialSession() {
  const initial = startBattleSessionRight({
    battleId: battleId("continuation-retry"),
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
        currentHp: 200,
        maxHp: 200,
        d20Statistics: testCharacterD20Statistics({ str: 16, dex: 10 }),
        spellcasting: wizardSpellcasting({
          preparedSpells: [spellRecord("shield")],
          spellSlots: [{ spellLevel: 1, count: 1 }],
        }),
      }),
    ],
  });
  const target = initial.state.combatants.get(wizardId);
  if (target?.origin.kind !== "character")
    throw new Error("Expected Shield Wizard");
  const base = {
    kind: "ability_sum",
    base: armorClass(10),
    abilityModifiers: ["dex"],
    source: "default_unarmored",
  } as const;
  const session = battleRuntimeSessionWithState(initial, {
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
  expect(
    armorClassAgainstAttack(
      session.state,
      session.state.combatants.get(wizardId)!,
      "none",
    ),
  ).toBe(10);
  return session;
}

function table() {
  let session = initialSession();
  let transaction: Input["transaction"] = null;
  const subject = characterAttackSubjectForTest(
    session.state,
    fighterId,
    "Longsword",
  );
  let latest: Step | undefined;
  const submit = (fills: readonly BattleFill[]) => {
    const result = settleBattleRuntimeTransaction({
      session,
      transaction,
      operation: { kind: "ordinarySubject", subject, fills },
    });
    if (result.tag === "defect") throw new Error(result.issue.tag);
    latest = result;
    session = result.resolution.session;
    transaction = result.tag === "settled" ? null : result.transaction;
    return result;
  };
  const hole = <K extends BattleHole["kind"]>(kind: K) => {
    const frontier = latest?.resolution.envelope.frontier;
    if (frontier?.kind !== "holes") throw new Error(`Expected ${kind}`);
    return findHole(frontier.holes, kind);
  };
  const projection = () => {
    const target = session.state.combatants.get(wizardId);
    if (target?.origin.kind !== "character" || !target.origin.spellcasting)
      throw new Error("Expected Shield caster");
    return {
      hp: Number(target.hp),
      slot: Number(target.origin.spellcasting.spellSlots[0].expended),
      reaction: target.reactionAvailable,
    };
  };
  const prefix = () => {
    const retained = retainBattleRuntimeContinuation(session, transaction);
    if (Result.isFailure(retained)) throw new Error(retained.failure);
    return retained.success.pending?.fills ?? [];
  };
  return {
    submit,
    hole,
    projection,
    prefix,
    get session() {
      return session;
    },
    get transaction() {
      return transaction;
    },
    subject,
    get latest() {
      return latest;
    },
    reopen() {
      if (transaction === null) throw new Error("Expected returned owner");
      ({ session, transaction } = reopenedCast({ session, transaction }));
    },
    shield() {
      const frontier = latest?.resolution.envelope.frontier;
      if (frontier?.kind !== "interruptDecision")
        throw new Error("Expected Shield");
      const result = settleBattleRuntimeTransaction({
        session,
        transaction,
        operation: {
          kind: "interruptDecision",
          fill: interruptDecisionFill(
            frontier.decisionHole,
            castReactionSpell(wizardId, session.state),
          ),
        },
      });
      if (result.tag !== "needsHoles")
        throw new Error("Expected hit ordering after Shield");
      latest = result;
      session = result.resolution.session;
      transaction = result.transaction;
    },
  };
}
function paidShield() {
  const t = table();
  expect(t.submit([]).tag).toBe("needsHoles");
  expect(
    t.submit([attackTargetFill(t.hole("targetChoice"), fighterId, wizardId)])
      .tag,
  ).toBe("needsHoles");
  expect(
    t.submit([unitFeatureDecisionFill(t.hole("unitFeatureDecision"), "use")])
      .tag,
  ).toBe("needsHoles");
  const roll = t.hole("attackRoll");
  const activation = roll.ongoingFeatureActivations?.[0];
  if (!activation) throw new Error("Expected Reckless activation");
  expect(Number(roll.attackBonus)).toBe(3);
  expect(
    t.submit([
      attackRollFill(roll, {
        naturalD20: 12,
        total: 15,
        rollMode: "normal",
        activatedOngoingFeatureProcedureRef: activation.procedureRef,
      }),
    ]).tag,
  ).toBe("needsHoles");
  t.shield();
  expect(t.projection()).toEqual({ hp: 200, slot: 1, reaction: false });
  return t;
}
for (const split of [false, true])
  for (const saved of [false, true]) {
    test(`atomic ordinary refusal split=${split} saved=${saved}`, () => {
      const t = paidShield();
      const order = simultaneousEffectOrderFill(
        t.hole("simultaneousEffectOrder"),
      );
      if (split) expect(t.submit([order]).tag).toBe("needsHoles");
      const before = t.session.state;
      const owner = t.transaction;
      const expected = split
        ? "triggeredUseDecision"
        : "simultaneousEffectOrder";
      const result = t.submit([
        ...(split ? [] : [order]),
        {
          kind: "concentrationSavingThrow",
          holeId: order.holeId,
          value: { succeeded: true, withoutRoll: true },
        },
      ]);
      expect(result.tag).toBe("invalid");
      if (result.tag !== "invalid") throw new Error("Expected atomic refusal");
      // Inspect the first returned envelope before any view, restore or refresh.
      expect(result.resolution.envelope.frontier).toMatchObject({
        kind: "holes",
        holes: [expect.objectContaining({ kind: expected })],
      });
      expect(result.resolution.session.state).toEqual(before);
      expect(t.projection()).toEqual({ hp: 200, slot: 1, reaction: false });
      const accepted = t
        .prefix()
        .filter((fill) => fill.kind === "simultaneousEffectOrder");
      expect(accepted).toHaveLength(split ? 1 : 0);
      expect(result.transaction).toBe(owner);
      console.log(
        "X_ATOMIC",
        JSON.stringify({
          split,
          saved,
          firstRawFrontier: result.resolution.envelope.frontier.kind,
          firstRawQuestion: expected,
          acceptedOrders: accepted.length,
          costs: t.projection(),
        }),
      );
      if (saved) t.reopen();
      if (!split) expect(t.submit([order]).tag).toBe("needsHoles");
      expect(
        t.submit([
          triggeredUseDecisionFill(
            t.hole("triggeredUseDecision"),
            "hamstring_blow",
          ),
        ]).tag,
      ).toBe("needsHoles");
      expect(
        t.submit([damageRollFillWithGroups(t.hole("rolledDice"), [[3], [3]])])
          .tag,
      ).toBe("settled");
      expect(t.projection()).toEqual({ hp: 191, slot: 1, reaction: false });
    });
  }
test("first mixed refusal invents no accepted answer or payment and its returned pair retries", () => {
  const t = table();
  const offer = discoverBattleActs(t.session).find((act) =>
    sameBattleSubject(act.subject, t.subject),
  );
  if (!offer) throw new Error("Expected attack offer");
  const target = findHole(offer.initialHoles, "targetChoice");
  const answer = attackTargetFill(target, fighterId, wizardId);
  const before = t.session.state;
  const result = t.submit([
    answer,
    {
      kind: "concentrationSavingThrow",
      holeId: target.holeId,
      value: { succeeded: true, withoutRoll: true },
    },
  ]);
  expect(result.tag).toBe("invalid");
  if (result.tag !== "invalid") throw new Error("Expected first refusal");
  expect(result.resolution.envelope.frontier.kind).toBe("acts");
  expect(result.transaction).toBeNull();
  expect(result.resolution.session.state).toEqual(before);
  expect(t.projection()).toEqual({ hp: 200, slot: 0, reaction: true });
  expect(t.submit([answer]).tag).toBe("needsHoles");
  expect(t.hole("unitFeatureDecision").kind).toBe("unitFeatureDecision");
  expect(t.prefix().map((fill) => fill.kind)).toEqual(["targetChoice"]);
});

for (const started of [false, true]) {
  test(`single refused target-question answer after explicit start=${started}`, () => {
    const t = table();
    const offer = discoverBattleActs(t.session).find((act) =>
      sameBattleSubject(act.subject, t.subject),
    );
    if (!offer) throw new Error("Expected attack offer");
    const target = findHole(offer.initialHoles, "targetChoice");
    if (started) expect(t.submit([]).tag).toBe("needsHoles");
    const before = t.session.state;
    const owner = t.transaction;
    const result = t.submit([
      {
        kind: "concentrationSavingThrow",
        holeId: target.holeId,
        value: { succeeded: true, withoutRoll: true },
      },
    ]);
    expect(result.tag).toBe("invalid");
    if (result.tag !== "invalid")
      throw new Error("Expected the same single refusal as W");
    expect(result.resolution.envelope.frontier).toMatchObject(
      started
        ? {
            kind: "holes",
            holes: [
              expect.objectContaining({
                kind: "targetChoice",
                holeId: target.holeId,
              }),
            ],
          }
        : { kind: "acts" },
    );
    expect(result.resolution.session.state).toEqual(before);
    expect(result.transaction).toBe(owner);
    expect(t.projection()).toEqual({ hp: 200, slot: 0, reaction: true });
    const endTurn = settleBattleRuntimeTransaction({
      session: result.resolution.session,
      transaction: result.transaction,
      operation: {
        kind: "ordinarySubject",
        subject: {
          tag: "runtimeCommand",
          actorId: fighterId,
          command: "endTurn",
        },
        fills: [],
      },
    });
    expect(endTurn.tag).toBe(started ? "invalid" : "settled");
    if (started) {
      expect(endTurn.resolution.session.state).toEqual(before);
      expect(
        t.submit([attackTargetFill(target, fighterId, wizardId)]).tag,
      ).toBe("needsHoles");
      expect(t.hole("unitFeatureDecision").kind).toBe("unitFeatureDecision");
    }
    console.log(
      "X_START",
      JSON.stringify({
        started,
        rawFrontier: result.resolution.envelope.frontier.kind,
        retainedOwner: result.transaction !== null,
        endTurn: endTurn.tag,
        costs: t.projection(),
      }),
    );
  });
}
