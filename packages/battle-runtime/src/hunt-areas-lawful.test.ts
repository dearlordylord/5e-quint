// Scenes that follow the rules: one effect touches several creatures, and what
// becomes of one could change what the others face. Record:
// docs/design/battle-execution/experiments/counterexamples/areas/README.md
import { classLevel } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { discoverBattleActs } from "./battle-act-composition.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  characterBattleFeatureInitForTest,
  spellTargetAllocationFill,
  supportedBattleUnitRef,
  testCharacterD20Statistics,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import type { BattleSavingThrowOutcome } from "./battle-state-execution.ts";
import {
  A,
  B,
  C,
  W,
  actorOf,
  allFail,
  askedOf,
  bonded,
  cast,
  concentrates,
  conditionsOf,
  deathSave,
  dice,
  effectKinds,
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
  releasing,
  relentless,
  slotsSpent,
  started,
  tempHp,
  who,
  withCat,
  type Answers,
  type Ask,
} from "./hunt-areas-table.test-support.ts";
import type { CombatantId } from "./identity.ts";
import { snapshotBattle } from "./index.ts";
import { spiritGuardiansAreaFill } from "./resilient-sphere.test-support.ts";
import {
  damageTypeChoiceFill,
  knownWillingSpellTargetFill,
  moonbeamAreaFill,
  spellTargetListFill,
  summonedCreaturePlacementFill,
  webAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";

/** Each scene runs straight through, and saved and restored at each pause. */
const MODES = [
  ["live", false],
  ["restored", true],
] as const;

const ONES = [1, 1, 1, 1, 1, 1, 1, 1];
const TWOS = [2, 2, 2, 2, 2, 2, 2, 2];
/** 8 damage from the first roll, and this from each Rebuke after it. */
const eightThen =
  (...rebuke: readonly number[]) =>
  (hole: Ask<"rolledDice">, nth: number) =>
    dice(hole, nth === 0 ? [3, 3, 2] : [...rebuke]);
/** The first save is the area's; the later ones are its caster's. */
const areaThenCaster =
  (area: NonNullable<Answers["savingThrowOutcome"]>) =>
  (...[hole, nth, state]: Parameters<typeof area>) =>
    nth === 0 ? area(hole, nth, state) : failsAlone(W)(hole);

/** W's Burning Hands on these creatures, who may answer with a Rebuke. */
const burned = (
  session: BattleRuntimeSession,
  restore: boolean,
  caught: readonly CombatantId[],
  rebukers: readonly CombatantId[] = [],
  answers: Answers = {},
) =>
  play(
    session,
    cast(session, "burning_hands"),
    {
      savingThrowOutcome: areaThenCaster(allFail(W, ...caught)),
      rolledDice: eightThen(10, 10),
      ...answers,
    },
    { restore, onWindow: reacting(...rebukers) },
  );
const WINDOW = "window:afterDamage";
const burner = (rest?: Parameters<typeof who>[4]) =>
  who(W, 20, "wizard", ["burning_hands"], rest);

describe.each(MODES)("the caster in its own area, %s", (_mode, restore) => {
  test("Fireball breaks its caster's Haste on somebody outside", () => {
    // spells.md:2440: "Each creature in a 20-foot-radius Sphere".
    const opened = started(
      who(W, 20, "wizard", ["haste", "fireball"]),
      who(A, 10, "fighter"),
      who(B, 5, "fighter"),
    );
    const hasted = play(opened, cast(opened, "haste"), {
      targetChoice: (hole) => knownWillingSpellTargetFill(hole, "haste", W, B),
    }).session;
    const turn = nextTurnOf(hasted, W);
    const { session, log } = play(
      turn,
      cast(turn, "fireball"),
      {
        savingThrowOutcome: allFail(W, W, A),
        rolledDice: (hole) => dice(hole, ONES),
        concentrationSavingThrow: loses,
      },
      { restore },
    );

    expect(log).toEqual([
      "savingThrowOutcome",
      "rolledDice",
      "concentrationSavingThrow",
    ]);
    expect([hp(session, W), hp(session, A)]).toEqual([32, 32]);
    expect(conditionsOf(session, B)).toContain("incapacitated");
    expect(slotsSpent(session, W)).toBe(2);
  });

  test("Fireball drops its caster, and a creature it hurt still answers", () => {
    // A190: the spell goes on. rules-glossary.md:1513: the Unconscious caster
    // fails the Dexterity save against the Rebuke.
    const opened = started(
      who(W, 20, "wizard", ["fireball"], { currentHp: 5 }),
      rebuker(A, 10),
      who(B, 5, "fighter"),
    );
    const { session, asked } = play(
      opened,
      cast(opened, "fireball"),
      {
        savingThrowOutcome: areaThenCaster(allFail(W, W, A, B)),
        rolledDice: (hole, nth) => dice(hole, nth === 0 ? ONES : [1, 1]),
      },
      { restore, onWindow: reacting(A) },
    );

    expect([lifeOf(session, W), hp(session, A), hp(session, B)]).toEqual([
      "dying, 1 failed",
      32,
      32,
    ]);
    const rebuke = asked.filter(({ kind }) => kind === "savingThrowOutcome")[1];
    expect(rebuke).toMatchObject({
      targetAutomaticFailures: [{ targetId: W }],
    });
  });

  test("Hypnotic Pattern that holds its caster holds nobody", () => {
    // spells.md:3255: "While Charmed, the creature has the Incapacitated
    // condition". rules-glossary.md:459: that ends Concentration.
    const opened = started(
      who(W, 20, "wizard", ["hypnotic_pattern"]),
      who(A, 10, "fighter"),
      who(B, 5, "fighter"),
    );
    const cube = (caster: "fails" | "succeeds") =>
      play(
        opened,
        cast(opened, "hypnotic_pattern"),
        { savingThrowOutcome: inArea(W, [W, caster], [A, "fails"]) },
        { restore },
      ).session;

    const held = cube("fails");
    expect(concentrates(held, W)).toBe(false);
    expect([conditionsOf(held, W), conditionsOf(held, A)]).toEqual([[], []]);
    expect(slotsSpent(held, W)).toBe(1);
    expect(conditionsOf(cube("succeeds"), A)).toContain("charmed");
  });
});

describe.each(MODES)("refused lists, %s", (_mode, restore) => {
  test("Burning Hands spends nothing until the list is right", () => {
    const opened = started(
      burner(),
      who(A, 10, "fighter"),
      who(B, 5, "fighter"),
    );
    const failed = (targetId: CombatantId): BattleSavingThrowOutcome => ({
      targetId,
      succeeded: false,
      withoutRoll: true,
    });
    const submit = (
      affectedTargetIds: readonly CombatantId[],
      saved: readonly CombatantId[],
    ) =>
      play(
        opened,
        cast(opened, "burning_hands"),
        {
          savingThrowOutcome: (hole) => ({
            kind: hole.kind,
            holeId: hole.holeId,
            value: {
              area: { originAnchorId: W, affectedTargetIds },
              outcomes: saved.map(failed),
            },
          }),
          rolledDice: (hole) => dice(hole, [3, 3, 2]),
        },
        { restore },
      ).session;

    expect(() => submit([A, A], [A, A])).toThrow("must not duplicate");
    expect(() => submit([A, B], [A])).toThrow("must cover every");
    expect(() => submit([A, C], [A, C])).toThrow("in this battle");
    expect(slotsSpent(opened, W)).toBe(0);
    const session = submit([A, B], [A, B]);
    expect([hp(session, A), hp(session, B)]).toEqual([32, 32]);
    expect(slotsSpent(session, W)).toBe(1);
  });
});

describe.each(MODES)("0 Hit Points in an area, %s", (_mode, restore) => {
  test("each of two Orcs has its own Relentless Endurance", () => {
    const orc = (id: CombatantId, initiative: number) =>
      who(id, initiative, "fighter", [], { currentHp: 5, ...relentless() });
    const { session, asked } = burned(
      started(burner(), orc(A, 10), orc(B, 5)),
      restore,
      [A, B],
      [],
      { attackDamageDisposition: firstEndures },
    );

    expect(
      asked.flatMap((hole) =>
        hole.kind === "attackDamageDisposition" ? [hole.targetId] : [],
      ),
    ).toEqual([A, B]);
    expect([lifeOf(session, A), lifeOf(session, B)]).toEqual([
      1,
      "dying, 0 failed",
    ]);
  });

  test("a dying creature fails a Death Saving Throw, and a dead one changes nothing", () => {
    // playing-the-game.md:1241.
    const opened = started(
      who(W, 20, "wizard", ["burning_hands", "fireball"]),
      who(A, 10, "fighter", [], { currentHp: 6 }),
      who(B, 9, "fighter", [], { currentHp: 6, maxHp: 6 }),
      who(C, 5, "fighter"),
    );
    const down = play(opened, cast(opened, "fireball"), {
      savingThrowOutcome: allFail(W, A, B),
      rolledDice: (hole) => dice(hole, TWOS),
    }).session;
    expect([lifeOf(down, A), lifeOf(down, B)]).toEqual([
      "dying, 0 failed",
      "dead",
    ]);
    const turn = nextTurnOf(down, W, {
      deathSavingThrow: (hole) => deathSave(hole, 10),
    });
    const { session } = burned(turn, restore, [A, B, C]);

    expect([lifeOf(session, A), lifeOf(session, B), hp(session, C)]).toEqual([
      "dying, 1 failed",
      "dead",
      32,
    ]);
  });

  test("Massive Damage goes by each creature's own maximum", () => {
    // playing-the-game.md:1221: 16 damage leaves 11 over at 5 Hit Points.
    const opened = started(
      who(W, 20, "wizard", ["fireball"]),
      who(A, 10, "fighter", [], { currentHp: 5, maxHp: 8 }),
      who(B, 5, "fighter", [], { currentHp: 5 }),
    );
    const { session } = play(
      opened,
      cast(opened, "fireball"),
      {
        savingThrowOutcome: allFail(W, A, B),
        rolledDice: (hole) => dice(hole, TWOS),
      },
      { restore },
    );

    expect([lifeOf(session, A), lifeOf(session, B)]).toEqual([
      "dead",
      "dying, 0 failed",
    ]);
  });

  test("Dark One's Blessing for two kills comes before the Rebuke", () => {
    // classes.md:9747: Charisma modifier 3 plus Warlock level 3.
    const unit = unitLibrary.requireUnit("warlock_dark_ones_blessing");
    const levels = [{ className: "warlock", level: classLevel(3) }] as const;
    const opened = started(
      who(W, 20, "warlock", ["burning_hands"], {
        classLevels: levels,
        characterUnitRefs: [supportedBattleUnitRef(unit)],
        unitFeatures: [characterBattleFeatureInitForTest(unit, levels)],
        knownLanguages: ["Common"],
        d20Statistics: testCharacterD20Statistics({ cha: 16 }),
      }),
      who(A, 10, "fighter", [], { currentHp: 5 }),
      who(B, 9, "fighter", [], { currentHp: 5 }),
      rebuker(C, 5),
    );
    const { session, log } = burned(opened, restore, [A, B, C], [C], {
      damageRelationshipDecisions: ({ kind, holeId, questions }) => ({
        kind,
        holeId,
        answers: [
          { questionId: questions[0].questionId, answer: true },
          ...questions
            .slice(1)
            .map(({ questionId }) => ({ questionId, answer: true })),
        ],
      }),
      temporaryHitPointChoice: ({ kind, holeId }) => ({
        kind,
        holeId,
        value: "keepExisting",
      }),
    });

    expect(log).toEqual([
      "savingThrowOutcome",
      "rolledDice",
      "damageRelationshipDecisions",
      "damageRelationshipDecisions",
      "temporaryHitPointChoice",
      WINDOW,
      "savingThrowOutcome",
      "rolledDice",
    ]);
    // 20 damage: 6 Temporary Hit Points, and then 14 Hit Points.
    expect([hp(session, W), tempHp(session, W)]).toEqual([26, 0]);
  });
});

describe.each(MODES)("Reactions to one area, %s", (_mode, restore) => {
  test("a creature that the area drops has no Reaction, and the next one has", () => {
    const { session, log } = burned(
      started(burner(), rebuker(A, 10, { currentHp: 5 }), rebuker(B, 5)),
      restore,
      [A, B],
      [A, B],
    );

    expect(log.filter((entry) => entry === WINDOW)).toHaveLength(1);
    expect([slotsSpent(session, A), slotsSpent(session, B)]).toEqual([0, 1]);
  });

  test("a creature that shared damage drops has none either", () => {
    // A takes 8 of 10 itself, and then the 4 that B takes.
    const { session, log } = burned(
      bonded(
        started(
          who(A, 30, "warlock", ["hellish_rebuke", "warding_bond"], {
            currentHp: 10,
          }),
          burner(),
          who(B, 5, "fighter"),
        ),
        A,
        B,
      ),
      restore,
      [A, B],
      [A],
    );

    expect(log).toEqual(["savingThrowOutcome", "rolledDice"]);
    expect([lifeOf(session, A), hp(session, B)]).toEqual([
      "dying, 0 failed",
      36,
    ]);
  });

  test("the first Rebuke takes the second one's Reaction through Warding Bond", () => {
    // B warded W. A's Rebuke deals W 10 and so B 10, who has 9 left.
    const { session, log } = burned(
      bonded(
        started(
          who(B, 30, "warlock", ["hellish_rebuke", "warding_bond"], {
            currentHp: 17,
          }),
          burner(),
          rebuker(A, 10),
        ),
        B,
        W,
      ),
      restore,
      [A, B],
      [A, B],
    );

    expect(log.filter((entry) => entry === WINDOW)).toHaveLength(1);
    expect([hp(session, W), lifeOf(session, B)]).toEqual([
      30,
      "dying, 0 failed",
    ]);
  });

  test("an Orc caster endures the first Rebuke and falls to the second", () => {
    const { session, log } = burned(
      started(
        burner({ currentHp: 15, ...relentless() }),
        rebuker(A, 10),
        rebuker(B, 5),
      ),
      restore,
      [A, B],
      [A, B],
      { attackDamageDisposition: firstEndures },
    );

    expect(
      log.filter((entry) => entry === "attackDamageDisposition"),
    ).toHaveLength(1);
    expect(lifeOf(session, W)).toBe("dying, 0 failed");
  });

  test.each([
    ["lost", loses, 0],
    ["kept", keeps, 1],
  ] as const)(
    "Haste %s in the area decides whether its target may react",
    (_result, save, windows) => {
      // spells.md, "Haste": when it ends, the target is Incapacitated.
      const opened = started(
        who(A, 30, "wizard", ["haste"]),
        burner(),
        rebuker(B, 10),
      );
      const hasted = play(opened, cast(opened, "haste"), {
        targetChoice: (hole) =>
          knownWillingSpellTargetFill(hole, "haste", A, B),
      }).session;
      const { log } = burned(endTurn(hasted).session, restore, [A, B], [], {
        concentrationSavingThrow: save,
      });

      expect(log.filter((entry) => entry === WINDOW)).toHaveLength(windows);
    },
  );

  test("Magic Missile at two creatures: one Shields, the other doesn't", () => {
    // spells.md:4915: "you take no damage from Magic Missile".
    const opened = started(
      who(W, 20, "wizard", ["magic_missile"]),
      who(A, 10, "wizard", ["shield"]),
      who(B, 5, "wizard", ["shield"]),
    );
    const { session, log } = play(
      opened,
      cast(opened, "magic_missile"),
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
        rolledDice: (hole) => dice(hole, [2], [2, 2]),
      },
      { restore, onWindow: reacting(A) },
    );

    expect(log).toEqual([
      "spellTargetAllocation",
      "window:spellCast",
      "window:spellCast",
      "rolledDice",
    ]);
    expect([hp(session, A), hp(session, B)]).toEqual([40, 34]);
    expect([slotsSpent(session, A), slotsSpent(session, B)]).toEqual([1, 0]);
  });

  test("a released Burning Hands uses up the second creature's Reaction", () => {
    // W's Fireball hurts A and B. A's cone hurts W and B. B answers A.
    const opened = started(
      who(A, 20, "wizard", ["burning_hands"]),
      who(W, 15, "wizard", ["fireball"]),
      rebuker(B, 5),
    );
    const turn = endTurn(
      play(opened, cast(opened, "burning_hands", "afterDamage"), {}).session,
    ).session;
    const { session, log } = play(
      turn,
      cast(turn, "fireball"),
      {
        savingThrowOutcome: (hole, nth) =>
          nth === 0
            ? allFail(W, A, B)(hole)
            : nth === 1
              ? allFail(A, W, B)(hole)
              : failsAlone(A)(hole),
        rolledDice: (hole, nth) =>
          dice(hole, nth === 0 ? ONES : nth === 1 ? [1, 1, 1] : [1, 1]),
        concentrationSavingThrow: keeps,
      },
      { restore, onWindow: releasing(A, B) },
    );

    expect(log.filter((entry) => entry === WINDOW)).toHaveLength(2);
    expect([W, A, B].map((id) => hp(session, id))).toEqual([37, 30, 29]);
    expect(slotsSpent(session, B)).toBe(1);
  });

  test.each([
    ["first", [C, A, B]],
    ["last", [A, B, C]],
  ] as const)(
    "a familiar that the area drops %s leaves both Rebukes and the turn",
    (_place, caught) => {
      const opened = withCat(
        started(burner(), rebuker(A, 10), rebuker(B, 5)),
        A,
        C,
      );
      const { session } = burned(opened, restore, caught, [A, B]);

      expect(session.state.combatants.has(C)).toBe(false);
      // 40 less two Rebukes of 20.
      expect(lifeOf(session, W)).toBe("dying, 0 failed");
      expect(actorOf(session)).toBe(W);
      expect(actorOf(endTurn(session).session)).toBe(A);
    },
  );

  test("a steed is hurt and then leaves with the Paladin whom the area killed", () => {
    // spells.md:2316: "The steed disappears if it drops to 0 Hit Points or if
    // you die."
    const opened = started(
      who(A, 20, "paladin", ["find_steed"], { currentHp: 3, maxHp: 10 }),
      who(W, 15, "wizard", ["fireball"]),
      rebuker(B, 5),
    );
    const mounted = play(opened, cast(opened, "find_steed"), {
      summonedCreaturePlacement: (hole) =>
        summonedCreaturePlacementFill(hole, { combatantId: C }),
    }).session;
    const turn = nextTurnOf(mounted, W);
    const { session } = play(
      turn,
      cast(turn, "fireball"),
      {
        savingThrowOutcome: areaThenCaster(allFail(W, A, C, B)),
        rolledDice: (hole, nth) => dice(hole, nth === 0 ? TWOS : [1, 1]),
      },
      { restore, onWindow: reacting(B) },
    );

    expect(lifeOf(session, A)).toBe("dead");
    expect(session.state.combatants.has(C)).toBe(false);
    expect([hp(session, B), hp(session, W)]).toEqual([24, 38]);
  });
});

