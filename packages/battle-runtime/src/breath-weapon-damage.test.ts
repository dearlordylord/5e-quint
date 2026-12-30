// The Breath Weapon's damage is damage like any other: it asks each creature it
// hurts what that damage asks. The expected questions and Hit Points below were
// written before the code. Land's Aid deals its damage through the same
// procedure, and so does Sear Undead.
//
// RAW, in .references/srd-5.2.1:
// - character-origins.md:152, "Breath Weapon": "On a failed save, a creature
//   takes 1d10 damage of the type determined by your Draconic Ancestry trait. On
//   a successful save, a creature takes half as much damage." 2d10 at level 5.
// - character-origins.md:323, "Relentless Endurance": "When you are reduced to 0
//   Hit Points but not killed outright, you can drop to 1 Hit Point instead."
// - rules-glossary.md:457, "Concentration": "If you take damage, you must
//   succeed on a Constitution saving throw to maintain Concentration."
// - playing-the-game.md:1255: "If you have Temporary Hit Points and take damage,
//   those points are lost first".
// - playing-the-game.md:1221, "Massive Damage": "the character dies if the
//   remainder equals or exceeds their Hit Point maximum."
// - spells.md:5880, "Warding Bond": "each time it takes damage, you take the same
//   amount of damage."
// - spells.md:3129, "Hellish Rebuke": "Reaction, which you take in response to
//   taking damage from a creature that you can see within 60 feet of yourself".
// - playing-the-game.md:1197: "Immunity to a damage type means you don't take
//   damage of that type".
import { classLevel } from "@dnd/shared/types";
import { statBlockId } from "@dnd/shared/game-facts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { describe, expect, test } from "vitest";

import { discoverBattleActs } from "./battle-act-composition.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  battleId,
  characterBattleFeatureInitForTest,
  resolveBattleSubject,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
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
  allFail,
  askedOf,
  bonded,
  cast,
  concentrates,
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
  loses,
  nextTurnOf,
  play,
  reacting,
  rebuker,
  relentless,
  slotsSpent,
  tempHp,
  who,
  type Answers,
  type Seed,
} from "./hunt-areas-table.test-support.ts";
import { combatantId, type BattleFill, type CombatantId } from "./index.ts";
import {
  druidLandsAidUnitId,
  statBlockCatalog,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import { characterCreature } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellTargetListFill } from "./unit-profile-admission-spell-fill.test-support.ts";
import { battleUnitRefWithSupportProfiles } from "./unit-profile-admission.test-support.ts";
import { Result } from "effect";

/** Each scene runs straight through, and saved and restored at each pause. */
const MODES = [
  ["live", false],
  ["restored", true],
] as const;

const WINDOW = "window:afterDamage";

/** A level 5 Dragonborn that breathes fire for 2d10. */
const dragonborn = () =>
  characterCreature({
    combatantId: W,
    displayName: "Dragonborn",
    initiative: 20,
    currentHp: 40,
    maxHp: 40,
    classLevels: [{ className: "fighter", level: classLevel(5) }],
    resources: [{ unit: breathWeaponUnit }],
    characterUnitRefs: [breathWeaponUnitRef()],
  });
const started = (
  ...combatants: Parameters<typeof startBattleSessionRight>[0]["combatants"]
) => startBattleSessionRight({ battleId: battleId("breath"), combatants });
const orc = (
  id: CombatantId,
  initiative: number,
  currentHp: number,
  rest: Partial<Seed> = {},
) =>
  who(id, initiative, "fighter", [], { currentHp, ...relentless(), ...rest });

const featureOf = (session: BattleRuntimeSession) =>
  discoverBattleActs(session).find(
    ({ subject }) => subject.tag === "unitFeature",
  );

/** 8 damage on a failed save and 4 on a successful one, then 10 from a Rebuke. */
const DAMAGE: Answers = {
  rolledDice: (hole, nth) => dice(hole, nth === 0 ? [4, 4] : [5, 5]),
};
/** The first save is the area's; the later ones are the Dragonborn's. */
const areaThenCaster =
  (area: NonNullable<Answers["savingThrowOutcome"]>) =>
  (...[hole, nth, state]: Parameters<typeof area>) =>
    nth === 0 ? area(hole, nth, state) : failsAlone(W)(hole);

