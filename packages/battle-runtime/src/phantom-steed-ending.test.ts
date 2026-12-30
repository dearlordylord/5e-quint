// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-creature-summoning
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CREATURE_SUMMONING
//
// How Phantom Steed ends, and what its rider has left of it.
// RAW: .references/srd-5.2.1/spells.md, "Phantom Steed": "When the spell ends,
// the steed gradually fades, giving the rider 1 minute to dismount. The spell
// ends early if the steed takes any damage." Rulings: ASSUMPTIONS.md A223.

import { d20Roll, Hp } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  commandAct,
  openedPlay,
  playedThrough,
  answered,
  askedHole,
  begun,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { applyBattleHitPointDamage } from "./battle-reducer/damage-apply.ts";
import { battleDeparture } from "./battle-departure.ts";
import {
  savingThrowOutcomeFill,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  afterBiteDamage,
  afterBiteSave,
  afterStrikeAnswer,
  biteDice,
  endedTurn,
  houndUnitId,
  withHound,
} from "./faithful-hound.test-support.ts";
import {
  attacked,
  damaged,
  has,
  order,
  snapshotOf,
} from "./find-steed.test-support.ts";
import { removeBattleRuntimeCombatants, snapshotBattle } from "./index.ts";
import {
  commanded,
  creature,
  isProne,
  mountActionAct,
  withCreature,
} from "./mounted-combat.test-support.ts";
import {
  currentActorOf,
  otherId,
  dispelledSteed,
  phantomBattle,
  phantomId,
  untilTurnOf,
  withPhantom,
  withRoundsLeft,
} from "./phantom-steed.test-support.ts";
import { readBack } from "./stat-block-attack-rider.test-support.ts";
import {
  slowUnitId,
  spellCasterId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellAct } from "./unit-profile-admission-spell-fill.test-support.ts";
import { withKilledCreature } from "./revivify.test-support.ts";
import { statBlockWithCreatureType } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

// monsters-A-Z.md, "Goblin Warrior": "1d6 + 2" Slashing damage.
const goblin = statBlockWithCreatureType("humanoid");
const beside = openedPlay(
  withPhantom(phantomBattle({ targetStatBlock: goblin })),
);
const mounted = commanded(beside, "mountCreature");

const roundOf = ({ session }: BattlePlay) =>
  snapshotBattle(session.state).round;
const rides = (play: BattlePlay) =>
  creature(play, spellCasterId).riding?.mountId === phantomId;
const spellLasts = (play: BattlePlay) =>
  creature(play, phantomId).activeEffects.some(
    ({ kind }) => kind === "spellBroughtCreature",
  );
const fadesUntil = ({ session }: BattlePlay) =>
  snapshotOf(session, phantomId).fadesUntilRound;

/** A die that drops the steed to 0 from the 1 Hit Point of its test. */
const LETHAL = 6;

/** The foe's hit, on its own turn, for its die and what that adds. */
const struck = (play: BattlePlay, die: number): BattlePlay =>
  openedPlay(
    attacked(
      untilTurnOf(play, otherId).session,
      otherId,
      phantomId,
      die,
      ...(die === LETHAL ? (["ordinaryDamage"] as const) : []),
    ),
  );

/** The acting foe's Slow on the steed, which fails its save. */
function slowedSteed(play: BattlePlay): BattlePlay {
  const act = spellAct({
    session: play.session,
    spellId: slowUnitId,
    slotLevel: 3,
  });
  return playedThrough(play, act, ({ holeId }) => ({
    kind: "savingThrowOutcome",
    holeId,
    value: {
      area: {
        kind: "saveGatedTurnConstraintBundleArea",
        originAnchorId: otherId,
        affectedTargetIds: [phantomId],
        cubeSideFeet: 40,
        affectedCreatureWitnesses: [
          { targetId: phantomId, inCube: true, chosenByCaster: true },
        ],
      },
      outcomes: [{ targetId: phantomId, succeeded: false, withoutRoll: true }],
    },
  }));
}

/** The acting steed ends its turn and fails Slow's save, which is asked. */
function endedWithFailedSave(play: BattlePlay): BattlePlay {
  const act = commandAct(play, "endTurn");
  if (act === undefined) throw new Error("Expected the act End Turn.");
  const asked = begun(play, act);
  const hole = askedHole(asked, "savingThrowOutcome");
  return answered(
    asked,
    savingThrowOutcomeFill(hole, [{ targetId: phantomId, succeeded: false }]),
  );
}