describe.each(MODES)(
  "spells held on several creatures, %s",
  (_mode, restore) => {
    test("damage wakes both sleepers, and Sleep has nothing left to hold", () => {
      // spells.md:5020: "The spell ends on a target if it takes damage". A85.
      const opened = started(
        who(W, 20, "wizard", ["sleep", "burning_hands"]),
        who(A, 10, "fighter"),
        who(B, 5, "fighter"),
      );
      const drowsy = play(opened, cast(opened, "sleep"), {
        savingThrowOutcome: allFail(W, A, B),
      }).session;
      const onATurn = endTurn(drowsy).session;
      const onBTurn = endTurn(onATurn, {
        savingThrowOutcome: failsAlone(A),
      }).session;
      const asleep = endTurn(onBTurn, {
        savingThrowOutcome: failsAlone(B),
      }).session;
      expect(conditionsOf(asleep, A)).toContain("unconscious");
      expect(conditionsOf(asleep, B)).toContain("unconscious");
      const { session, asked } = burned(asleep, restore, [A, B]);

      // rules-glossary.md:1513: both fail the Dexterity save automatically.
      expect(asked[0]).toMatchObject({
        targetAutomaticFailures: [{ targetId: A }, { targetId: B }],
      });
      expect([hp(session, A), hp(session, B)]).toEqual([32, 32]);
      expect(conditionsOf(session, A)).toEqual(["prone"]);
      expect(conditionsOf(session, B)).toEqual(["prone"]);
      expect(concentrates(session, W)).toBe(false);
    });

    test("damage frees the two it hurts from Hypnotic Pattern, and not the third", () => {
      // spells.md:3257.
      const opened = started(
        burner(),
        who(A, 10, "wizard", ["hypnotic_pattern"]),
        who(B, 5, "fighter"),
        who(C, 4, "fighter"),
      );
      const turn = nextTurnOf(opened, A);
      const held = nextTurnOf(
        play(turn, cast(turn, "hypnotic_pattern"), {
          savingThrowOutcome: allFail(A, B, C),
        }).session,
        W,
      );
      const { session } = burned(held, restore, [B], [], {
        savingThrowOutcome: inArea(W, [B, "succeeds"]),
      });

      expect([hp(session, B), conditionsOf(session, B)]).toEqual([36, []]);
      expect(conditionsOf(session, C)).toContain("charmed");
      expect(concentrates(session, A)).toBe(true);
    });

    test.each([
      ["fails", false],
      ["succeeds", true],
    ] as const)(
      "Bless on both: its Cleric %s against Sleep, and the other's next save shows it",
      (result, stillBlessed) => {
        // The Cleric's Incapacitated condition ends its Concentration.
        const opened = started(
          who(A, 30, "cleric", ["bless"]),
          who(W, 20, "wizard", ["sleep"]),
          who(B, 5, "fighter"),
        );
        const turn = endTurn(
          play(opened, cast(opened, "bless"), {
            spellTargetList: (hole) =>
              spellTargetListFill(hole, A, "bless", [A, B]),
          }).session,
        ).session;
        const drowsy = play(
          turn,
          cast(turn, "sleep"),
          { savingThrowOutcome: inArea(W, [A, result], [B, "fails"]) },
          { restore },
        );
        const ended = endTurn(drowsy.session, {}, { restore }).session;
        const second = endTurn(
          ended,
          { savingThrowOutcome: failsAlone(B) },
          { restore },
        );
        const blessed = (played: typeof second) =>
          askedOf(played, "savingThrowOutcome").flatMap((hole) =>
            "targetBonuses" in hole
              ? hole.targetBonuses.map(({ targetId }) => targetId)
              : [],
          );

        expect(blessed(drowsy)).toEqual([A, B]);
        expect(blessed(second)).toEqual(stillBlessed ? [B] : []);
      },
    );

    test("Protection from Energy halves a Fireball until its caster loses it", () => {
      const opened = started(
        who(A, 30, "druid", ["protection_from_energy"]),
        who(W, 20, "wizard", ["fireball"]),
        who(B, 5, "fighter"),
      );
      const turn = endTurn(
        play(opened, cast(opened, "protection_from_energy"), {
          targetChoice: (hole) =>
            knownWillingSpellTargetFill(hole, "protection_from_energy", A, B),
          damageTypeChoice: (hole) => damageTypeChoiceFill(hole, "fire"),
        }).session,
      ).session;
      for (const [caught, bsHitPoints] of [
        [[A, B], 32],
        [[B, A], 36],
      ] as const) {
        const { session } = play(
          turn,
          cast(turn, "fireball"),
          {
            savingThrowOutcome: allFail(W, ...caught),
            simultaneousDamageOrder: inOrder(...caught),
            rolledDice: (hole) => dice(hole, ONES),
            concentrationSavingThrow: loses,
          },
          { restore },
        );

        expect([hp(session, A), hp(session, B)]).toEqual([32, bsHitPoints]);
        expect(concentrates(session, A)).toBe(false);
        expect(effectKinds(session, B)).toEqual([]);
      }
    });

    test("Sanctuary doesn't keep an area off, and ends when its creature casts one", () => {
      // spells.md:4709.
      const opened = started(
        who(A, 30, "cleric", ["sanctuary"]),
        burner(),
        who(B, 5, "fighter"),
      );
      const warding = (targetId: CombatantId) =>
        endTurn(
          play(opened, cast(opened, "sanctuary"), {
            spellTargetList: (hole) =>
              spellTargetListFill(hole, A, "sanctuary", [targetId]),
          }).session,
        ).session;
      const { session, log } = burned(warding(A), restore, [A, B]);

      expect(log).toEqual(["savingThrowOutcome", "rolledDice"]);
      expect([hp(session, A), effectKinds(session, A)]).toEqual([
        32,
        ["targetingSaveInterdiction"],
      ]);
      const caster = warding(W);
      expect(effectKinds(caster, W)).toEqual(["targetingSaveInterdiction"]);
      expect(effectKinds(burned(caster, restore, [B]).session, W)).toEqual([]);
    });
  },
);

