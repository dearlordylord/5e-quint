// What a refused answer leaves open. The questions that the refusal shows are the
// ones that the battle takes an answer to, and the question of who could react to a
// casting (Counterspell) is not lost.
import { d20Roll, DieRollResult } from "@dnd/shared/types";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import { describe, expect, test } from "vitest";
import { submitToBattle } from "./battle-play.test-support.ts";
import { wizardSpellcasting } from "./battle-runtime.test-support.ts";
import {
  discoverBattleActs,
  type AvailableBattleAct,
  type BattleFill,
  type BattleRuntimeSession,
  type BattleRuntimeTransactionResult,
} from "./index.ts";
import {
  castingAction,
  longCastingBattle,
} from "./long-casting-lifecycle.test-support.ts";
import {
  fireBoltUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  requireHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

type Open = Exclude<BattleRuntimeTransactionResult, { tag: "settled" }>;

/** Sends the answers where the battle stands after `from`, as a host does. */
const submit = (
  session: BattleRuntimeSession,
  from: Open | null,
  { subject }: Pick<AvailableBattleAct, "subject">,
  ...fills: readonly BattleFill[]
) =>
  submitToBattle(
    from?.resolution.session ?? session,
    from === null || from.tag === "defect" ? null : from.transaction,
    { kind: "ordinarySubject", subject, fills },
  );

function refused(result: BattleRuntimeTransactionResult) {
  if (result.tag !== "invalid")
    throw new Error(`Expected a refusal, got ${result.tag}.`);
  return result;
}

function opened(result: BattleRuntimeTransactionResult) {
  if (result.tag !== "needsHoles")
    throw new Error(`Expected a question, got ${JSON.stringify(result)}.`);
  return result;
}

const frontierOf = (result: Open) => result.resolution.envelope.frontier;

function holesOf(result: Open) {
  const frontier = frontierOf(result);
  if (frontier.kind !== "holes")
    throw new Error(`Expected questions, got ${frontier.kind}.`);
  return frontier.holes;
}

const HIT = { total: 25, naturalD20: 15 };

/** A die that lowers damage, which nothing has asked for. */
const strayDie: BattleFill = {
  kind: "rolledDice",
  holeId: holeId("battle:spell-damage-reduction-roll:stray"),
  value: [{ results: [DieRollResult(1)] }],
};

/** An answer of a kind that no spell asks for. */
const notAsked: BattleFill = {
  kind: "deathSavingThrow",
  holeId: holeId("not-asked"),
  value: d20Roll(10),
};

function battle(targetSpell: "counterspell" | "shield" | null) {
  return spellBattle({
    cantrips: [spellRecord(fireBoltUnitId)],
    preparedSpells: ["blur", "scorching_ray"].map(spellRecord),
    spellSlots: [{ spellLevel: 2, count: 1 }],
    targetHp: 60,
    targetMaxHp: 60,
    targetClassLevels: [{ className: "wizard", level: 7 }],
    ...(targetSpell === null
      ? {}
      : {
          targetSpellcasting: wizardSpellcasting({
            preparedSpells: [spellRecord(targetSpell)],
            spellSlots: [
              { spellLevel: targetSpell === "shield" ? 1 : 3, count: 1 },
            ],
          }),
        }),
  });
}

/** The right report of who could react to the casting. */
function reportTo({
  initialHoles,
}: Pick<AvailableBattleAct, "initialHoles">): BattleFill {
  const hole = initialHoles.find(
    (candidate) => "spellCastReactionRequests" in candidate,
  );
  if (hole === undefined || !("spellCastReactionRequests" in hole))
    throw new Error("Expected the question before the Reactions to a casting.");
  return {
    kind: "targetSpatialFacts",
    holeId: hole.holeId,
    spatialFacts: hole.spellCastReactionRequests.map(
      ({ requiresVisibleCaster: _asked, ...entry }) => ({
        ...entry,
        reactorCanSeeCaster: true,
      }),
    ),
  };
}

const twice = (report: BattleFill): BattleFill =>
  report.kind === "targetSpatialFacts"
    ? {
        ...report,
        spatialFacts: [...report.spatialFacts, ...report.spatialFacts],
      }
    : report;

describe("a right answer and a stray die in one message", () => {
  const cast = (session: BattleRuntimeSession) => {
    const act = spellAct({ session, spellId: fireBoltUnitId });
    const asked = opened(submit(session, null, act));
    const aim = spellTargetFill(
      requireHole(holesOf(asked), "targetChoice"),
      fireBoltUnitId,
      spellCasterId,
      spellTargetId,
    );
    return { act, asked, aim };
  };

  test("the refusal shows the question after the right answer, which can be answered", () => {
    const session = battle(null);
    const { act, asked, aim } = cast(session);
    const refusal = refused(submit(session, asked, act, aim, strayDie));
    const attack = requireHole(holesOf(refusal), "attackRoll");
    const hit = opened(
      submit(session, refusal, act, attackRollFill(attack, HIT)),
    );
    expect(holesOf(hit).map(({ kind }) => kind)).toEqual(["rolledDice"]);
  });

  test("a right answer that opens a Reaction window is asked again, and may change", () => {
    const session = battle("shield");
    const { act, asked, aim } = cast(session);
    const aimed = opened(submit(session, asked, act, aim));
    const attack = requireHole(holesOf(aimed), "attackRoll");
    const roll = (total: number) => attackRollFill(attack, { ...HIT, total });
    const refusal = refused(
      submit(session, aimed, act, roll(HIT.total), strayDie),
    );
    expect(holesOf(refusal)).toEqual(holesOf(aimed));
    const window = opened(submit(session, refusal, act, roll(24)));
    expect(frontierOf(window).kind).toBe("interruptDecision");
  });
});

describe("the question about who could react to a casting", () => {
  // spells.md, "Counterspell": "when you see a creature within 60 feet of
  // yourself casting a spell".
  test("keeps its right answer when a later answer is refused", () => {
    const session = battle("counterspell");
    const act = spellAct({ session, spellId: fireBoltUnitId });
    const refusal = refused(
      submit(session, null, act, reportTo(act), notAsked),
    );
    const target = requireHole(holesOf(refusal), "targetChoice");
    const aimed = opened(
      submit(
        session,
        refusal,
        act,
        spellTargetFill(target, fireBoltUnitId, spellCasterId, spellTargetId),
      ),
    );
    expect(frontierOf(aimed).kind).toBe("interruptDecision");
  });

  test("is open in the begun act when that act asks it itself", () => {
    const session = longCastingBattle({ counterspell: true });
    const act = castingAction(session.state);
    const report = reportTo(act);
    const refusal = refused(submit(session, null, act, twice(report)));
    expect(refusal.transaction).not.toBeNull();
    expect(holesOf(refusal)).toEqual(act.initialHoles);
    expect(submit(session, refusal, act, report).tag).toBe("needsHoles");
  });

  // Blur asks nothing else, so the first report opens Counterspell's window.
  test("comes back with the offer when its right answer is sent twice in one message", () => {
    const session = battle("counterspell");
    const act = spellAct({ session, spellId: "blur" });
    const report = reportTo(act);
    const refusal = refused(submit(session, null, act, report, report));
    expect(refusal.transaction).toBeNull();
    expect(frontierOf(refusal)).toMatchObject({ kind: "acts" });
    expect(discoverBattleActs(refusal.resolution.session)).toEqual(
      discoverBattleActs(session),
    );
    const window = opened(submit(session, refusal, act, report));
    expect(frontierOf(window).kind).toBe("interruptDecision");
  });
});

// Scorching Ray's offer lists the target of each ray, and the begun act asks for
// the first one only.
test("an act that loses no question by it is begun by a refused first answer", () => {
  const session = battle(null);
  const act = spellAct({ session, spellId: "scorching_ray" });
  const asked = holesOf(opened(submit(session, null, act)));
  expect(asked.length).toBeLessThan(act.initialHoles.length);
  const refusal = refused(submit(session, null, act, notAsked));
  expect(refusal.transaction).not.toBeNull();
  expect(holesOf(refusal)).toEqual(asked);
});
