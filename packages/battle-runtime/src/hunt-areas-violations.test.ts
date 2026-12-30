// Counterexamples: one effect touches several creatures, or several effects one
// creature, at the same moment. Each test states what the SRD requires, so it is
// red while the battle breaks the rule. The tests named "control" pass. Record:
// docs/design/battle-execution/experiments/counterexamples/areas/README.md
import { describe, expect, test } from "vitest";
import { classLevel } from "@dnd/shared/types";
import { discoverBattleActs } from "./battle-act-composition.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  damageTypeChoiceFill,
  flamingSphereAreaFill,
  greaseSavingThrowOutcomeFill,
  knownWillingSpellTargetListFill,
  moonbeamAreaFill,
  movementHazardTerrainAsAsked,
  spikeGrowthAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  battleId,
  movementFill,
  spellTargetAllocationFill,
  targetFill,
  testMovementPath,
} from "./battle-runtime.test-support.ts";
import {
  breathWeaponUnit,
  breathWeaponUnitRef,
} from "./dragonborn-breath-weapon.test-support.ts";
import {
  A,
  B,
  C,
  W,
  actorOf,
  allFail,
  askedOf,
  attack,
  bonded,
  cast,
  conditionsOf,
  dice,
  endTurn,
  failsAlone,
  firstEndures,
  hp,
  inArea,
  inOrder,
  keeps,
  lifeOf,
  nextTurnOf,
  play,
  reacting,
  rebuker,
  releasing,
  relentless,
  slotsSpent,
  started,
  who,
  withCat,
  type Played,
} from "./hunt-areas-table.test-support.ts";
import type { CombatantId } from "./identity.ts";
import {
  characterCreature,
  requireCombatant,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { startBattle } from "./unit-profile-admission.test-support.ts";
import { Result } from "effect";

/** Each scene runs straight through, and saved and restored at each pause. */
const MODES = [
  ["live", false],
  ["restored", true],
] as const;

type Ground = "grease" | "flaming_sphere" | "moonbeam";

/** Puts the area down where nobody stands yet, and ends the turn. */
const putDown = (
  session: BattleRuntimeSession,
  spellId: Ground,
  casterId: CombatantId,
) =>
  endTurn(
    play(session, cast(session, spellId), {
      spellAreaChoice: (hole) =>
        spellId === "moonbeam"
          ? moonbeamAreaFill(hole)
          : flamingSphereAreaFill(hole),
      savingThrowOutcome: (hole) => {
        const fill = greaseSavingThrowOutcomeFill(hole, []);
        return "area" in fill.value && "originAnchorId" in fill.value.area
          ? {
              ...fill,
              value: {
                ...fill.value,
                area: { ...fill.value.area, originAnchorId: casterId },
              },
            }
          : fill;
      },
    }).session,
  ).session;

/** The report that the creature ends its turn in the area. */
const endsTurnIn = (
  session: BattleRuntimeSession,
  creatureId: CombatantId,
  spellId: Ground,
) =>
  discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.actorId === creatureId &&
      (spellId === "grease"
        ? subject.command === "persistentAreaSaveConditionSave" &&
          subject.trigger === "endsTurnInArea"
        : subject.command === "movableZoneSave" &&
          subject.trigger ===
            (spellId === "moonbeam"
              ? "endsTurnInArea"
              : "endsTurnWithinFiveFeetOfSphere")),
  )?.subject;

/** The creature's save, failed, and 8 damage if the area deals any. */
const failsIn = (
  session: BattleRuntimeSession,
  creatureId: CombatantId,
  spellId: Ground,
  restore: boolean,
) => {
  const subject = endsTurnIn(session, creatureId, spellId);
  if (subject === undefined) return undefined;
  return play(
    session,
    subject,
    {
      savingThrowOutcome: failsAlone(creatureId),
      rolledDice: (hole) => dice(hole, [4, 4]),
    },
    { restore },
  ).session;
};

