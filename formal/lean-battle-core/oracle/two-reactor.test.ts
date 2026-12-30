import fs from "node:fs";
import { afterAll, expect, test } from "vitest";
import { assertStatBlockForTest } from "../../../packages/surface/src/surface/stat-block-catalog.test-support.ts";
import { statBlockId } from "../../../packages/shared/src/game-facts.ts";
import { movementFeet } from "../../../packages/shared/src/types.ts";
import {
  answered,
  askedHole,
  begun,
  openedPlay,
} from "../../../packages/battle-runtime/src/battle-play.test-support.ts";
import { settleBattleRuntimeTransaction } from "../../../packages/battle-runtime/src/battle-runtime-transaction.ts";
import {
  attackDamageDispositionFill,
  attackRollFill,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  findHole,
  interruptDecisionFill,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  testLongswordAttack,
} from "../../../packages/battle-runtime/src/battle-runtime.test-support.ts";
import {
  combatantId,
  discoverBattleActs,
  snapshotBattle,
  type BattleSubject,
  type CombatantId,
} from "../../../packages/battle-runtime/src/index.ts";
import {
  spellCasterId,
  spellTargetId,
  statBlockCatalog,
} from "../../../packages/battle-runtime/src/unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "../../../packages/battle-runtime/src/unit-profile-admission-spell-battle.test-support.ts";
import {
  knownWillingSpellTargetFill,
  spellAct,
} from "../../../packages/battle-runtime/src/unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "../../../packages/battle-runtime/src/unit-profile-admission-spell-record.test-support.ts";

type Input = Parameters<typeof settleBattleRuntimeTransaction>[0];
type Result = ReturnType<typeof settleBattleRuntimeTransaction>;
type Case = {
  name: string;
  form: "dire_wolf" | "giant_crab";
  reverse?: boolean;
  decline?: boolean;
  down?: boolean;
  failSave?: boolean;
  refusal?: boolean;
};
const A = combatantId("two-reactor-a"),
  B = spellTargetId,
  moverId = spellCasterId;
