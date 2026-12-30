// What a creature loses when it dies, played by the native Battle Runtime
// through ordinary session transactions. Questions, conditions and features
// were written from the SRD before the fix.
//
// RAW, .references/srd-5.2.1/playing-the-game.md:1229: "If you reach 0 Hit
// Points and don't die instantly, you have the Unconscious condition". So a
// character that dies instantly, like every monster (:1215), has neither that
// condition nor Incapacitated, and still is no better off than one that has.
// rules-glossary.md:672: "The spirit of a dead creature has left the body".
import { classLevel, movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { mediumAssassin } from "./assassin.test-support.ts";
import {
  battleProcedureExecutionRefForSpellHoleForTest,
  characterBattleFeatureInitForTest,
  evasionFeature,
  requireCharacterUnitProcedureRefForTest,
  statBlockCreatureInit,
  supportedBattleUnitRef,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import { representedMovementSpeedKinds } from "./battle-reducer/movement-speed-facts.ts";
import { halfDamageSaveResult } from "./battle-reducer/save-damage-result.ts";
import {
  combatantPerceptionCommunicationProjection,
  combatantSightOfTarget,
} from "./creature-perception-communication.ts";
import type { CombatantId } from "./index.ts";
import {
  aim,
  aimAt,
  answer,
  battle,
  cleric,
  deathSave,
  dice,
  foe,
  hero,
  orc,
  reacts,
  roll,
  second,
  wizard,
  type Answer,
  type Table,
} from "./native-healing.test-support.ts";
import { monster } from "./stat-block-attack-rider.test-support.ts";
import { spellTargetFill } from "./unit-profile-admission-spell-fill.test-support.ts";

type Seed = Parameters<typeof hero>[0];

const killer = (initiative = 15) =>
  hero({
    id: wizard,
    initiative,
    className: "wizard",
    cantrips: ["fire_bolt", "ray_of_frost"],
    spells: ["ice_knife"],
    slots: [[1, 4]],
  });

const healer = (initiative = 10) =>
  hero({
    id: cleric,
    initiative,
    className: "cleric",
    level: 5,
    spells: ["revivify"],
    slots: [[3, 2]],
  });

/** A character with 2 of 6 Hit Points: 8 damage leaves 6 and kills it (:1221). */
const victim = (seed: Partial<Seed> = {}) =>
  hero({ id: orc, initiative: 20, hp: 2, maxHp: 6, ...seed });

const withFeature = (
  unitId: string,
  className: "barbarian" | "sorcerer",
  level: number,
): Partial<Seed> => ({
  className,
  level,
  seed: { resources: [{ unit: unitLibrary.requireUnit(unitId) }] },
});

const uses = (at: Table, id: CombatantId, unitId: string) =>
  at.play(
    {
      tag: "unitFeature",
      actorId: id,
      procedureRef: requireCharacterUnitProcedureRefForTest(
        at.session(),
        id,
        unitId,
      ),
    },
    [],
  );

const dodges = (at: Table) =>
  at.play({ tag: "action", action: "dodge", actorId: at.actorId() }, []);

const ongoing = (at: Table, id: CombatantId) =>
  at.creature(id).activeOngoingFeatureOccurrences.size;

const boltKills = (at: Table, target = orc) => {
  at.cast("fire_bolt", aim(target), roll(15), dice([8]));
  expect(at.life(target)).toBe("dead");
};

const revives = (targetId: CombatantId): Answer =>
  answer("targetChoice", (hole) => {
    const fill = spellTargetFill(hole, "", cleric, targetId);
    return {
      ...fill,
      spatialFacts: [
        ...(fill.spatialFacts ?? []),
        {
          kind: "spellTargetSpiritDecision",
          casterId: cleric,
          targetId,
          sourceProcedureRef:
            battleProcedureExecutionRefForSpellHoleForTest(hole),
          decision: "returns",
        },
      ],
    };
  });

/** The attack rolls that a play asked for. */
const attackRolls = (at: Table) =>
  at.asked().filter((question) => question.startsWith("attack roll"));

// classes.md:250: Rage "ends early if you ... have the Incapacitated
// condition", and a character that dies outright doesn't have it.
describe("Rage", () => {
  const raging = () => {
    const at = battle([
      victim(withFeature("barbarian_rage", "barbarian", 1)),
      killer(),
      healer(),
    ]);
    uses(at, orc, "barbarian_rage");
    expect(ongoing(at, orc)).toBe(1);
    at.endTurn();
    return at;
  };
  test("ends when the Barbarian dies outright", () => {
    const at = raging();
    boltKills(at);
    expect(at.conditions(orc)).toEqual([]);
    expect(ongoing(at, orc)).toBe(0);
  });
  test("isn't back when Revivify brings the Barbarian back that round", () => {
    const at = raging();
    boltKills(at);
    at.endTurn();
    at.cast("revivify", revives(orc));
    expect([at.hp(orc), at.life(orc)]).toEqual([1, "alive"]);
    expect([ongoing(at, orc), at.conditions(orc)]).toEqual([0, []]);
  });
  test("control: a Barbarian that lives rages on", () => {
    const at = raging();
    at.cast("fire_bolt", aim(orc), roll(15), dice([1]));
    expect([at.hp(orc), ongoing(at, orc)]).toEqual([1, 1]);
  });
});

// character-origins.md:160: the wings last "until you ... have the
// Incapacitated condition". rules-glossary.md:806: "you fall".
describe("Draconic Flight", () => {
  const FLIGHT = "species_dragonborn_draconic_flight";
  const flying = () => {
    const at = battle([
      victim(withFeature(FLIGHT, "sorcerer", 5)),
      killer(),
      healer(),
    ]);
    uses(at, orc, FLIGHT);
    expect(canFly(at)).toBe(true);
    at.endTurn();
    return at;
  };
  const canFly = (at: Table) =>
    representedMovementSpeedKinds(at.state(), at.creature(orc)).includes("fly");
  const lands = (at: Table) =>
    at.command(
      "resolveGrantedFlightEnd",
      answer("grantedFlightEndDisposition", ({ holeId, targetId }) => {
        expect(targetId).toBe(orc);
        return {
          kind: "grantedFlightEndDisposition",
          holeId,
          value: { kind: "notAloft" },
        };
      }),
    );
  test("ends when its creature dies outright, and the table says how it falls", () => {
    const at = flying();
    boltKills(at);
    expect([ongoing(at, orc), canFly(at)]).toEqual([0, false]);
    lands(at);
    at.endTurn();
  });
  test("isn't back when Revivify brings the Dragonborn back next round", () => {
    const at = flying();
    boltKills(at);
    lands(at);
    at.until(wizard);
    at.endTurn();
    at.cast("revivify", revives(orc));
    expect([at.life(orc), ongoing(at, orc)]).toEqual(["alive", 0]);
    expect(canFly(at)).toBe(false);
  });
  test("control: a Dragonborn that lives stays aloft", () => {
    const at = flying();
    at.cast("fire_bolt", aim(orc), roll(15), dice([1]));
    expect([ongoing(at, orc), canFly(at)]).toEqual([1, true]);
  });
});

// playing-the-game.md:638: "attack rolls against you have Disadvantage ... You
// lose this benefit if you have the Incapacitated condition".
describe("Dodge", () => {
  const strikes = (at: Table) => {
    at.cast("fire_bolt", aim(orc), roll(15), dice([1]));
    return attackRolls(at);
  };
  const struck = (...others: Parameters<typeof battle>[0]) => {
    const at = battle([
      victim(),
      killer(),
      hero({
        id: second,
        initiative: 12,
        className: "wizard",
        cantrips: ["fire_bolt"],
        spells: [],
      }),
      healer(),
      ...others,
    ]);
    dodges(at);
    at.endTurn();
    at.asked();
    return at;
  };
  test("ends at death: an attack on the body has no Disadvantage", () => {
    const at = struck();
    at.cast("fire_bolt", aim(orc), roll(15), dice([8]));
    expect(attackRolls(at)).toEqual(["attack roll with disadvantage"]);
    expect(at.life(orc)).toBe("dead");
    at.endTurn();
    expect(strikes(at)).toEqual(["attack roll"]);
  });
  // spells.md, "Eldritch Blast": two beams at level 5, each with its own roll.
  test("ends at the first of two beams that both strike the body", () => {
    const at = battle([
      victim(),
      hero({
        id: wizard,
        initiative: 15,
        className: "warlock",
        level: 5,
        cantrips: ["eldritch_blast"],
        spells: [],
      }),
    ]);
    dodges(at);
    at.endTurn();
    at.asked();
    at.cast(
      "eldritch_blast",
      aim(orc),
      aim(orc),
      roll(15),
      dice([8]),
      roll(15),
      dice([8]),
    );
    expect(attackRolls(at)).toEqual([
      "attack roll with disadvantage",
      "attack roll",
    ]);
  });
  test("isn't back when Revivify brings the creature back that round", () => {
    const at = struck(
      hero({
        id: foe,
        initiative: 5,
        className: "wizard",
        cantrips: ["fire_bolt"],
        spells: [],
      }),
    );
    boltKills(at);
    at.endTurn();
    at.endTurn();
    at.cast("revivify", revives(orc));
    at.endTurn();
    at.asked();
    expect(strikes(at)).toEqual(["attack roll"]);
  });
  test("control: a creature that lives still dodges", () => {
    const at = struck();
    expect(strikes(at)).toEqual(["attack roll with disadvantage"]);
    at.endTurn();
    expect(strikes(at)).toEqual(["attack roll with disadvantage"]);
  });
  // :1215: "A monster dies the instant it drops to 0 Hit Points".
  test("ends at a monster's death", () => {
    const at = battle([
      monster("goblin_warrior", orc, 20),
      killer(),
      hero({
        id: second,
        initiative: 12,
        className: "wizard",
        cantrips: ["fire_bolt"],
        spells: [],
      }),
    ]);
    dodges(at);
    at.endTurn();
    at.asked();
    at.cast("fire_bolt", aim(orc), roll(15), dice([10]));
    expect(attackRolls(at)).toEqual(["attack roll with disadvantage"]);
    expect(at.life(orc)).toBe("dead");
    at.endTurn();
    expect(strikes(at)).toEqual(["attack roll"]);
  });
});

// playing-the-game.md:1229 and :1239: a character at 0 Hit Points is
// Unconscious already. rules-glossary.md:674: it "returns to life with any
// conditions ... that were affecting it at death", but Unconscious lasts only
// "until you regain any Hit Points", and leaves it Prone (:1507).
describe("a character that dies by failed Death Saving Throws", () => {
  const dying = () => {
    const at = battle([
      victim({ maxHp: 20, ...withFeature("barbarian_rage", "barbarian", 1) }),
      killer(),
      healer(),
    ]);
    uses(at, orc, "barbarian_rage");
    dodges(at);
    at.endTurn();
    at.cast("fire_bolt", aim(orc), roll(15), dice([8]));
    expect(at.conditions(orc)).toEqual(UNCONSCIOUS);
    at.until(cleric);
    // A 1 is two failures (:1239), and the next failure is the third.
    at.endTurn(deathSave(1));
    at.until(cleric);
    at.endTurn(deathSave(2));
    expect(at.life(orc)).toBe("dead");
    // The turn passes to the Wizard, and has yet to start.
    at.command("startTurn");
    return at;
  };
  const UNCONSCIOUS = ["incapacitated", "prone", "unconscious"];
  test("stays Unconscious", () => {
    const at = dying();
    expect(at.conditions(orc)).toEqual(UNCONSCIOUS);
    expect([ongoing(at, orc), at.creature(orc).dodging]).toEqual([0, false]);
  });
  test("comes back Prone and awake", () => {
    const at = dying();
    at.until(cleric);
    at.cast("revivify", revives(orc));
    expect([at.hp(orc), at.conditions(orc)]).toEqual([1, ["prone"]]);
  });
});

// Two creatures whose traits stop while they are Incapacitated, on the damage
// that follows the one that killed them.
describe("a save after the death", () => {
  // classes.md:7091 and monsters-A-Z.md, "Assassin": "You can't use this
  // feature if you have the Incapacitated condition."
  const saved = (at: Table) =>
    halfDamageSaveResult({
      state: at.state(),
      target: at.creature(orc),
      ability: "dex",
      savingThrowSucceeded: true,
    });
  test("a Rogue's Evasion is gone", () => {
    const at = battle([
      victim({
        className: "rogue",
        level: 7,
        seed: {
          unitFeatures: [evasionFeature()],
          characterUnitRefs: [
            supportedBattleUnitRef(unitLibrary.requireUnit("rogue_evasion")),
          ],
        },
      }),
      killer(),
    ]);
    expect(saved(at)).toBe("none");
    at.endTurn();
    boltKills(at);
    expect(saved(at)).toBe("half");
  });
  test("an Assassin's Evasion is gone", () => {
    const at = battle([
      {
        ...statBlockCreatureInit({
          combatantId: orc,
          initiative: 20,
          statBlock: mediumAssassin,
        }),
      },
      killer(),
    ]);
    expect(saved(at)).toBe("none");
    at.endTurn();
    while (at.life(orc) === "alive") {
      at.cast("fire_bolt", aim(orc), roll(15), dice([10]));
      if (at.life(orc) === "alive") at.until(wizard);
    }
    expect(saved(at)).toBe("half");
  });
});

// spells.md, "Ice Knife": "Hit or miss, the shard then explodes. The target and
// each creature within 5 feet of it must succeed on a Dexterity saving throw".
// classes.md:270, "Danger Sense": "You have Advantage on Dexterity saving throws
// unless you have the Incapacitated condition."
describe("Ice Knife's burst after its shard", () => {
  const unit = unitLibrary.requireUnit("barbarian_danger_sense");
  const burstSave = (damage: number) => {
    const at = battle([
      victim({
        className: "barbarian",
        level: 2,
        seed: {
          unitFeatures: [
            characterBattleFeatureInitForTest(unit, [
              { className: "barbarian", level: classLevel(2) },
            ]),
          ],
          characterUnitRefs: [supportedBattleUnitRef(unit)],
        },
      }),
      killer(),
    ]);
    at.endTurn();
    let advantage: readonly string[] = [];
    at.cast(
      "ice_knife",
      aim(orc),
      roll(15),
      dice([damage]),
      answer("savingThrowOutcome", (hole) => {
        advantage = (hole.targetRollModes ?? [])
          .filter(({ rollMode }) => rollMode === "advantage")
          .map(({ targetId }) => targetId);
        return {
          kind: "savingThrowOutcome",
          holeId: hole.holeId,
          value: {
            area: { originAnchorId: orc, affectedTargetIds: [orc] },
            outcomes: [{ targetId: orc, succeeded: false, withoutRoll: true }],
          },
        };
      }),
      dice([1, 1]),
    );
    return { advantage, life: at.life(orc) };
  };
  test("asks no Danger Sense of a Barbarian that the shard killed", () => {
    expect(burstSave(8)).toEqual({ advantage: [], life: "dead" });
  });
  test("control: alive, it has Danger Sense", () => {
    expect(burstSave(1).advantage).toEqual([orc]);
  });
});

// monsters-A-Z.md, "Steam Mephit", "Blurred Form": "Attack rolls against the
// mephit are made with Disadvantage unless the mephit has the Incapacitated
// condition."
test("a Steam Mephit's body is no longer blurred", () => {
  const at = battle([monster("steam_mephit", orc, 20), killer()]);
  do {
    at.until(wizard);
    at.asked();
    at.cast("ray_of_frost", aim(orc), roll(15), dice([8]));
    expect(attackRolls(at)).toEqual(["attack roll with disadvantage"]);
  } while (at.life(orc) === "alive");
  at.until(wizard);
  at.asked();
  at.cast("ray_of_frost", aim(orc), roll(15), dice([8]));
  expect(attackRolls(at)).toEqual(["attack roll"]);
});

// rules-glossary.md:1517: "You're unaware of your surroundings", and :931: "You
// can't speak". No text says it of the dead, whose spirit has left (:672).
describe("the dead", () => {
  const PLAIN_VIEW = {
    distanceFeet: movementFeet(5),
    cover: "none",
    hasSightLine: true,
    illumination: "brightLight",
  } as const;
  const sees = (at: Table) =>
    combatantSightOfTarget({
      session: at.session(),
      observerId: orc,
      targetId: wizard,
      spatial: PLAIN_VIEW,
    }).tag;
  const speechIsBlocked = (at: Table) => {
    const { communication } = combatantPerceptionCommunicationProjection(
      at.state(),
      at.creature(orc),
      at.session().context,
    );
    return (
      communication.kind === "characterRetainedCommunication" &&
      communication.speech.blockedByCondition
    );
  };
  test("a character killed outright neither sees nor speaks", () => {
    const at = battle([victim(), killer()]);
    expect([sees(at), speechIsBlocked(at)]).toEqual(["bySight", false]);
    at.endTurn();
    boltKills(at);
    expect([sees(at), speechIsBlocked(at)]).toEqual(["notLocated", true]);
  });
  test("a monster at 0 Hit Points doesn't see", () => {
    const at = battle([monster("goblin_warrior", orc, 20), killer()]);
    expect(sees(at)).toBe("bySight");
    at.endTurn();
    at.cast("fire_bolt", aim(orc), roll(15), dice([10]));
    expect([at.life(orc), sees(at)]).toEqual(["dead", "notLocated"]);
  });
});

// rules-glossary.md:459: "Your Concentration ends if you have the Incapacitated
// condition or you die." ASSUMPTIONS.md A190: the spell goes on without it.
describe("a caster shot in the middle of casting Bless", () => {
  const blesses = (damage: number) => {
    const at = battle([
      hero({
        id: foe,
        initiative: 30,
        className: "wizard",
        cantrips: ["ray_of_frost"],
        spells: [],
      }),
      victim({ className: "cleric", spells: ["bless"] }),
      hero({ id: second, initiative: 5 }),
    ]);
    at.readies("ray_of_frost", "spellCast");
    at.endTurn();
    at.cast(
      "bless",
      aimAt(second),
      reacts(foe),
      aim(orc),
      roll(15),
      dice([damage]),
    );
    return {
      life: at.life(orc),
      concentrates: at.creature(orc).concentration !== null,
      blessed: at.creature(second).activeEffects.length > 0,
    };
  };
  test("concentrates on nothing once it is dead", () => {
    expect(blesses(8)).toEqual({
      life: "dead",
      concentrates: false,
      blessed: false,
    });
  });
  test("control: alive, it does", () => {
    expect(blesses(1)).toEqual({
      life: "alive",
      concentrates: true,
      blessed: true,
    });
  });
});