describe.each(MODES)("a turn that ends in two areas, %s", (_mode, restore) => {
  // spells.md:2902 (Grease): "A creature that enters the area or ends its turn
  // there must also succeed on that save or fall Prone."
  // spells.md, "Flaming Sphere": "Any creature that ends its turn within 5 feet
  // of the sphere makes a Dexterity saving throw".
  // rules-glossary.md:1297: two things at the same time both happen, in the
  // order that the person whose turn it is decides.
  const inBoth = (first: Ground, second: Ground) => {
    const opened = started(
      who(W, 20, "wizard", ["grease", "flaming_sphere"]),
      who(C, 15, "druid", ["moonbeam"]),
      who(A, 10, "fighter"),
    );
    const areas = [first, second];
    const greased = areas.includes("grease")
      ? nextTurnOf(putDown(opened, "grease", W), W)
      : opened;
    const heated = areas.includes("flaming_sphere")
      ? putDown(greased, "flaming_sphere", W)
      : endTurn(greased).session;
    const lit = areas.includes("moonbeam")
      ? putDown(heated, "moonbeam", C)
      : endTurn(heated).session;
    expect(endsTurnIn(lit, A, first)).toBeDefined();
    expect(endsTurnIn(lit, A, second)).toBeDefined();
    const once = failsIn(lit, A, first, restore) ?? lit;
    const twice = failsIn(once, A, second, restore) ?? once;
    return {
      hp: hp(twice, A),
      prone: conditionsOf(twice, A).includes("prone"),
    };
  };

  test.each([
    ["grease", "flaming_sphere"],
    ["flaming_sphere", "grease"],
    ["grease", "moonbeam"],
  ] as const)("%s and then %s both act", (first, second) => {
    expect(inBoth(first, second)).toEqual({ hp: 32, prone: true });
  });

  test("flaming_sphere and then moonbeam both act", () => {
    expect(inBoth("flaming_sphere", "moonbeam")).toEqual({
      hp: 24,
      prone: false,
    });
  });
});

describe.each(MODES)(
  "a familiar that drops as its turn ends, %s",
  (_mode, restore) => {
    // spells.md:2297: "When the familiar drops to 0 Hit Points, it disappears."
    // playing-the-game.md, "Combat": each participant takes a turn in Initiative
    // order. The next one here is the caster of the area.
    const nextAfter = (area: Ground, creature: "Cat" | "Fighter") => {
      const party = [
        who(W, 20, "wizard", [area]),
        who(A, 10, "wizard"),
        ...(creature === "Fighter"
          ? [who(C, 1, "fighter", [], { currentHp: 1 })]
          : []),
        who(B, 0, "fighter"),
      ];
      const opened = started(...party);
      const all = creature === "Cat" ? withCat(opened, A, C) : opened;
      let session = putDown(all, area, W);
      while (actorOf(session) !== C) session = endTurn(session).session;
      const ended = failsIn(session, C, area, restore);
      if (ended === undefined) throw new Error("Expected the area's save.");
      return actorOf(ended);
    };

    test.each(["flaming_sphere", "moonbeam"] as const)(
      "%s: the turn goes to the creature after the Cat",
      (area) => {
        expect(nextAfter(area, "Cat")).toBe(B);
      },
    );

    test("control: a Cat that only falls in the Grease passes the turn on", () => {
      expect(nextAfter("grease", "Cat")).toBe(B);
    });

    test("control: a Fighter that the sphere drops passes the turn on", () => {
      expect(nextAfter("flaming_sphere", "Fighter")).toBe(B);
    });
  },
);

