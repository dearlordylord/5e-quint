import fc from "fast-check";
import { Result } from "effect";
import { describe, expect, expectTypeOf, it } from "vitest";
import {
  ALIGNMENT_CHOICES,
  alignmentAbbreviation,
  alignmentFromAbbreviation,
  alignmentFromOptionId,
  alignmentLabel,
  alignmentOptionId,
  characterClassLevel,
  featureSaveDC,
  parseAlignmentOptionId,
  statBlockId,
  surfaceSkillId,
  unitId,
} from "./game-facts.ts";
import { abilityModifier, difficultyClass } from "./check-difficulty.ts";
import {
  D6_ROLL_RESULTS,
  D6RollResult,
  abilityScore,
  abilityScoreToMod,
  armorClass,
  attackBonus,
  characterLevel,
  classLevel,
  copperPieceAmount,
  d20Roll,
  damageAmount,
  deathSaveCount,
  type DeathSaveCount,
  type DeathSavingThrowCount,
  exhaustionLevel,
  getOnlyOne,
  getOnlyOneStrict,
  healAmount,
  hp,
  isCopperPieceAmount,
  isArrayOfOne,
  movementDeltaFeet,
  movementFeet,
  NonNegativeInteger,
  PositiveInteger,
  proficiencyBonus,
  proficiencyBonusForCharacterLevel,
  roundDown,
  resourceCount,
  spellSlotLevel,
  tempHp,
} from "./types.ts";
import { druidWildShapeDurationHoursForClassLevel } from "./wild-shape.ts";

