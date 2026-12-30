// Knocking a creature out with a melee spell attack, played by the native Battle
// Runtime through ordinary session transactions. Questions, Hit Points and
// conditions were written from the SRD before the fix. The record is
// docs/design/battle-execution/experiments/counterexamples/
// native-healing-movement/README.md, violation 2.
//
// RAW, .references/srd-5.2.1/playing-the-game.md:1205, "Knocking Out a
// Creature": "When you would reduce a creature to 0 Hit Points with a melee
// attack, you can instead reduce the creature to 1 Hit Point and give it the
// Unconscious condition." :1088: "A few spells also involve melee attacks."
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  battlePendingTransactionEnvelopeForSession,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
} from "./battle-runtime-transaction.ts";
import { submitToBattle } from "./battle-play.test-support.ts";
import { classLevel } from "@dnd/shared/types";
import {
  characterBattleFeatureInitForTest,
  supportedBattleUnitRef,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import {
  battleActSpellPresentation,
  type BattleRuntimeSession,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import {
  aim,
  aimAt,
  aimWilling,
  answer,
  battle,
  caster,
  cleric,
  concentrates,
  dice,
  drop,
  foe,
  hero,
  orc,
  reacts,
  roll,
  save,
  second,
  wizard,
  type Answer,
  type Table,
} from "./native-healing.test-support.ts";
import { monster } from "./stat-block-attack-rider.test-support.ts";
import {
  spatialMeleeSpellAttackProxyPositionFill,
  spatialMeleeSpellAttackProxyTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";

type Seed = Parameters<typeof hero>[0];

const CANTRIPS = ["shocking_grasp", "chill_touch", "fire_bolt"] as const;

const toucher = (seed: Partial<Seed> = {}) =>
  hero({
    id: wizard,
    initiative: 20,
    className: "wizard",
    cantrips: CANTRIPS,
    spells: [],
    ...seed,
  });

/** A creature with 4 Hit Points, on the turn after the Wizard's. */
const victim = (seed: Partial<Seed> = {}) =>
  hero({ id: orc, initiative: 10, hp: 4, maxHp: 20, ...seed });

const hits = (...damage: readonly (readonly number[])[]) => [
  aim(orc),
  roll(15),
  dice(...damage),
];

const KNOCKED_OUT = ["incapacitated", "prone", "unconscious"];
const ASKED = ["targetChoice", "attack roll", "rolledDice"];

/** Asks the drop's choices and gives one of them. */
const chooses = (
  kind: "ordinaryDamage" | "knockOut" | "zeroHitPointReplacement",
  offered: string[],
): Answer =>
  answer("attackDamageDisposition", (hole, state) => {
    offered.push(...hole.choices.map((choice) => choice.kind));
    const picked = drop(kind);
    if (picked.kind === "reaction") throw new Error("Expected a question.");
    return picked.fill(hole, state);
  });

/** Where a spell's floating weapon appears or moves. */
const force = (): Answer =>
  answer("spatialMeleeSpellAttackProxyPosition", (hole) =>
    spatialMeleeSpellAttackProxyPositionFill({ hole }),
  );
const strikes = (by: CombatantId): Answer =>
  answer("targetChoice", (hole) =>
    spatialMeleeSpellAttackProxyTargetFill(hole, "", by, orc),
  );

test("the catalog's melee spell attacks are these five", () => {
  const melee = unitLibrary
    .listUnits()
    .filter((unit) => JSON.stringify(unit).includes('"melee_spell_attack"'))
    .map((unit) => String(unit.id));
  // Three more SRD spells make one, and no battle can cast them: Arcane Sword
  // (spells.md:581) isn't published in the catalog, Arcane Hand's Clenched Fist
  // (:549) is no attack in its Unit, and Conjure Fey (:1255) has no Unit.
  expect([...melee].sort()).toEqual([
    "chill_touch",
    "flame_blade",
    "shocking_grasp",
    "spiritual_weapon",
    "vampiric_touch",
  ]);
});

describe("Shocking Grasp drops a Goblin", () => {
  /** A Goblin Warrior has 10 Hit Points, and dies at 0 (:1215). */
  const play = (choice: "knockOut" | "ordinaryDamage") => {
    const offered: string[] = [];
    const at = battle([
      toucher({ level: 5 }),
      monster("goblin_warrior", foe, 10),
    ]);
    at.cast(
      "shocking_grasp",
      aim(foe),
      roll(15),
      dice([8, 6]),
      chooses(choice, offered),
    );
    expect(at.asked()).toEqual([...ASKED, "drop foe"]);
    expect(offered).toEqual(["ordinaryDamage", "knockOut"]);
    return at;
  };
  test("spared, it has 1 Hit Point and is Unconscious", () => {
    const at = play("knockOut");
    expect(at.hp(foe)).toBe(1);
    expect(at.life(foe)).toBe("alive");
    expect(at.conditions(foe)).toEqual(KNOCKED_OUT);
  });
  test("control: declined, it dies", () => {
    const at = play("ordinaryDamage");
    expect(at.hp(foe)).toBe(0);
    expect(at.life(foe)).toBe("dead");
  });
});

describe("when the question comes", () => {
  test("a ranged spell attack never asks", () => {
    const at = battle([toucher(), victim()]);
    at.cast("fire_bolt", ...hits([7]));
    // Fire Bolt can also aim at an object.
    expect(at.asked()).toEqual([
      "targetChoice + objectTargetChoice",
      ...ASKED.slice(1),
    ]);
    expect(at.hp(orc)).toBe(0);
  });
  test("a melee spell attack that leaves 1 Hit Point doesn't ask", () => {
    const at = battle([toucher(), victim()]);
    at.cast("shocking_grasp", ...hits([3]));
    expect(at.asked()).toEqual(ASKED);
    expect(at.hp(orc)).toBe(1);
    expect(at.conditions(orc)).toEqual([]);
  });
  // :1255: "those points are lost first".
  test("Temporary Hit Points count before the drop", () => {
    const at = battle([
      toucher(),
      victim({ seed: { tempHp: 3 } }),
      caster(second, 5, "wizard", []),
    ]);
    at.cast("shocking_grasp", ...hits([6]));
    expect(at.asked()).toEqual(ASKED);
    expect([at.hp(orc), at.temporary(orc)]).toEqual([1, 0]);
    const drops = battle([toucher(), victim({ seed: { tempHp: 3 } })]);
    drops.cast("shocking_grasp", ...hits([7]), drop("knockOut"));
    expect([drops.hp(orc), drops.temporary(orc)]).toEqual([1, 0]);
    expect(drops.conditions(orc)).toEqual(KNOCKED_OUT);
  });
  // :1241: a creature at 0 Hit Points isn't reduced to 0 by another touch.
  test("a touch on a dying creature doesn't ask", () => {
    const at = battle([
      toucher(),
      hero({ id: foe, initiative: 15 }),
      victim({ initiative: 5 }),
    ]);
    at.cast("shocking_grasp", ...hits([4]), drop("ordinaryDamage"));
    expect(at.hp(orc)).toBe(0);
    at.asked();
    at.endTurn();
    expect(at.asked()).toEqual([]);
  });
});

// playing-the-game.md:1221: the damage left over kills "When damage reduces a
// character to 0 Hit Points". The choice replaces that reduction, as it does
// for a weapon.
describe("damage that would kill outright", () => {
  const play = (choice: "knockOut" | "ordinaryDamage") => {
    const at = battle([toucher(), victim({ hp: 2, maxHp: 6 })]);
    at.cast("chill_touch", ...hits([8]), drop(choice));
    return at;
  };
  test("spared, the creature has 1 Hit Point", () => {
    const at = play("knockOut");
    expect([at.hp(orc), at.life(orc)]).toEqual([1, "alive"]);
    expect(at.conditions(orc)).toEqual(KNOCKED_OUT);
  });
  test("control: declined, 6 left over against 6 kills", () => {
    expect(play("ordinaryDamage").life(orc)).toBe("dead");
  });
});

describe("beside what else answers a drop to 0", () => {
  // character-origins.md:323: "you can drop to 1 Hit Point instead".
  test("Relentless Endurance is one of three choices, and its Orc stands", () => {
    const offered: string[] = [];
    const at = battle([toucher(), victim({ relentless: true })]);
    at.cast(
      "shocking_grasp",
      ...hits([7]),
      chooses("zeroHitPointReplacement", offered),
    );
    expect(offered).toEqual([
      "ordinaryDamage",
      "zeroHitPointReplacement",
      "knockOut",
    ]);
    expect([at.hp(orc), at.conditions(orc)]).toEqual([1, []]);
  });
  test("a spared Orc keeps Relentless Endurance", () => {
    const pools = (at: Table) => {
      const { origin } = at.creature(orc);
      if (origin.kind !== "character") throw new Error("Expected a character.");
      return origin.resources;
    };
    const at = battle([toucher(), victim({ relentless: true })]);
    const before = pools(at);
    at.cast("shocking_grasp", ...hits([7]), drop("knockOut"));
    expect(at.conditions(orc)).toEqual(KNOCKED_OUT);
    expect(pools(at)).toEqual(before);
  });

  // spells.md, "Death Ward": "The first time the target would drop to 0 Hit
  // Points before the spell ends, the target instead drops to 1 Hit Point, and
  // the spell ends." A spared creature wouldn't drop to 0.
  const warded = (choice: "knockOut" | "ordinaryDamage") => {
    const at = battle([
      hero({
        id: cleric,
        initiative: 30,
        className: "cleric",
        level: 7,
        spells: ["death_ward"],
        slots: [[4, 1]],
      }),
      toucher(),
      victim(),
    ]);
    at.cast("death_ward", aim(orc));
    at.endTurn();
    at.asked();
    at.cast("shocking_grasp", ...hits([7]), drop(choice));
    return {
      hp: at.hp(orc),
      conditions: at.conditions(orc),
      warded: at
        .creature(orc)
        .activeEffects.some(
          ({ kind }) => kind === "spellDamageZeroHitPointProtection",
        ),
    };
  };
  test("a spared creature keeps its Death Ward", () => {
    expect(warded("knockOut")).toEqual({
      hp: 1,
      conditions: KNOCKED_OUT,
      warded: true,
    });
  });
  test("control: declined, Death Ward leaves it standing and ends", () => {
    expect(warded("ordinaryDamage")).toEqual({
      hp: 1,
      conditions: [],
      warded: false,
    });
  });
});

// spells.md, "Hellish Rebuke": a Reaction "in response to taking damage".
// rules-glossary.md:927: an Incapacitated creature takes none.
describe("Hellish Rebuke answers the touch", () => {
  const warlock = (hp: number) =>
    hero({
      id: orc,
      initiative: 10,
      className: "warlock",
      hp,
      maxHp: 20,
      spells: ["hellish_rebuke"],
      relentless: true,
    });
  test("a spared Warlock is Unconscious and isn't asked", () => {
    const at = battle([toucher(), warlock(4)]);
    at.cast("shocking_grasp", ...hits([7]), drop("knockOut"));
    expect(at.asked()).toEqual([...ASKED, "drop orc"]);
  });
  test("control: a Warlock that Relentless Endurance keeps up answers", () => {
    const at = battle([toucher(), warlock(4)]);
    at.cast(
      "shocking_grasp",
      ...hits([7]),
      drop("zeroHitPointReplacement"),
      reacts(orc),
      save(wizard, false),
      dice([5, 5]),
    );
    expect([at.hp(orc), at.hp(wizard)]).toEqual([1, 10]);
  });
  // Hellish Rebuke makes no attack, so it can't spare the Wizard.
  test("a Rebuke that drops the Wizard asks nothing about it", () => {
    const at = battle([toucher({ hp: 5 }), warlock(20)]);
    at.cast(
      "shocking_grasp",
      ...hits([7]),
      reacts(orc),
      save(wizard, false),
      dice([5, 5]),
    );
    expect(at.asked().join()).not.toContain("drop");
    expect(at.hp(wizard)).toBe(0);
  });
});

// rules-glossary.md:459: Concentration "ends if you have the Incapacitated
// condition". The battle still asks for the moot save first (#507, item 7).
describe("a spared creature was concentrating on Hold Person", () => {
  const play = (choice: "knockOut" | "zeroHitPointReplacement") => {
    const at = battle([
      hero({
        id: orc,
        initiative: 30,
        className: "wizard",
        level: 3,
        hp: 4,
        maxHp: 30,
        spells: ["hold_person"],
        slots: [[2, 1]],
        relentless: true,
      }),
      toucher(),
      hero({ id: second, initiative: 5 }),
    ]);
    at.cast("hold_person", aimAt(second), save(second, false));
    expect(at.conditions(second)).toContain("paralyzed");
    at.endTurn();
    at.cast("shocking_grasp", ...hits([7]), concentrates(true), drop(choice));
    return at;
  };
  test("its spell ends, and the held creature is free", () => {
    const at = play("knockOut");
    expect(at.creature(orc).concentration).toBeNull();
    expect(at.conditions(second)).toEqual([]);
  });
  test("control: kept up by Relentless Endurance, it still holds", () => {
    const at = play("zeroHitPointReplacement");
    expect(at.creature(orc).concentration).not.toBeNull();
    expect(at.conditions(second)).toContain("paralyzed");
  });
});

// spells.md:964 and rules-glossary.md:1006: Unconscious "until it regains any
// Hit Points", which Chill Touch forbids for now.
test("a creature spared by Chill Touch wakes only once it can be healed", () => {
  const at = battle([
    toucher(),
    hero({
      id: cleric,
      initiative: 15,
      className: "cleric",
      spells: ["healing_word"],
      slots: [[1, 2]],
    }),
    victim(),
  ]);
  at.cast("chill_touch", ...hits([7]), drop("knockOut"));
  at.endTurn();
  at.cast("healing_word", aimWilling(orc), dice([2, 3]));
  expect([at.hp(orc), at.conditions(orc)]).toEqual([1, KNOCKED_OUT]);
  at.until(cleric);
  at.cast("healing_word", aimWilling(orc), dice([2, 3]));
  expect([at.hp(orc), at.conditions(orc)]).toEqual([9, ["prone"]]);
});

describe("every way a melee spell attack is made", () => {
  test("a Critical Hit's two dice", () => {
    const at = battle([toucher(), victim({ hp: 12 })]);
    at.cast(
      "shocking_grasp",
      aim(orc),
      roll(20),
      dice([7, 6]),
      drop("knockOut"),
    );
    expect([at.hp(orc), at.conditions(orc)]).toEqual([1, KNOCKED_OUT]);
  });

  test("a readied touch, released as a Reaction", () => {
    const at = battle([
      toucher(),
      hero({ id: foe, initiative: 15, weapon: "weapon_mace" }),
      victim({ hp: 10 }),
    ]);
    at.readies("shocking_grasp");
    at.endTurn();
    at.asked();
    at.attack(
      "Mace",
      aim(orc),
      roll(15),
      dice([3]),
      reacts(wizard),
      aim(orc),
      roll(15),
      dice([7]),
      drop("knockOut"),
    );
    expect(at.asked().at(-1)).toBe("drop orc");
    expect([at.hp(orc), at.conditions(orc)]).toEqual([1, KNOCKED_OUT]);
    expect(at.actorId()).toBe(foe);
  });

  // spells.md:5173: "one melee spell attack against one creature", at the cast
  // and with a Bonus Action on later turns.
  describe("Spiritual Weapon", () => {
    const priest = () => caster(wizard, 20, "cleric", ["spiritual_weapon"]);
    test("at the cast", () => {
      const at = battle([priest(), victim()]);
      at.cast(
        "spiritual_weapon",
        force(),
        strikes(wizard),
        roll(15),
        dice([5]),
        drop("knockOut"),
      );
      expect([at.hp(orc), at.conditions(orc)]).toEqual([1, KNOCKED_OUT]);
    });
    test("on a later turn", () => {
      const at = battle([priest(), victim()]);
      at.cast("spiritual_weapon", force(), strikes(wizard), roll(2, 3));
      at.until(wizard);
      at.play(laterAttack(at, "spiritual_weapon"), [
        force(),
        strikes(wizard),
        roll(15),
        dice([5]),
        drop("knockOut"),
      ]);
      expect([at.hp(orc), at.conditions(orc)]).toEqual([1, KNOCKED_OUT]);
    });
  });

  // spells.md:2498: "As a Magic action, you can make a melee spell attack".
  test("Flame Blade's later attack", () => {
    const at = battle([caster(wizard, 20, "druid", ["flame_blade"]), victim()]);
    at.cast("flame_blade");
    at.play(laterAttack(at, "flame_blade"), [
      ...hits([2, 2, 2]),
      drop("knockOut"),
    ]);
    expect([at.hp(orc), at.conditions(orc)]).toEqual([1, KNOCKED_OUT]);
  });

  // spells.md:5753: "you regain Hit Points equal to half the amount of Necrotic
  // damage dealt", which the choice doesn't change.
  describe("Vampiric Touch", () => {
    const warlock = () =>
      hero({
        id: wizard,
        initiative: 20,
        className: "wizard",
        level: 5,
        hp: 10,
        maxHp: 30,
        spells: ["vampiric_touch"],
        slots: [[3, 2]],
      });
    test("at the cast", () => {
      const at = battle([warlock(), victim()]);
      at.cast("vampiric_touch", ...hits([4, 4, 4]), drop("knockOut"));
      expect([at.hp(orc), at.conditions(orc)]).toEqual([1, KNOCKED_OUT]);
      expect(at.hp(wizard)).toBe(16);
    });
    test("on a later turn", () => {
      const at = battle([warlock(), victim()]);
      at.cast("vampiric_touch", aim(orc), roll(2, 3));
      at.until(wizard);
      at.play(laterAttack(at, "vampiric_touch"), [
        ...hits([4, 4, 4]),
        drop("knockOut"),
      ]);
      expect([at.hp(orc), at.conditions(orc)]).toEqual([1, KNOCKED_OUT]);
      expect(at.hp(wizard)).toBe(16);
    });
  });

  // classes.md, "Potent Cantrip": a missed cantrip deals half its damage. The
  // weapon counterpart, Graze, offers the choice for a miss's damage too.
  test("Potent Cantrip's half damage on a miss", () => {
    const potent = unitLibrary.requireUnit("wizard_potent_cantrip");
    const at = battle([
      toucher({
        level: 3,
        seed: {
          characterUnitRefs: [supportedBattleUnitRef(potent)],
          unitFeatures: [
            characterBattleFeatureInitForTest(potent, [
              { className: "wizard", level: classLevel(3) },
            ]),
          ],
        },
      }),
      victim({ hp: 3 }),
    ]);
    at.cast(
      "shocking_grasp",
      aim(orc),
      roll(2, 3),
      dice([7]),
      drop("knockOut"),
    );
    expect([at.hp(orc), at.conditions(orc)]).toEqual([1, KNOCKED_OUT]);
  });
});

describe("a battle saved at the question", () => {
  /** Saves and restores the pending cast before the choice is given. */
  const play = (choice: "knockOut" | "ordinaryDamage") => {
    const at = battle([toucher(), victim()]);
    const act = at
      .acts()
      .find(
        (candidate) =>
          battleActSpellPresentation(candidate)?.invocation.spellId ===
            "shocking_grasp" &&
          "mode" in candidate.subject &&
          typeof candidate.subject.mode === "object" &&
          candidate.subject.mode.tag === "cast",
      );
    if (act === undefined) throw new Error("Expected Shocking Grasp.");
    let result = submitToBattle(at.session(), null, {
      kind: "ordinarySubject",
      subject: act.subject,
      fills: [],
    });
    for (const given of [...hits([7]), drop(choice)]) {
      if (result.tag !== "needsHoles") throw new Error("Expected a question.");
      const retained = retainBattleRuntimeContinuation(
        result.resolution.session,
        result.transaction,
      );
      if (Result.isFailure(retained)) throw new Error(retained.failure);
      const restored = restoreBattleRuntimeContinuation(
        structuredClone(retained.success),
      );
      if (Result.isFailure(restored)) throw new Error(restored.failure);
      const { session, transaction } = restored.success;
      if (transaction === null) throw new Error("Expected the pending cast.");
      expect(
        battlePendingTransactionEnvelopeForSession(transaction, session),
      ).toEqual({ tag: "valid", envelope: result.resolution.envelope });
      const { frontier } = result.resolution.envelope;
      if (frontier.kind !== "holes" || given.kind === "reaction")
        throw new Error("Expected an ordinary question.");
      const hole = frontier.holes.find(({ kind }) => kind === given.kind);
      if (hole === undefined) throw new Error(`Expected ${given.kind}.`);
      result = submitToBattle(session, transaction, {
        kind: "ordinarySubject",
        subject: frontier.replaySubject,
        fills: [given.fill(hole, session.state)],
      });
    }
    if (result.tag !== "settled") throw new Error("Expected a settled cast.");
    return orcOf(result.session);
  };
  test("takes the choice once restored", () => {
    expect(play("knockOut")).toEqual({ hp: 1, knockedOut: true });
  });
  test("control: declined after the restore", () => {
    expect(play("ordinaryDamage")).toEqual({ hp: 0, knockedOut: false });
  });
});

const orcOf = ({ state }: BattleRuntimeSession) => {
  const creature = state.combatants.get(orc);
  if (creature === undefined) throw new Error("Expected the Orc.");
  return {
    hp: Number(creature.hp),
    knockedOut: creature.positiveHpUnconscious !== null,
  };
};

/** The attack that a lasting spell gives its caster. */
function laterAttack(at: Table, spellId: string): BattleSubject {
  const found = at.acts().find((act) => {
    const invocation = battleActSpellPresentation(act)?.invocation;
    return (
      invocation?.spellId === spellId &&
      (invocation.tag === "spellEffect" ||
        (act.subject.tag === "actionSpell" &&
          act.subject.mode.tag === "repeatSiphon"))
    );
  });
  if (found === undefined) throw new Error(`No later ${spellId} attack.`);
  return found.subject;
}