describe.each(MODES)("pushed through Spike Growth, %s", (_mode, restore) => {
  // spells.md:5145: "When a creature moves into or within the area, it takes 2d4
  // Piercing damage for every 5 feet it travels." spells.md:5575: "pushed 10 feet
  // away from you". procedures.md, "How did the creature get there?": a push of
  // 15 feet through the spikes gives three increments of 2d4.
  const grown = () => {
    const opened = started(
      who(C, 20, "druid", ["spike_growth"]),
      who(W, 15, "wizard", ["thunderwave"]),
      who(A, 10, "fighter"),
    );
    return endTurn(
      play(opened, cast(opened, "spike_growth"), {
        spellAreaChoice: (hole) => spikeGrowthAreaFill(hole),
      }).session,
    ).session;
  };
  const spikesOf = (session: BattleRuntimeSession) => {
    const spikes = requireCombatant(session.state, C).activeEffects.find(
      (effect) => effect.kind === "areaMovementDistanceDamage",
    );
    if (spikes?.kind !== "areaMovementDistanceDamage")
      throw new Error("Expected the spikes.");
    return spikes;
  };
  const asksForSpikes = (played: Played) =>
    askedOf(played, "rolledDice").some(
      (hole) => "areaMovementDistanceDamage" in hole,
    );

  test("Thunderwave's push asks for the spikes, or an act reports them", () => {
    const session = grown();
    const { areaId } = spikesOf(session);
    const pushed = play(
      session,
      cast(session, "thunderwave"),
      {
        savingThrowOutcome: allFail(W, A),
        rolledDice: (hole) =>
          dice(
            hole,
            "areaMovementDistanceDamage" in hole ? [1, 1, 1, 1] : [2, 2],
          ),
      },
      { restore },
    );
    const reports = discoverBattleActs(pushed.session).filter(
      ({ subject }) => "areaId" in subject && subject.areaId === areaId,
    );

    expect(asksForSpikes(pushed) || reports.length > 0).toBe(true);
  });

  test("control: a walk of 10 feet through the spikes asks for them", () => {
    const session = endTurn(grown()).session;
    const { areaId } = spikesOf(session);
    const move = discoverBattleActs(session).find(
      ({ subject }) =>
        subject.tag === "runtimeCommand" &&
        subject.command === "move" &&
        subject.actorId === A,
    );
    if (move === undefined) throw new Error("Expected a move.");
    const walked = play(
      session,
      move.subject,
      {
        movement: (hole) =>
          movementFill(hole, {
            path: testMovementPath({
              distanceFeet: 10,
              difficultTerrain: "areaDifficultTerrain",
            }),
            provokedOpportunityAttacks: [],
            areaDifficultTerrain: movementHazardTerrainAsAsked(hole, {
              areaId,
              damageDistanceFeet: 10,
            }),
          }),
        rolledDice: (hole) => dice(hole, [1, 1, 1, 1]),
      },
      { restore },
    );

    expect(asksForSpikes(walked)).toBe(true);
    expect(hp(walked.session, A)).toBe(36);
  });
});

describe.each(MODES)(
  "Warding Bond ends in the middle of an area, %s",
  (_mode, restore) => {
    // spells.md:5880: the ward "has Resistance to all damage. Also, each time it
    // takes damage, you take the same amount of damage." spells.md:5882: "The
    // spell ends if you drop to 0 Hit Points". A172 orders the creatures that one
    // roll damages: "the second is damaged on what the first damage left".
    // A warded B. Its own 8 damage drops it, or the 4 it shares with B do.
    const LAWFUL = {
      "A first": { a: "dying, 0 failed", b: 32 },
      "B first": { a: "dying, 1 failed", b: 36 },
    } as const;
    const ORDERS = { "A first": [A, B], "B first": [B, A] } as const;
    const outcome = ({ session }: Played) => ({
      a: lifeOf(session, A),
      b: lifeOf(session, B),
    });
    const warded = (spellId: string) =>
      bonded(
        started(
          who(A, 20, "cleric", ["warding_bond"], { currentHp: 4 }),
          who(W, 15, "wizard", [spellId]),
          who(B, 5, "fighter"),
        ),
        A,
        B,
      );
    const burned = (order: keyof typeof ORDERS) => {
      const session = warded("burning_hands");
      return outcome(
        play(
          session,
          cast(session, "burning_hands"),
          {
            savingThrowOutcome: allFail(W, ...ORDERS[order]),
            simultaneousDamageOrder: inOrder(...ORDERS[order]),
            rolledDice: (hole) => dice(hole, [3, 3, 2]),
          },
          { restore },
        ),
      );
    };

    test("Burning Hands on A and then on B: B has lost its Resistance", () => {
      expect(burned("A first")).toEqual(LAWFUL["A first"]);
    });

    test("control: Burning Hands on B and then on A", () => {
      expect(burned("B first")).toEqual(LAWFUL["B first"]);
    });

    test("Magic Missile, a dart at A and two at B: B has lost its Resistance", () => {
      const session = warded("magic_missile");
      const struck = play(
        session,
        cast(session, "magic_missile"),
        {
          spellTargetAllocation: (hole) =>
            spellTargetAllocationFill(
              hole,
              [
                { targetId: A, count: 1 },
                { targetId: B, count: 2 },
              ],
              W,
            ),
          simultaneousDamageOrder: inOrder(A, B),
          rolledDice: (hole) => dice(hole, [3], [3, 3]),
        },
        { restore },
      );

      expect(outcome(struck)).toEqual(LAWFUL["A first"]);
    });

    test.each(["A first", "B first"] as const)(
      "control: Dragon's Breath, %s",
      (order) => {
        const session = warded("dragons_breath");
        const ready = play(session, cast(session, "dragons_breath"), {
          spellTargetList: (hole) =>
            knownWillingSpellTargetListFill(hole, W, "dragons_breath", [W]),
          damageTypeChoice: (hole) => damageTypeChoiceFill(hole, "fire"),
        }).session;
        const exhale = discoverBattleActs(ready).find(
          ({ subject }) =>
            subject.tag === "runtimeCommand" &&
            subject.command === "grantedAreaSaveDamageAction",
        );
        if (exhale === undefined) throw new Error("Expected the breath.");
        const breathed = play(
          ready,
          exhale.subject,
          {
            savingThrowOutcome: allFail(W, ...ORDERS[order]),
            simultaneousDamageOrder: inOrder(...ORDERS[order]),
            rolledDice: (hole) => dice(hole, [3, 3, 2]),
          },
          { restore },
        );

        expect(outcome(breathed)).toEqual(LAWFUL[order]);
      },
    );
  },
);