describe("shared domain primitive constructors", () => {
  it("preserves death-save count precision at the constructor boundary", () => {
    expectTypeOf(deathSaveCount(0)).toEqualTypeOf<DeathSaveCount & 0>();
    expectTypeOf(deathSaveCount(1)).toEqualTypeOf<DeathSaveCount & 1>();
    expectTypeOf(deathSaveCount(2)).toEqualTypeOf<DeathSaveCount & 2>();
    expectTypeOf(deathSaveCount(3)).toEqualTypeOf<DeathSaveCount & 3>();

    const assertPendingCountType = (pendingCount: 0 | 1 | 2): void => {
      expectTypeOf(
        deathSaveCount(pendingCount),
      ).toEqualTypeOf<DeathSavingThrowCount>();
    };
    assertPendingCountType(1);

    const count: number = 1;
    expectTypeOf(deathSaveCount(count)).toEqualTypeOf<DeathSaveCount>();
  });

  it("normalizes NaN to a valid death-save domain value", () => {
    expect(deathSaveCount(Number.NaN)).toBe(0);
    expect(d20Roll(Number.NaN)).toBe(1);
  });

  it("clamps and floors numeric inputs to their declared domains", () => {
    fc.assert(
      fc.property(
        fc.double({
          noNaN: true,
          noDefaultInfinity: true,
          min: -10_000,
          max: 10_000,
        }),
        (value) => {
          expect(hp(value)).toBe(Math.max(0, Math.floor(value)));
          expect(tempHp(value)).toBe(Math.max(0, Math.floor(value)));
          expect(damageAmount(value)).toBe(Math.max(0, Math.floor(value)));
          expect(healAmount(value)).toBe(Math.max(1, Math.floor(value)));
          expect(deathSaveCount(value)).toBe(
            Math.max(0, Math.min(3, Math.floor(value))),
          );
          expect(d20Roll(value)).toBe(
            Math.max(1, Math.min(20, Math.floor(value))),
          );
          expect(exhaustionLevel(value)).toBe(
            Math.max(0, Math.min(6, Math.floor(value))),
          );
          expect(abilityScore(value)).toBe(
            Math.max(1, Math.min(30, Math.floor(value))),
          );
          expect(proficiencyBonus(value)).toBe(
            Math.max(2, Math.min(6, Math.floor(value))),
          );
          expect(movementFeet(value)).toBe(Math.max(0, Math.floor(value)));
          expect(movementDeltaFeet(value)).toBe(Math.floor(value));
          expect(classLevel(value)).toBe(
            Math.max(1, Math.min(20, Math.floor(value))),
          );
          expect(characterLevel(value)).toBe(
            Math.max(1, Math.min(20, Math.floor(value))),
          );
          expect(armorClass(value)).toBe(Math.max(1, Math.floor(value)));
          expect(attackBonus(value)).toBe(Math.floor(value));
          expect(spellSlotLevel(value)).toBe(
            Math.max(1, Math.min(9, Math.floor(value))),
          );
          expect(resourceCount(value)).toBe(Math.max(0, Math.floor(value)));
          expect(difficultyClass(value)).toBe(Math.max(1, Math.floor(value)));
          expect(abilityModifier(value)).toBe(Math.floor(value));
        },
      ),
    );
  });

  it("round-trips every alignment representation", () => {
    for (const alignment of ALIGNMENT_CHOICES) {
      const abbreviation = alignmentAbbreviation(alignment);
      const optionId = alignmentOptionId(alignment);
      expect(alignmentFromAbbreviation(abbreviation)).toEqual(alignment);
      expect(alignmentFromOptionId(optionId)).toEqual(alignment);
      expect(parseAlignmentOptionId(optionId)).toBe(optionId);
      expect(alignmentLabel(alignment)).not.toBe("");
    }
    expect(parseAlignmentOptionId("not_an_alignment")).toBeUndefined();
  });

  it("projects remaining branded and collection facts", () => {
    for (const rollResult of D6_ROLL_RESULTS) {
      expect(D6RollResult(rollResult)).toBe(rollResult);
    }
    expect(() => D6RollResult(7)).toThrow();

    expect(unitId("unit")).toBe("unit");
    expect(statBlockId("stat-block")).toBe("stat-block");
    expect(characterClassLevel(20)).toBe(20);
    expect(() => characterClassLevel(21)).toThrow();
    expect(surfaceSkillId("animalHandling")).toBe("animal_handling");
    expect(surfaceSkillId("athletics")).toBe("athletics");
    expect(featureSaveDC(abilityModifier(3), 2)).toBe(13);
    expect(proficiencyBonusForCharacterLevel(characterLevel(1))).toBe(2);
    expect(proficiencyBonusForCharacterLevel(characterLevel(20))).toBe(6);
    expect(abilityScoreToMod(9)).toBe(-1);
    expect(roundDown(7 / 2)).toBe(3);
    expect(copperPieceAmount(29)).toBe(29);
    expect(isCopperPieceAmount(0)).toBe(true);
    expect(isCopperPieceAmount(Number.MAX_SAFE_INTEGER)).toBe(true);
    expect(isCopperPieceAmount(-1)).toBe(false);
    expect(isCopperPieceAmount(0.5)).toBe(false);
    expect(isCopperPieceAmount(Number.MAX_SAFE_INTEGER + 1)).toBe(false);
    expect(isCopperPieceAmount("29")).toBe(false);
    expect(() => copperPieceAmount(0.5)).toThrow();
    expect(() => copperPieceAmount(-1)).toThrow();
    expect(() => NonNegativeInteger(-1)).toThrow();
    expect(() => PositiveInteger(0)).toThrow();
    expect(druidWildShapeDurationHoursForClassLevel(5)).toBe(2);

    expect(isArrayOfOne([1])).toBe(true);
    expect(isArrayOfOne([])).toBe(false);
    expect(getOnlyOneStrict(["only"])).toBe("only");
    const only = getOnlyOne(["only"]);
    expect(Result.isSuccess(only)).toBe(true);
    if (Result.isSuccess(only)) expect(only.success).toBe("only");

    const missing = getOnlyOne([]);
    expect(Result.isFailure(missing)).toBe(true);
    if (Result.isFailure(missing)) {
      expect(missing.failure).toBeInstanceOf(Error);
      expect(missing.failure.message).toBe("Expected exactly one value, got 0");
    }

    const customFailure: Result.Result<number, string | Error> = getOnlyOne<
      number,
      string
    >([], (length) => `length:${length}`);
    expect(Result.isFailure(customFailure)).toBe(true);
    if (Result.isFailure(customFailure)) {
      expect(customFailure.failure).toBe("length:0");
    }
  });
});
