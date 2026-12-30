// KERNEL-COVERAGE: parity-witness BATTLE.PERCEPTION.OBSERVER_SIGHT
// RAW trace:
// - .references/srd-5.2.1/classes.md, "Uncanny Dodge": "When an attacker that
//   you can see hits you with an attack roll, you can take a Reaction".
// - .references/srd-5.2.1/rules-glossary.md, "Blindsight" and "Reaction".
// Each Quint step is one attack with its own word of the table, or the round
// that gives the Reaction back. The driver plays it in one battle, saved and
// loaded at every question.
import { classLevel, movementFeet } from "@dnd/shared/types";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { describe, expect, it } from "vitest";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintStateRecord,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  characterAttackSubjectForTest,
  characterBattleFeatureInitForTest,
  reactionModifierUnitRef,
  supportedBattleUnitRef,
  testLibraryWeaponAttack,
  uncannyDodgeUnit,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import { senseFeature } from "./conjure-woodland-beings-caster-sight.test-support.ts";
import {
  A,
  B,
  battleOf,
  person,
  type HuntTable,
} from "./hunt-reactions-table.test-support.ts";

const ROGUE_HIT_POINTS = 100;
const WHIP_DIE = 4;
const COVERS = ["unstated", "none", "total"] as const;

type AttackPicks = {
  readonly unseen: boolean;
  readonly attackerCover: (typeof COVERS)[number];
  readonly distanceFeet: number;
  readonly hits: boolean;
  readonly dodges: boolean;
};
type Projection = {
  readonly rogueHitPoints: number;
  readonly reactionAvailable: boolean;
  readonly dodgeOffered: boolean;
};

const driverSchema = {
  init: { blindsightRange: mbtPickSchemas.int },
  doAttack: {
    unseen: mbtPickSchemas.bool,
    attackerCover: mbtPickSchemas.stringLiteral(...COVERS),
    distanceFeet: mbtPickSchemas.int,
    hits: mbtPickSchemas.bool,
    dodges: mbtPickSchemas.bool,
  },
  doNextRound: {},
} as const;

const openedBattle = (blindsightRange: number): HuntTable =>
  battleOf(
    true,
    person(A, 30, 30, {
      attack: testLibraryWeaponAttack("weapon_whip"),
      classLevels: [{ className: "fighter", level: 5 }],
      characterUnitRefs: [
        supportedBattleUnitRef(unitLibrary.requireUnit("fighter_extra_attack")),
      ],
    }),
    person(B, 20, ROGUE_HIT_POINTS, {
      classLevels: [{ className: "rogue", level: 5 }],
      unitFeatures: [
        characterBattleFeatureInitForTest(uncannyDodgeUnit(), [
          { className: "rogue", level: classLevel(5) },
        ]),
      ],
      characterUnitRefs: [
        reactionModifierUnitRef(uncannyDodgeUnit().id),
        ...(blindsightRange === 0
          ? []
          : [
              {
                unit: senseFeature("blindsight", blindsightRange, "rogue"),
                supportProfiles: [],
              },
            ]),
      ],
    }),
  );

/** Plays one attack; returns whether the Rogue was offered Uncanny Dodge. */
function attack(table: HuntTable, picks: AttackPicks): boolean {
  table.begin(characterAttackSubjectForTest(table.state(), A, "Whip"));
  const target = attackTargetFill(
    table.hole("targetChoice"),
    A,
    B,
    undefined,
    picks.unseen
      ? [{ kind: "attackTargetCannotSeeAttacker", attackerId: A, targetId: B }]
      : [],
    movementFeet(picks.distanceFeet),
  );
  const { attackerCover } = picks;
  table.answer({
    ...target,
    spatialFacts: (target.spatialFacts ?? []).map((fact) =>
      fact.kind === "attackTargetDistance" && attackerCover !== "unstated"
        ? { ...fact, attackerCover }
        : fact,
    ),
  });
  const roll = table.hole("attackRoll");
  table.answer(
    attackRollFill(roll, {
      ...(picks.hits
        ? { total: 25, naturalD20: 15 }
        : { total: 5, naturalD20: 2 }),
      ...(roll.rollMode === undefined ? {} : { rollMode: roll.rollMode }),
    }),
  );
  const offered = table.asks() === "attackHit? B:attackDamageReduction";
  if (offered && picks.dodges) table.take(B, "attackDamageReduction");
  else if (offered) table.pass(B);
  if (picks.hits) table.damage([WHIP_DIE]);
  expect(table.asks()).toBe("nothing");
  return offered;
}

function createDriver() {
  return defineDriver(driverSchema, () => {
    let table: HuntTable | undefined;
    let dodgeOffered = false;
    const current = () => {
      if (table === undefined) throw new Error("Expected an opened battle.");
      return table;
    };
    return {
      init: ({ blindsightRange }) => {
        table = openedBattle(blindsightRange);
        dodgeOffered = false;
      },
      doAttack: (picks) => {
        dodgeOffered = attack(current(), picks);
      },
      doNextRound: () => {
        current().endTurn(A);
        current().endTurn(B);
        dodgeOffered = false;
      },
      getState: (): Projection => ({
        rogueHitPoints: current().hp(B),
        reactionAvailable: current().creature(B).reactionAvailable,
        dodgeOffered,
      }),
    };
  });
}

function quintProjection(raw: unknown): Projection {
  const state = quintStateRecord(raw);
  return {
    rogueHitPoints: numberFromQuintInt(
      state["qRogueHitPoints"],
      "qRogueHitPoints",
    ),
    reactionAvailable: booleanField(state, "qReactionAvailable"),
    dodgeOffered: booleanField(state, "qDodgeOffered"),
  };
}

describe("Uncanny Dodge and the table's word on the attack", () => {
  it.each([
    [0, "none", 5, false],
    [5, "none", 5, true],
    [5, "none", 10, false],
    [10, "none", 10, true],
    [10, "unstated", 10, false],
    [10, "total", 10, false],
  ] as const)(
    "Blindsight %i feet, attacker unseen with cover %s at %i feet: offered %s",
    (blindsightRange, attackerCover, distanceFeet, offered) => {
      const picks = { attackerCover, distanceFeet, hits: true, dodges: false };
      const table = openedBattle(blindsightRange);
      expect(attack(table, { ...picks, unseen: true })).toBe(offered);
      expect(attack(table, { ...picks, unseen: false })).toBe(true);
    },
  );

  it(
    "matches bounded random traces of attacks and rounds",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-attacked-creature-sight.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createDriver(),
        maxSteps: 12,
        stateCheck: stateCheck(
          quintProjection,
          (runtime: Projection, quint: Projection) => {
            expect(runtime).toEqual(quint);
            return true;
          },
        ),
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
