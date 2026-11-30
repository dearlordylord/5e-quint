import { Schema } from "effect";
import { describe, expect, test } from "vitest";

import barbarianRageInput from "../../content/barbarian_rage.json";
import bardicInspirationInput from "../../content/bard_bardic_inspiration.json";
import fighterActionSurgeInput from "../../content/fighter_action_surge.json";
import fighterInput from "../../content/class_fighter.json";
import clericInput from "../../content/class_cleric.json";
import warlockInput from "../../content/class_warlock.json";
import wizardInput from "../../content/class_wizard.json";
import monkDeflectAttacksInput from "../../content/monk_deflect_attacks.json";
import wizardArcaneRecoveryInput from "../../content/wizard_arcane_recovery.json";
import {
  BarbarianClassFeatureRecordSchema,
  BardClassFeatureRecordSchema,
  ClassContainerOnlyRecordSchema,
  ClassRecordSchema,
  FighterClassFeatureRecordSchema,
  ListPreparedSpellcastingClassRecordSchema,
  NonSpellcastingClassRecordSchema,
  NonWizardClassRecordSchema,
  PactMagicClassRecordSchema,
  ReactionRollOrDamageReductionMechanicsSchema,
  SpellcastingClassRecordSchema,
  WizardClassFeatureRecordSchema,
  WizardClassRecordSchema,
} from "./schema-nonspell.ts";

const decode = <A>(schema: Schema.ConstraintDecoder<A>, input: unknown): A =>
  Schema.decodeUnknownSync(schema)(input);

const decodeReactionReduction = Schema.decodeUnknownSync(
  ReactionRollOrDamageReductionMechanicsSchema,
  { onExcessProperty: "error" },
);

describe("Surface non-spell schema readers", () => {
  test("reads each class-record ownership slice directly", () => {
    expect(decode(WizardClassRecordSchema, wizardInput)).toMatchObject({
      className: "wizard",
    });
    expect(
      decode(ListPreparedSpellcastingClassRecordSchema, clericInput),
    ).toMatchObject({ className: "cleric" });
    expect(decode(PactMagicClassRecordSchema, warlockInput)).toMatchObject({
      className: "warlock",
    });
    expect(
      decode(NonSpellcastingClassRecordSchema, fighterInput),
    ).toMatchObject({ className: "fighter" });
    expect(decode(ClassContainerOnlyRecordSchema, fighterInput)).toMatchObject({
      className: "fighter",
    });
  });

  test("reads the composed class-record unions directly", () => {
    expect(decode(SpellcastingClassRecordSchema, wizardInput)).toMatchObject({
      className: "wizard",
    });
    expect(decode(NonWizardClassRecordSchema, warlockInput)).toMatchObject({
      className: "warlock",
    });
    expect(decode(ClassRecordSchema, fighterInput)).toMatchObject({
      className: "fighter",
    });
  });

  test("reads class-specific feature records directly", () => {
    expect(
      decode(BardClassFeatureRecordSchema, bardicInspirationInput),
    ).toMatchObject({ className: "bard" });
    expect(
      decode(WizardClassFeatureRecordSchema, wizardArcaneRecoveryInput),
    ).toMatchObject({ className: "wizard" });
    expect(
      decode(BarbarianClassFeatureRecordSchema, barbarianRageInput),
    ).toMatchObject({ className: "barbarian" });
    expect(
      decode(FighterClassFeatureRecordSchema, fighterActionSurgeInput),
    ).toMatchObject({ className: "fighter" });
  });

  test("reads an owning Class level transition on filtered rolled attack damage", () => {
    const mechanics = monkDeflectAttacksInput.mechanics;
    const input = {
      ...mechanics,
      modifiers: mechanics.modifiers.map((modifier) => ({
        ...modifier,
        trigger: { ...modifier.trigger, anyDamageTypeAtClassLevel: 13 },
      })),
    };

    expect(decodeReactionReduction(input)).toEqual(input);
  });

  test.each([
    { anyDamageTypeAtClassLevel: 13 },
    { damageIncludes: [], anyDamageTypeAtClassLevel: 13 },
    { damageIncludes: ["piercing"], anyDamageTypeAtClassLevel: 0 },
    { damageIncludes: ["piercing"], anyDamageTypeAtClassLevel: 12.5 },
  ])("rejects an invalid rolled attack damage filter %j", (filter) => {
    const mechanics = monkDeflectAttacksInput.mechanics;
    expect(() =>
      decodeReactionReduction({
        ...mechanics,
        modifiers: mechanics.modifiers.map((modifier) => ({
          ...modifier,
          trigger: { kind: "hit_by_attack_roll", ...filter },
        })),
      }),
    ).toThrow();
  });

  test("rejects a damage type transition on unconditional half damage", () => {
    const modifier = {
      kind: "attack_damage_reduction",
      reduction: { kind: "half_damage", rounding: "down" },
    };
    const mechanics = { family: "reaction_roll_or_damage_reduction" };
    const trigger = { kind: "hit_by_attack_roll" };
    expect(
      decodeReactionReduction({
        ...mechanics,
        modifiers: [{ ...modifier, trigger }],
      }),
    ).toEqual({ ...mechanics, modifiers: [{ ...modifier, trigger }] });
    expect(() =>
      decodeReactionReduction({
        ...mechanics,
        modifiers: [
          {
            ...modifier,
            trigger: { ...trigger, anyDamageTypeAtClassLevel: 13 },
          },
        ],
      }),
    ).toThrow();
  });
});
