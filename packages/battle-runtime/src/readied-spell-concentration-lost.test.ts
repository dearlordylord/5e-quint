// SRD 5.2.1 rules-glossary.md:1208, Ready: "holding on to the spell's magic
// requires Concentration". rules-glossary.md:453 and 459, Concentration: "If the
// effect's creator loses Concentration, the effect ends." "Your Concentration
// ends if you have the Incapacitated condition or you die." What the caster
// loses while its spell is released doesn't start again (ASSUMPTIONS.md A230).
import { describe, expect, test } from "vitest";
import {
  RELEASE_HIT_POINTS,
  afterWatcher,
  battleBeforeRelease,
  releaseOutcome,
  released,
} from "./readied-spell-release.test-support.ts";
import { spellCasterId } from "./unit-profile-admission-catalog.test-support.ts";

/** The striker's Ray of Frost, before the released spell. */
const STRUCK = RELEASE_HIT_POINTS - 4;

describe.each([
  { spell: "mindSpike", damage: 12 },
  { spell: "phantasmalKiller", damage: 16 },
] as const)("$spell, released into a Reaction", ({ spell, damage }) => {
  const play = (casterHp: number, keepsConcentration: boolean) =>
    releaseOutcome(
      afterWatcher(
        released(battleBeforeRelease({ spell, casterHp }), {}, false),
        "hits",
        keepsConcentration,
      ).state,
    );

  test("its caster keeps Concentration, which the spell takes over", () => {
    expect(play(RELEASE_HIT_POINTS, true)).toEqual({
      concentration: "spellEffect",
      lastingEffects: 1,
      holdsSpell: false,
      casterHp: RELEASE_HIT_POINTS - 4,
      targetHp: STRUCK - damage,
    });
  });

  test.each([
    { how: "fails the Concentration save", casterHp: 40, left: 36 },
    { how: "drops to 0 Hit Points", casterHp: 3, left: 0 },
  ])(
    "a caster that $how deals the damage, and nothing of the spell lasts",
    ({ casterHp, left }) => {
      expect(play(casterHp, false)).toEqual({
        concentration: null,
        lastingEffects: 0,
        holdsSpell: false,
        casterHp: left,
        targetHp: STRUCK - damage,
      });
    },
  );

  test("a caster that its own spell drops doesn't concentrate on it", () => {
    const release = { spell, casterHp: 3, targetId: spellCasterId };
    const opened = released(battleBeforeRelease(release), release, false);
    expect(
      releaseOutcome(
        afterWatcher(opened, "declines", true, release.targetId).state,
      ),
    ).toEqual({
      concentration: null,
      lastingEffects: 0,
      holdsSpell: false,
      casterHp: 0,
      targetHp: STRUCK,
    });
  });
});
