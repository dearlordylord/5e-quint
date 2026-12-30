// One damage hurts several creatures, and what one owes for it can change what
// another owes: whoever's turn it is orders them, and only then. The rows and
// the rules text:
// docs/design/battle-execution/experiments/damage-event-order/README.md
import { Result } from "effect";
import { unitId } from "@dnd/shared/game-facts";
import { classLevel } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import type { BattleFill } from "./battle-state-execution.ts";
import {
  battleId,
  battleResolutionHolesForTest,
  characterBattleFeatureInitForTest,
  resolveBattleSubject,
  supportedBattleUnitRef,
  targetFill,
  testCharacterD20Statistics,
  unitLibrary,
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
  concentrates,
  dice,
  endTurn,
  hp,
  inOrder,
  keeps,
  lifeOf,
  loses,
  nextTurnOf,
  play,
  releasing,
  relentless,
  started,
  tempHp,
  who,
  type Answers,
  type Ask,
  type Played,
  type Seed,
} from "./hunt-areas-table.test-support.ts";
import { combatantId, type CombatantId } from "./identity.ts";
import { discoverBattleActs } from "./index.ts";
import { statBlockConcentrationCasterRecord } from "./stat-block-spell-concentration.test-support.ts";
import {
  characterCreature,
  statBlockCreature,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { startBattle } from "./unit-profile-admission.test-support.ts";
import {
  damageTypeChoiceFill,
  knownWillingSpellTargetFill,
  knownWillingSpellTargetListFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";

type Ids = readonly CombatantId[];
type Rest = Partial<Seed>;

/** Each scene runs straight through, and saved and restored at each question. */
const MODES = [
  ["live", false],
  ["restored", true],
] as const;

/** The caster blesses these on its turn and ends it. */
const blessing = (
  session: BattleRuntimeSession,
  casterId: CombatantId,
  blessed: Ids,
) =>
  endTurn(
    play(session, cast(session, "bless"), {
      spellTargetList: (hole) =>
        spellTargetListFill(hole, casterId, "bless", blessed),
    }).session,
  ).session;

/** A, B and C act before W, whose turn it is once they have cast. */
const opened = (
  a: Rest = {},
  b: Rest = {},
  spells: readonly string[] = ["burning_hands"],
) =>
  started(
    who(
      A,
      30,
      "cleric",
      ["bless", "warding_bond", "protection_from_energy"],
      a,
    ),
    who(B, 25, "cleric", ["bless"], b),
    who(C, 22, "cleric", ["bless"]),
    who(W, 20, "wizard", spells),
  );

/** Whom each of the three blesses. Without a list, the creature just waits. */
const holding = (
  session: BattleRuntimeSession,
  blessed: Partial<Record<"a" | "b" | "c", Ids>>,
) =>
  (
    [
      [A, blessed.a],
      [B, blessed.b],
      [C, blessed.c],
    ] as const
  ).reduce(
    (now, [id, ids]) =>
      ids === undefined ? endTurn(now).session : blessing(now, id, ids),
    session,
  );

/** W gives itself Dragon's Breath, and can breathe fire at once. */
const breathing = (session: BattleRuntimeSession) => {
  const ready = play(session, cast(session, "dragons_breath"), {
    spellTargetList: (hole) =>
      knownWillingSpellTargetListFill(hole, W, "dragons_breath", [W]),
    damageTypeChoice: (hole) => damageTypeChoiceFill(hole, "fire"),
  }).session;
  const act = discoverBattleActs(ready).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "grantedAreaSaveDamageAction",
  );
  if (act === undefined) throw new Error("Expected the breath.");
  return { ready, exhale: act.subject };
};

/** 8 damage to everybody listed. */
const burnt = (listed: Ids, answers: Answers): Answers => ({
  savingThrowOutcome: allFail(W, ...listed),
  rolledDice: (hole) => dice(hole, [3, 3, 2]),
  ...answers,
});

/** Those who fail lose their spell. The others keep it. */
const lost =
  (...ids: Ids) =>
  (hole: Ask<"concentrationSavingThrow">) =>
    (ids.includes(hole.combatantId) ? loses : keeps)(hole);

/** Each Concentration save: whose, its DC, and whether Bless adds its die. */
const savesOf = (played: Played) =>
  askedOf(played, "concentrationSavingThrow").map(
    ({ combatantId: id, dc, targetBonuses }) =>
      `${id} ${dc}${targetBonuses.some((bonus) => bonus.kind === "rollModifier") ? " +1d4" : ""}`,
  );
const ordersOf = (played: Played) =>
  askedOf(played, "simultaneousDamageOrder").map(({ actorId, damagedIds }) => ({
    actorId,
    damagedIds,
  }));
const lives = ({ session }: Played, ...ids: Ids) =>
  ids.map((id) => lifeOf(session, id));

describe.each(MODES)(
  "one damage hurts several creatures, %s",
  (_mode, restore) => {
    const burn = (
      session: BattleRuntimeSession,
      listed: Ids,
      answers: Answers = {},
    ) =>
      play(session, cast(session, "burning_hands"), burnt(listed, answers), {
        restore,
      });

    describe("A holds Bless on B, and B concentrates", () => {
      const blessed = () => holding(opened(), { a: [B], b: [A] });
      const LISTINGS = [
        ["A, B", [A, B]],
        ["B, A", [B, A]],
      ] as const;

      test.each(LISTINGS)(
        "the turn's owner orders them, listed %s",
        (_name, listed) => {
          const strike = (first: Ids, ...failing: Ids) =>
            burn(blessed(), listed, {
              simultaneousDamageOrder: inOrder(...first),
              concentrationSavingThrow: lost(...failing),
            });

          const aFails = strike([A, B], A);
          expect(ordersOf(aFails)).toEqual([
            { actorId: W, damagedIds: listed },
          ]);
          expect(aFails.log).toEqual([
            "savingThrowOutcome",
            "rolledDice",
            "simultaneousDamageOrder",
            "concentrationSavingThrow",
            "concentrationSavingThrow",
          ]);
          // B blesses A in return, so A's die is there as long as B's spell is.
          expect(savesOf(aFails)).toEqual(["a 10 +1d4", "b 10"]);
          expect(savesOf(strike([A, B]))).toEqual(["a 10 +1d4", "b 10 +1d4"]);
          expect(savesOf(strike([B, A], A))).toEqual([
            "b 10 +1d4",
            "a 10 +1d4",
          ]);
          expect(savesOf(strike([B, A], B))).toEqual(["b 10 +1d4", "a 10"]);
          expect(lives(aFails, A, B)).toEqual([32, 32]);
          expect(concentrates(aFails.session, A)).toBe(false);
        },
      );
    });

    test.each([
      ["A, B, C", [A, B, C]],
      ["C, B, A", [C, B, A]],
      ["A, C, B", [A, C, B]],
    ] as const)(
      "a third creature that nothing links to the others isn't named, listed %s",
      (_name, listed) => {
        const session = holding(opened(), { a: [B], b: [W], c: [C] });
        const played = burn(session, listed, {
          simultaneousDamageOrder: inOrder(A, B),
          concentrationSavingThrow: lost(A),
        });

        expect(
          ordersOf(played).map(({ damagedIds }) => [...damagedIds].sort()),
        ).toEqual([[A, B]]);
        expect(savesOf(played).filter((save) => save.startsWith("c"))).toEqual([
          "c 10 +1d4",
        ]);
        expect(lives(played, A, B, C)).toEqual([32, 32, 32]);
      },
    );

    test("three that are linked are ordered together", () => {
      // B and C concentrate on Bless for somebody outside the area.
      const session = holding(opened(), { a: [B, C], b: [W], c: [W] });
      const strike = (...first: Ids) =>
        savesOf(
          burn(session, [A, B, C], {
            simultaneousDamageOrder: inOrder(...first),
            concentrationSavingThrow: lost(A),
          }),
        );

      expect(strike(A, B, C)).toEqual(["a 10", "b 10", "c 10"]);
      expect(strike(B, A, C)).toEqual(["b 10 +1d4", "a 10", "c 10"]);
      expect(strike(C, B, A)).toEqual(["c 10 +1d4", "b 10 +1d4", "a 10"]);
    });

    describe("nobody is asked for an order that changes nothing", () => {
      test.each([
        ["the blessed creature doesn't concentrate", { a: [B] }, ["a 10"]],
        [
          "the Bless comes from outside the area",
          { b: [W], c: [B] },
          ["b 10 +1d4"],
        ],
        ["two strangers both save", { a: [W], b: [W] }, ["a 10", "b 10"]],
        ["nobody concentrates", {}, []],
      ] as const)("%s", (_name, blessed, saves) => {
        const session = holding(opened(), blessed);
        for (const listed of [
          [A, B],
          [B, A],
        ]) {
          const played = burn(session, listed, {
            concentrationSavingThrow: lost(A),
          });

          expect(ordersOf(played)).toEqual([]);
          expect(savesOf(played).sort()).toEqual([...saves].sort());
          expect(lives(played, A, B)).toEqual([32, 32]);
        }
      });

      test("a bond that lasts in both orders", () => {
        const session = holding(bonded(opened(), A, B), {});
        const turn = actorOf(session) === W ? session : nextTurnOf(session, W);
        for (const listed of [
          [A, B],
          [B, A],
        ]) {
          const played = burn(turn, listed);

          expect(ordersOf(played)).toEqual([]);
          expect(lives(played, A, B)).toEqual([28, 36]);
        }
      });
    });

    test("a caster that the damage drops isn't asked for a save, and its spell ends", () => {
      // rules-glossary.md:459: "Your Concentration ends if you have the
      // Incapacitated condition or you die."
      const session = holding(opened({ currentHp: 5 }), { a: [B], b: [W] });
      const strike = (...first: Ids) =>
        burn(session, [A, B], {
          simultaneousDamageOrder: inOrder(...first),
          concentrationSavingThrow: keeps,
        });

      for (const [first, saves] of [
        [[A, B], ["b 10"]],
        [[B, A], ["b 10 +1d4"]],
      ] as const) {
        const played = strike(...first);
        expect(savesOf(played)).toEqual(saves);
        expect(lives(played, A, B)).toEqual(["dying, 0 failed", 32]);
        expect(concentrates(played.session, A)).toBe(false);
      }
    });

    test("a creature that may endure is still asked for the save", () => {
      const session = holding(opened({ currentHp: 5, ...relentless() }), {
        a: [B],
        b: [W],
      });
      const played = burn(session, [A, B], {
        simultaneousDamageOrder: inOrder(A, B),
        concentrationSavingThrow: keeps,
        attackDamageDisposition: (hole) => ({
          kind: hole.kind,
          holeId: hole.holeId,
          value: hole.choices.find(({ kind }) => kind !== "ordinaryDamage")!,
        }),
      });

      expect(savesOf(played)).toEqual(["a 10", "b 10 +1d4"]);
      expect(lives(played, A, B)).toEqual([1, 32]);
    });

    describe("Warding Bond", () => {
      const warded = (a: Rest = {}) => nextTurnOf(bonded(opened(a), A, B), W);

      test("the order decides whether the bond still protects", () => {
        const strike = (...first: Ids) =>
          burn(warded({ currentHp: 4 }), [B, A], {
            simultaneousDamageOrder: inOrder(...first),
          });

        expect(ordersOf(strike(A, B))).toEqual([
          { actorId: W, damagedIds: [B, A] },
        ]);
        expect(lives(strike(A, B), A, B)).toEqual(["dying, 0 failed", 32]);
        expect(lives(strike(B, A), A, B)).toEqual(["dying, 1 failed", 36]);
      });

      test("two saves of one caster for its own and its shared damage raise no question", () => {
        const session = holding(nextTurnOf(warded(), A), { a: [W] });
        for (const [listed, failing, count] of [
          [[A, B], [], 2],
          [[B, A], [], 2],
          [[A, B], [A], 1],
          [[B, A], [A], 1],
        ] as const) {
          const played = burn(session, listed, {
            concentrationSavingThrow: lost(...failing),
          });

          expect(ordersOf(played)).toEqual([]);
          expect(savesOf(played)).toHaveLength(count);
          expect(lives(played, A, B)).toEqual([28, 36]);
        }
      });

      test("the shared damage can end the Bless too", () => {
        const session = holding(nextTurnOf(warded(), A), { a: [B], b: [W] });
        const played = burn(session, [A, B], {
          simultaneousDamageOrder: inOrder(A, B),
          concentrationSavingThrow: (hole) =>
            (hole.holeId.includes("shared") ? loses : keeps)(hole),
        });

        // The share belongs to B's damage, and so follows B's own save (A172).
        expect(savesOf(played)).toEqual(["a 10", "b 10 +1d4", "a 10"]);
        expect(lives(played, A, B)).toEqual([28, 36]);
        expect(concentrates(played.session, A)).toBe(false);
      });
    });

    test("a protection that one save can end is ordered though the other owes none", () => {
      const opening = opened();
      const session = nextTurnOf(
        endTurn(
          play(opening, cast(opening, "protection_from_energy"), {
            targetChoice: (hole) =>
              knownWillingSpellTargetFill(hole, "protection_from_energy", A, B),
            damageTypeChoice: (hole) => damageTypeChoiceFill(hole, "fire"),
          }).session,
        ).session,
        W,
      );
      const strike = (...first: Ids) =>
        burn(session, [A, B], {
          simultaneousDamageOrder: inOrder(...first),
          concentrationSavingThrow: loses,
        });

      expect(lives(strike(A, B), A, B)).toEqual([32, 32]);
      expect(lives(strike(B, A), A, B)).toEqual([32, 36]);
    });

    test("what the first ends can make the order of two others matter", () => {
      // A protects B from Fire, and B has warded C. Protected, B takes 4 twice
      // and falls in either order. Without the protection its own 8 fells it.
      const session = started(
        who(A, 30, "cleric", ["protection_from_energy"]),
        who(B, 25, "cleric", ["warding_bond"], { currentHp: 7 }),
        who(W, 20, "wizard", ["burning_hands"]),
        who(C, 5, "fighter"),
      );
      const protectedB = endTurn(
        play(session, cast(session, "protection_from_energy"), {
          targetChoice: (hole) =>
            knownWillingSpellTargetFill(hole, "protection_from_energy", A, B),
          damageTypeChoice: (hole) => damageTypeChoiceFill(hole, "fire"),
        }).session,
      ).session;
      const turn = bonded(protectedB, B, C);
      const strike = (...first: Ids) =>
        burn(turn, [A, B, C], {
          simultaneousDamageOrder: inOrder(...first),
          concentrationSavingThrow: loses,
        });

      expect(ordersOf(strike(A, B, C))).toEqual([
        { actorId: W, damagedIds: [A, B, C] },
      ]);
      expect(lives(strike(A, B, C), B, C)).toEqual(["dying, 0 failed", 32]);
      expect(lives(strike(A, C, B), B, C)).toEqual(["dying, 0 failed", 36]);
    });

    test("a spell released on another creature's turn is ordered by that creature", () => {
      const d = combatantId("d");
      // W holds Burning Hands and releases it when D's Fire Bolt hits C.
      const begin = started(
        who(A, 30, "cleric", ["bless"]),
        who(B, 25, "cleric", ["bless"]),
        who(C, 22, "cleric"),
        who(W, 20, "wizard", ["burning_hands"]),
        who(d, 5, "wizard", [], {}, ["fire_bolt"]),
      );
      const turn = holding(begin, { a: [B], b: [C] });
      const session = nextTurnOf(
        play(turn, cast(turn, "burning_hands", "attackHit"), {}).session,
        d,
      );
      const played = play(
        session,
        cast(session, "fire_bolt"),
        {
          targetChoice: (hole) => targetFill(hole, C),
          attackRoll: (hole) => attack(hole, 15),
          savingThrowOutcome: allFail(W, A, B),
          simultaneousDamageOrder: inOrder(A, B),
          concentrationSavingThrow: lost(A),
          rolledDice: (hole, nth) => dice(hole, nth === 0 ? [3, 3, 2] : [1, 1]),
        },
        { restore, onWindow: releasing(W) },
      );

      expect(ordersOf(played)).toEqual([{ actorId: d, damagedIds: [A, B] }]);
      expect(savesOf(played)).toEqual(["a 10", "b 10"]);
      expect(lives(played, A, B)).toEqual([32, 32]);
    });

    test("Dragon's Breath asks the same", () => {
      const session = holding(opened({}, {}, ["dragons_breath"]), {
        a: [B],
        b: [C],
      });
      const { ready, exhale } = breathing(session);
      const strike = (...first: Ids) =>
        play(
          ready,
          exhale,
          burnt([B, A], {
            simultaneousDamageOrder: inOrder(...first),
            concentrationSavingThrow: lost(A),
          }),
          { restore },
        );

      expect(ordersOf(strike(A, B))).toEqual([
        { actorId: W, damagedIds: [B, A] },
      ]);
      expect(savesOf(strike(A, B))).toEqual(["a 10", "b 10"]);
      expect(savesOf(strike(B, A))).toEqual(["b 10 +1d4", "a 10"]);
    });

    // classes.md:9747. The Breath's own copy of the damage never asked for it.
    test("Dragon's Breath gives Dark One's Blessing for a creature that it drops", () => {
      const unit = unitLibrary.requireUnit("warlock_dark_ones_blessing");
      const levels = [{ className: "warlock", level: classLevel(3) }] as const;
      const { ready, exhale } = breathing(
        started(
          who(W, 20, "warlock", ["dragons_breath"], {
            classLevels: levels,
            characterUnitRefs: [supportedBattleUnitRef(unit)],
            unitFeatures: [characterBattleFeatureInitForTest(unit, levels)],
            d20Statistics: testCharacterD20Statistics({ cha: 16 }),
          }),
          who(A, 10, "fighter", [], { currentHp: 5 }),
        ),
      );
      const { session } = play(
        ready,
        exhale,
        burnt([A], {
          damageRelationshipDecisions: ({ kind, holeId, questions }) => ({
            kind,
            holeId,
            answers: [{ questionId: questions[0].questionId, answer: true }],
          }),
        }),
        { restore },
      );

      expect(tempHp(session, W)).toBe(6);
    });

    test("a Dragonborn's Breath Weapon asks the same", () => {
      const opening = Result.getOrThrow(
        startBattle({
          battleId: battleId("order"),
          combatants: [
            who(A, 30, "cleric", ["bless"]),
            who(B, 25, "cleric", ["bless"]),
            who(C, 22, "cleric", ["bless"]),
            characterCreature({
              combatantId: W,
              displayName: "Dragonborn",
              initiative: 20,
              classLevels: [{ className: "fighter", level: classLevel(5) }],
              characterUnitRefs: [breathWeaponUnitRef()],
              resources: [{ unit: breathWeaponUnit }],
            }),
          ],
        }),
      );
      const strike = (
        blessed: Parameters<typeof holding>[1],
        answers: Answers,
      ) => {
        const session = holding(opening, blessed);
        const breath = discoverBattleActs(session).find(
          ({ subject }) => subject.tag === "unitFeature",
        );
        if (breath === undefined) throw new Error("Expected the breath.");
        return play(
          session,
          breath.subject,
          {
            savingThrowOutcome: allFail(W, B, A),
            rolledDice: (hole) => dice(hole, [4, 4]),
            concentrationSavingThrow: lost(A),
            ...answers,
          },
          { restore },
        );
      };
      const both = { a: [B], b: [C] };

      const aFirst = strike(both, { simultaneousDamageOrder: inOrder(A, B) });
      expect(ordersOf(aFirst)).toEqual([{ actorId: W, damagedIds: [B, A] }]);
      expect(savesOf(aFirst)).toEqual(["a 10", "b 10"]);
      expect(
        savesOf(strike(both, { simultaneousDamageOrder: inOrder(B, A) })),
      ).toEqual(["b 10 +1d4", "a 10"]);
      expect(ordersOf(strike({ a: [B] }, {}))).toEqual([]);
    });
  },
);

// Live only: a saved battle refuses the made-up Stat Block at its first question.
test("a monster's area is ordered by the monster, whom the GM plays", () => {
  const opening = Result.getOrThrow(
    startBattle({
      battleId: battleId("order"),
      combatants: [
        who(A, 30, "cleric", ["bless"]),
        who(B, 25, "cleric", ["bless"]),
        who(C, 22, "cleric", ["bless"]),
        {
          unitCatalog: unitLibrary,
          ...statBlockCreature({
            combatantId: W,
            statBlock: statBlockConcentrationCasterRecord(
              unitId("burning_hands"),
            ),
            initiative: 20,
          }),
        },
      ],
    }),
  );
  const session = holding(opening, { a: [B], b: [C] });
  const act = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "actionSpell" && subject.mode.tag === "cast",
  );
  if (act === undefined) throw new Error("Expected Burning Hands.");
  const played = play(
    session,
    act.subject,
    burnt([B, A], {
      simultaneousDamageOrder: inOrder(A, B),
      concentrationSavingThrow: lost(A),
    }),
  );

  expect(ordersOf(played)).toEqual([{ actorId: W, damagedIds: [B, A] }]);
  expect(savesOf(played)).toEqual(["a 10", "b 10"]);
});

