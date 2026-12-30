// Fights in which several rules about a fallen creature act together. Each rule
// was repaired and tested alone; the expectations here were written from the SRD
// before the repairs were first run together.
//
// .references/srd-5.2.1/playing-the-game.md:
// - :1205 "When you would reduce a creature to 0 Hit Points with a melee attack,
//   you can instead reduce the creature to 1 Hit Point and give it the
//   Unconscious condition. [...] The condition ends early if [...] someone takes
//   an action to administer first aid to it, making a successful DC 10 Wisdom
//   (Medicine) check."
// - :1213 "When a creature drops to 0 Hit Points, it either dies outright or falls
//   unconscious." :1219 "the character dies if the remainder equals or exceeds
//   their Hit Point maximum."
// - :1245 "You can take the Help action to try to stabilize a creature with 0 Hit
//   Points."
// rules-glossary.md:1507 (Unconscious): "You have the Incapacitated and Prone
// conditions, and you drop whatever you're holding. When this condition ends, you
// remain Prone." The drop goes with the condition, so a creature that dies
// outright keeps what it holds.
// spells.md, "Warding Bond": "it has Resistance to all damage. Also, each time it
// takes damage, you take the same amount of damage." "Haste": "When the spell
// ends, the target is Incapacitated and has a Speed of 0 until the end of its next
// turn."
import { unitId } from "@dnd/shared/game-facts";
import { classLevel } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import {
  abilityCheckFill,
  admittedWeaponMasteryUnitRef,
  attackDamageDispositionFill,
  testLibraryWeaponAttack,
} from "./battle-runtime.test-support.ts";
import {
  breathWeaponUnit,
  breathWeaponUnitRef,
} from "./dragonborn-breath-weapon.test-support.ts";
import {
  A,
  B,
  C,
  battleOf,
  longsword,
  person,
  PLAYS,
  spells,
  type HuntTable,
} from "./hunt-reactions-table.test-support.ts";
import type { BattleState, CombatantId } from "./index.ts";
import {
  aim,
  answer,
  battle,
  bonds,
  caster,
  cleric,
  conditionsOf,
  dice,
  drop,
  foe,
  hero,
  orc,
  roll,
  second,
  wizard,
  type Answer,
  type Table,
} from "./native-healing.test-support.ts";
import { characterCreature } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  knownWillingSpellTargetFill,
  linkedDefenseResistanceDamageShareSpellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";

const LONGSWORD = "weapon_longsword";
const DOWN = ["incapacitated", "prone", "unconscious"];

/** What lies on the ground of what the creature held. */
const dropped = (state: BattleState, id: CombatantId) =>
  [...(state.objectCustody.get(id)?.values() ?? [])].filter(
    ({ kind }) => kind === "onGround",
  ).length;

/** The orc's sword is the only thing it holds. */
const fighter = (hp: number, maxHp = 20) =>
  hero({ id: orc, initiative: 10, hp, maxHp, weapon: LONGSWORD });
const toucher = hero({
  id: wizard,
  initiative: 20,
  className: "wizard",
  level: 5,
  cantrips: ["shocking_grasp"],
  spells: [],
});
const helper = hero({ id: second, initiative: 15 });

/** First aid by the creature whose turn it is, with a check of 10. */
const firstAid = (at: Table, targetId: CombatantId) => {
  const act = at
    .acts()
    .find(
      ({ subject }) =>
        subject.tag === "action" &&
        subject.action === "tendFallenCreature" &&
        subject.targetId === targetId,
    );
  if (act === undefined) return "not offered";
  at.play(act.subject, [
    answer("abilityCheck", (hole) => {
      if (hole.helperReachRequest === undefined)
        throw new Error("Expected the question of the distance.");
      return {
        ...abilityCheckFill(hole, 10),
        spatialFacts: [hole.helperReachRequest],
      };
    }),
  ]);
  return "given";
};

const touches = (damage: readonly number[], ...rest: readonly Answer[]) =>
  [aim(orc), roll(15), dice(damage), ...rest] as const;

