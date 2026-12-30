// Reactions that need sight of the attacker, once the table has said of the
// attack that its target can't see the attacker. SRD 5.2.1 classes.md, "Uncanny
// Dodge": "When an attacker that you can see hits you with an attack roll";
// "Cutting Words": "When a creature that you can see within 60 feet of yourself
// makes a damage roll or succeeds on an ability check or attack roll".
import { classLevel, movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  attackerUnseenFacts,
  attackRollFill,
  attackTargetFill,
  characterAttackSubjectForTest,
  characterBattleFeatureInitForTest,
  difficultyClass,
  cuttingWordsResource,
  cuttingWordsUnit,
  reactionModifierUnitRef,
  supportedBattleUnitRef,
  uncannyDodgeUnit,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import {
  senseUnitRefs,
  type Sense,
} from "./creature-sight-cases.test-support.ts";
import {
  A,
  B,
  C,
  battleOf,
  huntTable,
  longsword,
  person,
  PLAYS,
  spells,
  type HuntTable,
  type Traits,
} from "./hunt-reactions-table.test-support.ts";
import type { BattleFill, CombatantId } from "./index.ts";
import { spellTargetFill } from "./unit-profile-admission-spell-fill.test-support.ts";

type Cover = "none" | "total";

const rogue = (sense?: Sense): Traits => ({
  classLevels: [{ className: "rogue", level: 5 }],
  unitFeatures: [
    characterBattleFeatureInitForTest(uncannyDodgeUnit(), [
      { className: "rogue", level: classLevel(5) },
    ]),
  ],
  characterUnitRefs: [
    reactionModifierUnitRef(uncannyDodgeUnit().id),
    ...senseUnitRefs(sense, "rogue"),
  ],
});
const bard: Traits = {
  classLevels: [{ className: "bard", level: 3 }],
  resources: [cuttingWordsResource()],
  characterUnitRefs: [reactionModifierUnitRef(cuttingWordsUnit().id)],
};
const twoAttacks: Traits = {
  ...longsword,
  classLevels: [{ className: "fighter", level: 5 }],
  characterUnitRefs: [
    supportedBattleUnitRef(unitLibrary.requireUnit("fighter_extra_attack")),
  ],
};

/** What the table says with the attack's target. */
type Said = {
  readonly unseen?: true;
  readonly attackerCover?: Cover;
  readonly feet?: number;
};

/** A's Longsword against the target, up to the answer to its roll, whose mode it returns. */
function strike(t: HuntTable, target: CombatantId, said: Said, total = 18) {
  t.begin(characterAttackSubjectForTest(t.state(), A, "Longsword"));
  const asked = t.hole("targetChoice");
  const fill = attackTargetFill(
    asked,
    A,
    target,
    undefined,
    said.unseen === true ? attackerUnseenFacts(asked, A, target) : [],
    movementFeet(said.feet ?? 5),
  );
  t.answer({
    ...fill,
    spatialFacts: (fill.spatialFacts ?? []).map((fact) =>
      fact.kind === "attackTargetDistance" && said.attackerCover !== undefined
        ? { ...fact, attackerCover: said.attackerCover }
        : fact,
    ),
  } satisfies BattleFill);
  const roll = t.hole("attackRoll");
  t.answer(
    attackRollFill(roll, {
      total,
      naturalD20: 9,
      ...(roll.rollMode === undefined ? {} : { rollMode: roll.rollMode }),
    }),
  );
  return roll.rollMode;
}

const DODGE = "attackHit? B:attackDamageReduction";

describe.each(PLAYS)("%s", (_play, saved) => {
  test.each<[string, Sense | undefined, Said, string]>([
    ["the table says nothing", undefined, {}, DODGE],
    ["it can't see the attacker", undefined, { unseen: true }, "rolledDice"],
    [
      "Blindsight reaches the attacker, who has no cover",
      "blindsight",
      { unseen: true, attackerCover: "none" },
      DODGE,
    ],
    [
      "Blindsight, and nothing said of the attacker's cover",
      "blindsight",
      { unseen: true },
      "rolledDice",
    ],
    [
      "Blindsight, and the attacker has Total Cover",
      "blindsight",
      { unseen: true, attackerCover: "total" },
      "rolledDice",
    ],
  ])("Uncanny Dodge when %s", (_name, sense, said, asks) => {
    const t = battleOf(
      saved,
      person(A, 30, 30, longsword),
      person(B, 20, 30, rogue(sense)),
    );
    strike(t, B, said);
    expect(t.asks()).toBe(asks);
  });

  test("Blindsight that reaches the attacker leaves nothing more to ask", () => {
    const t = battleOf(
      saved,
      person(A, 30, 30, longsword),
      person(B, 20, 30, rogue("blindsight")),
    );
    strike(t, B, { unseen: true, attackerCover: "none" });
    expect(t.window().choices).toHaveLength(1);
    expect(t.window().choices[0]).not.toHaveProperty("sightRequirement");
    t.take(B, "attackDamageReduction");
    t.damage([5]);
    expect(t.hp(B)).toBe(26);
  });

  test.each([
    [{}, DODGE],
    [{ unseen: true }, "rolledDice"],
  ] as const)("a Fire Bolt of a caster, %o", (said: Said, asks) => {
    const t = battleOf(
      saved,
      person(A, 30, 30, spells([], 1, ["fire_bolt"])),
      person(B, 20, 30, rogue()),
    );
    t.cast("fire_bolt");
    const asked = t.hole("targetChoice");
    const fill = spellTargetFill(asked, "fire_bolt", A, B);
    t.answer({
      ...fill,
      spatialFacts: [
        ...(fill.spatialFacts ?? []),
        ...(said.unseen === true
          ? (asked.spellAttackFactRequests ?? []).flatMap((request) =>
              request.kind === "attackTargetCannotSeeAttacker"
                ? [{ ...request, targetId: B }]
                : [],
            )
          : []),
      ],
    });
    t.roll(18);
    expect(t.asks()).toBe(asks);
  });

  // rules-glossary.md:877: "You stop being hidden immediately after any of the
  // following occurs: [...] you make an attack roll". The hit comes after it.
  test.each<[string, Said, string]>([
    ["in good light is seen at its hit", {}, DODGE],
    ["in darkness isn't", { unseen: true }, "rolledDice"],
  ])("a hidden attacker %s", (_name, said, asks) => {
    const { session, creature } = battleOf(
      saved,
      person(A, 30, 30, longsword),
      person(B, 20, 30, rogue()),
    );
    const { combatants } = session().state;
    const t = huntTable(
      battleRuntimeSessionForTest({
        ...session(),
        state: {
          ...session().state,
          combatants: new Map(combatants).set(A, {
            ...creature(A),
            hidden: { discoveryDc: difficultyClass(15) },
          }),
        },
      }),
      saved,
    );
    // Hiding gives the roll its Advantage without the table's word.
    expect(strike(t, B, said)).toBe("advantage");
    expect(t.asks()).toBe(asks);
    if (asks === DODGE) t.pass(B);
    t.damage([1]);
    expect(t.creature(A).hidden).toBeNull();
  });

  test("a miss asks nobody", () => {
    const t = battleOf(
      saved,
      person(A, 30, 30, longsword),
      person(B, 20, 30, rogue()),
    );
    strike(t, B, { unseen: true }, 5);
    expect(t.asks()).toBe("nothing");
  });

  test.each([
    [{ unseen: true }, {}, "rolledDice", DODGE],
    [{}, { unseen: true }, DODGE, "rolledDice"],
  ] as const)(
    "of two attacks, each has its own word: %o, then %o",
    (first, second, asksFirst, asksSecond) => {
      const t = battleOf(
        saved,
        person(A, 30, 30, twoAttacks),
        person(B, 20, 30, rogue()),
      );
      strike(t, B, first);
      expect(t.asks()).toBe(asksFirst);
      if (asksFirst === DODGE) t.pass(B);
      t.damage([1]);
      strike(t, B, second);
      expect(t.asks()).toBe(asksSecond);
    },
  );

  test("a Bard that sees the attacker can still lower the roll and the damage", () => {
    const t = battleOf(
      saved,
      person(A, 30, 30, longsword),
      person(B, 20, 30, rogue()),
      person(C, 10, 30, bard),
    );
    strike(t, B, { unseen: true });
    expect(t.asks()).toBe("attackHit? C:attackRollReduction");
    t.pass(C);
    t.damage([5]);
    expect(t.asks()).toBe("attackDamage? C:damageRollReduction");
  });

  test("a Bard that is hit by an attacker it can't see lowers neither", () => {
    const t = battleOf(
      saved,
      person(A, 30, 30, longsword),
      person(C, 20, 30, bard),
    );
    strike(t, C, { unseen: true });
    expect(t.asks()).toBe("rolledDice");
    t.damage([5]);
    expect([t.asks(), t.hp(C)]).toEqual(["nothing", 22]);
  });
});