const cases: readonly Case[] = [
  { name: "decline", form: "dire_wolf", decline: true },
  { name: "prone", form: "dire_wolf", refusal: true },
  { name: "reversed", form: "dire_wolf", reverse: true },
  { name: "unconscious", form: "dire_wolf", down: true },
  { name: "speedZero", form: "giant_crab" },
  { name: "failedConcentration", form: "dire_wolf", failSave: true },
];
const records: Record<string, unknown[]> = {};
afterAll(() => {
  if (process.env.TWO_REACTOR_EVIDENCE)
    fs.writeFileSync(
      process.env.TWO_REACTOR_EVIDENCE,
      JSON.stringify(
        {
          histories: records,
          faultHits:
            (globalThis as { __twoReactorFaultHits?: number })
              .__twoReactorFaultHits ?? 0,
        },
        null,
        2,
      ) + "\n",
    );
});
function fixture(c: Case) {
  const session = spellBattle({
    casterHp: c.down ? 4 : 80,
    casterMaxHp: 80,
    targetHp: 80,
    targetMaxHp: 80,
    targetAttack: testLongswordAttack(),
    preparedSpells: [spellRecord("heroism")],
    spellSlots: [{ spellLevel: 1, count: 1 }],
    statBlockTargets: [
      {
        combatantId: A,
        statBlock: assertStatBlockForTest(
          statBlockCatalog,
          statBlockId(`stat_block_${c.form}`),
        ),
        initiative: 15,
      },
    ],
  });
  if (c.down) return session;
  const before = snapshotBattle(session.state).combatants.find(
    (x) => x.combatantId === moverId,
  );
  if (!before || before.origin.kind !== "character")
    throw new Error("Expected caster resources.");
  expect(before.origin.spellcasting?.spellSlots).toEqual([
    { slotPool: "spellcasting", spellLevel: 1, count: 1, expended: 0 },
  ]);
  expect(before.activeEffectOccurrences).toEqual([]);
  const asking = begun(
    openedPlay(session),
    spellAct({ session, spellId: "heroism", slotLevel: 1 }),
  );
  const cast = answered(
    asking,
    knownWillingSpellTargetFill(
      askedHole(asking, "targetChoice"),
      "heroism",
      moverId,
      moverId,
    ),
  );
  expect(cast.pending).toBe(null);
  const after = snapshotBattle(cast.session.state).combatants.find(
    (x) => x.combatantId === moverId,
  );
  if (!after || after.origin.kind !== "character")
    throw new Error("Expected caster resources after cast.");
  expect(after.origin.spellcasting?.spellSlots).toEqual([
    { slotPool: "spellcasting", spellLevel: 1, count: 1, expended: 1 },
  ]);
  expect(
    after.activeEffectOccurrences.map((x) => x.activeEffectKind).sort(),
  ).toEqual(["conditionImmunity", "turnStartTemporaryHitPoints"].sort());
  return cast.session;
}
function driver(c: Case) {
  let session = fixture(c),
    transaction: Input["transaction"] = null;
  let last: Result | null = null;
  const submit = (operation: Input["operation"]) => {
    const before = structuredClone(snapshotBattle(session.state));
    const result = settleBattleRuntimeTransaction({
      session,
      transaction,
      operation,
    });
    const returned =
      result.tag === "settled"
        ? result.session
        : result.tag === "needsHoles" || result.tag === "invalid"
          ? result.resolution.session
          : session;
    (records[c.name] ??= []).push({
      operation,
      tag: result.tag,
      before,
      after: snapshotBattle(returned.state),
      ...(result.tag === "needsHoles"
        ? { frontier: result.resolution.envelope.frontier }
        : {}),
      ...(result.tag === "invalid"
        ? {
            reason: result.resolution.reason,
            message: result.resolution.message,
          }
        : {}),
    });
    if (result.tag === "settled") {
      session = result.session;
      transaction = null;
    }
    if (result.tag === "needsHoles") {
      session = result.resolution.session;
      transaction = result.transaction;
    }
    last = result;
    return result;
  };
  const creature = (id: CombatantId) => {
    const found = snapshotBattle(session.state).combatants.find(
      (x) => x.combatantId === id,
    );
    if (!found) throw new Error("Expected creature.");
    return found;
  };
  return {
    submit,
    creature,
    session: () => session,
    pending: () => transaction,
    last: () => last,
  };
}
type Play = ReturnType<typeof driver>;
function holes(result: Result) {
  if (
    result.tag !== "needsHoles" ||
    result.resolution.envelope.frontier.kind !== "holes"
  )
    throw new Error(`Expected holes, got ${result.tag}.`);
  return result.resolution.envelope.frontier;
}
function window(result: Result) {
  if (
    result.tag !== "needsHoles" ||
    result.resolution.envelope.frontier.kind !== "interruptDecision"
  )
    throw new Error(`Expected Reaction decision, got ${result.tag}.`);
  return result.resolution.envelope.frontier;
}
const responders = (result: Result) =>
  [
    ...new Set(
      window(result).choices.flatMap((c) =>
        c.kind === "nestedProcedure" &&
        c.subject.command === "opportunityAttack"
          ? [c.subject.reactorId]
          : [],
      ),
    ),
  ].sort();
