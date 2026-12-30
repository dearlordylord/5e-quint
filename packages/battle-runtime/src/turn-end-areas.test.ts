// Everything due at one turn's end is settled before Initiative moves on, and it
// moves on once. The expected results were written before the code:
// docs/design/battle-execution/experiments/counterexamples/areas/turn-end-areas.md
import { describe, expect, test } from "vitest";
import { discoverBattleActs } from "./battle-act-composition.ts";
import { subjectEndsTurn } from "./battle-reducer/turn-ending-subject.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import { settleBattleRuntimeTransaction } from "./battle-runtime-transaction.ts";
import {
  battleId,
  startBattleSessionRight,
  statBlockCreatureInit,
} from "./battle-runtime.test-support.ts";
import {
  A,
  B,
  C,
  W,
  actorOf,
  askedOf,
  cast,
  conditionsOf,
  deathSave,
  dice,
  concentrates,
  endTurn,
  failsAlone,
  hp,
  keeps,
  lifeOf,
  loses,
  play,
  rebuker,
  reacting,
  restored,
  saves,
  slotsSpent,
  started,
  who,
  withCat,
  type Answers,
  type Played,
} from "./hunt-areas-table.test-support.ts";
import { battleAreaId, combatantId, type CombatantId } from "./identity.ts";
import {
  damageTypeChoiceFill,
  flamingSphereAreaFill,
  greaseSavingThrowOutcomeFill,
  moonbeamAreaFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";

import { spiritGuardiansAreaFill } from "./resilient-sphere.test-support.ts";

/** Each scene runs straight through, and saved and restored at each pause. */
const MODES = [
  ["live", false],
  ["restored", true],
] as const;

type Ground = "grease" | "flaming_sphere" | "moonbeam";
type Laid = readonly [casterId: CombatantId, ground: Ground];

const W2 = combatantId("second-wizard");
const TWO_ON_FOUR = [4, 4];

const fighter = (currentHp = 40, maxHp = 40) =>
  who(A, 10, "fighter", [], { currentHp, maxHp });
const wizard = () => who(W, 20, "wizard", ["grease", "flaming_sphere"]);
const druid = () => who(C, 15, "druid", ["moonbeam"]);
const next = () => who(B, 5, "fighter");

const turnOf = (session: BattleRuntimeSession, id: CombatantId) => {
  let current = session;
  while (actorOf(current) !== id)
    current = endTurn(current, {
      deathSavingThrow: (h) => deathSave(h, 10),
    }).session;
  return current;
};

/** The casters put the areas down where nobody stands, one on each turn. */
const laid = (opened: BattleRuntimeSession, ...areas: readonly Laid[]) =>
  areas.reduce((session, [casterId, ground]) => {
    const turn = turnOf(session, casterId);
    const areaId = battleAreaId(`${casterId}:${ground}`);
    return endTurn(
      play(turn, cast(turn, ground), {
        spellAreaChoice: (hole) =>
          (ground === "moonbeam" ? moonbeamAreaFill : flamingSphereAreaFill)(
            hole,
            areaId,
          ),
        savingThrowOutcome: (hole) => {
          const fill = greaseSavingThrowOutcomeFill(hole, []);
          if (!("area" in fill.value) || !("areaId" in fill.value.area))
            throw new Error("Expected the Grease's area.");
          return {
            ...fill,
            value: {
              ...fill.value,
              area: { ...fill.value.area, areaId, originAnchorId: casterId },
            },
          };
        },
      }).session,
    ).session;
  }, opened);

/** The reports that this area holds the creature as its turn ends. */
const report = (
  session: BattleRuntimeSession,
  creatureId: CombatantId,
  [casterId, ground]: Laid,
) =>
  discoverBattleActs(session).find(
    ({ subject }) =>
      subjectEndsTurn(subject, creatureId) &&
      "areaId" in subject &&
      subject.areaId === battleAreaId(`${casterId}:${ground}`),
  )?.subject;

const fails = (creatureId: CombatantId): Answers => ({
  savingThrowOutcome: failsAlone(creatureId),
  rolledDice: (hole) => dice(hole, TWO_ON_FOUR),
  deathSavingThrow: (hole) => deathSave(hole, 10),
});

/** The creature fails the save of an area that is still to act. */
const failsIn = (
  session: BattleRuntimeSession,
  creatureId: CombatantId,
  area: Laid,
  restore: boolean,
  answers: Answers = {},
  onWindow: ReturnType<typeof reacting> = reacting(),
): Played => {
  const subject = report(session, creatureId, area);
  if (subject === undefined)
    throw new Error(`Expected ${area.join("'s ")} to be reported.`);
  const played = play(
    session,
    subject,
    { ...fails(creatureId), ...answers },
    { restore, onWindow },
  );
  return restore
    ? { ...played, session: restored(played.session, null).session }
    : played;
};

const failsInEach = (
  session: BattleRuntimeSession,
  creatureId: CombatantId,
  areas: readonly Laid[],
  restore: boolean,
) =>
  areas.reduce(
    (current, area) => failsIn(current, creatureId, area, restore).session,
    session,
  );

const roundOf = (session: BattleRuntimeSession) =>
  Number(session.state.initiative.round);

const outcome = (session: BattleRuntimeSession, id = A) => ({
  life: lifeOf(session, id),
  prone: conditionsOf(session, id).includes("prone"),
  next: actorOf(session),
});

const GREASE: Laid = [W, "grease"];
const SPHERE: Laid = [W, "flaming_sphere"];
const BEAM: Laid = [C, "moonbeam"];

describe.each(MODES)(
  "areas that hold a creature at its turn's end, %s",
  (_m, restore) => {
    const table = () => started(wizard(), druid(), fighter(), next());

    test.each([
      ["1", [GREASE, SPHERE], { life: 32, prone: true, next: B }],
      ["1", [SPHERE, GREASE], { life: 32, prone: true, next: B }],
      ["2", [SPHERE, BEAM], { life: 24, prone: false, next: B }],
      ["2", [BEAM, SPHERE], { life: 24, prone: false, next: B }],
      ["4", [GREASE, SPHERE, BEAM], { life: 24, prone: true, next: B }],
      ["4", [BEAM, GREASE, SPHERE], { life: 24, prone: true, next: B }],
      ["4", [SPHERE, BEAM, GREASE], { life: 24, prone: true, next: B }],
    ] as const)("scene %s: %j all act", (_scene, areas, expected) => {
      const session = turnOf(laid(table(), ...[...areas].sort(byCaster)), A);
      const round = roundOf(session);

      const ended = failsInEach(session, A, areas, restore);

      expect(outcome(ended)).toEqual(expected);
      expect(roundOf(ended)).toBe(round);
    });

    test("scene 3: two castings of one spell share one save", () => {
      const second: Laid = [W2, "flaming_sphere"];
      const session = turnOf(
        laid(
          started(
            wizard(),
            who(W2, 18, "wizard", ["flaming_sphere"]),
            fighter(),
            next(),
          ),
          SPHERE,
          second,
        ),
        A,
      );

      const ended = failsIn(session, A, second, restore);

      expect(askedOf(ended, "savingThrowOutcome")).toHaveLength(1);
      expect(outcome(ended.session)).toEqual({
        life: 32,
        prone: false,
        next: B,
      });
    });

    const between = () => {
      const session = turnOf(laid(table(), GREASE, SPHERE), A);
      return failsIn(session, A, SPHERE, restore).session;
    };

    test("scene 5: End Turn says that no other area holds the creature", () => {
      expect(outcome(endTurn(between(), {}, { restore }).session)).toEqual({
        life: 32,
        prone: false,
        next: B,
      });
    });

    test("scene 6: a turn that is ending has no more actions or movement", () => {
      const before = turnOf(laid(table(), GREASE, SPHERE), A);
      const session = failsIn(before, A, SPHERE, restore).session;

      expect(outcome(session)).toEqual({ life: 32, prone: false, next: A });
      expect(report(session, A, GREASE)).toBeDefined();
      expect(report(session, A, SPHERE)).toBeUndefined();
      const offered = new Set(
        discoverBattleActs(session).map(({ subject }) =>
          JSON.stringify(subject),
        ),
      );
      const spent = discoverBattleActs(before).filter(
        ({ subject }) =>
          subject.tag === "action" ||
          (subject.tag === "runtimeCommand" &&
            (subject.command === "move" || subject.command === "dropProne")),
      );
      expect(spent.length).toBeGreaterThan(2);
      for (const { subject } of spent) {
        expect(offered).not.toContain(JSON.stringify(subject));
        expect(
          settleBattleRuntimeTransaction({
            session,
            transaction: null,
            operation: { kind: "ordinarySubject", subject, fills: [] },
          }).tag,
        ).toBe("invalid");
      }
    });

    test("an area that has acted is not reported again", () => {
      const before = turnOf(laid(table(), GREASE, SPHERE), A);
      const again = report(before, A, SPHERE);
      if (again === undefined) throw new Error("Expected the Sphere's report.");
      const session = failsIn(before, A, SPHERE, restore).session;

      expect(
        settleBattleRuntimeTransaction({
          session,
          transaction: null,
          operation: { kind: "ordinarySubject", subject: again, fills: [] },
        }).tag,
      ).toBe("invalid");
    });

    test("scene 7: a repeated save is asked once, after the areas", () => {
      const opened = laid(
        started(
          wizard(),
          who(C, 15, "druid", ["hold_person"]),
          fighter(),
          next(),
        ),
        GREASE,
        SPHERE,
      );
      const turn = turnOf(opened, C);
      const held = play(turn, cast(turn, "hold_person"), {
        spellTargetList: (hole) =>
          spellTargetListFill(hole, C, "hold_person", [A]),
        savingThrowOutcome: failsAlone(A),
      }).session;
      const session = turnOf(held, A);
      expect(conditionsOf(session, A)).toContain("paralyzed");
      const shakesOff: Answers = {
        savingThrowOutcome: (hole) =>
          hole.ability === "wis"
            ? saves(hole, [{ targetId: A, succeeded: true }])
            : failsAlone(A)(hole),
      };

      const once = failsIn(session, A, SPHERE, restore, shakesOff);
      const twice = failsIn(once.session, A, GREASE, restore, shakesOff);

      const abilities = [once, twice].map((played) =>
        askedOf(played, "savingThrowOutcome").map(({ ability }) => ability),
      );
      expect(abilities).toEqual([["dex"], ["dex", "wis"]]);
      expect(outcome(twice.session)).toEqual({
        life: 32,
        prone: true,
        next: B,
      });
      expect(conditionsOf(twice.session, A)).not.toContain("paralyzed");
    });

    test("scene 8: the second area still acts on a creature that the first drops", () => {
      const session = turnOf(
        laid(started(wizard(), druid(), fighter(8), next()), SPHERE, BEAM),
        A,
      );

      const ended = failsInEach(session, A, [SPHERE, BEAM], restore);

      expect(outcome(ended)).toMatchObject({
        life: "dying, 1 failed",
        next: B,
      });
    });

    test("scene 9: a creature that the first area kills is asked nothing more", () => {
      const session = turnOf(
        laid(started(wizard(), druid(), fighter(1, 7), next()), SPHERE, BEAM),
        A,
      );

      const ended = failsIn(session, A, SPHERE, restore).session;

      expect(outcome(ended)).toMatchObject({ life: "dead", next: B });
      // The next turn has started, with nothing left of the dead creature's.
      expect(ended.state.currentTurnStart).toBe("started");
    });

    test("scene 25: a creature that an area kills makes no repeated save", () => {
      const opened = laid(
        started(
          wizard(),
          who(C, 15, "druid", ["hold_person"]),
          fighter(1, 7),
          next(),
        ),
        SPHERE,
      );
      const turn = turnOf(opened, C);
      const held = play(turn, cast(turn, "hold_person"), {
        spellTargetList: (hole) =>
          spellTargetListFill(hole, C, "hold_person", [A]),
        savingThrowOutcome: failsAlone(A),
      }).session;

      const ended = failsIn(turnOf(held, A), A, SPHERE, restore);

      expect(
        askedOf(ended, "savingThrowOutcome").map(({ ability }) => ability),
      ).toEqual(["dex"]);
      expect(outcome(ended.session)).toMatchObject({ life: "dead", next: B });
    });

    test("scene 22: Spirit Guardians still act after a Sphere", () => {
      const opened = laid(
        started(
          wizard(),
          who(C, 15, "cleric", ["spirit_guardians"]),
          fighter(),
          next(),
        ),
        SPHERE,
      );
      const turn = turnOf(opened, C);
      const session = turnOf(
        play(turn, cast(turn, "spirit_guardians"), {
          spellAreaChoice: (hole) => spiritGuardiansAreaFill(hole),
          damageTypeChoice: (hole) => damageTypeChoiceFill(hole, "radiant"),
        }).session,
        A,
      );
      const guardians = (current: BattleRuntimeSession) =>
        discoverBattleActs(current).find(
          ({ subject }) =>
            subject.actorId === A &&
            subject.tag === "runtimeCommand" &&
            subject.command === "persistentAreaSaveDamageSave" &&
            subject.areaMembershipTrigger.kind === "turnEndInArea",
        )?.subject;

      const once = failsIn(session, A, SPHERE, restore).session;
      const due = guardians(once);
      if (due === undefined) throw new Error("Expected the Emanation's save.");
      const twice = play(
        once,
        due,
        { ...fails(A), rolledDice: (hole) => dice(hole, [2, 2, 2]) },
        { restore },
      ).session;

      expect(outcome(once)).toEqual({ life: 32, prone: false, next: A });
      expect(guardians(twice)).toBeUndefined();
      expect(outcome(endTurn(twice).session)).toEqual({
        life: 26,
        prone: false,
        next: B,
      });
    });

    test("scene 23: Moonbeam that the creature entered this turn is not due again", () => {
      const session = turnOf(laid(table(), GREASE, BEAM), A);
      const atTurnEnd = report(session, A, BEAM);
      if (
        atTurnEnd?.tag !== "runtimeCommand" ||
        atTurnEnd.command !== "movableZoneSave"
      )
        throw new Error("Expected Moonbeam's report.");
      const entered = play(
        session,
        { ...atTurnEnd, trigger: "entersArea" },
        fails(A),
        { restore },
      ).session;

      const ended = failsIn(entered, A, GREASE, restore).session;

      expect(outcome(entered)).toEqual({ life: 32, prone: false, next: A });
      expect(outcome(ended)).toEqual({ life: 32, prone: true, next: B });
    });

    test("scene 13: a Reaction to the first damage leaves the second area due", () => {
      const session = turnOf(
        laid(started(wizard(), druid(), rebuker(A, 10), next()), SPHERE, BEAM),
        A,
      );
      const rebukes = reacting(A);

      const once = failsIn(session, A, SPHERE, restore, {}, rebukes);
      const twice = failsIn(once.session, A, BEAM, restore);

      expect(outcome(twice.session)).toEqual({
        life: 24,
        prone: false,
        next: B,
      });
      expect(slotsSpent(twice.session, A)).toBe(
        once.log.some((entry) => entry.startsWith("window")) ? 1 : 0,
      );
    });
  },
);

describe.each(MODES)(
  "areas of a caster that ends its turn in them, %s",
  (_m, restore) => {
    const OWN: Laid = [A, "flaming_sphere"];
    const inBoth = (currentHp = 40) =>
      turnOf(
        laid(
          started(
            druid(),
            who(A, 10, "wizard", ["flaming_sphere"], { currentHp }),
            next(),
          ),
          BEAM,
          OWN,
        ),
        A,
      );

    test("scene 10: the Sphere that Moonbeam's damage ends asks nothing", () => {
      const ended = failsIn(inBoth(), A, BEAM, restore, {
        concentrationSavingThrow: loses,
      }).session;

      expect(outcome(ended)).toEqual({ life: 32, prone: false, next: B });
      expect(concentrates(ended, A)).toBe(false);
    });

    test("scene 10, control: a kept Concentration keeps the Sphere due", () => {
      const once = failsIn(inBoth(), A, BEAM, restore, {
        concentrationSavingThrow: keeps,
      }).session;
      const twice = failsIn(once, A, OWN, restore, {
        concentrationSavingThrow: keeps,
      }).session;

      expect(actorOf(once)).toBe(A);
      expect(outcome(twice)).toEqual({ life: 24, prone: false, next: B });
    });

    test("scene 11: Moonbeam still acts after the Sphere ended itself", () => {
      const once = failsIn(inBoth(), A, OWN, restore, {
        concentrationSavingThrow: loses,
      }).session;
      const twice = failsIn(once, A, BEAM, restore).session;

      expect(outcome(twice)).toEqual({ life: 24, prone: false, next: B });
    });

    test("scene 12: the Sphere ends with the caster that Moonbeam drops", () => {
      const ended = failsIn(inBoth(8), A, BEAM, restore, {
        concentrationSavingThrow: keeps,
      }).session;

      expect(outcome(ended)).toMatchObject({
        life: "dying, 0 failed",
        next: B,
      });
    });
  },
);

describe.each(MODES)(
  "Command's Grovel beside a Flaming Sphere, %s",
  (_m, restore) => {
    test("scene 14: the turn that the order ends still asks the Sphere's save", () => {
      const opened = laid(
        started(wizard(), who(C, 15, "cleric", ["command"]), fighter(), next()),
        SPHERE,
      );
      const turn = turnOf(opened, C);
      const ordered = endTurn(
        play(turn, cast(turn, "command"), {
          spellTargetList: (hole) =>
            spellTargetListFill(hole, C, "command", [A]),
          compelledBehaviorOptionChoice: (hole) => ({
            kind: hole.kind,
            holeId: hole.holeId,
            value: "grovel",
          }),
          savingThrowOutcome: failsAlone(A),
        }).session,
      ).session;
      const grovel = discoverBattleActs(ordered).find(
        ({ subject }) =>
          subject.tag === "runtimeCommand" &&
          subject.command === "executeCompelledGrovel",
      );
      if (grovel === undefined) throw new Error("Expected the order.");

      const prone = play(ordered, grovel.subject, {}, { restore }).session;
      const ended = failsIn(prone, A, SPHERE, restore).session;

      expect(outcome(ended)).toEqual({ life: 32, prone: true, next: B });
    });
  },
);

describe.each(MODES)(
  "a creature that leaves or falls as its turn ends, %s",
  (_m, restore) => {
    const CAT = combatantId("cat");
    const owner = () => who(A, 12, "wizard");
    const catTable = (
      catInitiative: number,
      ...others: readonly ReturnType<typeof who>[]
    ) =>
      withCat(
        started(wizard(), druid(), owner(), ...others),
        A,
        CAT,
        catInitiative,
      );
    const drops = (session: BattleRuntimeSession, area: Laid) =>
      failsIn(turnOf(session, CAT), CAT, area, restore);

    test.each([
      ["Sphere", SPHERE],
      ["Moonbeam", BEAM],
    ] as const)("scene 15: B's turn follows the Cat's, %s", (_name, area) => {
      const session = turnOf(laid(catTable(8, next()), area), CAT);
      const round = roundOf(session);

      const ended = failsIn(session, CAT, area, restore).session;

      expect(ended.state.combatants.has(CAT)).toBe(false);
      expect(actorOf(ended)).toBe(B);
      expect(roundOf(ended)).toBe(round);
      expect(ended.state.currentTurnStart).toBe("started");
    });

    test("scene 16: nothing more is asked of a Cat that is gone", () => {
      const { session } = drops(
        laid(catTable(8, next()), GREASE, SPHERE, BEAM),
        SPHERE,
      );

      expect(actorOf(session)).toBe(B);
      expect(
        discoverBattleActs(session).some(
          ({ subject }) => subject.actorId === CAT,
        ),
      ).toBe(false);
      expect(
        discoverBattleActs(session).some(
          ({ subject }) =>
            subject.tag === "runtimeCommand" && subject.command === "move",
        ),
      ).toBe(true);
    });

    test("scene 17: B's turn follows a monster's that dies", () => {
      const session = laid(
        startBattleSessionRight({
          battleId: battleId("turn-end-monster"),
          combatants: [
            wizard(),
            druid(),
            statBlockCreatureInit({
              combatantId: A,
              initiative: 10,
              currentHp: 7,
            }),
            next(),
          ],
        }),
        SPHERE,
        BEAM,
      );

      const ended = failsIn(turnOf(session, A), A, SPHERE, restore).session;

      expect(outcome(ended)).toMatchObject({ life: "destroyed", next: B });
    });

    test("scene 18: B's turn follows that of a character that falls", () => {
      const session = turnOf(
        laid(started(wizard(), fighter(8), next()), SPHERE),
        A,
      );

      expect(
        outcome(failsIn(session, A, SPHERE, restore).session),
      ).toMatchObject({
        life: "dying, 0 failed",
        next: B,
      });
    });

    test("scene 19: a round ends with a Cat that leaves last in it", () => {
      const session = turnOf(laid(catTable(1, next()), SPHERE), CAT);
      const round = roundOf(session);
      const sphereTicks = (current: BattleRuntimeSession) =>
        [...current.state.combatants.values()].flatMap(({ activeEffects }) =>
          activeEffects.flatMap((effect) =>
            effect.kind === "persistentAreaSaveDamage" &&
            effect.expiresAt.kind === "concentration"
              ? [Number(effect.expiresAt.durationTicks)]
              : [],
          ),
        );
      const passed = endTurn(session).session;

      const ended = failsIn(session, CAT, SPHERE, restore).session;

      expect(actorOf(ended)).toBe(W);
      expect(roundOf(ended)).toBe(round + 1);
      expect(sphereTicks(ended)).toEqual(sphereTicks(passed));
    });

    test("scene 20: a dead creature after the Cat is passed over", () => {
      const D = combatantId("dead");
      const session = laid(
        catTable(
          8,
          who(D, 6, "fighter", [], { currentHp: 1, maxHp: 7 }),
          next(),
        ),
        SPHERE,
      );
      const killed = failsIn(turnOf(session, D), D, SPHERE, restore).session;
      expect(lifeOf(killed, D)).toBe("dead");

      expect(actorOf(drops(killed, SPHERE).session)).toBe(B);
    });

    test("scene 21: a dying creature after the Cat makes its Death Saving Throw", () => {
      const session = laid(
        catTable(8, who(B, 5, "fighter", [], { currentHp: 8 })),
        SPHERE,
      );
      const fallen = failsIn(turnOf(session, B), B, SPHERE, restore).session;
      expect(lifeOf(fallen, B)).toBe("dying, 0 failed");

      const played = drops(fallen, SPHERE);

      expect(askedOf(played, "deathSavingThrow")).toHaveLength(1);
      expect(actorOf(played.session)).toBe(B);
    });
  },
);

/** The order in which the casters can put them down on their turns. */
function byCaster([, left]: Laid, [, right]: Laid): number {
  const order: readonly Ground[] = ["grease", "flaming_sphere", "moonbeam"];
  return order.indexOf(left) - order.indexOf(right);
}