describe.each(MODES)(
  "a familiar that drops in a Reaction's area, %s",
  (_mode, restore) => {
    // playing-the-game.md:695: "If the reaction interrupts another creature's
    // turn, that creature can continue its turn right after the Reaction."
    // A holds Burning Hands and releases it at W and, or not, at W's Cat.
    const held = (trigger: "attackHit" | "afterDamage") => {
      const opened = withCat(
        started(
          who(W, 20, "wizard", ["fireball"], {}, ["fire_bolt"]),
          who(A, 10, "wizard", ["burning_hands"]),
          rebuker(B, 5),
        ),
        W,
        C,
      );
      const turn = nextTurnOf(opened, A);
      return nextTurnOf(
        play(turn, cast(turn, "burning_hands", trigger), {}).session,
        W,
      );
    };
    const cone = (cat: "the Cat too" | "W alone") =>
      cat === "W alone" ? allFail(A, W) : allFail(A, W, C);

    const struck = (cat: "the Cat too" | "W alone") => {
      const session = held("attackHit");
      return play(
        session,
        cast(session, "fire_bolt"),
        {
          targetChoice: (hole) => targetFill(hole, B),
          attackRoll: (hole) => attack(hole, 15),
          savingThrowOutcome: cone(cat),
          rolledDice: (hole, nth) => dice(hole, nth === 0 ? [1, 1, 1] : [5, 5]),
        },
        { restore, onWindow: releasing(A) },
      ).session;
    };

    test("the Fire Bolt that had hit still deals its damage", () => {
      expect(hp(struck("the Cat too"), B)).toBe(30);
    });

    test("the action that cast the Fire Bolt is spent", () => {
      expect(
        struck("the Cat too").state.currentTurnResources.actionResources,
      ).toEqual([]);
    });

    test("control: the same Reaction without the Cat", () => {
      const session = struck("W alone");
      expect(hp(session, B)).toBe(30);
      expect(session.state.currentTurnResources.actionResources).toEqual([]);
    });

    const caught = (cat: "the Cat too" | "W alone") => {
      const session = held("afterDamage");
      let saves = 0;
      const played = play(
        session,
        cast(session, "fireball"),
        {
          savingThrowOutcome: (hole) => {
            saves += 1;
            if (saves === 1) return allFail(W, A, B)(hole);
            return saves === 2 ? cone(cat)(hole) : failsAlone(W)(hole);
          },
          rolledDice: (hole, nth) =>
            dice(
              hole,
              nth === 0
                ? [1, 1, 1, 1, 1, 1, 1, 1]
                : nth === 1
                  ? [1, 1, 1]
                  : [1, 1],
            ),
          concentrationSavingThrow: keeps,
        },
        { restore, onWindow: releasing(A, B) },
      );
      return played.log.filter((entry) => entry === "window:afterDamage");
    };

    test("the second creature in the Fireball is still asked for its Rebuke", () => {
      expect(caught("the Cat too")).toHaveLength(2);
    });

    test("control: the second creature is asked when the Cat isn't hurt", () => {
      expect(caught("W alone")).toHaveLength(2);
    });
  },
);