const breathed = (
  session: BattleRuntimeSession,
  restore: boolean,
  area: NonNullable<Answers["savingThrowOutcome"]>,
  answers: Answers = {},
  rebukers: readonly CombatantId[] = [],
) => {
  const act = featureOf(session);
  if (act === undefined) throw new Error("Expected the Breath Weapon.");
  return play(
    session,
    act.subject,
    { ...DAMAGE, savingThrowOutcome: areaThenCaster(area), ...answers },
    { restore, onWindow: reacting(...rebukers) },
  );
};

const falls: Answers = {
  attackDamageDisposition: (hole) => firstEndures(hole, 1),
};
const endures: Answers = { attackDamageDisposition: firstEndures };
const targetsAsked = (played: ReturnType<typeof play>) =>
  askedOf(played, "attackDamageDisposition").map(({ targetId }) => targetId);
const saversAsked = (played: ReturnType<typeof play>) =>
  askedOf(played, "concentrationSavingThrow").map(
    ({ combatantId: saver, dc, damageAmount }) => [saver, dc, damageAmount],
  );

/** After the creature casts Bless on itself and ends its turn. */
const blessing = (session: BattleRuntimeSession, id: CombatantId) =>
  endTurn(
    play(session, cast(session, "bless"), {
      spellTargetList: (hole) => spellTargetListFill(hole, id, "bless", [id]),
    }).session,
  ).session;

describe.each(MODES)("a Breath Weapon that drops an Orc, %s", (_, restore) => {
  test("offers the choice to the Orc alone, and either answer stands", () => {
    const opened = started(
      dragonborn(),
      orc(A, 10, 5),
      who(B, 5, "fighter", [], { currentHp: 4 }),
    );
    const area = allFail(W, A, B);
    const fell = breathed(opened, restore, area, falls);
    const stood = breathed(opened, restore, area, endures);

    expect(fell.log).toEqual([
      "savingThrowOutcome",
      "rolledDice",
      "attackDamageDisposition",
    ]);
    expect(targetsAsked(fell)).toEqual([A]);
    expect(lifeOf(fell.session, A)).toBe("dying, 0 failed");
    expect(lifeOf(stood.session, A)).toBe(1);
    expect(lifeOf(stood.session, B)).toBe("dying, 0 failed");
  });

  test("asks only the Orc that drops, and each of two that do", () => {
    const one = breathed(
      started(dragonborn(), orc(A, 10, 40), orc(B, 5, 5)),
      restore,
      allFail(W, A, B),
      endures,
    );
    const both = breathed(
      started(dragonborn(), orc(A, 10, 5), orc(B, 5, 5)),
      restore,
      allFail(W, A, B),
      endures,
    );

    expect(targetsAsked(one)).toEqual([B]);
    expect([hp(one.session, A), hp(one.session, B)]).toEqual([32, 1]);
    expect(targetsAsked(both)).toEqual([A, B]);
    expect([lifeOf(both.session, A), lifeOf(both.session, B)]).toEqual([
      1,
      "dying, 0 failed",
    ]);
  });

  test("offers it once: the next breath drops the Orc without asking", () => {
    const first = breathed(
      started(dragonborn(), orc(A, 10, 5)),
      restore,
      allFail(W, A),
      endures,
    );
    const second = breathed(
      nextTurnOf(endTurn(first.session).session, W),
      restore,
      allFail(W, A),
      endures,
    );

    expect(targetsAsked(second)).toEqual([]);
    expect(lifeOf(second.session, A)).toBe("dying, 0 failed");
  });

  test("counts Temporary Hit Points first", () => {
    const withTemporary = (temporary: number) =>
      breathed(
        started(dragonborn(), orc(A, 10, 5, { tempHp: temporary })),
        restore,
        allFail(W, A),
        endures,
      );
    const spared = withTemporary(4);
    const asked = withTemporary(3);

    expect(targetsAsked(spared)).toEqual([]);
    expect([hp(spared.session, A), tempHp(spared.session, A)]).toEqual([1, 0]);
    expect(targetsAsked(asked)).toEqual([A]);
    expect([hp(asked.session, A), tempHp(asked.session, A)]).toEqual([1, 0]);
  });

  test("offers nothing to an Orc killed outright", () => {
    // 8 damage at 2 Hit Points leaves 6, its Hit Point maximum.
    const { session, log } = breathed(
      started(dragonborn(), orc(A, 10, 2, { maxHp: 6 })),
      restore,
      allFail(W, A),
      endures,
    );

    expect(log).toEqual(["savingThrowOutcome", "rolledDice"]);
    expect(lifeOf(session, A)).toBe("dead");
    // playing-the-game.md:1229: only those who "don't die instantly" are.
    expect(conditionsOf(session, A)).not.toContain("unconscious");
  });
});