describe("an answer that isn't an order of these creatures is refused", () => {
  const session = holding(opened(), { a: [B], b: [C] });
  const before = session.state;
  const { asked } = play(
    session,
    cast(session, "burning_hands"),
    burnt([A, B], {
      simultaneousDamageOrder: inOrder(A, B),
      concentrationSavingThrow: keeps,
    }),
  );
  const answered = (listed: Ids, ...fills: readonly BattleFill[]) => {
    const [area, roll] = asked;
    if (area?.kind !== "savingThrowOutcome" || roll === undefined)
      throw new Error("Expected the area and its roll.");
    return resolveBattleSubject({
      state: session.state,
      subject: cast(session, "burning_hands"),
      fills: [allFail(W, ...listed)(area), dice(roll, [3, 3, 2]), ...fills],
    });
  };
  const [order] = asked.filter(
    (hole): hole is Ask<"simultaneousDamageOrder"> =>
      hole.kind === "simultaneousDamageOrder",
  );
  if (order === undefined) throw new Error("Expected the order's question.");

  test.each([
    ["repeats a creature", [A, A]],
    ["names a stranger", [A, C]],
    ["names one too many", [A, B, C]],
  ])("%s", (_name, ids) => {
    expect(answered([A, B], inOrder(...ids)(order))).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
    });
    expect(session.state).toBe(before);
    expect(hp(session, A)).toBe(40);
    // The same question stands.
    const again = answered([A, B]);
    expect(
      again.tag === "needsHoles"
        ? battleResolutionHolesForTest(again).map(({ holeId }) => holeId)
        : again.tag,
    ).toEqual([order.holeId]);
  });

  test("comes twice, or when nothing is to be ordered", () => {
    const fill = inOrder(A, B)(order);
    expect(answered([A, B], fill, fill).tag).toBe("invalid");
    expect(answered([A], fill).tag).toBe("invalid");
  });
});