describe.each(MODES)(
  "two Hellish Rebukes at one caster, %s",
  (_mode, restore) => {
    // spells.md:3134: "The creature that damaged you is momentarily surrounded by
    // green flames. It makes a Dexterity saving throw". A73: a dead creature "makes
    // no rolls, saves, or choices". A88 skips a use "whose owner or target is dead".
    const rebuked = (wizard: Parameters<typeof who>[4]) => {
      const session = started(
        who(W, 20, "wizard", ["burning_hands"], wizard),
        rebuker(A, 10),
        rebuker(B, 5),
      );
      let burned = false;
      return play(
        session,
        cast(session, "burning_hands"),
        {
          savingThrowOutcome: (hole) => {
            if (burned) return failsAlone(W)(hole);
            burned = true;
            return allFail(W, A, B)(hole);
          },
          rolledDice: (hole, nth) =>
            dice(hole, nth === 0 ? [3, 3, 2] : [10, 10]),
        },
        { restore, onWindow: reacting(A, B) },
      );
    };

    test("the second isn't offered at a caster that the first killed", () => {
      const played = rebuked({ currentHp: 3, maxHp: 10 });

      expect(lifeOf(played.session, W)).toBe("dead");
      expect(
        played.log.filter((entry) => entry === "window:afterDamage"),
      ).toHaveLength(1);
      expect(slotsSpent(played.session, B)).toBe(0);
    });

    test("control: the second still burns a caster that is dying", () => {
      const played = rebuked({ currentHp: 3 });

      expect(lifeOf(played.session, W)).toBe("dying, 1 failed");
      expect(slotsSpent(played.session, B)).toBe(1);
    });
  },
);

describe.each(MODES)(
  "an area that drops an Orc to 0 Hit Points, %s",
  (_mode, restore) => {
    // character-origins.md:323: "When you are reduced to 0 Hit Points but not
    // killed outright, you can drop to 1 Hit Point instead."
    const orc = () =>
      who(A, 10, "fighter", [], { currentHp: 5, ...relentless() });
    const answers = {
      savingThrowOutcome: inArea(W, [A, "fails"], [B, "succeeds"]),
      attackDamageDisposition: firstEndures,
    };

    test("a Dragonborn's Breath Weapon offers Relentless Endurance", () => {
      const session = Result.getOrThrow(
        startBattle({
          battleId: battleId("hunt"),
          combatants: [
            characterCreature({
              combatantId: W,
              displayName: "Dragonborn",
              initiative: 20,
              classLevels: [{ className: "fighter", level: classLevel(5) }],
              characterUnitRefs: [breathWeaponUnitRef()],
              resources: [{ unit: breathWeaponUnit }],
            }),
            orc(),
            who(B, 5, "fighter"),
          ],
        }),
      );
      const breath = discoverBattleActs(session).find(
        ({ subject }) => subject.tag === "unitFeature",
      );
      if (breath === undefined) throw new Error("Expected the breath.");
      const breathed = play(
        session,
        breath.subject,
        { ...answers, rolledDice: (hole) => dice(hole, [4, 4]) },
        { restore },
      );

      expect(askedOf(breathed, "attackDamageDisposition")).toHaveLength(1);
      expect(lifeOf(breathed.session, A)).toBe(1);
    });

    test("control: Burning Hands offers it", () => {
      const session = started(
        who(W, 20, "wizard", ["burning_hands"]),
        orc(),
        who(B, 5, "fighter"),
      );
      const burned = play(
        session,
        cast(session, "burning_hands"),
        { ...answers, rolledDice: (hole) => dice(hole, [3, 3, 2]) },
        { restore },
      );

      expect(askedOf(burned, "attackDamageDisposition")).toHaveLength(1);
      expect(lifeOf(burned.session, A)).toBe(1);
    });
  },
);