describe.each(MODES)("a Breath Weapon and Concentration, %s", (_, restore) => {
  test.each([
    ["fails", 32, 8],
    ["succeeds", 36, 4],
  ] as const)(
    "a creature that %s its save must keep its Bless, and the other isn't asked",
    (outcome, left, damage) => {
      const opened = blessing(
        started(
          who(A, 30, "cleric", ["bless"]),
          dragonborn(),
          who(B, 5, "fighter"),
        ),
        A,
      );
      const area = inArea(W, [A, outcome], [B, "fails"]);
      const kept = breathed(opened, restore, area, {
        concentrationSavingThrow: keeps,
      });
      const lost = breathed(opened, restore, area, {
        concentrationSavingThrow: loses,
      });

      expect(saversAsked(kept)).toEqual([[A, 10, damage]]);
      expect(concentrates(kept.session, A)).toBe(true);
      expect(concentrates(lost.session, A)).toBe(false);
      expect([hp(kept.session, A), hp(lost.session, A)]).toEqual([left, left]);
      expect(hp(kept.session, B)).toBe(32);
    },
  );
});

describe.each(MODES)("a Breath Weapon and Warding Bond, %s", (_, restore) => {
  const warded = (cleric: Partial<Seed>, spells: readonly string[] = []) =>
    started(
      who(A, 30, "cleric", ["warding_bond", ...spells], cleric),
      dragonborn(),
      who(B, 5, "fighter"),
    );

  test("only the ward in the area: the Orc that warded it is asked for its 4", () => {
    const opened = bonded(warded({ currentHp: 4, ...relentless() }), A, B);
    const stood = breathed(opened, restore, allFail(W, B), endures);
    const fell = breathed(opened, restore, allFail(W, B), falls);

    expect(targetsAsked(stood)).toEqual([A]);
    expect([lifeOf(stood.session, A), hp(stood.session, B)]).toEqual([1, 36]);
    expect([lifeOf(fell.session, A), hp(fell.session, B)]).toEqual([
      "dying, 0 failed",
      36,
    ]);
  });

  test("the shared damage asks for a Concentration save too", () => {
    const blessed = nextTurnOf(blessing(warded({}, ["bless"]), A), A);
    const played = breathed(bonded(blessed, A, B), restore, allFail(W, B), {
      concentrationSavingThrow: loses,
    });

    expect(saversAsked(played)).toEqual([[A, 10, 4]]);
    expect(concentrates(played.session, A)).toBe(false);
    expect([hp(played.session, A), hp(played.session, B)]).toEqual([36, 36]);
  });

  test.each([
    ["the caster first", [A, B]],
    ["the ward first", [B, A]],
  ] as const)(
    "both in the area, %s: its own 8 and the shared 4 each ask",
    (_order, caught) => {
      const blessed = nextTurnOf(
        blessing(warded({ currentHp: 11, ...relentless() }, ["bless"]), A),
        A,
      );
      const played = breathed(
        bonded(blessed, A, B),
        restore,
        allFail(W, ...caught),
        { ...endures, concentrationSavingThrow: keeps },
      );

      expect(
        saversAsked(played)
          .map(([saver, , damage]) => [saver, damage])
          .sort(([, one], [, other]) => Number(other) - Number(one)),
      ).toEqual([
        [A, 8],
        [A, 4],
      ]);
      // Only both drop the Orc to 0, so the second damage offers the choice.
      expect(targetsAsked(played)).toEqual([A]);
      expect([hp(played.session, A), hp(played.session, B)]).toEqual([1, 36]);
      expect(concentrates(played.session, A)).toBe(true);
    },
  );

  // A172: "the second is damaged on what the first damage left". The bond ends
  // when the caster drops (spells.md:5882), and its Resistance with it.
  test.each([
    ["the caster first", [A, B], "dying, 0 failed", 32],
    ["the ward first", [B, A], "dying, 1 failed", 36],
  ] as const)("both in the area, %s", (_order, caught, caster, ward) => {
    const { session } = breathed(
      bonded(warded({ currentHp: 4 }), A, B),
      restore,
      allFail(W, ...caught),
      { simultaneousDamageOrder: inOrder(...caught) },
    );

    expect([lifeOf(session, A), hp(session, B)]).toEqual([caster, ward]);
  });
});