describe("a touch on a Fighter under Warding Bond", () => {
  const warded = (hp: number, clericHp = 30) => {
    const at = battle([
      caster(cleric, 30, "cleric", ["warding_bond"], [], {
        currentHp: clericHp,
      }),
      toucher,
      helper,
      fighter(hp),
    ]);
    at.cast("warding_bond", bonds(orc));
    at.endTurn();
    at.asked();
    return at;
  };

  test("spared at 1 Hit Point, it shares the 4, drops its sword and is woken", () => {
    const at = warded(4);
    at.cast("shocking_grasp", ...touches([5, 3], drop("knockOut")));
    expect(at.asked().filter((asked) => asked.startsWith("drop"))).toEqual([
      "drop orc",
    ]);
    expect([at.hp(orc), at.hp(cleric)]).toEqual([1, 26]);
    expect(at.conditions(orc)).toEqual(DOWN);
    expect(dropped(at.state(), orc)).toBe(1);

    at.endTurn();
    expect(firstAid(at, orc)).toBe("given");
    expect([at.hp(orc), at.conditions(orc)]).toEqual([1, ["prone"]]);
    // Awake again, but the sword still lies there: it has to be picked up.
    expect(dropped(at.state(), orc)).toBe(1);
    at.endTurn();
    expect(at.actorId()).toBe(orc);
    expect(
      at
        .acts()
        .filter(
          ({ subject }) =>
            subject.tag === "runtimeCommand" &&
            subject.command === "pickUpHeldWeapon",
        ),
    ).toHaveLength(1);
  });

  test("control: at 5 Hit Points Resistance leaves it 1, and nothing is asked", () => {
    const at = warded(5);
    at.cast("shocking_grasp", ...touches([5, 3]));
    expect([at.hp(orc), at.hp(cleric)]).toEqual([1, 26]);
    expect(at.conditions(orc)).toEqual([]);
    expect(dropped(at.state(), orc)).toBe(0);
  });

  test("the 4 it shares drops the Cleric, while the Fighter is spared", () => {
    const at = warded(4, 4);
    at.cast("shocking_grasp", ...touches([5, 3], drop("knockOut")));
    expect([at.hp(orc), at.hp(cleric)]).toEqual([1, 0]);
    expect([at.conditions(orc), at.conditions(cleric)]).toEqual([DOWN, DOWN]);
    // Both can be given first aid.
    at.endTurn();
    expect(firstAid(at, cleric)).toBe("given");
    expect([at.hp(cleric), at.conditions(cleric)]).toEqual([0, DOWN]);
  });
});

describe("a touch that kills or only fells", () => {
  const touched = (damage: readonly number[]) => {
    const at = battle([toucher, helper, fighter(4, 6)]);
    at.cast("shocking_grasp", ...touches(damage, drop("ordinaryDamage")));
    return at;
  };

  test("dead outright, it isn't Unconscious, keeps its sword and gets no first aid", () => {
    const at = touched([5, 5]);
    expect(at.life(orc)).toBe("dead");
    expect(at.conditions(orc)).toEqual([]);
    expect(dropped(at.state(), orc)).toBe(0);
    at.endTurn();
    expect(firstAid(at, orc)).toBe("not offered");
  });

  test("control: one Hit Point less is left over, so it is dying beside its sword", () => {
    const at = touched([5, 4]);
    expect(at.life(orc)).toContain("dying");
    expect(at.conditions(orc)).toEqual(DOWN);
    expect(dropped(at.state(), orc)).toBe(1);
    at.endTurn();
    expect(firstAid(at, orc)).toBe("given");
    expect(at.life(orc)).toContain("stable");
  });
});

