// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.SUMMONER_HEALING_LINK
//
// RAW: .references/srd-5.2.1/spells.md, "Find Steed", Otherworldly Steed: "Life
// Bond. When you regain Hit Points from a level 1+ spell, the steed regains the
// same number of Hit Points if you're within 5 feet of it."
import { describe, expect, test } from "vitest";
import {
  answered,
  begun,
  commandAct,
  onlyHole,
  openedPlay,
  playedThrough,
  tryAnswer,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import {
  damageRollFillWithGroups,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  findSteedUnitId,
  secondSteedId,
  steedId,
  withSteed,
} from "./find-steed.test-support.ts";
import { battleTablePositionId, discoverBattleActs } from "./index.ts";
import {
  commanded,
  creature,
  offered,
  riderId,
} from "./mounted-combat.test-support.ts";
import {
  beside,
  besideEnclosedSteed,
  cureWoundsId,
  curedRider,
  ended,
  hpOf,
  SPELLCASTING_FOE,
  riding,
  sharedAt,
  withHitPoints,
} from "./steed-bonus-actions.test-support.ts";
import { spellTargetId } from "./unit-profile-admission-catalog.test-support.ts";
import {
  spellAct,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const wounded = (play: BattlePlay, rider: number, steed: number) =>
  withHitPoints(withHitPoints(play, riderId, rider), steedId, steed);
/** The foe's turn, once the caster and its steed have had theirs. */
const foesTurn = (
  battle: typeof beside,
  { rider = 50, steed = 5 } = {},
): BattlePlay =>
  wounded(ended(ended(battle("celestial", SPELLCASTING_FOE))), rider, steed);

/** Dice of 3 and 4 with either creature's spellcasting modifier of 3. */
const CURED = 3 + 4 + 3;

/** The caster can cast Cure Wounds once itself. */
const CURING_CASTER: Parameters<typeof beside>[1] = {
  preparedSpells: [spellRecord(findSteedUnitId), spellRecord(cureWoundsId)],
  spellSlots: [
    { spellLevel: 1, count: 1 },
    { spellLevel: 2, count: 1 },
  ],
};

describe("Life Bond", () => {
  test("restores as many Hit Points to the steed within 5 feet", () => {
    const cured = curedRider(foesTurn(beside), spellTargetId, [3, 4]);
    expect(hpOf(cured, riderId)).toBe(50 + CURED);
    // The table says how far apart they are before anything else goes on.
    expect(
      discoverBattleActs(cured.session).map(({ subject }) => subject),
    ).toEqual([
      {
        tag: "runtimeCommand",
        actorId: steedId,
        command: "shareRegainedHitPoints",
      },
    ]);
    const asked = begun(cured, offered(cured, "shareRegainedHitPoints"));
    const shared = answered(asked, sharedAt(onlyHole(asked), 5));
    expect(hpOf(shared, steedId)).toBe(5 + CURED);
    expect(commandAct(shared, "shareRegainedHitPoints")).toBeUndefined();
    expect(commandAct(shared, "endTurn")).toBeDefined();
  });

  test("restores nothing to a steed farther away", () => {
    const cured = curedRider(foesTurn(beside), spellTargetId, [3, 4]);
    const asked = begun(cured, offered(cured, "shareRegainedHitPoints"));
    const settled = answered(asked, sharedAt(onlyHole(asked), 6));
    expect(hpOf(settled, steedId)).toBe(5);
    expect(commandAct(settled, "shareRegainedHitPoints")).toBeUndefined();
    expect(creature(settled, riderId).spellHitPointsToShare).toBeUndefined();
  });

  test("asks nothing while the caster rides the steed", () => {
    const cured = curedRider(foesTurn(riding), spellTargetId, [3, 4]);
    expect(hpOf(cured, riderId)).toBe(50 + CURED);
    expect(hpOf(cured, steedId)).toBe(5 + CURED);
    expect(commandAct(cured, "shareRegainedHitPoints")).toBeUndefined();
  });

  // playing-the-game.md, "Healing": "if you receive 8 Hit Points of healing and
  // have 14 Hit Points and a Hit Point maximum of 20, you regain 6 Hit Points,
  // not 8."
  test("shares only what the caster regained", () => {
    const cured = curedRider(
      foesTurn(riding, { rider: 98 }),
      spellTargetId,
      [8, 8],
    );
    expect(hpOf(cured, riderId)).toBe(100);
    expect(hpOf(cured, steedId)).toBe(7);
  });

  test("asks nothing when the caster or the steed regains nothing", () => {
    const fullCaster = curedRider(
      foesTurn(beside, { rider: 100 }),
      spellTargetId,
      [3, 4],
    );
    expect(commandAct(fullCaster, "shareRegainedHitPoints")).toBeUndefined();
    const fullSteed = curedRider(
      foesTurn(beside, { steed: 25 }),
      spellTargetId,
      [3, 4],
    );
    expect(commandAct(fullSteed, "shareRegainedHitPoints")).toBeUndefined();
    expect(creature(fullSteed, riderId).spellHitPointsToShare).toBeUndefined();
  });

  test("works for the caster's own spell", () => {
    const start = beside("celestial", CURING_CASTER);
    const castersNext = wounded(
      ended(ended(ended(commanded(start, "mountCreature")))),
      50,
      5,
    );
    const cured = curedRider(castersNext, riderId, [3, 4]);
    expect(hpOf(cured, riderId)).toBe(50 + CURED);
    expect(hpOf(cured, steedId)).toBe(5 + CURED);
  });

  // spells.md, "Resilient Sphere": "Nothing ... can pass through the barrier, in
  // or out".
  test("shares nothing through a barrier around the steed", () => {
    const start = wounded(
      besideEnclosedSteed("celestial", CURING_CASTER),
      50,
      5,
    );
    const cured = curedRider(start, riderId, [3, 4]);
    expect(hpOf(cured, riderId)).toBe(50 + CURED);
    expect(hpOf(cured, steedId)).toBe(5);
    expect(commandAct(cured, "shareRegainedHitPoints")).toBeUndefined();
  });

  test("tells apart the shares of two casters", () => {
    const massCureWounds = spellRecord("mass_cure_wounds");
    const first = beside("celestial", {
      preparedSpells: [spellRecord(findSteedUnitId), massCureWounds],
      spellSlots: [
        { spellLevel: 2, count: 1 },
        { spellLevel: 5, count: 1 },
      ],
      targetSpellcasting: wizardSpellcasting({
        preparedSpells: [spellRecord(findSteedUnitId)],
        spellSlots: [{ spellLevel: 2, count: 1 }],
      }),
    });
    const secondCasters = ended(ended(first));
    const second = openedPlay(
      withSteed(secondCasters.session, {
        combatantId: secondSteedId,
        positionId: battleTablePositionId("second-steed-space"),
      }),
    );
    const firstCasters = ended(ended(second));
    const start = [riderId, steedId, spellTargetId, secondSteedId].reduce(
      (play, id) => withHitPoints(play, id, 5),
      firstCasters,
    );
    const cured = playedThrough(
      start,
      spellAct({ session: start.session, spellId: "mass_cure_wounds" }),
      (hole) =>
        hole.kind === "spellTargetList"
          ? spellTargetListFill(hole, riderId, "mass_cure_wounds", [
              riderId,
              spellTargetId,
            ])
          : damageRollFillWithGroups(hole, [[1, 1, 1, 1, 1]]),
    );
    const texts = discoverBattleActs(cured.session).map(
      ({ label, summary }) => `${label}\n${summary}`,
    );
    expect(texts).toEqual([
      expect.stringContaining(`${steedId} is from ${riderId}`),
      expect.stringContaining(`${secondSteedId} is from ${spellTargetId}`),
    ]);
  });

  test("refuses each wrong answer, and then takes the right one", () => {
    const cured = curedRider(foesTurn(beside), spellTargetId, [3, 4]);
    const asked = begun(cured, offered(cured, "shareRegainedHitPoints"));
    const hole = onlyHole(asked);
    const right = sharedAt(hole, 5);
    if (right.kind !== "targetSpatialFacts") throw new Error("Unexpected.");
    const [fact] = right.spatialFacts;
    if (fact?.kind !== "linkedEffectCreaturesDistance")
      throw new Error("Unexpected.");
    for (const spatialFacts of [
      [],
      // The distance is to another creature.
      [{ ...fact, targetId: spellTargetId }],
    ])
      expect(tryAnswer(asked, { ...right, spatialFacts }).tag).toBe("refused");
    expect(hpOf(answered(asked, right), steedId)).toBe(5 + CURED);
  });
});
