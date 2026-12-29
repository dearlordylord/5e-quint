import fs from "node:fs";
import { afterAll, expect, test } from "vitest";
import {
  atNextTurnOf,
  oneSkeleton,
  offered,
  ordering,
  reanimationBattle,
  skeletonId,
  withReanimated,
} from "../../../packages/battle-runtime/src/animate-dead.test-support.ts";
import {
  answered,
  askedHole,
  begun,
  cancelled,
  openedPlay,
  tryAnswer,
  turnEnded as playTurnEnded,
} from "../../../packages/battle-runtime/src/battle-play.test-support.ts";
import {
  attacked,
  settled,
  snapshotOf,
  turnEnded,
} from "../../../packages/battle-runtime/src/find-steed.test-support.ts";
import {
  asksToMove,
  feetSpent,
  overgrows,
  thicketId,
  walkFill,
} from "../../../packages/battle-runtime/src/movement-cost-area.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "../../../packages/battle-runtime/src/unit-profile-admission-catalog.test-support.ts";
import {
  knownWillingSpellTargetFill,
  spellAct,
} from "../../../packages/battle-runtime/src/unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "../../../packages/battle-runtime/src/unit-profile-admission-spell-record.test-support.ts";
import { snapshotBattle } from "../../../packages/battle-runtime/src/index.ts";
import {
  canSpendAction,
  canSpendBonusAction,
} from "../../../packages/shared-algebras/src/action-economy-algebra.ts";

const evidence: Record<string, unknown[]> = {};
const record = (
  history: string,
  label: string,
  session: ReturnType<typeof reanimationBattle>,
) => {
  (evidence[history] ??= []).push({
    label,
    snapshot: snapshotBattle(session.state),
    actionAvailable: canSpendAction(
      session.state.currentTurnResources,
      "magic",
    ),
    bonusActionAvailable: canSpendBonusAction(
      session.state.currentTurnResources,
    ),
    offered: offered(session),
  });
};
afterAll(() => {
  if (process.env.MOVEMENT_ORDERS_EVIDENCE)
    fs.writeFileSync(
      process.env.MOVEMENT_ORDERS_EVIDENCE,
      JSON.stringify(
        {
          histories: evidence,
          faultHits:
            (globalThis as { __movementOrdersFaultHits?: number })
              .__movementOrdersFaultHits ?? 0,
        },
        null,
        2,
      ) + "\n",
    );
});
function slots(session: ReturnType<typeof reanimationBattle>) {
  const caster = snapshotOf(session, spellCasterId);
  if (caster.origin.kind !== "character") throw new Error("Expected caster.");
  return caster.origin.spellcasting?.spellSlots.map(
    ({ spellLevel, expended }) => [spellLevel, expended],
  );
}
function prepared(history: string) {
  const made = withReanimated(
    oneSkeleton,
    reanimationBattle({
      preparedSpells: [spellRecord("plant_growth"), spellRecord("heroism")],
      spellSlots: [
        { spellLevel: 1, count: 1 },
        { spellLevel: 3, count: 2 },
      ],
    }),
  );
  expect(slots(made)).toEqual([
    [1, 0],
    [3, 1],
  ]);
  record(history, "Animate Dead completed", made);
  const plants = overgrows(openedPlay(atNextTurnOf(made, spellCasterId)));
  expect(slots(plants.session)).toEqual([
    [1, 0],
    [3, 2],
  ]);
  record(history, "Plant Growth paid", plants.session);
  const caster = openedPlay(atNextTurnOf(plants.session, spellCasterId));
  const asking = begun(
    caster,
    spellAct({ session: caster.session, spellId: "heroism", slotLevel: 1 }),
  );
  const heroism = answered(
    asking,
    knownWillingSpellTargetFill(
      askedHole(asking, "targetChoice"),
      "heroism",
      spellCasterId,
      skeletonId,
    ),
  );
  expect(slots(heroism.session)).toEqual([
    [1, 1],
    [3, 2],
  ]);
  expect(snapshotOf(heroism.session, skeletonId).tempHp).toBe(0);
  record(history, "Heroism paid before first affected start", heroism.session);
  return heroism.session;
}
function ordered(history: string, duration: "nextTurn" | "untilComplete") {
  const ready = prepared(history);
  expect(canSpendBonusAction(ready.state.currentTurnResources)).toBe(true);
  const given = settled(ordering(ready, [skeletonId], duration));
  expect(canSpendBonusAction(given.state.currentTurnResources)).toBe(false);
  expect(snapshotOf(given, skeletonId).orders).toBe(duration);
  record(history, "order paid", given);
  const start = turnEnded(given);
  expect(snapshotBattle(start.state).currentActorId).toBe(skeletonId);
  expect(snapshotOf(start, skeletonId).tempHp).toBe(3);
  expect(snapshotOf(start, skeletonId).dodging).toBe(false);
  expect(offered(start)).toContain("attack");
  record(history, "ordered Skeleton start after Heroism", start);
  return start;
}
function move(history: string, inside: boolean) {
  let play = openedPlay(ordered(history, "nextTurn"));
  const asking = asksToMove(play);
  const before = JSON.stringify(snapshotBattle(play.session.state));
  const result = tryAnswer(
    asking,
    walkFill(askedHole(asking, "movement"), {
      path: [{ distanceFeet: 10 }],
      inside: inside ? [[thicketId, 10]] : [],
    }),
  );
  record(history, "ten-foot route answered", result.play.session);
  if (inside) {
    expect(result.tag).toBe("refused");
    expect(JSON.stringify(snapshotBattle(result.play.session.state))).toBe(
      before,
    );
    const retry = asksToMove(cancelled(result.play));
    play = answered(
      retry,
      walkFill(askedHole(retry, "movement"), {
        path: [{ distanceFeet: 5 }],
        inside: [[thicketId, 5]],
      }),
    );
    expect(feetSpent(play)).toBe(20);
  } else {
    expect(result.tag).toBe("accepted");
    play = result.play;
    expect(feetSpent(play)).toBe(10);
  }
  record(history, "route paid", play.session);
  expect(snapshotOf(play.session, spellTargetId).hp).toBe(100);
  const hit = attacked(play.session, skeletonId, spellTargetId, 4);
  expect(snapshotOf(hit, spellTargetId).hp).toBe(93);
  expect(snapshotOf(hit, skeletonId).orders).toBe("nextTurn");
  record(history, "ordered attack dealt seven damage", hit);
}
test("ordinary ten-foot route costs ten after actual reanimation and Plant Growth", () =>
  move("outside", false));