describe.each(MODES)("one roll and two areas, %s", (_mode, restore) => {
  test("Acid Splash hurts the one that fails, from one roll", () => {
    // spells.md:284.
    const opened = started(
      who(W, 20, "wizard", [], {}, ["acid_splash"]),
      who(A, 10, "fighter"),
      who(B, 5, "fighter"),
    );
    const { session, log } = play(
      opened,
      cast(opened, "acid_splash"),
      {
        savingThrowOutcome: inArea(W, [A, "fails"], [B, "succeeds"]),
        rolledDice: (hole) => dice(hole, [3, 4]),
      },
      { restore },
    );

    expect(log).toEqual(["savingThrowOutcome", "rolledDice"]);
    expect([hp(session, A), hp(session, B)]).toEqual([33, 40]);
  });

  test("Magic Missile on both ends of a Warding Bond", () => {
    // Two darts of 4 at A, one at B, which takes 2 and gives A 2.
    const turn = bonded(
      started(
        who(A, 30, "cleric", ["warding_bond"]),
        who(W, 20, "wizard", ["magic_missile"]),
        who(B, 5, "fighter"),
      ),
      A,
      B,
    );
    const { session } = play(
      turn,
      cast(turn, "magic_missile"),
      {
        spellTargetAllocation: (hole) =>
          spellTargetAllocationFill(
            hole,
            [
              { targetId: A, count: 2 },
              { targetId: B, count: 1 },
            ],
            W,
          ),
        rolledDice: (hole) => dice(hole, [3, 3], [3]),
      },
      { restore },
    );

    expect([hp(session, A), hp(session, B)]).toEqual([30, 38]);
  });

  test("Thunderwave pushes a creature into a Web, which asks its save at once", () => {
    // spells.md, "Web": "The first time a creature enters the webs on a turn".
    const opened = started(
      who(C, 30, "wizard", ["web"]),
      who(W, 20, "wizard", ["thunderwave"]),
      who(A, 10, "fighter"),
    );
    const turn = endTurn(
      play(opened, cast(opened, "web"), {
        spellAreaChoice: (hole) => webAreaFill(hole),
      }).session,
    ).session;
    const pushed = play(
      turn,
      cast(turn, "thunderwave"),
      {
        savingThrowOutcome: allFail(W, A),
        rolledDice: (hole) => dice(hole, [2, 2]),
      },
      { restore },
    ).session;
    const enters = discoverBattleActs(pushed).find(
      ({ subject }) =>
        subject.tag === "runtimeCommand" &&
        subject.command === "persistentAreaSaveConditionEscapeSave" &&
        subject.actorId === A &&
        subject.trigger === "entersArea",
    );
    if (enters === undefined) throw new Error("Expected Web's save.");
    const { session } = play(
      pushed,
      enters.subject,
      { savingThrowOutcome: failsAlone(A) },
      { restore },
    );

    expect(actorOf(session)).toBe(W);
    expect(hp(session, A)).toBe(36);
    expect(conditionsOf(session, A)).toContain("restrained");
  });

  test("Spirit Guardians and then Moonbeam at one turn's end: the second is a failed Death Saving Throw", () => {
    // spells.md:3976, 5160; playing-the-game.md:1241.
    const opened = started(
      who(C, 30, "druid", ["moonbeam"]),
      who(W, 20, "cleric", ["spirit_guardians"]),
      who(A, 10, "fighter", [], { currentHp: 5 }),
    );
    const lit = endTurn(
      play(opened, cast(opened, "moonbeam"), {
        spellAreaChoice: (hole) => moonbeamAreaFill(hole),
      }).session,
    ).session;
    const guarded = endTurn(
      play(lit, cast(lit, "spirit_guardians"), {
        spellAreaChoice: (hole) => spiritGuardiansAreaFill(hole),
        damageTypeChoice: (hole) => damageTypeChoiceFill(hole, "radiant"),
      }).session,
    ).session;
    const [aura] = snapshotBattle(guarded.state).emanationAuras;
    if (aura === undefined) throw new Error("Expected the Emanation.");
    const inside = play(
      guarded,
      {
        tag: "runtimeCommand",
        actorId: A,
        command: "reportEmanationAuraMembers",
        originId: aura.originId,
        auraRef: aura.auraRef,
        memberIds: [A],
      },
      {},
    ).session;
    const report = (
      session: BattleRuntimeSession,
      command: "persistentAreaSaveDamageSave" | "movableZoneSave",
    ) => {
      const act = discoverBattleActs(session).find(
        ({ subject }) =>
          subject.tag === "runtimeCommand" &&
          subject.command === command &&
          subject.actorId === A &&
          (subject.command === "movableZoneSave"
            ? subject.trigger === "endsTurnInArea"
            : subject.command === "persistentAreaSaveDamageSave" &&
              subject.areaMembershipTrigger.kind === "turnEndInArea"),
      );
      if (act === undefined) throw new Error(`Expected ${command}.`);
      return play(
        session,
        act.subject,
        {
          savingThrowOutcome: failsAlone(A),
          rolledDice: (hole) =>
            dice(hole, command === "movableZoneSave" ? [4, 4] : [2, 2, 2]),
        },
        { restore },
      ).session;
    };
    const hurt = report(inside, "persistentAreaSaveDamageSave");
    expect([lifeOf(hurt, A), actorOf(hurt)]).toEqual(["dying, 0 failed", A]);

    expect(lifeOf(report(hurt, "movableZoneSave"), A)).toBe("dying, 1 failed");
  });
});