describe.each(MODES)("a Reaction to a Breath Weapon, %s", (_, restore) => {
  test("each creature it hurt may cast Hellish Rebuke at the Dragonborn", () => {
    const { session, log } = breathed(
      started(dragonborn(), rebuker(A, 10), rebuker(B, 5)),
      restore,
      inArea(W, [A, "fails"], [B, "succeeds"]),
      {},
      [A, B],
    );

    expect(log).toEqual([
      "savingThrowOutcome",
      "rolledDice",
      WINDOW,
      "savingThrowOutcome",
      "rolledDice",
      WINDOW,
      "savingThrowOutcome",
      "rolledDice",
    ]);
    expect([hp(session, W), hp(session, A), hp(session, B)]).toEqual([
      20, 32, 36,
    ]);
    expect([slotsSpent(session, A), slotsSpent(session, B)]).toEqual([1, 1]);
    // The breath took the Attack action, and the Reactions don't give it back.
    expect(featureOf(session)).toBeUndefined();
  });

  test("a creature that passes, or that the breath misses, casts nothing", () => {
    const { session, log } = breathed(
      started(dragonborn(), rebuker(A, 10), rebuker(B, 5)),
      restore,
      allFail(W, A),
    );

    expect(log).toEqual(["savingThrowOutcome", "rolledDice", WINDOW]);
    expect(hp(session, W)).toBe(40);
    expect([slotsSpent(session, A), slotsSpent(session, B)]).toEqual([0, 0]);
  });

  test("an Orc that endures may react, and one that falls may not", () => {
    const opened = started(
      dragonborn(),
      rebuker(A, 10, { currentHp: 5, ...relentless() }),
    );
    const area = allFail(W, A);
    const stood = breathed(opened, restore, area, endures, [A]);
    const fell = breathed(opened, restore, area, falls, [A]);

    expect(stood.log.slice(2, 4)).toEqual(["attackDamageDisposition", WINDOW]);
    expect([hp(stood.session, W), hp(stood.session, A)]).toEqual([30, 1]);
    expect(fell.log).not.toContain(WINDOW);
    expect(hp(fell.session, W)).toBe(40);
  });
});

describe.each(MODES)(
  "a Breath Weapon that does no damage, %s",
  (_, restore) => {
    test("a creature with Immunity to Fire is asked nothing", () => {
      const elementalId = combatantId("fire-elemental");
      const opened = started(
        dragonborn(),
        orc(A, 10, 5),
        statBlockCreatureInit({
          combatantId: elementalId,
          statBlock: assertStatBlockForTest(
            statBlockCatalog,
            statBlockId("stat_block_fire_elemental"),
          ),
          initiative: 5,
          currentHp: 5,
        }),
      );
      const { session, log } = breathed(
        opened,
        restore,
        allFail(W, elementalId, A),
        endures,
      );

      expect(log).toEqual([
        "savingThrowOutcome",
        "rolledDice",
        "attackDamageDisposition",
      ]);
      expect([hp(session, elementalId), hp(session, A)]).toEqual([5, 1]);
    });
  },
);