describe("a Breath Weapon over a Fighter and an Orc that endures", () => {
  const breathed = (endures: boolean) => {
    const at = battle([
      characterCreature({
        combatantId: wizard,
        displayName: "Dragonborn",
        initiative: 20,
        currentHp: 40,
        maxHp: 40,
        classLevels: [{ className: "fighter", level: classLevel(5) }],
        resources: [{ unit: breathWeaponUnit }],
        characterUnitRefs: [breathWeaponUnitRef()],
      }),
      helper,
      hero({
        id: foe,
        initiative: 12,
        hp: 4,
        weapon: LONGSWORD,
        relentless: true,
      }),
      fighter(4),
    ]);
    const breath = at
      .acts()
      .find(({ subject }) => subject.tag === "unitFeature");
    if (breath === undefined) throw new Error("Expected the Breath Weapon.");
    at.play(breath.subject, [
      answer("savingThrowOutcome", (hole) => ({
        kind: "savingThrowOutcome",
        holeId: hole.holeId,
        value: {
          area: { originAnchorId: wizard, affectedTargetIds: [orc, foe] },
          outcomes: [orc, foe].map((targetId) => ({
            targetId,
            succeeded: false,
            withoutRoll: true,
          })),
        },
      })),
      dice([4, 4]),
      drop(endures ? "zeroHitPointReplacement" : "ordinaryDamage"),
    ]);
    at.endTurn();
    return at;
  };

  test("the one that falls drops its sword and is stabilized; the other stands armed", () => {
    const at = breathed(true);
    expect([at.life(orc), at.hp(foe)]).toEqual([
      expect.stringContaining("dying"),
      1,
    ]);
    expect([dropped(at.state(), orc), dropped(at.state(), foe)]).toEqual([
      1, 0,
    ]);
    expect(firstAid(at, foe)).toBe("not offered");
    expect(firstAid(at, orc)).toBe("given");
    expect(at.life(orc)).toContain("stable");
    // Stable, it makes no Death Saving Throw at the start of its turn.
    at.asked();
    at.until(orc);
    expect(at.asked()).toEqual([]);
  });

  test("control: an Orc that doesn't endure drops its sword too", () => {
    const at = breathed(false);
    expect([dropped(at.state(), orc), dropped(at.state(), foe)]).toEqual([
      1, 1,
    ]);
    expect(firstAid(at, foe)).toBe("given");
  });
});

describe("Acid Arrow's damage at the end of the Fighter's turn", () => {
  const burned = (maxHp: number, acid: readonly number[]) => {
    const at = battle([
      caster(wizard, 20, "wizard", ["acid_arrow"]),
      fighter(8, maxHp),
      hero({ id: second, initiative: 5 }),
    ]);
    at.cast("acid_arrow", aim(orc), roll(15), dice([1, 1, 1, 1]));
    at.endTurn();
    at.endTurn(dice(acid));
    expect(at.actorId()).toBe(second);
    return at;
  };

  test("fells it: the sword falls, and the next creature stabilizes it", () => {
    const at = burned(20, [2, 2]);
    expect(at.conditions(orc)).toEqual(DOWN);
    expect(dropped(at.state(), orc)).toBe(1);
    expect(firstAid(at, orc)).toBe("given");
    expect(at.life(orc)).toContain("stable");
  });

  test("control: 1 Hit Point is left, and it holds the sword", () => {
    const at = burned(20, [2, 1]);
    expect(at.hp(orc)).toBe(1);
    expect(dropped(at.state(), orc)).toBe(0);
    expect(firstAid(at, orc)).toBe("not offered");
  });
});

