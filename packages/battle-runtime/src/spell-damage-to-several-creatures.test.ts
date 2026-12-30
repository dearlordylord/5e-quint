// One spell damages several creatures with one roll. Each takes its damage on
// the battle that the damage before it left. Record and rules text:
// docs/design/battle-execution/experiments/counterexamples/areas/one-roll-several-creatures.md
import { describe, expect, test } from "vitest";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import type { BattleFill } from "./battle-state-execution.ts";
import {
  damageRollFill,
  resolveBattleSubject,
  spellTargetAllocationFill,
  targetFill,
} from "./battle-runtime.test-support.ts";
import {
  A,
  B,
  W,
  allFail,
  askedOf,
  attack,
  bonded,
  cast,
  concentrates,
  dice,
  endTurn,
  failsAlone,
  hp,
  inArea,
  inOrder,
  keeps,
  lifeOf,
  loses,
  nextTurnOf,
  play,
  reacting,
  relentless,
  started,
  who,
  type Answers,
  type Ask,
  type Played,
  type Seed,
} from "./hunt-areas-table.test-support.ts";
import type { CombatantId } from "./identity.ts";
import {
  damageTypeChoiceFill,
  knownWillingSpellTargetFill,
  spellManufacturedMetalObjectTargetFill,
  spellObjectContactTargetsFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { attackDamageDispositionFill } from "./unit-profile-admission-creature-fixture.test-support.ts";

type Order = readonly [CombatantId, CombatantId];
const A_FIRST: Order = [A, B];
const B_FIRST: Order = [B, A];

/** Each scene runs straight through, and saved and restored at each pause. */
const MODES = [
  ["live", false],
  ["restored", true],
] as const;

/** W casts a spell at both in this order. `rest` answers what comes of it. */
type Strike = (
  session: BattleRuntimeSession,
  order: Order,
  rest?: Answers,
  options?: Parameters<typeof play>[3],
) => Played;

const area =
  (spellId: "burning_hands" | "fireball", roll: readonly number[]): Strike =>
  (session, order, rest = {}, options) =>
    play(
      session,
      cast(session, spellId),
      {
        savingThrowOutcome: allFail(W, ...order),
        rolledDice: (hole) => dice(hole, [...roll]),
        ...rest,
      },
      options,
    );

const burningHands = area("burning_hands", [3, 3, 2]);

/** The shard misses A, and its burst catches both. */
const iceKnife: Strike = (session, order, rest = {}, options) =>
  play(
    session,
    cast(session, "ice_knife"),
    {
      targetChoice: (hole) => targetFill(hole, A),
      attackRoll: (hole) => attack(hole, 1),
      savingThrowOutcome: allFail(A, ...order),
      rolledDice: (hole) => dice(hole, [4, 4]),
      ...rest,
    },
    options,
  );

/** One dart at A and two at B: 4 and 8 damage. */
const dartsAt = (targetId: CombatantId) => (targetId === A ? 1 : 2);
const magicMissile: Strike = (session, order, rest = {}, options) =>
  play(
    session,
    cast(session, "magic_missile"),
    {
      spellTargetAllocation: (hole) =>
        spellTargetAllocationFill(
          hole,
          order.map((targetId) => ({ targetId, count: dartsAt(targetId) })),
          W,
        ),
      rolledDice: (hole) =>
        dice(
          hole,
          ...order.map((targetId) =>
            Array.from({ length: dartsAt(targetId) }, () => 3),
          ),
        ),
      ...rest,
    },
    options,
  );

/** Both touch the metal. */
const heatMetal: Strike = (session, order, rest = {}, options) =>
  play(
    session,
    cast(session, "heat_metal"),
    {
      objectTargetChoice: (hole) =>
        spellManufacturedMetalObjectTargetFill({
          hole,
          spellId: "heat_metal",
          casterId: W,
        }),
      objectContactTargets: (hole) =>
        spellObjectContactTargetsFill({ hole, targetIds: order }),
      rolledDice: (hole) => dice(hole, [4, 4]),
      ...rest,
    },
    options,
  );

const STRIKES = [
  ["Burning Hands", burningHands],
  ["Fireball", area("fireball", [1, 1, 1, 1, 1, 1, 1, 1])],
  ["the burst of Ice Knife", iceKnife],
  ["Magic Missile", magicMissile],
  ["Heat Metal", heatMetal],
] as const;

const CASTS = [
  "burning_hands",
  "fireball",
  "ice_knife",
  "magic_missile",
  "heat_metal",
];

type Rest = Partial<Seed>;

/** A Cleric that may have warded B. It is W's turn. */
const opened = (
  a: Rest = {},
  b: Rest = {},
  spells: {
    readonly a?: readonly string[];
    readonly b?: readonly string[];
  } = {},
) =>
  started(
    who(A, 30, "cleric", ["warding_bond", ...(spells.a ?? [])], a),
    who(W, 20, "wizard", CASTS, { currentHp: 40 }),
    who(B, 5, "warlock", spells.b ?? [], b),
  );
const warded = (...scene: Parameters<typeof opened>) =>
  bonded(opened(...scene), A, B);

/** A casts the spell first and ends its turn. */
const holding = (
  session: BattleRuntimeSession,
  spellId: string,
  answers: Answers,
) => endTurn(play(session, cast(session, spellId), answers).session).session;

const answersTrait =
  (wanted: "zeroHitPointReplacement" | "ordinaryDamage") =>
  (hole: Ask<"attackDamageDisposition">) => {
    const choice = hole.choices.find(({ kind }) => kind === wanted);
    if (choice === undefined) throw new Error(`Expected ${wanted}.`);
    return attackDamageDispositionFill(hole, choice);
  };
const endures: Answers = {
  attackDamageDisposition: answersTrait("zeroHitPointReplacement"),
};
const declines: Answers = {
  attackDamageDisposition: answersTrait("ordinaryDamage"),
};

const lives = ({ session }: Played) => [lifeOf(session, A), lifeOf(session, B)];
const traitOffers = (played: Played) =>
  askedOf(played, "attackDamageDisposition").map(({ targetId }) => targetId);
const windows = ({ log }: Played) =>
  log.filter((question) => question.startsWith("window:")).length;

describe.each(MODES)(
  "one roll damages several creatures, %s",
  (_mode, restore) => {
    const run = (
      strike: Strike,
      session: BattleRuntimeSession,
      order: Order,
      rest?: Answers,
      onWindow?: NonNullable<Parameters<typeof play>[3]>["onWindow"],
    ) =>
      strike(
        session,
        order,
        { simultaneousDamageOrder: inOrder(...order), ...rest },
        {
          restore,
          ...(onWindow === undefined ? {} : { onWindow }),
        },
      );

    describe.each(STRIKES)("%s", (_name, strike) => {
      test("a bond that the first damage ends protects nobody", () => {
        const session = warded({ currentHp: 4 });

        expect(lives(run(strike, session, A_FIRST))).toEqual([
          "dying, 0 failed",
          32,
        ]);
      });

      test("a creature that shares damage is hurt by it before its own", () => {
        const session = warded({ currentHp: 4 });

        expect(lives(run(strike, session, B_FIRST))).toEqual([
          "dying, 1 failed",
          36,
        ]);
      });

      test("an Orc endures its own and its shared damage together", () => {
        const own = strike === magicMissile ? 4 : 8;
        const session = warded({ currentHp: own + 2, ...relentless() });
        for (const order of [A_FIRST, B_FIRST]) {
          const played = run(strike, session, order, endures);

          expect(traitOffers(played)).toEqual([A]);
          expect(lives(played)).toEqual([1, 36]);
        }
      });
    });

    test("a bond that lasts halves and shares in either order", () => {
      for (const order of [A_FIRST, B_FIRST])
        expect(lives(run(burningHands, warded(), order))).toEqual([28, 36]);
    });

    test("Temporary Hit Points go first, and the Orc is asked when they are gone", () => {
      const session = warded({ currentHp: 4, tempHp: 6, ...relentless() });
      for (const order of [A_FIRST, B_FIRST]) {
        const played = run(burningHands, session, order, endures);

        expect(traitOffers(played)).toEqual([A]);
        expect(lives(played)).toEqual([1, 36]);
      }
    });

    test("an Orc that endures its own damage keeps the bond and falls to the shared part", () => {
      const session = warded({ currentHp: 5, ...relentless() });
      const played = run(burningHands, session, A_FIRST, endures);

      expect(traitOffers(played)).toEqual([A]);
      expect(lives(played)).toEqual(["dying, 0 failed", 36]);
    });

    test("an Orc that declines ends the bond, and the next creature takes it all", () => {
      const session = warded({ currentHp: 5, ...relentless() });
      const played = run(burningHands, session, A_FIRST, declines);

      expect(traitOffers(played)).toEqual([A]);
      expect(lives(played)).toEqual(["dying, 0 failed", 32]);
    });

    test("the damage that has lost its Resistance can kill outright", () => {
      const session = warded(
        { currentHp: 4 },
        { currentHp: 4, maxHp: 4, ...relentless() },
      );
      const killed = run(burningHands, session, A_FIRST, endures);
      const stood = run(burningHands, session, B_FIRST, endures);

      expect(traitOffers(killed)).toEqual([]);
      expect(lives(killed)).toEqual(["dying, 0 failed", "dead"]);
      expect(traitOffers(stood)).toEqual([B]);
      expect(lives(stood)).toEqual(["dying, 1 failed", 1]);
    });

    test("a creature that the shared part drops can die of its own damage", () => {
      const session = warded({ currentHp: 4, maxHp: 8 });

      expect(lives(run(burningHands, session, A_FIRST))).toEqual([
        "dying, 0 failed",
        32,
      ]);
      expect(lives(run(burningHands, session, B_FIRST))).toEqual(["dead", 36]);
    });

    test.each([
      ["A first, and it loses the spell", A_FIRST, loses, 32],
      ["A first, and it keeps the spell", A_FIRST, keeps, 36],
      ["B first", B_FIRST, loses, 36],
    ] as const)(
      "Protection from Energy lasts as long as its caster's Concentration: %s",
      (_scene, order, concentrationSavingThrow, bsHitPoints) => {
        const session = holding(
          opened({}, {}, { a: ["protection_from_energy"] }),
          "protection_from_energy",
          {
            targetChoice: (hole) =>
              knownWillingSpellTargetFill(hole, "protection_from_energy", A, B),
            damageTypeChoice: (hole) => damageTypeChoiceFill(hole, "fire"),
          },
        );
        const played = run(burningHands, session, order, {
          concentrationSavingThrow,
        });

        expect(askedOf(played, "concentrationSavingThrow")).toHaveLength(1);
        expect(lives(played)).toEqual([32, bsHitPoints]);
      },
    );

    test.each([
      ["Burning Hands", burningHands, "fire"],
      ["the burst of Ice Knife", iceKnife, "cold"],
      ["Heat Metal", heatMetal, "fire"],
    ] as const)(
      "Resistance's die is asked while its caster concentrates: %s",
      (_name, strike, damageType) => {
        const session = started(
          who(A, 30, "druid", [], {}, ["resistance"]),
          who(W, 20, "wizard", CASTS),
          who(B, 5, "fighter"),
        );
        const shielded = holding(session, "resistance", {
          targetChoice: (hole) =>
            knownWillingSpellTargetFill(hole, "resistance", A, B),
          damageTypeChoice: (hole) => damageTypeChoiceFill(hole, damageType),
        });
        const struck = (order: Order) =>
          run(strike, shielded, order, {
            concentrationSavingThrow: loses,
            rolledDice: (hole, nth) =>
              nth > 0
                ? damageRollFill(hole, 3)
                : dice(hole, strike === burningHands ? [3, 3, 2] : [4, 4]),
          });

        expect(askedOf(struck(A_FIRST), "rolledDice")).toHaveLength(1);
        expect(lives(struck(A_FIRST))).toEqual([32, 32]);
        expect(askedOf(struck(B_FIRST), "rolledDice")).toHaveLength(2);
        expect(lives(struck(B_FIRST))).toEqual([32, 35]);
      },
    );

    test("Hideous Laughter asks for a save only while its caster concentrates", () => {
      const session = holding(
        opened({}, {}, { a: ["hideous_laughter"] }),
        "hideous_laughter",
        {
          spellTargetList: (hole) =>
            spellTargetListFill(hole, A, "hideous_laughter", [B]),
          savingThrowOutcome: failsAlone(B),
        },
      );
      const burned = (order: Order) =>
        run(burningHands, session, order, {
          savingThrowOutcome: (hole, nth) =>
            nth === 0 ? allFail(W, ...order)(hole) : failsAlone(B)(hole),
          concentrationSavingThrow: loses,
        }).log;

      expect(burned(A_FIRST)).toEqual([
        "savingThrowOutcome",
        "rolledDice",
        "simultaneousDamageOrder",
        "concentrationSavingThrow",
      ]);
      expect(burned(B_FIRST)).toEqual([
        "savingThrowOutcome",
        "rolledDice",
        "simultaneousDamageOrder",
        "savingThrowOutcome",
        "concentrationSavingThrow",
      ]);
    });

    test("Concentration that the first damage broke is not saved for again", () => {
      const session = nextTurnOf(
        holding(nextTurnOf(warded({}, {}, { a: ["bless"] }), A), "bless", {
          spellTargetList: (hole) => spellTargetListFill(hole, A, "bless", [A]),
        }),
        W,
      );
      for (const order of [A_FIRST, B_FIRST]) {
        const lost = run(burningHands, session, order, {
          concentrationSavingThrow: loses,
        });
        const kept = run(burningHands, session, order, {
          concentrationSavingThrow: keeps,
        });

        expect(askedOf(lost, "concentrationSavingThrow")).toHaveLength(1);
        expect(concentrates(lost.session, A)).toBe(false);
        expect(askedOf(kept, "concentrationSavingThrow")).toHaveLength(2);
        expect(concentrates(kept.session, A)).toBe(true);
        expect([lives(lost), lives(kept)]).toEqual([
          [28, 36],
          [28, 36],
        ]);
      }
    });

    test("an answer that no damage asks for is refused", () => {
      const session = nextTurnOf(
        holding(nextTurnOf(warded({}, {}, { a: ["bless"] }), A), "bless", {
          spellTargetList: (hole) => spellTargetListFill(hole, A, "bless", [A]),
        }),
        W,
      );
      const { asked } = run(burningHands, session, A_FIRST, {
        concentrationSavingThrow: keeps,
      });
      const [area, roll] = asked;
      const [own, shared] = asked.filter(
        ({ kind }) => kind === "concentrationSavingThrow",
      );
      if (area?.kind !== "savingThrowOutcome" || !roll || !own || !shared)
        throw new Error("Expected the area, its roll and two saves.");
      const fills = [allFail(W, ...A_FIRST)(area), dice(roll, [3, 3, 2])];
      const answeredWith = (...saves: readonly BattleFill[]) =>
        resolveBattleSubject({
          state: session.state,
          subject: cast(session, "burning_hands"),
          fills: [...fills, ...saves],
        });

      expect(answeredWith(keeps(own), keeps(shared)).tag).toBe("resolved");
      expect(answeredWith(loses(own)).tag).toBe("resolved");
      expect(answeredWith(loses(own), keeps(shared))).toMatchObject({
        tag: "invalid",
        reason: "invalidFill",
      });
    });

    test("a Concentration save is for the damage that the creature takes", () => {
      const blessing = who(B, 25, "cleric", ["bless"], {
        currentHp: 100,
        maxHp: 100,
      });
      const session = holding(
        bonded(
          started(
            who(A, 30, "cleric", ["warding_bond"], {
              currentHp: 4,
              maxHp: 100,
            }),
            blessing,
            who(W, 20, "wizard", CASTS),
          ),
          A,
          B,
        ),
        "bless",
        {
          spellTargetList: (hole) => spellTargetListFill(hole, B, "bless", [B]),
        },
      );
      const saves = (order: Order) =>
        askedOf(
          run(area("fireball", [6, 6, 6, 6, 6, 6, 6, 6]), session, order, {
            concentrationSavingThrow: keeps,
          }),
          "concentrationSavingThrow",
        ).map(({ combatantId, dc, damageAmount }) => [
          combatantId,
          Number(dc),
          Number(damageAmount),
        ]);

      expect(saves(A_FIRST)).toEqual([[B, 24, 48]]);
      expect(saves(B_FIRST)).toEqual([[B, 12, 24]]);
    });

    test("a creature that the first damage left unprotected still answers with a Rebuke", () => {
      const session = warded({ currentHp: 4 }, {}, { b: ["hellish_rebuke"] });
      for (const [order, bsHitPoints] of [
        [A_FIRST, 32],
        [B_FIRST, 36],
      ] as const) {
        const played = run(
          burningHands,
          session,
          order,
          {
            savingThrowOutcome: (hole, nth) =>
              nth === 0 ? allFail(W, ...order)(hole) : failsAlone(W)(hole),
            rolledDice: (hole, nth) =>
              dice(hole, nth === 0 ? [3, 3, 2] : [10, 10]),
          },
          reacting(B),
        );

        expect(windows(played)).toBe(1);
        expect([hp(played.session, B), hp(played.session, W)]).toEqual([
          bsHitPoints,
          20,
        ]);
      }
    });

    test("two Rebukes come after all the damage, in its order", () => {
      const session = warded(
        {},
        {},
        { a: ["hellish_rebuke"], b: ["hellish_rebuke"] },
      );
      for (const order of [A_FIRST, B_FIRST]) {
        const responders: CombatantId[] = [];
        const played = run(
          burningHands,
          session,
          order,
          {
            savingThrowOutcome: (hole, nth) =>
              nth === 0 ? allFail(W, ...order)(hole) : failsAlone(W)(hole),
            rolledDice: (hole, nth) =>
              dice(hole, nth === 0 ? [3, 3, 2] : [5, 5]),
          },
          (window, state) => {
            responders.push(...window.decisionHole.eligibleResponders);
            return reacting(A, B)(window, state);
          },
        );

        expect(responders).toEqual(order);
        expect([...lives(played), hp(played.session, W)]).toEqual([28, 36, 20]);
      }
    });

    test("damage that a bond would have halved to nothing hurts once the bond is gone", () => {
      const session = warded({ currentHp: 1 }, {}, { b: ["hellish_rebuke"] });
      const singed = (order: Order) =>
        run(area("burning_hands", [1, 1, 1]), session, order, {
          savingThrowOutcome: inArea(
            W,
            ...order.map(
              (id) => [id, id === A ? "fails" : "succeeds"] as const,
            ),
          ),
        });

      expect(lives(singed(A_FIRST))).toEqual(["dying, 0 failed", 39]);
      expect(windows(singed(A_FIRST))).toBe(1);
      expect(lives(singed(B_FIRST))).toEqual(["dying, 0 failed", 40]);
      expect(windows(singed(B_FIRST))).toBe(0);
    });
  },
);