describe("answers that the Breath Weapon's damage didn't ask for", () => {
  const save = { savingThrowOutcome: allFail(W, A) };
  const breathOn = (session: BattleRuntimeSession, extra: BattleFill[]) => {
    const act = featureOf(session);
    if (act === undefined) throw new Error("Expected the Breath Weapon.");
    const { asked } = breathed(session, false, save.savingThrowOutcome);
    const fills = asked.map((hole) =>
      hole.kind === "savingThrowOutcome"
        ? save.savingThrowOutcome(hole)
        : dice(hole, [4, 4]),
    );
    return resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [...fills, ...extra],
    });
  };
  const steady = started(dragonborn(), orc(A, 10, 40));

  test("the choice of an Orc that doesn't drop is refused", () => {
    const [hole] = askedOf(
      breathed(
        started(dragonborn(), orc(A, 10, 5)),
        false,
        allFail(W, A),
        endures,
      ),
      "attackDamageDisposition",
    );
    if (hole === undefined) throw new Error("Expected the choice.");

    expect(breathOn(steady, [])).toMatchObject({ tag: "resolved" });
    expect(breathOn(steady, [firstEndures(hole, 0)])).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
    });
  });

  test("the save of a creature that doesn't concentrate is refused", () => {
    const [hole] = askedOf(
      breathed(
        blessing(started(who(A, 30, "cleric", ["bless"]), dragonborn()), A),
        false,
        allFail(W, A),
        { concentrationSavingThrow: keeps },
      ),
      "concentrationSavingThrow",
    );
    if (hole === undefined) throw new Error("Expected the save.");

    expect(breathOn(steady, [keeps(hole)])).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
    });
  });
});

describe.each(MODES)("Land's Aid, %s", (_, restore) => {
  const levels = [{ className: "druid", level: classLevel(3) }] as const;
  const landsAid = unitLibrary.requireUnit(druidLandsAidUnitId);
  const druid = () =>
    who(W, 20, "druid", [], {
      classLevels: levels,
      characterUnitRefs: [
        Result.getOrThrow(
          battleUnitRefWithSupportProfiles({
            unitRef: { unitId: landsAid.id },
            unit: landsAid,
            classLevels: levels,
          }),
        ),
      ],
      unitFeatures: [characterBattleFeatureInitForTest(landsAid, levels)],
      resources: [{ unit: unitLibrary.requireUnit("druid_wild_shape") }],
      druidWildShapeAvailableForms: [
        "stat_block_rat",
        "stat_block_riding_horse",
        "stat_block_lizard",
        "stat_block_cat",
      ].map((id) => assertStatBlockForTest(statBlockCatalog, statBlockId(id))),
    });

  test("asks an Orc that drops, a creature that concentrates and one that may react", () => {
    // classes.md:4532: "taking 2d6 Necrotic damage on a failed save".
    const opened = blessing(
      started(
        who(A, 30, "warlock", ["bless", "hellish_rebuke"]),
        druid(),
        orc(B, 10, 5),
        who(C, 5, "fighter", [], { currentHp: 20 }),
      ),
      A,
    );
    const act = discoverBattleActs(opened).find(({ initialHoles }) =>
      initialHoles.some((hole) => "sphereFactRequest" in hole),
    );
    if (act === undefined) throw new Error("Expected Land's Aid.");
    const played = play(
      opened,
      act.subject,
      {
        targetSpatialFacts: (hole) => {
          if (!("sphereFactRequest" in hole)) throw new Error("Expected it.");
          return {
            kind: hole.kind,
            holeId: hole.holeId,
            spatialFacts: [{ ...hole.sphereFactRequest, targetIds: [B, A, C] }],
          };
        },
        savingThrowOutcome: (hole, nth) => {
          if (nth > 0) return failsAlone(W)(hole);
          const alone = failsAlone(A)(hole);
          if (alone.kind !== "savingThrowOutcome") throw new Error(alone.kind);
          return {
            ...alone,
            value: {
              outcomes: [B, A].map((targetId) => ({
                targetId,
                succeeded: false,
                withoutRoll: true,
              })),
            },
          };
        },
        targetChoice: (hole) => targetFill(hole, C),
        rolledDice: (hole, nth) => dice(hole, nth === 2 ? [5, 5] : [4, 4]),
        attackDamageDisposition: firstEndures,
        concentrationSavingThrow: loses,
      },
      { restore, onWindow: reacting(A) },
    );

    expect(targetsAsked(played)).toEqual([B]);
    expect(saversAsked(played)).toEqual([[A, 10, 8]]);
    expect(played.log.filter((entry) => entry === WINDOW)).toHaveLength(1);
    const { session } = played;
    expect([W, A, B, C].map((id) => hp(session, id))).toEqual([30, 32, 1, 28]);
    expect(concentrates(session, A)).toBe(false);
  });
});