describe.each(PLAYS)(
  "a walk that an Opportunity Attack ends, %s",
  (_, saved) => {
    const strikes = (t: HuntTable, damage: number) => {
      t.take(B, "opportunityAttack");
      t.roll(18);
      t.damage([damage]);
    };
    const chooses = (t: HuntTable, kind: "ordinaryDamage" | "knockOut") =>
      t.answer(
        attackDamageDispositionFill(t.hole("attackDamageDisposition"), {
          kind,
        }),
      );
    /** A walks 10 feet away and holds a longsword too. */
    const walked = (hitPoints: number, damage: number) => {
      const t = battleOf(
        saved,
        person(A, 30, hitPoints, longsword),
        person(B, 20, 20, longsword),
      );
      t.walk(A, 10, B);
      strikes(t, damage);
      return t;
    };
    const stays = (t: HuntTable) => {
      expect(t.asks()).toBe("nothing");
      expect([t.feetSpent(A), t.moves()]).toEqual([0, []]);
    };

    test("killed outright, it stays, and its sword doesn't fall", () => {
      // 5 + 3 against 4 Hit Points leaves 4, its Hit Point maximum.
      const t = walked(4, 5);
      chooses(t, "ordinaryDamage");
      stays(t);
      expect(conditionsOf(t.state(), A)).toEqual([]);
      expect(dropped(t.state(), A)).toBe(0);
    });

    test("spared, it stays Unconscious beside its sword", () => {
      const t = walked(4, 5);
      chooses(t, "knockOut");
      stays(t);
      expect(t.hp(A)).toBe(1);
      expect(conditionsOf(t.state(), A)).toEqual(DOWN);
      expect(dropped(t.state(), A)).toBe(1);
    });

    test("control: left with Hit Points, it walks on", () => {
      const t = walked(20, 5);
      expect(t.asks()).toBe("nothing");
      expect(t.feetSpent(A)).toBe(10);
      expect(dropped(t.state(), A)).toBe(0);
    });

    /** A hastes itself and walks 60 feet, twice its Speed of 30. */
    const hasted = (keeps: boolean) => {
      const t = battleOf(
        saved,
        person(A, 30, 40, { ...spells(["haste"], 3), ...longsword }),
        person(B, 20, 20, longsword),
      );
      t.cast("haste");
      t.answer(
        knownWillingSpellTargetFill(t.hole("targetChoice"), "haste", A, A),
      );
      t.walk(A, 60, B);
      strikes(t, 5);
      t.keepsConcentration(keeps);
      return t;
    };

    test("the lost Haste leaves a Speed of 0, so it stays, armed and awake", () => {
      const t = hasted(false);
      stays(t);
      expect(t.hp(A)).toBe(32);
      expect(conditionsOf(t.state(), A)).toEqual(["incapacitated"]);
      // Incapacitated isn't Unconscious: nothing falls.
      expect(dropped(t.state(), A)).toBe(0);
    });

    test("control: with Concentration kept, it walks the 60 feet", () => {
      const t = hasted(true);
      expect(t.asks()).toBe("nothing");
      expect(t.feetSpent(A)).toBe(60);
    });

    // C warded A. B's Club hits A for 3 + 3: 3 for A and 3 for C, which has no
    // more. Slow (equipment.md:108) "can reduce its Speed by 10 feet", to 20.
    test.each([
      [30, "stays", 0],
      [20, "goes", 20],
    ])(
      "Slow on a walk of %i feet, whose shared damage drops the one that warded it: A %s",
      (feet, _what, spent) => {
        const t = battleOf(
          saved,
          person(C, 50, 40, {
            ...spells(["warding_bond"], 2),
            ...longsword,
            currentHp: 3,
          }),
          person(A, 30, 40, longsword),
          person(B, 20, 20, {
            attack: testLibraryWeaponAttack("weapon_club"),
            weaponMasteries: [{ weaponUnitId: unitId("weapon_club") }],
            characterUnitRefs: [admittedWeaponMasteryUnitRef("mastery_slow")],
          }),
        );
        t.cast("warding_bond");
        t.answer(
          linkedDefenseResistanceDamageShareSpellTargetFill(
            t.hole("targetChoice"),
            "",
            C,
            A,
          ),
        );
        t.endTurn(C);
        t.walk(A, feet, B);
        strikes(t, 3);
        const { holeId } = t.hole("triggeredUseDecision");
        t.answer({ kind: "triggeredUseDecision", holeId, value: "use" });

        expect(t.asks()).toBe("nothing");
        expect([t.hp(A), t.hp(C)]).toEqual([37, 0]);
        expect(t.feetSpent(A)).toBe(spent);
        expect(t.moves()).toHaveLength(spent === 0 ? 0 : 1);
        expect(conditionsOf(t.state(), C)).toEqual(DOWN);
        expect([dropped(t.state(), A), dropped(t.state(), C)]).toEqual([0, 1]);
      },
    );
  },
);
