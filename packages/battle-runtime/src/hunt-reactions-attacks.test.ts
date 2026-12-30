// Reactions that interrupt an attack. The rules and the expected play are in
// docs/design/battle-execution/experiments/counterexamples/reactions/README.md.
// The scenes marked RED show a rule the runtime still breaks. `test.fails` turns
// red itself once the rule holds: then drop it and the mark.
import { classLevel } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import {
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE,
  characterBattleFeatureInitForTest,
  cuttingWordsDamageOnlyUnit,
  cuttingWordsResource,
  damageRollFillWithGroups,
  monkDeflectAttacksFocusResource,
  reactionModifierUnitRefWithProfile,
  supportedBattleUnitRef,
  testLibraryWeaponAttack,
  uncannyDodgeUnit,
  unitFeatureDecisionFill,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import {
  A,
  B,
  C,
  battleOf,
  longsword,
  person,
  PLAYS,
  slotsSpent,
  spells,
  type HuntTable,
  type Traits,
} from "./hunt-reactions-table.test-support.ts";
import type { BattleHole, CombatantId } from "./index.ts";

const OA = "opportunityAttack";
const SPELL = "castTriggeredReactionSpell";
const HELD = "releaseReadiedSpell";
const REDUCTION = "attackDamageReduction";

const deflectAttacks = unitLibrary.requireUnit("monk_deflect_attacks");
const monk: Traits = {
  classLevels: [{ className: "monk", level: 3 }],
  resources: [monkDeflectAttacksFocusResource()],
  unitFeatures: [
    characterBattleFeatureInitForTest(deflectAttacks, [
      { className: "monk", level: classLevel(3) },
    ]),
  ],
  characterUnitRefs: [
    reactionModifierUnitRefWithProfile(
      deflectAttacks.id,
      ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE,
    ),
  ],
};
const rogue: Traits = {
  classLevels: [{ className: "rogue", level: 5 }],
  unitFeatures: [
    characterBattleFeatureInitForTest(uncannyDodgeUnit(), [
      { className: "rogue", level: classLevel(5) },
    ]),
  ],
  characterUnitRefs: [
    supportedBattleUnitRef(unitLibrary.requireUnit("rogue_uncanny_dodge")),
  ],
};
const cuttingWords = cuttingWordsDamageOnlyUnit();
const bard: Traits = {
  classLevels: [{ className: "bard", level: 3 }],
  resources: [cuttingWordsResource({ unit: cuttingWords })],
  characterUnitRefs: [
    {
      unit: cuttingWords,
      supportProfiles: ["reactionRollOrDamageReduction"],
    },
  ],
};
const club = { attack: testLibraryWeaponAttack("weapon_club") };
const rayOfFrost = spells([], 1, ["ray_of_frost"]);

const reducedBy = (roll: number) => ({
  fills: (holes: readonly BattleHole[]) =>
    holes.map((hole) => damageRollFillWithGroups(hole, [[roll]])),
});
/** The Monk, A, deflects all 8 damage of B's hit and hits B with it. */
const deflectAndRedirect = (t: HuntTable) => {
  t.take(A, REDUCTION, reducedBy(10));
  t.damage([5]);
  expect(t.asks()).toBe("unitFeatureDecision");
  t.answer(unitFeatureDecisionFill(t.hole("unitFeatureDecision"), "use"));
  t.answer({
    kind: "targetChoice",
    holeId: t.hole("targetChoice").holeId,
    value: B,
    spatialFacts: [
      { kind: "meleeRedirectTargetWithin5Feet", sourceId: A, targetId: B },
    ],
  });
  t.save(B);
  t.damage([3, 3]);
};

describe.each(PLAYS)("%s", (_play, saved) => {
  // classes.md:5180 "If you reduce the damage to 0, you can expend 1 Focus
  // Point to redirect some of the attack's force."
  test("K1 Deflect Attacks redirects a hit of the attacker's own turn", () => {
    const t = battleOf(
      saved,
      person(B, 40, 40, longsword),
      person(A, 30, 30, monk),
    );
    t.attack(B, "Longsword", A, 18);
    deflectAndRedirect(t);
    expect([t.asks(), t.hp(A), t.hp(B)]).toEqual(["nothing", 30, 34]);
  });

  test.fails("K2 RED: Deflect Attacks redirects an Opportunity Attack", () => {
    const t = battleOf(
      saved,
      person(A, 40, 30, monk),
      person(B, 30, 40, longsword),
    );
    t.walk(A, 10, B);
    t.take(B, OA);
    t.roll(18);
    deflectAndRedirect(t);
    expect([t.asks(), t.hp(A), t.hp(B)]).toEqual(["nothing", 30, 34]);
    expect(t.feetSpent(A)).toBe(10);
  });

  test.fails("K3 RED: Deflect Attacks redirects a readied attack", () => {
    const t = battleOf(
      saved,
      person(B, 40, 40, longsword),
      person(A, 30, 30, monk),
    );
    t.ready(B, ({ kind }) => kind === "attack");
    t.endTurn(B);
    t.trigger(A, B);
    t.take(B, "releaseReadiedAttack", { targetId: A });
    t.roll(18);
    deflectAndRedirect(t);
    expect([t.asks(), t.hp(A), t.hp(B)]).toEqual(["nothing", 30, 34]);
  });

  test("K4 Uncanny Dodge halves one Opportunity Attack, and the next is whole", () => {
    const t = battleOf(
      saved,
      person(A, 40, 40, rogue),
      person(B, 30, 30, longsword),
      person(C, 20, 30, longsword),
    );
    t.walk(A, 10, B, C);
    t.take(B, OA);
    t.roll(18);
    t.take(A, REDUCTION);
    t.damage([6]);
    expect([t.asks(), t.hp(A)]).toEqual([
      "opportunityAttack? C:opportunityAttack",
      36,
    ]);
    t.take(C, OA);
    t.roll(18);
    expect(t.asks()).toBe("rolledDice");
    t.damage([6]);
    expect([t.asks(), t.hp(A), t.feetSpent(A)]).toEqual(["nothing", 27, 10]);
  });

  test.each([
    ["all", 6, 30, "nothing"],
    ["none", null, 26, "afterDamage? A:castTriggeredReactionSpell"],
  ])(
    "K5 Cutting Words takes %s of the damage before a Hellish Rebuke",
    (_what, roll, hitPoints, next) => {
      const t = battleOf(
        saved,
        person(B, 40, 40, club),
        person(A, 30, 30, spells(["hellish_rebuke"])),
        person(C, 20, 30, bard),
      );
      t.attack(B, "Club", A, 18);
      t.damage([1]);
      if (roll === null) t.pass(C);
      else t.take(C, "damageRollReduction", reducedBy(roll));
      expect([t.asks(), t.hp(A)]).toEqual([next, hitPoints]);
    },
  );

  test.each([
    ["the ray", C],
    ["Shield", B],
  ])(
    "K6 a held ray and Shield answer one hit, first %s",
    (_what, first: CombatantId) => {
      const t = battleOf(
        saved,
        person(C, 40, 20, rayOfFrost),
        person(A, 30, 4, longsword),
        person(B, 20, 20, spells(["shield"])),
      );
      t.cast("ray_of_frost", "ready", "attackHit");
      t.endTurn(C);
      t.attack(A, "Longsword", B, 14);
      expect(t.window().decisionHole.eligibleResponders).toEqual([C, B]);
      const ray = () => {
        t.take(C, HELD);
        t.spellTarget(C, A);
        t.roll(18);
        t.damage([6]);
      };
      if (first === C) ray();
      t.take(B, SPELL);
      if (first === B) ray();
      expect([t.asks(), t.hp(A), t.hp(B), slotsSpent(t, B)]).toEqual([
        "nothing",
        0,
        20,
        1,
      ]);
      t.endTurn(A);
    },
  );

  test("K7 a ray released at an Opportunity Attack's hit drops the attacker, and the hit stands", () => {
    const t = battleOf(
      saved,
      person(C, 50, 20, rayOfFrost),
      person(A, 40, 40),
      person(B, 30, 5, longsword),
    );
    t.cast("ray_of_frost", "ready", "attackHit");
    t.endTurn(C);
    t.walk(A, 10, B);
    t.take(B, OA);
    t.roll(18);
    t.take(C, HELD);
    t.spellTarget(C, B);
    t.roll(18);
    t.damage([6]);
    t.damage([5]);
    expect([t.asks(), t.hp(A), t.hp(B), t.feetSpent(A)]).toEqual([
      "nothing",
      32,
      0,
      10,
    ]);
  });

  test("K8 Shield against the second of three rays", () => {
    const t = battleOf(
      saved,
      person(A, 30, 30, spells(["scorching_ray"], 2)),
      person(B, 20, 60, spells(["shield"])),
    );
    t.cast("scorching_ray");
    for (const rayTargetId of [B, B, B]) t.spellTarget(A, rayTargetId);
    t.roll(14);
    t.pass(B);
    t.damage([3, 3]);
    t.roll(14);
    t.take(B, SPELL);
    t.roll(14);
    expect([t.asks(), t.hp(B), slotsSpent(t, B)]).toEqual(["nothing", 54, 1]);
  });

  test("K9 Shield against a readied attack takes the turn's one spell slot", () => {
    const t = battleOf(
      saved,
      person(A, 40, 30, longsword),
      person(B, 30, 30, spells(["shield", "magic_missile"], 1, ["fire_bolt"])),
    );
    t.ready(A, ({ kind }) => kind === "attack");
    t.endTurn(A);
    t.walk(B, 10);
    t.trigger(B, A);
    t.take(A, "releaseReadiedAttack", { targetId: B });
    t.roll(14);
    t.take(B, SPELL);
    t.walk(B, 20);
    expect([t.asks(), t.hp(B)]).toEqual(["nothing", 30]);
    expect(t.offeredSpells()).toEqual(["fire_bolt"]);
  });

  test("K10 Hellish Rebuke answers Hellish Rebuke", () => {
    const t = battleOf(
      saved,
      person(A, 30, 40, { ...spells(["hellish_rebuke"]), ...longsword }),
      person(B, 20, 20, spells(["hellish_rebuke"])),
    );
    t.attack(A, "Longsword", B, 18);
    t.damage([5]);
    t.take(B, SPELL);
    t.save(A);
    t.damage([5, 5]);
    expect(t.asks()).toBe("afterDamage? A:castTriggeredReactionSpell");
    t.take(A, SPELL);
    t.save(B);
    t.damage([5, 5]);
    expect([t.asks(), t.hp(A), t.hp(B)]).toEqual(["nothing", 30, 2]);
    expect([slotsSpent(t, A), slotsSpent(t, B)]).toEqual([1, 1]);
    t.endTurn(A);
  });

  test.each([
    ["the hit that it could Shield against", "shield", 14],
    ["the damage that it could Rebuke", "hellish_rebuke", 18],
  ])("K11 a readied step taken at %s", (_when, spell, total) => {
    const t = battleOf(
      saved,
      person(B, 40, 20, spells([spell])),
      person(A, 30, 20, longsword),
    );
    t.ready(B, ({ kind }) => kind === "movement");
    t.endTurn(B);
    t.attack(A, "Longsword", B, total);
    if (spell === "hellish_rebuke") t.damage([5]);
    t.trigger(A, B);
    t.take(B, "releaseReadiedMovement");
    t.go(10);
    if (spell === "shield") t.damage([5]);
    expect([t.asks(), t.hp(B), slotsSpent(t, B)]).toEqual(["nothing", 12, 0]);
    expect(t.creature(B).reactionAvailable).toBe(false);
    t.endTurn(A);
  });
});
