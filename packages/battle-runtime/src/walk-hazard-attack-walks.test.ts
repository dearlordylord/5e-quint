// Three walks that come as a part of an attack. Each goes through the spikes of
// Spike Growth unhurt, which is wrong: "When a creature moves into or within the
// area, it takes 2d4 Piercing damage for every 5 feet it travels" (SRD 5.2.1
// spells.md:5145), and none of them says otherwise. They are the attacker's own
// moves, and not forced ones. The steps of an attack have no place yet where such
// a walk could wait for its dice, so the scenes stand here as known failures.
import { classLevel } from "@dnd/shared/types";
import { beforeEach, describe, expect, test } from "vitest";
import {
  attackRollFill,
  attackTargetFill,
  characterAttackSubjectForTest,
  characterBattleFeatureInitForTest,
  cunningStrikeFeature,
  cunningStrikeUnitRefs,
  recklessAttackFeature,
  simultaneousEffectOrderFill,
  sneakAttackFeature,
  supportedBattleUnitRef,
  testCharacterD20Statistics,
  testDaggerAttack,
  triggeredUseDecisionFill,
  unitFeatureDecisionFill,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import {
  A,
  B,
  C,
  D,
  longsword,
  person,
  type HuntTable,
  type Traits,
} from "./hunt-reactions-table.test-support.ts";
import {
  among,
  druid,
  inside,
  pathThrough,
  spikesOf,
} from "./walk-hazard.test-support.ts";

type Attack = {
  readonly weapon: string;
  readonly traits: Traits;
  readonly naturalD20: number;
  readonly reckless?: true;
};

/** The attack up to the answer about its target. */
const attacks = (t: HuntTable, weapon: string) => {
  t.begin(characterAttackSubjectForTest(t.state(), A, weapon));
  t.answer(attackTargetFill(t.hole("targetChoice"), A, B));
};
const rolls = (t: HuntTable, naturalD20: number, reckless?: true) => {
  const hole = t.hole("attackRoll");
  const { origin } = t.creature(A);
  const recklessAttack =
    origin.kind === "character"
      ? origin.execution.procedureBindings.find(
          ({ procedure }) =>
            procedure.kind === "unitFeature" &&
            procedure.execution.kind === "ongoingFeature" &&
            procedure.execution.activationTrigger === "firstAttackRoll",
        )
      : undefined;
  t.answer(
    attackRollFill(hole, {
      total: 20,
      naturalD20,
      ...("rollMode" in hole && hole.rollMode !== undefined
        ? { rollMode: hole.rollMode }
        : {}),
      ...(reckless === true && recklessAttack !== undefined
        ? { activatedOngoingFeatureProcedureRef: recklessAttack.procedureRef }
        : {}),
    }),
  );
};
const withdraws = (t: HuntTable) => {
  const hole = t.hole("cunningStrikeOption");
  const option = hole.options.find(({ optionId }) => optionId === "withdraw");
  if (option === undefined) throw new Error("Expected Withdraw.");
  t.answer({
    kind: "cunningStrikeOption",
    holeId: hole.holeId,
    value: {
      kind: "use",
      option: { procedureRef: option.procedureRef, optionId: option.optionId },
    },
  });
};

/** A hits B, takes every use that the hit offers, and is asked for its walk. */
const isAskedToWalk = ({
  weapon,
  traits,
  naturalD20,
  reckless,
}: Attack): HuntTable => {
  const t = among(
    false,
    druid(D, 50),
    person(B, 40, 60),
    person(A, 30, 40, traits),
    person(C, 10, 40),
  );
  spikesOf(t, D);
  t.endTurn(D);
  // Prone, so that the attack has the Advantage that Sneak Attack needs.
  t.begin({ tag: "runtimeCommand", actorId: B, command: "dropProne" });
  t.endTurn(B);
  attacks(t, weapon);
  for (let asked = 0; asked < 12; asked += 1) {
    const kind = t.asks();
    if (kind === "movement") return t;
    if (kind === "unitFeatureDecision")
      t.answer(unitFeatureDecisionFill(t.hole("unitFeatureDecision"), "use"));
    else if (kind === "attackRoll") rolls(t, naturalD20, reckless);
    else if (kind === "simultaneousEffectOrder") {
      const order = t.hole("simultaneousEffectOrder");
      t.answer(
        simultaneousEffectOrderFill(
          order,
          order.effects.map(({ label }) => label),
        ),
      );
    } else if (kind === "triggeredUseDecision") {
      const use = t.hole("triggeredUseDecision");
      t.answer(
        triggeredUseDecisionFill(
          use,
          use.choices.find((choice) => choice === "forceful_blow") ?? "use",
        ),
      );
    } else if (kind === "cunningStrikeOption") withdraws(t);
    else if (kind === "rolledDice") t.damage([1], [1, 1]);
    else throw new Error(`The attack asks ${kind}.`);
  }
  throw new Error("The attack never asks for the walk.");
};

/** What is asked after 5 feet through the spikes. */
const afterFiveFeet = (t: HuntTable): string => {
  const hole = t.hole("movement");
  const fill = pathThrough(t, [[D, 5]], [inside(5)]);
  const straight = hole.brutalStrikeForcefulBlow;
  t.answer(
    straight === undefined
      ? fill
      : ({
          ...fill,
          value: {
            ...fill.value,
            additionalSpeedSegments: [],
            brutalStrikeForcefulBlow: straight,
          },
        } as typeof fill),
  );
  const [asked] = t.asks() === "nothing" ? [] : t.holes().holes;
  return asked !== undefined && "areaMovementDistanceDamage" in asked
    ? "the spikes' 2d4"
    : t.asks();
};

describe.each([
  // classes.md, "Level 3: Remarkable Athlete".
  {
    name: "Remarkable Athlete, Fighter level 3",
    attack: {
      weapon: "Longsword",
      naturalD20: 20,
      traits: {
        ...longsword,
        classLevels: [{ className: "fighter", level: 3 }],
        unitFeatures: [
          characterBattleFeatureInitForTest(
            unitLibrary.requireUnit("fighter_remarkable_athlete"),
            [{ className: "fighter", level: classLevel(3) }],
          ),
        ],
        characterUnitRefs: [
          supportedBattleUnitRef(
            unitLibrary.requireUnit("fighter_remarkable_athlete"),
          ),
        ],
      },
    },
  },
  // classes.md, "Level 5: Cunning Strike", Withdraw.
  {
    name: "Withdraw, Rogue level 5",
    attack: {
      weapon: "Dagger",
      naturalD20: 12,
      traits: {
        attack: testDaggerAttack(),
        classLevels: [{ className: "rogue", level: 5 }],
        d20Statistics: testCharacterD20Statistics({ dex: 16 }),
        unitFeatures: [
          sneakAttackFeature({ classLevel: 5 }),
          cunningStrikeFeature(),
        ],
        characterUnitRefs: cunningStrikeUnitRefs(),
      },
    },
  },
  // classes.md, "Level 9: Brutal Strike", Forceful Blow.
  {
    name: "Forceful Blow, Barbarian level 9",
    attack: {
      weapon: "Unarmed Strike",
      naturalD20: 12,
      reckless: true,
      traits: {
        classLevels: [{ className: "barbarian", level: 9 }],
        unitFeatures: [recklessAttackFeature()],
        characterUnitRefs: [
          supportedBattleUnitRef(
            unitLibrary.requireUnit("barbarian_brutal_strike"),
          ),
        ],
      },
    },
  },
] satisfies readonly { readonly name: string; readonly attack: Attack }[])(
  "$name",
  ({ attack }) => {
    let t: HuntTable;
    beforeEach(() => {
      t = isAskedToWalk(attack);
    });

    test("asks for its walk", () => {
      expect(t.asks()).toBe("movement");
    });

    test.fails("5 feet through the spikes roll their 2d4", () => {
      expect(afterFiveFeet(t)).toBe("the spikes' 2d4");
    });
  },
);
