// Units whose Surface record can be read in two ways, or says too little, and
// that the battle plays right. The rules, the records and the table are in
// docs/design/battle-execution/experiments/counterexamples/surface-ambiguity/README.md.
// What the battle plays wrong is in hunt-surface-ambiguity-violations.test.ts.
import { statBlockId } from "@dnd/shared/game-facts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { describe, expect, test } from "vitest";
import {
  admittedWeaponMasteryUnitRef,
  longswordWeaponMasterySelections,
  masterySapUnitRefs,
  simultaneousEffectOrderFill,
  startBattleSessionRight,
  battleId,
  statBlockCatalog,
  statBlockCreatureInit,
  testVexShortswordAttack,
  triggeredUseDecisionFill,
  vexShortswordMasteries,
} from "./battle-runtime.test-support.ts";
import {
  A,
  B,
  C,
  battleOf,
  huntTable,
  longsword,
  person,
  type HuntTable,
  type Traits,
} from "./hunt-reactions-table.test-support.ts";
import {
  ASKED,
  NOT_ASKED,
  areaSave,
  asksAboutSight,
  attacks,
  castAt,
  castOver,
  casting,
  casts,
  concentrates,
  names,
  pickRefusal,
  rolls,
  saves,
  sightBattle,
  targetHole,
  withSightWord,
} from "./hunt-surface-ambiguity-table.test-support.ts";
import {
  objectDropResolutionFill,
  spatialMeleeSpellAttackProxyPositionFill,
  spatialMeleeSpellAttackProxyTargetFill,
  spellManufacturedMetalObjectTargetFill,
  spellObjectContactTargetsFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const fighter = (traits: Traits): Traits => ({ ...traits, ...longsword });
const offers = (t: HuntTable, name: string) =>
  t
    .acts()
    .some(
      ({ subject }) =>
        (subject.tag === "runtimeCommand" && subject.command === name) ||
        (subject.tag === "action" && subject.action === name),
    );

describe("whose attack the Advantage or Disadvantage concerns", () => {
  // equipment.md:112
  test("Vex: the next attack of the one who hit, not the attacks against it", () => {
    const t = battleOf(
      false,
      person(A, 40, 40, {
        attack: testVexShortswordAttack(),
        weaponMasteries: vexShortswordMasteries,
        characterUnitRefs: [admittedWeaponMasteryUnitRef("mastery_vex")],
      }),
      person(B, 30, 40, longsword),
    );
    expect(attacks(t, A, "Shortsword", B, "hits").mode).toBe("normal");
    t.endTurn(A);
    expect(attacks(t, B, "Longsword", A).mode).toBe("normal");
    t.endTurn(B);
    expect(attacks(t, A, "Shortsword", B).mode).toBe("advantage");
  });

  // equipment.md:106
  test("Sap: the next attack of the creature hit, not the attacks against it", () => {
    const t = battleOf(
      false,
      person(A, 40, 40, {
        ...longsword,
        weaponMasteries: longswordWeaponMasterySelections(),
        characterUnitRefs: masterySapUnitRefs(),
      }),
      person(C, 30, 40, longsword),
      person(B, 20, 40, longsword),
    );
    attacks(t, A, "Longsword", B, "hits");
    t.endTurn(A);
    expect(attacks(t, C, "Longsword", B).mode).toBe("normal");
    t.endTurn(C);
    expect(attacks(t, B, "Longsword", A).mode).toBe("disadvantage");
  });

  // spells.md:2224
  test("Faerie Fire: the attacks against the creature, not its own", () => {
    const t = battleOf(
      false,
      person(A, 40, 40, casts(["faerie_fire"])),
      person(B, 30, 40, longsword),
      person(C, 20, 40, longsword),
    );
    castOver(t, A, "faerie_fire", B, false);
    t.endTurn(A);
    expect(attacks(t, B, "Longsword", A).mode).toBe("normal");
    t.endTurn(B);
    expect(attacks(t, C, "Longsword", B).mode).toBe("advantage");
  });

  // spells.md:2993. The record has neither the count nor the end.
  describe("Guiding Bolt", () => {
    const struck = () => {
      const t = battleOf(
        false,
        person(A, 40, 40, fighter(casts(["guiding_bolt"]))),
        person(B, 30, 40, longsword),
        person(C, 20, 40, longsword),
      );
      castAt(t, A, "guiding_bolt", B, { dice: [[1, 1, 1, 1]] });
      t.endTurn(A);
      return t;
    };
    test("one attack against the creature, not its own", () => {
      const t = struck();
      expect(attacks(t, B, "Longsword", A).mode).toBe("normal");
      t.endTurn(B);
      expect(attacks(t, C, "Longsword", B).mode).toBe("advantage");
      t.endTurn(C);
      expect(attacks(t, A, "Longsword", B).mode).toBe("normal");
    });
    test("still there on the caster's next turn, and gone after it", () => {
      const t = struck();
      t.endTurn(B);
      t.endTurn(C);
      const { session } = t;
      const now = huntTable(session(), false);
      expect(attacks(now, A, "Longsword", B).mode).toBe("advantage");
      t.endTurn(A);
      t.endTurn(B);
      expect(attacks(t, C, "Longsword", B).mode).toBe("normal");
    });
  });

  // spells.md:5768
  test("Vicious Mockery: the creature's own next attack", () => {
    const t = battleOf(
      false,
      person(A, 40, 40, casts([], 1, ["vicious_mockery"])),
      person(C, 30, 40, longsword),
      person(B, 20, 40, longsword),
    );
    castAt(t, A, "vicious_mockery", B, { dice: [[1]] });
    t.endTurn(A);
    expect(attacks(t, C, "Longsword", B).mode).toBe("normal");
    t.endTurn(C);
    expect(attacks(t, B, "Longsword", A).mode).toBe("disadvantage");
  });

  // spells.md:865
  test("Blur: the attacks against the caster, not its own", () => {
    const t = battleOf(
      false,
      person(A, 40, 40, fighter(casts(["blur"], 2))),
      person(B, 30, 40, longsword),
    );
    t.cast("blur");
    t.endTurn(A);
    expect(attacks(t, B, "Longsword", A).mode).toBe("disadvantage");
    t.endTurn(B);
    expect(attacks(t, A, "Longsword", B).mode).toBe("normal");
  });

  // spells.md:3121
  test("Heat Metal: the attacks of the creature that keeps the object", () => {
    const t = battleOf(
      false,
      person(A, 40, 40, casts(["heat_metal"], 2)),
      person(C, 30, 40, longsword),
      person(B, 20, 40, longsword),
    );
    t.cast("heat_metal");
    t.answer(
      spellManufacturedMetalObjectTargetFill({
        hole: t.hole("objectTargetChoice"),
        spellId: "heat_metal",
        casterId: A,
      }),
    );
    t.answer(
      spellObjectContactTargetsFill({
        hole: t.hole("objectContactTargets"),
        targetIds: [B],
        holdingOrWearing: new Map([[B, "wearing"]]),
      }),
    );
    t.damage([1, 1]);
    saves(t, B, false);
    t.answer(
      objectDropResolutionFill(t.hole("objectDropResolution"), [
        {
          targetId: B,
          capability: { kind: "cannotDrop" },
          result: { kind: "notDropped" },
        },
      ]),
    );
    t.endTurn(A);
    expect(attacks(t, C, "Longsword", B).mode).toBe("normal");
    t.endTurn(C);
    expect(attacks(t, B, "Longsword", A).mode).toBe("disadvantage");
  });

  // spells.md:4497 and 4499
  test.each([true, false])(
    "Ray of Enfeeblement: the creature's own attacks (withstood: %s)",
    (withstands) => {
      const t = battleOf(
        false,
        person(A, 40, 40, casts(["ray_of_enfeeblement"], 2)),
        person(C, 30, 40, longsword),
        person(B, 20, 40, longsword),
      );
      castAt(t, A, "ray_of_enfeeblement", B, { withstands });
      t.endTurn(A);
      expect(attacks(t, C, "Longsword", B).mode).toBe("normal");
      t.endTurn(C);
      expect(attacks(t, B, "Longsword", A).mode).toBe("disadvantage");
      // After one attack nothing is left of a withstood Ray (ruling A85).
      expect(concentrates(t, A)).toBe(!withstands);
    },
  );
});

describe("extra damage belongs to the attack's own", () => {
  // Read as a damage of its own, the d4 or d6 would not double on a Critical Hit
  // and would ask for a second Concentration save, each of DC 10.
  // playing-the-game.md, "Critical Hits"; rules-glossary.md, "Concentration".
  const concentratingTarget = (caster: Traits) => {
    const t = battleOf(
      false,
      person(B, 50, 60, casts(["bane"])),
      person(A, 40, 40, caster),
      person(C, 30, 40),
    );
    castAt(t, B, "bane", C);
    t.endTurn(B);
    return t;
  };

  // spells.md:1871. 16 + 3 + 8 = 27, so DC 13.
  test("Divine Favor", () => {
    const t = concentratingTarget(fighter(casts(["divine_favor"])));
    t.cast("divine_favor");
    expect(attacks(t, A, "Longsword", B, "crits")).toEqual({
      mode: "normal",
      damage: ["2d8+2d4"],
      concentration: [13],
    });
    expect(t.hp(B)).toBe(33);
  });

  // spells.md:3173 and 3240. 16 + 3 + 12 = 31, so DC 15.
  test.each(["hex", "hunters_mark"])("%s", (mark) => {
    const t = concentratingTarget(fighter(casts([mark])));
    castAt(t, A, mark, B);
    expect(attacks(t, A, "Longsword", B, "crits")).toEqual({
      mode: "normal",
      damage: ["2d8+2d6"],
      concentration: [15],
    });
    expect(t.hp(B)).toBe(29);
  });

  // "Whenever you hit it with an attack roll", so with a spell's too, and only
  // the marked creature.
  test.each([
    ["hex", "2d10-fire+2d6-necrotic"],
    ["hunters_mark", "2d10-fire+2d6-force"],
  ])("%s on a spell attack", (mark, dice) => {
    const t = concentratingTarget(casts([mark], 1, ["fire_bolt"]));
    castAt(t, A, mark, B);
    t.cast("fire_bolt");
    t.answer(names(t.hole("targetChoice"), A, B));
    t.roll(30, 20);
    expect(t.hole("rolledDice").label).toBe(`Spell damage (${dice})`);
  });
});

describe("what goes on when the first save or attack comes to nothing", () => {
  // spells.md:2119
  test.each([true, false])("Ensnaring Strike (withstood: %s)", (withstood) => {
    const t = battleOf(
      false,
      person(A, 40, 40, fighter(casts(["ensnaring_strike"]))),
      person(B, 30, 60),
    );
    t.attack(A, "Longsword", B, 25);
    t.answer(simultaneousEffectOrderFill(t.hole("simultaneousEffectOrder")));
    t.answer(triggeredUseDecisionFill(t.hole("triggeredUseDecision"), "use"));
    saves(t, B, withstood);
    t.damage([1]);
    expect(concentrates(t, A)).toBe(!withstood);
    t.endTurn(A);
    // The vines' 1d6 at the start of the creature's turn.
    expect(t.asks()).toBe(withstood ? "nothing" : "rolledDice");
  });

  // spells.md:2900, 3006 and 5962, and spells.md:3974
  test.each([
    ["grease", 1, "persistentAreaSaveConditionSave"],
    ["gust_of_wind", 2, "directionalPersistentAreaSave"],
    ["moonbeam", 2, "movableZoneSave"],
  ] as const)("%s stays where everybody saved", (spellId, slot, save) => {
    const t = battleOf(
      false,
      person(A, 40, 40, casts([spellId], slot)),
      person(B, 30, 40),
    );
    castOver(t, A, spellId, B, true);
    t.endTurn(A);
    expect(offers(t, save)).toBe(true);
  });

  test("Wind Wall stays where everybody saved", () => {
    const t = battleOf(
      false,
      person(A, 40, 40, casts(["wind_wall"], 3)),
      person(B, 30, 40),
    );
    castOver(t, A, "wind_wall", B, true);
    expect(concentrates(t, A)).toBe(true);
    expect(t.state().combatants.get(A)?.concentration).not.toBeNull();
  });

  // spells.md:895
  test("Call Lightning strikes again after a save", () => {
    const t = battleOf(
      false,
      person(A, 40, 40, casts(["call_lightning"], 3)),
      person(B, 30, 40),
    );
    castOver(t, A, "call_lightning", B, true, [[1, 1, 1]]);
    t.endTurn(A);
    t.endTurn(B);
    expect(offers(t, "grantedAreaSaveDamageAction")).toBe(true);
  });

  // spells.md:4042
  test.each([true, false])("Phantasmal Force (withstood: %s)", (withstands) => {
    const t = battleOf(
      false,
      person(A, 40, 40, casts(["phantasmal_force"], 2)),
      person(B, 30, 40),
    );
    castAt(t, A, "phantasmal_force", B, { withstands });
    expect(concentrates(t, A)).toBe(!withstands);
    expect(offers(t, "dealPhantasmDamage")).toBe(!withstands);
  });

  // spells.md:5173 and 5175
  test("Spiritual Weapon attacks again after a miss", () => {
    const t = battleOf(
      false,
      person(A, 40, 40, casts(["spiritual_weapon"], 2)),
      person(B, 30, 40),
    );
    t.cast("spiritual_weapon");
    t.answer(
      spatialMeleeSpellAttackProxyPositionFill({
        hole: t.hole("spatialMeleeSpellAttackProxyPosition"),
      }),
    );
    t.answer(
      spatialMeleeSpellAttackProxyTargetFill(
        t.hole("targetChoice"),
        "spiritual_weapon",
        A,
        B,
      ),
    );
    rolls(t, "misses");
    expect(concentrates(t, A)).toBe(true);
    t.endTurn(A);
    t.endTurn(B);
    expect(
      t.acts().filter(({ subject }) => subject.tag === "bonusActionSpell"),
    ).toHaveLength(2);
  });
});

describe("what native code adds to a poor record", () => {
  // spells.md:4899
  test("Shatter: a Construct has Disadvantage on the save", () => {
    const armor = assertStatBlockForTest(
      statBlockCatalog,
      statBlockId("stat_block_animated_armor"),
    );
    const t = huntTable(
      startBattleSessionRight({
        battleId: battleId("hunt"),
        combatants: [
          person(A, 40, 40, casts(["shatter"], 2)),
          statBlockCreatureInit({
            combatantId: B,
            initiative: 30,
            statBlock: armor,
          }),
        ],
      }),
      false,
    );
    t.cast("shatter");
    expect(t.hole("savingThrowOutcome")).toMatchObject({
      targetRollModes: [{ targetId: B, rollMode: "disadvantage" }],
    });
  });

  // spells.md:2134
  test("Entangle spares its caster and can be escaped", () => {
    const t = battleOf(
      false,
      person(A, 40, 40, casts(["entangle"])),
      person(B, 30, 40),
    );
    t.cast("entangle");
    const hole = t.hole("savingThrowOutcome");
    const { replaySubject: subject } = t.holes();
    const over = (id: typeof A) =>
      t.refusal({
        kind: "ordinarySubject",
        subject,
        fills: [areaSave(hole, A, id, false)],
      });
    expect(over(A)).toContain("must exclude the caster");
    expect(over(B)).toBeNull();
    t.answer(areaSave(hole, A, B, false));
    t.endTurn(A);
    expect(offers(t, "escapeSpellRestraint")).toBe(true);
  });
});

describe("sight of the target", () => {
  // The control for every sight scene of the violations file: with nobody
  // Invisible or Blinded each casting goes through in the same set-up.
  test.each([...NOT_ASKED, ...ASKED])(
    "%s takes a creature in plain sight",
    (spellId) => {
      const t = sightBattle(spellId, "plain");
      t.cast(spellId);
      const hole = targetHole(t);
      expect(hole.choices).toContain(B);
      t.answer(names(hole, A, B));
      expect(t.asks()).not.toBe("");
    },
  );

  // Levitate and Magic Missile have no word for it; their readers know.
  test.each(ASKED)(
    "%s tells the table that its target must be seen",
    (spellId) => {
      const t = sightBattle(spellId, "plain");
      t.cast(spellId);
      expect(asksAboutSight(targetHole(t))).toBe(true);
    },
  );

  // spells.md:893. The control for the two red ones, Misty Step and Heat Metal.
  test("Call Lightning needs a caster that sees the point", () => {
    expect(pickRefusal("call_lightning", "plain")).toBeNull();
    expect(pickRefusal("call_lightning", "caster Blinded")).toContain(
      "The caster must see the point",
    );
  });

  // Why the record alone is not the place to repair: these readers take the
  // word, and say nothing of it to the table.
  test.each([
    "animal_friendship",
    "charm_person",
    "dissonant_whispers",
    "sacred_flame",
    "blindness_deafness",
    "hold_person",
    "mind_spike",
  ])("%s stays silent even if its record says caster_can_see", (spellId) => {
    const t = sightBattle(
      spellId,
      "plain",
      casting(withSightWord(spellRecord(spellId))),
    );
    t.cast(spellId);
    expect(asksAboutSight(targetHole(t))).toBe(false);
  });
});
