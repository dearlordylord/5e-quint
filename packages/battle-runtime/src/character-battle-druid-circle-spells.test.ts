import { Result } from "effect";
import { describe, expect, test } from "vitest";
import { battleActSpellPresentation, discoverBattleActs } from "./index.ts";
import {
  battleId,
  characterSeed,
  spellRecord,
  startBattleSessionRight,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  characterSpellcastingStateInitIssue,
  type CharacterBattleSpellcastingInit,
} from "./character-battle-resources.ts";
import {
  parseCharacterBattleClassLevels,
  type CharacterBattleClassLevelInits,
} from "./character-class-level.ts";

const circleSpells = unitLibrary.requireUnit("druid_circle_of_the_land_spells");
const naturalRecovery = unitLibrary.requireUnit("druid_natural_recovery");
const aridSpells = ["blur", "burning_hands", "fire_bolt", "fireball"].map(
  spellRecord,
);
const arid = {
  sourceUnitId: circleSpells.id,
  land: "arid",
  spells: aridSpells,
} satisfies NonNullable<
  CharacterBattleSpellcastingInit["druidCircleLandSpells"]
>;
const druidSpellcasting = {
  ...wizardSpellcasting({
    cantrips: [spellRecord("fire_bolt")],
    preparedSpells: [spellRecord("cure_wounds"), spellRecord("blur")],
    spellSlots: [
      { spellLevel: 1, count: 4 },
      { spellLevel: 2, count: 3 },
      { spellLevel: 3, count: 3 },
    ],
  }),
  spellcastingSource: {
    tag: "classSpellcasting",
    className: "druid",
    abilityModifier: 3,
  },
} satisfies CharacterBattleSpellcastingInit;

function spellcastingIssue(
  spellcasting: CharacterBattleSpellcastingInit,
  sourceUnits = [circleSpells, naturalRecovery],
  classLevels: CharacterBattleClassLevelInits = [
    { className: "druid", level: 6 },
  ],
) {
  return characterSpellcastingStateInitIssue(
    spellcasting,
    [],
    sourceUnits,
    Result.getOrThrow(parseCharacterBattleClassLevels(classLevels)),
  );
}

describe("Druid Circle Spells at the Battle boundary", () => {
  test("a retained Arid roster grants its prepared spells one shared Natural Recovery pool", () => {
    const battle = startBattleSessionRight({
      battleId: battleId("battle:arid-natural-recovery"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevel: 6,
          attack: null,
          characterUnitRefs: [{ unit: circleSpells, supportProfiles: [] }],
          resources: [{ unit: naturalRecovery, usesRemaining: 1 }],
          spellcasting: { ...druidSpellcasting, druidCircleLandSpells: arid },
        }),
      ],
    });
    const invocations = discoverBattleActs(battle).flatMap((act) => {
      const invocation = battleActSpellPresentation(act)?.invocation;
      return invocation === undefined ? [] : [invocation];
    });
    const freeCasts = invocations.filter(
      (invocation) => invocation.tag === "spellAccessFreeCast",
    );
    expect(
      [...new Set(freeCasts.map(({ spellId }) => spellId))].sort(),
    ).toEqual(["blur", "burning_hands", "fireball"]);
    expect(
      new Set(freeCasts.map(({ resourcePoolRef }) => resourcePoolRef)).size,
    ).toBe(1);
    expect(invocations).toContainEqual(
      expect.objectContaining({ tag: "cantrip", spellId: "fire_bolt" }),
    );
    expect(invocations).toContainEqual(
      expect.objectContaining({ tag: "spellSlot", spellId: "cure_wounds" }),
    );
  });

  test("Natural Recovery requires a retained land choice", () => {
    expect(spellcastingIssue(druidSpellcasting)).toContain(
      "Natural Recovery requires a retained Circle Spells land choice.",
    );
    expect(spellcastingIssue(druidSpellcasting, [circleSpells])).toBeNull();
  });

  test("the selected roster must come from the Druid's Circle Spells grant", () => {
    const input = { ...druidSpellcasting, druidCircleLandSpells: arid };
    const issue =
      "Circle Spells require their Druid Spellcasting and source Unit.";
    expect(spellcastingIssue(input, [])).toContain(issue);
    expect(
      spellcastingIssue(
        input,
        [circleSpells],
        [{ className: "wizard", level: 6 }],
      ),
    ).toContain(issue);
    expect(
      spellcastingIssue({
        ...input,
        spellcastingSource: { tag: "spellAccessOnly" },
      }),
    ).toContain(issue);
    expect(
      spellcastingIssue({
        ...input,
        spellcastingSource: {
          ...input.spellcastingSource,
          className: "wizard",
        },
      }),
    ).toContain(issue);
    expect(
      spellcastingIssue({
        ...input,
        druidCircleLandSpells: { ...arid, sourceUnitId: naturalRecovery.id },
      }),
    ).toContain(issue);
  });

  test.each([
    { reason: "an incomplete list", spells: [spellRecord("blur")] },
    { reason: "a duplicate", spells: [...aridSpells, spellRecord("blur")] },
    {
      reason: "a spell from another land",
      spells: [
        spellRecord("blur"),
        spellRecord("burning_hands"),
        spellRecord("fire_bolt"),
        spellRecord("sleet_storm"),
      ],
    },
  ])("the selected roster rejects $reason", ({ spells }) => {
    expect(
      spellcastingIssue({
        ...druidSpellcasting,
        druidCircleLandSpells: { ...arid, spells },
      }),
    ).toContain("Circle Spells must match the selected land and Druid level.");
  });

  test("a Circle Spells roster cannot be admitted before the Druid earns it", () => {
    expect(
      spellcastingIssue(
        {
          ...druidSpellcasting,
          druidCircleLandSpells: { ...arid, spells: [] },
        },
        [circleSpells],
        [{ className: "druid", level: 2 }],
      ),
    ).toContain("Circle Spells must match the selected land and Druid level.");
  });
});