describe("Phantom Steed while it lasts", () => {
  test("is a spell of 1 hour on the steed, without Concentration", () => {
    expect(creature(beside, phantomId).activeEffects).toEqual([
      expect.objectContaining({
        kind: "spellBroughtCreature",
        sourceSpellLevel: 3,
        expiresAt: { kind: "duration", durationTicks: 600 },
      }),
    ]);
    expect(creature(beside, spellCasterId).concentration).toBeNull();
    expect(fadesUntil(beside)).toBeUndefined();
  });

  test("starts to fade when its time runs out", () => {
    const lastRound = untilTurnOf(withRoundsLeft(mounted, 1), otherId);
    expect(spellLasts(lastRound)).toBe(true);
    const over = untilTurnOf(lastRound, spellCasterId);
    expect(spellLasts(over)).toBe(false);
    expect(fadesUntil(over)).toBe(roundOf(over) + 10);
  });

  test("goes on when its caster dies, and when it leaves the battle", () => {
    const dead = openedPlay(
      withKilledCreature(untilTurnOf(beside, otherId).session, spellCasterId),
    );
    expect(spellLasts(commanded(dead, "endTurn"))).toBe(true);
    const left = openedPlay(
      Result.getOrThrow(
        removeBattleRuntimeCombatants({
          session: untilTurnOf(beside, otherId).session,
          combatantIds: [spellCasterId],
        }),
      ),
    );
    expect(order(left.session)).toEqual([phantomId, otherId]);
    expect(spellLasts(left)).toBe(true);
    // The creature that was chosen can ride it, and the end comes as before.
    const onIt = commanded(left, "mountCreature");
    const over = untilTurnOf(withRoundsLeft(onIt, 1), otherId);
    expect(fadesUntil(over)).toBe(roundOf(over) + 10);
  });
});

describe("damage to the steed", () => {
  test("ends the spell, also when it only takes Temporary Hit Points", () => {
    const warded = withCreature(mounted, phantomId, (steed) => ({
      ...steed,
      tempHp: Hp(50),
    }));
    for (const play of [mounted, warded]) {
      const hit = struck(play, 1);
      expect(spellLasts(hit)).toBe(false);
      expect(fadesUntil(hit)).toBe(roundOf(hit) + 10);
      expect(rides(hit)).toBe(true);
    }
    expect(creature(struck(warded, 1), phantomId).hp).toBe(13);
  });

  // playing-the-game.md, "Resistance and Vulnerability" can leave none.
  test("reduced to 0 ends nothing", () => {
    const damagedBy = (damageAmount: number) => {
      const { state } = mounted.session;
      const target = creature(mounted, phantomId);
      const after = applyBattleHitPointDamage({
        saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
        state,
        target,
        damageAmount,
        damageTypes: ["fire"],
        deathFailuresAtZeroHp: 1,
      });
      return after.combatants.get(phantomId)?.activeEffects;
    };
    expect(damagedBy(0)).toHaveLength(1);
    expect(damagedBy(1)).toEqual([]);
  });

  test("that kills it leaves its rider on it, with nothing to direct", () => {
    const weak = openedPlay(damaged(mounted.session, phantomId, 1));
    const dead = untilTurnOf(struck(weak, LETHAL), spellCasterId);
    expect(creature(dead, phantomId).hp).toBe(0);
    expect(rides(dead)).toBe(true);
    expect(isProne(dead, spellCasterId)).toBe(false);
    expect(mountActionAct(dead, "dash")).toBeUndefined();
    expect(commandAct(dead, "moveMount")).toBeUndefined();
    expect(rides(commanded(dead, "dismount"))).toBe(false);
  });
});

// Such as by Power Word Kill. Its spell goes on, but nobody can ride a corpse.
test("a steed that dies without damage carries nobody, and doesn't fade", () => {
  const dead = openedPlay(withKilledCreature(beside.session, phantomId));
  expect(spellLasts(dead)).toBe(true);
  expect(fadesUntil(dead)).toBeUndefined();
  expect(commandAct(dead, "mountCreature")).toBeUndefined();
  expect(commandAct(beside, "mountCreature")).toBeDefined();
});

