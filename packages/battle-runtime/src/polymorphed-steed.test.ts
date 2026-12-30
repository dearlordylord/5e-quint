// The steed of Find Steed under Polymorph.
// RAW: .references/srd-5.2.1/playing-the-game.md, "Mounted Combat": "A willing
// creature that is at least one size larger than a rider and that has an
// appropriate anatomy can serve as a mount". Rulings: ASSUMPTIONS.md A213.
import { describe, expect, test } from "vitest";
import {
  answered,
  askedHole,
  commandAct,
  openedPlay,
  playedThrough,
} from "./battle-play.test-support.ts";
import { findSteedUnitId, steedId } from "./find-steed.test-support.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import { discoverBattleActs } from "./index.ts";
import {
  commanded,
  creature,
  isProne,
  isRiding,
  riderId,
} from "./mounted-combat.test-support.ts";
import {
  catalogStatBlocks,
  formChoice,
  formOf,
  polymorphCast,
  polymorphSave,
  POLYMORPH,
  polymorphed,
  settled,
  untilTurnOf,
} from "./polymorph.test-support.ts";
import { beside } from "./steed-bonus-actions.test-support.ts";
import { spellTargetId } from "./unit-profile-admission-catalog.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { acted } from "./gaseous-form.test-support.ts";

const RAT = "stat_block_rat";

/** The caster's second turn, on its steed. */
function ridden(): BattleRuntimeSession {
  const onIt = commanded(
    beside("celestial", {
      preparedSpells: [spellRecord(findSteedUnitId), spellRecord(POLYMORPH)],
      spellSlots: [
        { spellLevel: 2, count: 1 },
        { spellLevel: 4, count: 1 },
      ],
      casterShapeShiftStatBlocks: catalogStatBlocks,
      casterClassLevels: [{ className: "wizard", level: 7 }],
    }),
    "mountCreature",
  );
  return untilTurnOf(onIt.session, riderId);
}

const hp = (session: BattleRuntimeSession) =>
  Number(creature(openedPlay(session), steedId).hp);
const canMount = (session: BattleRuntimeSession) =>
  commandAct(openedPlay(session), "mountCreature") !== undefined;

function expectOnFoot(session: BattleRuntimeSession) {
  const play = openedPlay(session);
  expect(creature(play, riderId).riding).toBeUndefined();
  expect(isProne(play, riderId)).toBe(false);
  expect(commandAct(play, "saveToStayMounted")).toBeUndefined();
  expect(canMount(session)).toBe(false);
}

function expectItselfAgain(session: BattleRuntimeSession, hitPoints: number) {
  expect(formOf(session, steedId)).toBe("find_steed");
  expect(hp(session)).toBe(hitPoints);
  const casters = untilTurnOf(session, riderId);
  expect(isRiding(commanded(openedPlay(casters), "mountCreature"))).toBe(true);
}

/** The acting foe hits the steed with its first attack. */
function struck(session: BattleRuntimeSession): BattleRuntimeSession {
  const act = discoverBattleActs(session).find(
    ({ subject }) => subject.tag === "action" && subject.action === "attack",
  );
  if (act === undefined) throw new Error("Expected an attack.");
  return settled(
    playedThrough(openedPlay(session), act, (hole) => {
      if (hole.kind === "targetChoice")
        return attackTargetFill(hole, spellTargetId, steedId);
      if (hole.kind === "attackRoll")
        return attackRollFill(hole, { total: 25, naturalD20: 15 });
      if (hole.kind === "rolledDice")
        return damageRollFillWithGroups(hole, [[4]]);
      throw new Error(`Unexpected question ${hole.kind}.`);
    }),
  );
}

describe("a ridden steed that becomes a Rat", () => {
  test("carries nobody, and takes its own turns", () => {
    const rat = polymorphed(ridden(), RAT, steedId);
    expectOnFoot(rat);
    const ratsTurn = untilTurnOf(rat, steedId);
    expect(
      discoverBattleActs(ratsTurn).map(({ subject }) =>
        subject.tag === "action" ? subject.action : subject.tag,
      ),
    ).toContain("dash");
    const later = untilTurnOf(untilTurnOf(ratsTurn, riderId), riderId);
    expect(formOf({ state: later.state }, steedId)).toBe(RAT);
    expectOnFoot(later);
  });

  test("is itself again when its caster ends Concentration", () => {
    const rider = ridden();
    const before = hp(rider);
    const rat = polymorphed(rider, RAT, steedId);
    expectItselfAgain(
      acted(rat, commandAct(openedPlay(rat), "endConcentration")),
      before,
    );
  });

  test("is itself again when it loses its last Temporary Hit Point", () => {
    const rider = ridden();
    const before = hp(rider);
    const foes = untilTurnOf(polymorphed(rider, RAT, steedId), spellTargetId);
    // Its one Temporary Hit Point, the Rat's, is all that the hit takes.
    expectItselfAgain(struck(foes), before);
  });
});

// A steed has no Challenge Rating, so it can only become a Beast of Challenge
// Rating 0, and none of those is larger than its Medium rider.
test("a steed can't become a Beast that could carry its rider", () => {
  const cast = polymorphCast(ridden(), steedId);
  const failed = answered(cast, polymorphSave(cast, false, steedId));
  const { choices } = askedHole(failed, "spellShapeShiftFormChoice");
  expect(
    new Set(choices.map(({ challengeRating }) => challengeRating)),
  ).toEqual(new Set([0]));
  const deer = settled(answered(failed, formChoice(failed, "stat_block_deer")));
  expectOnFoot(deer);
});
