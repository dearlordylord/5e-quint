// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.HELD_CHARGE_SPELLCASTING
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.held-charge-spellcasting
import {
  battleActSpellPresentation,
  resolveBattleRuntimeSubject,
  spellSaveDcForCaster,
  type AvailableBattleAct,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
import { unitId } from "@dnd/shared/game-facts";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { abilityScore } from "@dnd/shared/types";
import { Option } from "effect";
import { describe, expect, test } from "vitest";
import {
  notTakenFill,
  spellConditionChoiceFill,
  spellHoleInvocation,
  spellTargetFill,
} from "../../battle-runtime/src/unit-profile-admission-spell-fill.test-support.ts";
import { twoCasterBuild } from "../../character-creation-runtime/src/two-caster-build.test-support.ts";
import {
  chargePool,
  chargedItemBattle,
  drops,
  endTurn,
  enemyId,
  fails,
  failsInConeOf,
  holderId,
  itemCasts,
  nonCaster,
  orders,
  outcome,
  ownCasting,
  roll,
  runtimeCommandAct,
  targetsEnemy,
  wizard,
  type Holding,
} from "./charged-item-sdk.test-support.ts";
import { settle } from "./potion-sdk.test-support.ts";
import {
  levelFiveBardBuild,
  levelFiveClericBuild,
  lifeDomainClericBuild,
  requireCombatant,
  requireHoleFromList,
  savingThrowOutcomeFill,
  unitLibrary,
  type FixtureBuild,
} from "./sdk-integration.test-support.ts";

const fearWand = (charges = 7): Holding => ({
  item: "magic_item_wand_of_fear",
  charges,
  attuned: true,
});
const healingStaff = (charges = 10): Holding => ({
  item: "magic_item_staff_of_healing",
  charges,
  attuned: true,
});

const cleric = () => levelFiveClericBuild({ preparedSpells: [] });

function offers(session: BattleRuntimeSession) {
  return itemCasts(session).map(({ act, invocation }) => ({
    spellId: invocation.spellId,
    castLevel: invocation.castLevel,
    takes: act.subject.tag,
  }));
}

function itemCast(
  session: BattleRuntimeSession,
  spellId: string,
  castLevel?: number,
): AvailableBattleAct {
  const cast = itemCasts(session).find(
    ({ invocation }) =>
      invocation.spellId === spellId &&
      (castLevel === undefined || invocation.castLevel === castLevel),
  );
  if (cast === undefined)
    throw new Error(`Expected ${spellId} from the item in hand.`);
  return cast.act;
}

const conditionsOf = (session: BattleRuntimeSession) =>
  requireCombatant(session.state, enemyId).activeEffects.flatMap((effect) =>
    effect.kind === "condition" ? effect.conditions : [],
  );

const hp = ({ state }: BattleRuntimeSession, id = enemyId) =>
  Number(requireCombatant(state, id).hp);

describe("a Wand of Fear", () => {
  test("casts Command for 1 charge and Fear for 3, with its own DC", () => {
    const { session } = chargedItemBattle(wizard(), fearWand());
    expect(offers(session)).toEqual([
      { spellId: "command", castLevel: 1, takes: "actionSpell" },
      { spellId: "fear", castLevel: 3, takes: "actionSpell" },
    ]);
    expect(
      requireHoleFromList(
        itemCast(session, "fear").initialHoles,
        "savingThrowOutcome",
      ).dc,
    ).toEqual({ kind: "fixed", dc: 15 });
    expect(
      offers(chargedItemBattle(wizard(), fearWand(2)).session),
    ).toMatchObject([{ spellId: "command" }]);
    const unattuned = { ...fearWand(), attuned: false };
    expect(offers(chargedItemBattle(wizard(), unattuned).session)).toEqual([]);
  });

  test("casts Fear in a 60-foot Cone, and the holder's own Fear keeps 30 feet", () => {
    const { session } = chargedItemBattle(wizard("fear"), fearWand());
    const fromWand = itemCast(session, "fear");
    expect(battleActSpellPresentation(fromWand)?.invocation).toMatchObject({
      tag: "heldItemCharges",
      coneLengthFeet: 60,
    });
    expect(
      [fromWand, ownCasting(session)].map(({ initialHoles }) =>
        spellHoleInvocation(session, initialHoles),
      ),
    ).toMatchObject(
      [60, 30].map((lengthFeet) => ({
        procedure: "saveGatedCondition",
        targeting: { kind: "selfOriginCone", lengthFeet },
      })),
    );
  });

  test("its Fear keeps the wand's DC for the save at the end of a turn", () => {
    const { session } = chargedItemBattle(wizard("fear"), fearWand());
    const cast = settle(session, itemCast(session, "fear").subject, [
      failsInConeOf(holderId),
      drops,
      drops,
    ]);
    expect(chargePool(cast)).toEqual({ kind: "live", remaining: 4 });
    expect(conditionsOf(cast)).toEqual(["frightened"]);
    expect(requireCombatant(cast.state, holderId).concentration).not.toBeNull();

    const enemyTurn = endTurn(cast);
    const flight = runtimeCommandAct(enemyTurn, "executeCompelledFlee");
    if (flight === undefined) throw new Error("Expected the enemy to flee.");
    const cornered = resolveBattleRuntimeSubject({
      session: enemyTurn,
      subject: flight.subject,
      fills: [
        notTakenFill(requireHoleFromList(flight.initialHoles, "movement")),
      ],
    });
    if (cornered.tag !== "resolved") throw new Error("Expected no flight.");
    const saved = endTurn(cornered.session, (holes) => {
      const save = requireHoleFromList(holes, "savingThrowOutcome");
      expect(save.dc).toEqual({ kind: "fixed", dc: 15 });
      const { value, ...fill } = savingThrowOutcomeFill(save, [outcome(true)]);
      return {
        ...fill,
        value: { ...value, lineOfSightToSource: "outOfLineOfSight" },
      };
    });
    expect(conditionsOf(saved)).toEqual([]);
  });

  test("commands only a creature to flee or grovel", () => {
    const { session } = chargedItemBattle(wizard(), fearWand());
    const { subject, initialHoles } = itemCast(session, "command");
    expect(
      requireHoleFromList(initialHoles, "compelledBehaviorOptionChoice")
        .choices,
    ).toEqual(["grovel", "flee"]);
    const command = targetsEnemy("command");
    expect(
      resolveBattleRuntimeSubject({
        session,
        subject,
        fills: [command(initialHoles), orders("halt")(initialHoles)],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: expect.stringContaining("one of the options the spell offers"),
    });

    const cast = settle(session, subject, [
      command,
      orders("grovel"),
      (holes) => {
        expect(requireHoleFromList(holes, "savingThrowOutcome").dc).toEqual({
          kind: "fixed",
          dc: 15,
        });
        return fails(holes);
      },
    ]);
    expect(chargePool(cast)).toEqual({ kind: "live", remaining: 6 });
    expect(
      runtimeCommandAct(endTurn(cast), "executeCompelledGrovel"),
    ).toBeDefined();
  });
});

/** A wand that isn't in the SRD, which casts Hideous Laughter. */
function laughterWand(printed: { readonly saveDc?: 15 } = {}) {
  const wand = unitLibrary.requireUnit("magic_item_wand_of_fireballs");
  if (
    wand.kind !== "magic_item" ||
    !("mechanics" in wand) ||
    wand.mechanics.family !== "spellcasting_charge_pool"
  )
    throw new Error("Expected a wand that casts a spell.");
  const [{ saveDc: _saveDc, ...casting }] = wand.mechanics.castings;
  const changed = {
    ...wand,
    mechanics: {
      ...wand.mechanics,
      castings: [
        {
          ...casting,
          spellId: unitId("hideous_laughter"),
          ...(printed.saveDc === undefined
            ? {}
            : { saveDc: { kind: "fixed" as const, dc: printed.saveDc } }),
        },
      ] as const,
    },
  };
  return {
    ...unitLibrary,
    getUnit: (id: string) =>
      id === wand.id ? Option.some(changed) : unitLibrary.getUnit(id),
  };
}

describe("an item whose spell has a save that a creature repeats", () => {
  const wand: Holding = {
    item: "magic_item_wand_of_fireballs",
    charges: 7,
    attuned: true,
  };

  test("asks for each save against its holder's DC when it prints none", () => {
    const dcFor = (holder: FixtureBuild) => {
      const { session } = chargedItemBattle(holder, wand, {
        unitLibrary: laughterWand(),
      });
      return spellSaveDcForCaster(
        session.state,
        holderId,
        battleActSpellPresentation(itemCast(session, "hideous_laughter"))
          ?.procedureRef,
      );
    };
    // 8 + Proficiency Bonus 3, and Wisdom 16 or no spellcasting ability.
    expect(dcFor(cleric())).toBe(14);
    expect(dcFor(nonCaster())).toBe(11);
  });

  test("can't enter battle with a DC that the repeated save wouldn't use", () => {
    expect(() =>
      chargedItemBattle(cleric(), wand, {
        unitLibrary: laughterWand({ saveDc: 15 }),
      }),
    ).toThrow(
      "Battle doesn't support a save DC that an item prints for this spell.",
    );
  });
});

/** What the item's Cure Wounds heals when each of its dice rolls a 1. */
function curedBy(holder: FixtureBuild, castLevel: number): number {
  const { session } = chargedItemBattle(holder, healingStaff(), {
    enemyHp: 1,
  });
  return hp(cure(session, castLevel)) - hp(session);
}

function cure(session: BattleRuntimeSession, castLevel: number) {
  return settle(session, itemCast(session, "cure_wounds", castLevel).subject, [
    (holes) =>
      spellTargetFill(
        requireHoleFromList(holes, "targetChoice"),
        "cure_wounds",
        holderId,
        enemyId,
      ),
    roll(Array<number>(2 * castLevel).fill(1)),
  ]);
}

describe("a Staff of Healing", () => {
  test("casts its three spells for their charges", () => {
    const { session } = chargedItemBattle(cleric(), healingStaff());
    expect(offers(session)).toEqual([
      ...[1, 2, 3, 4].map((castLevel) => ({
        spellId: "cure_wounds",
        castLevel,
        takes: "actionSpell",
      })),
      {
        spellId: "lesser_restoration",
        castLevel: 2,
        takes: "bonusActionSpell",
      },
      { spellId: "mass_cure_wounds", castLevel: 5, takes: "actionSpell" },
    ]);
    const unattuned = { ...healingStaff(), attuned: false };
    expect(offers(chargedItemBattle(cleric(), unattuned).session)).toEqual([]);
  });

  test("adds the holder's own spellcasting ability modifier to the healing", () => {
    // 2d8 for each level, and Wisdom 16 or Charisma 16.
    expect(curedBy(cleric(), 1)).toBe(2 + 3);
    expect(curedBy(cleric(), 4)).toBe(8 + 3);
    expect(curedBy(levelFiveBardBuild({ preparedSpells: [] }), 1)).toBe(2 + 3);
  });

  test("uses the best ability of a holder with more than one", () => {
    const withMagicInitiate = (cha: number): FixtureBuild => {
      const build = cleric();
      return {
        ...build,
        abilityScores: { ...build.abilityScores, cha: abilityScore(cha) },
        background: unitId("background_sage"),
        magicInitiateSpellAccesses: [
          {
            featUnitId: unitId("feat_magic_initiate_wizard"),
            spellcastingAbility: "cha",
            cantrips: [unitId("fire_bolt"), unitId("light")],
            levelOneSpell: unitId("burning_hands"),
          },
        ],
      };
    };
    expect(curedBy(withMagicInitiate(18), 1)).toBe(2 + 4);
    expect(curedBy(withMagicInitiate(8), 1)).toBe(2 + 3);
  });

  test.each([
    { starting: "cleric", gained: "wizard" },
    { starting: "wizard", gained: "cleric" },
  ] as const)(
    "uses the best ability of either class of a $starting / $gained",
    ({ starting, gained }) => {
      const curedWith = (scores: { wis: number; int: number }) => {
        const build = twoCasterBuild(starting, gained);
        const abilityScores = {
          ...build.abilityScores,
          wis: abilityScore(scores.wis),
          int: abilityScore(scores.int),
        };
        return curedBy({ ...build, abilityScores }, 1);
      };
      expect(curedWith({ wis: 14, int: 18 })).toBe(2 + 4);
      expect(curedWith({ wis: 18, int: 14 })).toBe(2 + 4);
    },
  );

  test("its healing spends no Spell Slot, so a Life Domain Cleric adds nothing", () => {
    const build = lifeDomainClericBuild(6);
    const { session } = chargedItemBattle(
      {
        ...build,
        abilityScores: { ...build.abilityScores, wis: abilityScore(16) },
      },
      healingStaff(),
      { currentHp: 1, enemyHp: 1 },
    );
    const cast = cure(session, 2);
    expect(hp(cast) - hp(session)).toBe(4 + 3);
    expect(hp(cast, holderId)).toBe(1);
    expect(chargePool(cast)).toEqual({ kind: "live", remaining: 8 });
  });

  test("casts Lesser Restoration as a Bonus Action, then Mass Cure Wounds", () => {
    const { session } = chargedItemBattle(cleric(), healingStaff(8), {
      enemyHp: 1,
      enemyConditions: ["poisoned"],
    });
    const restored = settle(
      session,
      itemCast(session, "lesser_restoration").subject,
      [
        (holes) =>
          spellTargetFill(
            requireHoleFromList(holes, "targetChoice"),
            "lesser_restoration",
            holderId,
            enemyId,
          ),
        (holes) =>
          spellConditionChoiceFill(
            requireHoleFromList(holes, "conditionChoice"),
            "poisoned",
          ),
      ],
    );
    const poisoned = (battle: BattleRuntimeSession) =>
      hasCondition(
        requireCombatant(battle.state, enemyId).standaloneConditions,
        "poisoned",
      );
    expect([session, restored].map(poisoned)).toEqual([true, false]);
    expect(chargePool(restored)).toEqual({ kind: "live", remaining: 6 });

    const healed = settle(
      restored,
      itemCast(restored, "mass_cure_wounds").subject,
      [targetsEnemy("mass_cure_wounds"), roll(Array<number>(5).fill(1))],
    );
    expect(hp(healed)).toBe(1 + 5 + 3);
    expect(chargePool(healed)).toEqual({ kind: "live", remaining: 1 });
  });
});