function takeAttack(
  play: Play,
  result: Result,
  id: CombatantId,
  c: Case,
  saves: { count: number },
  expectedMode: "normal" | "advantage",
) {
  const offered = window(result);
  const choice = offered.choices.find(
    (x) =>
      x.kind === "nestedProcedure" &&
      x.subject.command === "opportunityAttack" &&
      x.subject.reactorId === id,
  );
  if (
    !choice ||
    choice.kind !== "nestedProcedure" ||
    choice.subject.command !== "opportunityAttack"
  )
    throw new Error("Expected named reactor's offered attack.");
  expect(choice.subject.reactorId).toBe(id);
  expect(choice.subject.targetId).toBe(moverId);
  expect(play.creature(id).reactionAvailable).toBe(true);
  result = play.submit({
    kind: "interruptDecision",
    fill: interruptDecisionFill(offered.decisionHole, {
      kind: "resolve",
      responderId: id,
      choice: opportunityAttackProcedureSelectionForTest(choice),
    }),
  });
  expect(play.creature(id).reactionAvailable).toBe(false);
  for (let step = 0; step < 7; step++) {
    if (
      result.tag !== "needsHoles" ||
      result.resolution.envelope.frontier.kind !== "holes"
    )
      return result;
    const q = result.resolution.envelope.frontier.holes[0];
    if (!q) throw new Error("Expected actual attack question.");
    let fill;
    if (q.kind === "attackRoll") {
      expect(q.rollMode ?? "normal").toBe(expectedMode);
      fill = attackRollFill(q, {
        total: 15 + Number(q.attackBonus),
        naturalD20: 15,
        rollMode: expectedMode,
      });
    } else if (q.kind === "rolledDice")
      fill = damageRollFillWithGroups(q, [[4]]);
    else if (q.kind === "concentrationSavingThrow") {
      saves.count++;
      fill = concentrationSavingThrowFill(
        q,
        !(c.failSave && saves.count === 1),
      );
    } else if (q.kind === "attackDamageDisposition")
      fill = attackDamageDispositionFill(q, { kind: "ordinaryDamage" });
    else throw new Error(`Unsupported reached attack question ${q.kind}.`);
    result = play.submit({
      kind: "ordinarySubject",
      subject: choice.subject,
      fills: [fill],
    });
  }
  throw new Error("Attack did not reach a bounded next checkpoint.");
}
function run(c: Case) {
  const play = driver(c),
    saves = { count: 0 };
  const castEffectRefs = play
    .creature(moverId)
    .activeEffectOccurrences.map((x) => x.effectRef);
  expect(play.creature(moverId).tempHp).toBe(0);
  expect(play.creature(moverId).concentrating).toBe(!c.down);
  const subject: BattleSubject = {
    tag: "runtimeCommand",
    command: "move",
    actorId: moverId,
  };
  const asking = play.submit({ kind: "ordinarySubject", subject, fills: [] });
  const q = findHole(holes(asking).holes, "movement");
  expect(q.opportunityAttackReactors.map((r) => r.reactorId).sort()).toEqual(
    [A, B].sort(),
  );
  let result = play.submit({
    kind: "ordinarySubject",
    subject,
    fills: [
      movementFill(q, {
        distanceFeet: 5,
        provokedOpportunityAttacks: [A, B].map((reactorId) => ({
          reactorId,
          distanceFeet: movementFeet(5),
        })),
      }),
    ],
  });
  expect(responders(result)).toEqual([A, B].sort());
  expect(play.creature(moverId).movement.spentFeet).toBe(0);
  expect([
    play.creature(A).reactionAvailable,
    play.creature(B).reactionAvailable,
  ]).toEqual([true, true]);
  if (c.refusal) {
    const offered = window(result),
      choice = offered.choices.find(
        (x) =>
          x.kind === "nestedProcedure" &&
          x.subject.command === "opportunityAttack" &&
          x.subject.reactorId === A,
      );
    if (!choice || choice.kind !== "nestedProcedure")
      throw new Error("Expected A choice.");
    const before = structuredClone(play.session().state),
      beforePending = structuredClone(play.pending()),
      token = play.pending();
    const invalid = play.submit({
      kind: "interruptDecision",
      fill: interruptDecisionFill(offered.decisionHole, {
        kind: "resolve",
        responderId: B,
        choice: opportunityAttackProcedureSelectionForTest(choice),
      }),
    });
    expect(invalid.tag).toBe("invalid");
    if (invalid.tag !== "invalid")
      throw new Error("Expected mismatched responder refusal.");
    expect(invalid.resolution.session.state).toEqual(before);
    expect(play.pending()).toBe(token);
    expect(play.pending()).toEqual(beforePending);
  }
  const first = c.reverse ? B : A,
    second = c.reverse ? A : B;
  if (c.decline)
    result = play.submit({
      kind: "interruptDecision",
      fill: interruptDecisionFill(window(result).decisionHole, {
        kind: "decline",
        responderId: first,
      }),
    });
  else result = takeAttack(play, result, first, c, saves, "normal");
  expect(play.creature(first).reactionAvailable).toBe(c.decline === true);
  expect(play.creature(second).reactionAvailable).toBe(true);
  expect(play.creature(moverId).movement.spentFeet).toBe(0);
  if (c.down) {
    expect(result.tag).toBe("settled");
    expect(play.creature(moverId).hp).toBe(0);
    expect(play.creature(moverId).conditions).toContain("unconscious");
    expect(play.creature(moverId).movement.speedFeet).toBe(0);
    expect(saves.count).toBe(0);
  } else {
    expect(responders(result)).toEqual([second]);
    const proneBeforeSecond =
      !c.reverse && !c.decline && c.form === "dire_wolf";
    expect(play.creature(moverId).conditions.includes("prone")).toBe(
      proneBeforeSecond,
    );
    expect(play.creature(moverId).movement.speedFeet).toBe(
      c.form === "giant_crab" ? 0 : 30,
    );
    if (c.form === "giant_crab")
      expect(play.creature(moverId).conditions).toContain("grappled");
    expect(play.creature(moverId).concentrating).toBe(!c.failSave);
    expect(
      play.creature(moverId).activeEffectOccurrences.map((x) => x.effectRef),
    ).toEqual(c.failSave ? [] : castEffectRefs);
    result = takeAttack(
      play,
      result,
      second,
      c,
      saves,
      proneBeforeSecond ? "advantage" : "normal",
    );
    expect(result.tag).toBe("settled");
    expect(play.creature(moverId).hp).toBe(
      c.decline ? 73 : c.form === "giant_crab" ? 68 : 66,
    );
    expect(play.creature(moverId).movement.spentFeet).toBe(c.decline ? 5 : 0);
    expect(play.creature(second).reactionAvailable).toBe(false);
    expect(saves.count).toBe(c.decline || c.failSave ? 1 : 2);
    expect(play.creature(moverId).concentrating).toBe(!c.failSave);
    expect(
      play.creature(moverId).activeEffectOccurrences.map((x) => x.effectRef),
    ).toEqual(c.failSave ? [] : castEffectRefs);
    if (!c.decline && c.form === "dire_wolf") {
      const stand = discoverBattleActs(play.session()).find(
        ({ subject }) =>
          subject.tag === "runtimeCommand" &&
          subject.command === "standFromProne",
      );
      if (!stand) throw new Error("Expected standing recovery act.");
      expect(
        play.submit({
          kind: "ordinarySubject",
          subject: stand.subject,
          fills: [],
        }).tag,
      ).toBe("settled");
      expect(play.creature(moverId).movement.spentFeet).toBe(15);
      const next = play.submit({ kind: "ordinarySubject", subject, fills: [] });
      const nextQuestion = findHole(holes(next).holes, "movement");
      expect(nextQuestion.opportunityAttackReactors).toEqual([]);
      expect(
        play.submit({
          kind: "ordinarySubject",
          subject,
          fills: [
            movementFill(nextQuestion, {
              distanceFeet: 5,
              provokedOpportunityAttacks: [],
            }),
          ],
        }).tag,
      ).toBe("settled");
      expect(play.creature(moverId).movement.spentFeet).toBe(20);
    }
  }
  expect(
    play.submit({
      kind: "ordinarySubject",
      subject: { tag: "runtimeCommand", command: "endTurn", actorId: moverId },
      fills: [],
    }).tag,
  ).toBe("settled");
  expect(snapshotBattle(play.session().state).currentActorId).toBe(A);
  expect(play.creature(A).reactionAvailable).toBe(true);
  expect(play.creature(B).reactionAvailable).toBe(c.down === true);
  expect(
    play.submit({
      kind: "ordinarySubject",
      subject: { tag: "runtimeCommand", command: "endTurn", actorId: A },
      fills: [],
    }).tag,
  ).toBe("settled");
  expect(snapshotBattle(play.session().state).currentActorId).toBe(B);
  expect(play.creature(B).reactionAvailable).toBe(true);
}
for (const c of cases) test(`two reactors ${c.name}`, () => run(c));