describe("a fading steed", () => {
  const fading = untilTurnOf(struck(mounted, 1), spellCasterId);

  test("still carries its rider, who directs it", () => {
    expect(mountActionAct(fading, "dash")).toBeDefined();
    const moved = commanded(fading, "moveMount", { feet: 100 });
    expect(rides(moved)).toBe(true);
    expect(creature(moved, phantomId).movementSpentFeet).toBe(100);
  });

  test("takes no new rider, nor the one that got off", () => {
    expect(commandAct(beside, "mountCreature")).toBeDefined();
    expect(
      commandAct(
        untilTurnOf(struck(beside, 1), spellCasterId),
        "mountCreature",
      ),
    ).toBeUndefined();
    expect(
      commandAct(commanded(fading, "dismount"), "mountCreature"),
    ).toBeUndefined();
  });

  test("is gone after 10 rounds, and its rider is on foot, not Prone", () => {
    let play = fading;
    let rounds = 1;
    while (has(play.session, phantomId)) {
      expect(rides(play)).toBe(true);
      play = untilTurnOf(play, spellCasterId);
      rounds += 1;
    }
    expect(rounds).toBe(10);
    expect(order(play.session)).toEqual([spellCasterId, otherId]);
    expect(creature(play, spellCasterId).riding).toBeUndefined();
    expect(isProne(play, spellCasterId)).toBe(false);
    expect(play.pending).toBeNull();
  });

  test("fades no longer for being hit again", () => {
    const again = struck(untilTurnOf(fading, spellCasterId), 1);
    expect(fadesUntil(again)).toBe(fadesUntil(fading));
  });

  test("survives a save", () => {
    const { session } = fading;
    const restored = Result.getOrThrow(readBack(session, session.state));
    expect(restored.combatants.get(phantomId)).toEqual(
      session.state.combatants.get(phantomId),
    );
  });

  test("is no lasting effect as the battle ends, unlike the spell", () => {
    const effectsOf = ({ session }: BattlePlay) =>
      battleDeparture({ session, itemName: () => undefined }).lastingEffects;
    expect(effectsOf(beside)).toEqual([
      expect.objectContaining({ name: "Phantom Steed" }),
    ]);
    expect(effectsOf(fading)).toEqual([]);
  });
});

// "Any ongoing spell of level 3 or lower on the target ends."
describe("Dispel Magic on the steed", () => {
  const dispeller = phantomBattle({
    targetSpellcasting: wizardSpellcasting({
      preparedSpells: [spellRecord("dispel_magic")],
      spellSlots: [{ spellLevel: 3, count: 1 }],
    }),
  });
  test("makes it fade under its rider, also once its caster has left", () => {
    const ridden = untilTurnOf(
      commanded(openedPlay(withPhantom(dispeller)), "mountCreature"),
      otherId,
    );
    const over = dispelledSteed(ridden);
    expect(rides(over)).toBe(true);
    expect(fadesUntil(over)).toBe(roundOf(over) + 10);
    const alone = openedPlay(
      Result.getOrThrow(
        removeBattleRuntimeCombatants({
          session: ridden.session,
          combatantIds: [spellCasterId],
        }),
      ),
    );
    expect(fadesUntil(dispelledSteed(alone))).toBe(roundOf(alone) + 10);
  });
});

// A223: the place that the steed moves to still ends as a turn does.
test("a steed mounted after its own place repeats an end-of-turn save there", () => {
  const start = openedPlay(
    withPhantom(
      phantomBattle({
        targetSpellcasting: wizardSpellcasting({
          preparedSpells: [spellRecord(slowUnitId)],
          spellSlots: [{ spellLevel: 3, count: 1 }],
        }),
      }),
      { initiativeD20: d20Roll(20) },
    ),
  );
  expect(order(start.session)).toEqual([phantomId, spellCasterId, otherId]);
  const slowed = slowedSteed(untilTurnOf(start, otherId));
  const ownPlace = commanded(slowed, "endTurn");
  expect(currentActorOf(ownPlace)).toBe(phantomId);
  const round = roundOf(ownPlace);
  const castersTurn = endedWithFailedSave(ownPlace);
  const newPlace = commanded(
    commanded(castersTurn, "mountCreature"),
    "endTurn",
  );
  expect(currentActorOf(newPlace)).toBe(phantomId);
  const after = endedWithFailedSave(newPlace);
  expect(roundOf(after)).toBe(round);
  expect(currentActorOf(after)).toBe(otherId);
});

test("a Faithful Hound's bite on the steed ends the spell", () => {
  const start = openedPlay(
    withPhantom(
      phantomBattle({
        targetStatBlock: goblin,
        preparedSpells: [spellRecord(houndUnitId)],
        spellSlots: [
          { spellLevel: 3, count: 1 },
          { spellLevel: 4, count: 1 },
        ],
      }),
    ),
  );
  const hound = withHound(untilTurnOf(start, spellCasterId));
  const atBite = endedTurn(endedTurn(endedTurn(hound)));
  const bitten = afterBiteDamage(
    afterBiteSave(
      afterStrikeAnswer(atBite, {
        kind: "strikesEnemyWithinReach",
        targetId: phantomId,
      }),
      phantomId,
      false,
    ),
    biteDice(1),
  );
  expect(creature(bitten, phantomId).hp).toBe(9);
  expect(spellLasts(bitten)).toBe(false);
  expect(fadesUntil(bitten)).toBe(roundOf(bitten) + 10);
});