test("overgrown ten-foot route exceeds thirty, refuses unchanged, five-foot retry costs twenty", () =>
  move("inside", true));
for (const duration of ["nextTurn", "untilComplete"] as const) {
  test(`${duration} order after a real start effect has the specified next-turn consequence`, () => {
    const start = ordered(duration, duration);
    const struck = attacked(start, skeletonId, spellTargetId, 4);
    expect(snapshotOf(struck, spellTargetId).hp).toBe(93);
    record(duration, "ordered attack", struck);
    const ended = turnEnded(struck);
    expect(snapshotOf(ended, skeletonId).orders).toBe(
      duration === "nextTurn" ? "none" : duration,
    );
    record(duration, "creature turn ended", ended);
    let pending = openedPlay(ended);
    for (let slot = 0; slot < 5 && pending.pending === null; slot++)
      pending = playTurnEnded(pending);
    const choice = askedHole(pending, "temporaryHitPointChoice");
    expect(choice.existingTemporaryHitPoints).toBe(3);
    expect(choice.grantedTemporaryHitPoints).toBe(3);
    expect(choice.sourceTurn?.actorId).toBe(skeletonId);
    expect(snapshotOf(pending.session, skeletonId).dodging).toBe(false);
    (evidence[duration] ??= []).push({
      label: "second Heroism start choice before default Dodge",
      hole: choice,
    });
    record(duration, "pending incoming start state", pending.session);
    const accepted = answered(pending, {
      kind: "temporaryHitPointChoice",
      holeId: choice.holeId,
      value: "replaceWithGranted",
    });
    expect(accepted.pending).toBe(null);
    const next = accepted.session;
    expect(snapshotOf(next, skeletonId).tempHp).toBe(3);
    expect(snapshotOf(next, skeletonId).dodging).toBe(duration === "nextTurn");
    expect(canSpendAction(next.state.currentTurnResources, "magic")).toBe(
      duration !== "nextTurn",
    );
    expect(offered(next).includes("attack")).toBe(duration !== "nextTurn");
    expect(snapshotOf(next, skeletonId).reactionAvailable).toBe(true);
    record(duration, "next Skeleton start and default decision", next);
  });
}
test("without orders a real Heroism start grant precedes automatic Dodge", () => {
  const start = turnEnded(prepared("noOrders"));
  expect(snapshotBattle(start.state).currentActorId).toBe(skeletonId);
  expect(snapshotOf(start, skeletonId).tempHp).toBe(3);
  expect(snapshotOf(start, skeletonId).dodging).toBe(true);
  expect(offered(start)).toEqual(["move", "endTurn"]);
  expect(canSpendAction(start.state.currentTurnResources, "magic")).toBe(false);
  expect(snapshotOf(start, skeletonId).reactionAvailable).toBe(true);
  record("noOrders", "unordered Skeleton received Heroism then Dodged", start);
});
