import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";

import alarmInput from "../../content/alarm.json";
import animateDeadInput from "../../content/animate_dead.json";
import counterspellInput from "../../content/counterspell.json";
import createUndeadInput from "../../content/create_undead.json";
import illusoryScriptInput from "../../content/illusory_script.json";
import magicMouthInput from "../../content/magic_mouth.json";
import mirrorImageInput from "../../content/mirror_image.json";
import plantGrowthInput from "../../content/plant_growth.json";
import { traceUnit } from "../interpreter/tracer-public.ts";
import { decodeSpellRecordSync } from "./schema.ts";
import vampiricTouchInput from "../../content/vampiric_touch.json";
import {
  ActivationMechanicsSchema,
  AnchoredEventSchema,
  AnchoredFilterSchema,
  AnchoredSignalSchema,
  AnchoredTriggerMechanicsSchema,
  AnchorTargetSchema,
  CreatureSpeedSchema,
  DurationSchema,
  EffectAtomSchema,
  ModalActivationMechanicsSchema,
  PassiveHitInterceptMechanicsSchema,
  ReanimationSlotEntrySchema,
  SixAbilityScoresSchema,
  ShapeShiftKnownFormsRosterSourceSchema,
  StatBlockValueSchema,
  TargetCountSlotScalingSchema,
  TriggeredReactionMechanicsSchema,
  WrittenIllusionMechanicsSchema,
} from "./schema-spell.ts";

const decode = <A>(schema: Schema.ConstraintDecoder<A>, input: unknown): A =>
  Schema.decodeUnknownSync(schema)(input);

describe("Surface spell schema readers", () => {
  test("checks the base slot level of target-count scaling", () => {
    const scaling = {
      kind: "linear",
      base: 2,
      perSlotAboveBase: 1,
      baseLevel: 9,
    };
    expect(decode(TargetCountSlotScalingSchema, scaling)).toEqual(scaling);
    for (const baseLevel of [-1, 0, 1.5, 10]) {
      expect(() =>
        decode(TargetCountSlotScalingSchema, { ...scaling, baseLevel }),
      ).toThrow();
    }
  });

  test("checks spell-slot levels, creature counts and remains in reanimation menu rows", () => {
    const option = {
      monsterId: "synthetic_undead",
      count: 1,
      remains: "corpse",
    };
    const entry = { slotLevel: 1, options: [option] };
    expect(decode(ReanimationSlotEntrySchema, entry)).toEqual(entry);
    const levelNineEntry = { ...entry, slotLevel: 9 };
    expect(
      Schema.encodeSync(ReanimationSlotEntrySchema)(
        decode(ReanimationSlotEntrySchema, levelNineEntry),
      ),
    ).toEqual(levelNineEntry);

    for (const slotLevel of [-1, 0, 1.5, 10]) {
      expect(() =>
        decode(ReanimationSlotEntrySchema, { ...entry, slotLevel }),
      ).toThrow();
    }
    for (const count of [-1, 0, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
      expect(() =>
        decode(ReanimationSlotEntrySchema, {
          ...entry,
          options: [{ ...option, count }],
        }),
      ).toThrow();
    }
    expect(() =>
      decode(ReanimationSlotEntrySchema, {
        ...entry,
        options: [{ ...option, remains: "ashes" }],
      }),
    ).toThrow();
  });

  test.each([animateDeadInput, createUndeadInput])(
    "retains $name authored reanimation rows and options",
    (input) => {
      expect(decodeSpellRecordSync(input).mechanics).toMatchObject({
        family: "reanimated_creature",
        menu: input.mechanics.menu,
      });
    },
  );

  test.each([
    "end_overlapping_spell_created_bright_or_dim_light",
    "end_overlapping_spell_created_darkness",
  ])("checks the spell level of %s", (kind) => {
    for (const maxSpellLevel of [0, 2, 9]) {
      const effect = { kind, maxSpellLevel };
      expect(decode(EffectAtomSchema, effect)).toEqual(effect);
    }
    for (const maxSpellLevel of [-1, 1.5, 10]) {
      expect(() => decode(EffectAtomSchema, { kind, maxSpellLevel })).toThrow();
    }
  });

  test("keeps challenge rating tiers in the authored challenge rating domain", () => {
    const decodeRatings = Schema.decodeUnknownSync(
      ShapeShiftKnownFormsRosterSourceSchema.fields.maxChallengeRating,
    );
    const ratings = {
      kind: "threshold_tiers",
      axis: "class",
      base: 0.25,
      tiers: [{ atLevel: 4, value: 0.5 }],
    };
    expect(decodeRatings(ratings)).toEqual(ratings);
    expect(() => decodeRatings({ ...ratings, base: -1 })).toThrow();
    expect(() =>
      decodeRatings({ ...ratings, tiers: [{ atLevel: 4, value: 0.3 }] }),
    ).toThrow();
  });

  test("checks the starting level against the linear scaling axis", () => {
    const scaling = {
      kind: "linear_per_level",
      axis: "slot",
      base: 20,
      perLevel: 20,
      startingAtLevel: 1,
    };
    expect(decode(StatBlockValueSchema, scaling)).toEqual(scaling);
    for (const startingAtLevel of [0, 1.5, 10]) {
      expect(() =>
        decode(StatBlockValueSchema, { ...scaling, startingAtLevel }),
      ).toThrow();
    }
  });

  test("reads the remaining spell-mechanics families directly", () => {
    expect(
      decode(ModalActivationMechanicsSchema, plantGrowthInput.mechanics),
    ).toMatchObject({ family: "modal_activation" });
    expect(
      decode(TriggeredReactionMechanicsSchema, counterspellInput.mechanics),
    ).toMatchObject({ family: "triggered_reaction" });
    expect(
      decode(PassiveHitInterceptMechanicsSchema, mirrorImageInput.mechanics),
    ).toMatchObject({ family: "passive_hit_intercept" });
    expect(
      decode(AnchoredTriggerMechanicsSchema, alarmInput.mechanics),
    ).toMatchObject({ family: "anchored_trigger" });
  });

  test("admits and traces the authored Illusory Script writing contract", () => {
    const spell = decodeSpellRecordSync(illusoryScriptInput);
    expect(spell.mechanics).toEqual({
      family: "written_illusion",
      level: 1,
      school: "illusion",
      castingTime: { kind: "minutes", amount: 1, ritual: true },
      range: { kind: "touch" },
      components: {
        v: false,
        s: true,
        m: "ink worth 10+ GP, which the spell consumes",
        materialCostGp: 10,
        materialConsumed: true,
      },
      duration: { kind: "timed", value: { unit: "day", amount: 10 } },
      substrate: "suitable_writing_material",
      normalWriting: {
        readers: { caster: true, designatedCreatures: "chosen_at_cast" },
        appearance: "normal",
        handwriting: "caster_handwriting",
        meaning: "intended_by_caster",
      },
      truesight: "read_hidden_message",
      otherReaders: {
        unintelligibleScript: "unknown_or_magical",
        substituteWriting: {
          meaning: "altered",
          handwriting: "altered",
          language: "known_to_caster",
        },
      },
      onDispel: "erase_original_and_illusion",
    });
    const trace = Result.getOrThrow(traceUnit(spell));
    expect(trace.nodes).toContainEqual(
      expect.objectContaining({
        category: "effect",
        atomKind: "written_illusion",
        label: expect.stringContaining(
          "Creatures with Truesight can read the hidden message",
        ),
      }),
    );
  });

  test("rejects written illusion mechanics with unsupported readers, language, and endings", () => {
    const mechanics = illusoryScriptInput.mechanics;
    const decodeWrittenIllusion = Schema.decodeUnknownResult(
      WrittenIllusionMechanicsSchema,
      { onExcessProperty: "error" },
    );
    for (const unsupported of [
      {
        normalWriting: {
          ...mechanics.normalWriting,
          readers: {
            ...mechanics.normalWriting.readers,
            designatedCreatures: "chosen_after_cast",
          },
        },
      },
      {
        normalWriting: {
          ...mechanics.normalWriting,
          readers: { ...mechanics.normalWriting.readers, truesight: true },
        },
      },
      {
        normalWriting: { ...mechanics.normalWriting, handwriting: "altered" },
      },
      {
        normalWriting: { ...mechanics.normalWriting, meaning: "altered" },
      },
      { truesight: "normal_writing" },
      {
        otherReaders: {
          ...mechanics.otherReaders,
          substituteWriting: {
            ...mechanics.otherReaders.substituteWriting,
            language: "any_language",
          },
        },
      },
      { onDispel: "preserve_original" },
      { range: { kind: "point", feet: 30 } },
      { duration: { kind: "permanent" } },
      { originalText: "invocation-owned contents" },
    ]) {
      expect(
        Result.isFailure(
          decodeWrittenIllusion({ ...mechanics, ...unsupported }),
        ),
      ).toBe(true);
    }
  });

  test("written illusion readers reject endings permitted on other timed spells", () => {
    const { mechanics } = illusoryScriptInput;
    const readDuration = Schema.decodeUnknownResult(DurationSchema);
    const readWriting = Schema.decodeUnknownResult(
      WrittenIllusionMechanicsSchema,
    );
    const readStrictWriting = Schema.decodeUnknownResult(
      WrittenIllusionMechanicsSchema,
      { onExcessProperty: "error" },
    );
    for (const ending of [
      { earlyEnd: [{ kind: "caster_recasts_spell" }] },
      {
        permanentAfter: {
          kind: "repeated_casts",
          cadence: "daily",
          count: 30,
          target: "same_target",
          endsOn: ["dispel"],
        },
      },
    ]) {
      const duration = { ...mechanics.duration, ...ending };
      const writing = { ...mechanics, duration };
      expect(Result.isSuccess(readDuration(duration))).toBe(true);
      expect(Result.isFailure(readWriting(writing))).toBe(true);
      expect(Result.isFailure(readStrictWriting(writing))).toBe(true);
    }
  });

  test("reads one siphoning attack shared by the cast and its paid repeat", () => {
    const { mechanics } = vampiricTouchInput;
    const [attack] = mechanics.phases;
    if (attack === undefined) {
      throw new Error("Vampiric Touch fixture is missing its attack phase");
    }
    const phase = {
      ...attack,
      attachment: {
        ...attack.attachment,
        value: {
          ...attack.attachment.value,
          selection: { mode: "one", targetKinds: ["creature"] },
        },
      },
    };
    const repeatAttack = {
      kind: "on_caster_spends_action",
      cost: { kind: "standard_action", action: "magic" },
    };
    const input = { ...mechanics, phases: [phase], repeatAttack };
    const decoded = decode(ActivationMechanicsSchema, input);
    expect(Schema.encodeSync(ActivationMechanicsSchema)(decoded)).toEqual(
      input,
    );

    const read = Schema.decodeUnknownResult(ActivationMechanicsSchema);
    for (const malformed of [
      { ...input, phases: [phase, phase] },
      { ...input, phases: [{ ...phase, onHit: [{ kind: "none" }] }] },
      { ...input, phases: [{ ...phase, attackKind: "ranged_spell_attack" }] },
      { ...input, duration: { kind: "instantaneous" } },
      {
        ...input,
        duration: {
          ...input.duration,
          earlyEnd: [{ kind: "target_takes_damage" }],
        },
      },
      {
        ...input,
        duration: { ...input.duration, permanentIfMaintainedFull: true },
      },
      { ...input, castingTime: { kind: "action", ritual: true } },
      {
        ...input,
        phases: [
          {
            ...phase,
            attachment: {
              ...phase.attachment,
              value: { ...phase.attachment.value, rangeOrigin: "spell_sensor" },
            },
          },
        ],
      },
      {
        ...input,
        phases: [
          {
            ...phase,
            attachment: {
              ...phase.attachment,
              value: {
                ...phase.attachment.value,
                selection: {
                  ...phase.attachment.value.selection,
                  visibility: "caster_can_see",
                },
              },
            },
          },
        ],
      },
      {
        ...input,
        repeatAttack: {
          ...repeatAttack,
          cost: { kind: "standard_action", action: "attack" },
        },
      },
      {
        ...input,
        repeatAttack: { ...repeatAttack, laterTurnsOnly: true },
      },
    ]) {
      expect(read(malformed)._tag).toBe("Failure");
    }
  });

  test("reads every anchored target, event, filter, and signal shape", () => {
    const targets = [
      {
        kind: "location",
        description: "door_or_window",
      },
      magicMouthInput.mechanics.anchor,
      alarmInput.mechanics.anchor,
    ] as const;
    for (const target of targets) {
      expect(decode(AnchorTargetSchema, target)).toEqual(target);
    }

    for (const event of [
      ...alarmInput.mechanics.events,
      ...magicMouthInput.mechanics.events,
    ]) {
      expect(decode(AnchoredEventSchema, event)).toEqual(event);
    }
    expect(
      decode(AnchoredFilterSchema, alarmInput.mechanics.filters[0]),
    ).toEqual(alarmInput.mechanics.filters[0]);
    for (const signal of [
      ...alarmInput.mechanics.signals,
      ...magicMouthInput.mechanics.signals,
    ]) {
      expect(decode(AnchoredSignalSchema, signal)).toEqual(signal);
    }
  });

  test("reads stat-block projections used by spawned creatures", () => {
    expect(
      decode(StatBlockValueSchema, { kind: "literal", value: 12 }),
    ).toEqual({ kind: "literal", value: 12 });
    expect(
      decode(StatBlockValueSchema, {
        kind: "linear_per_level",
        axis: "slot",
        base: 10,
        perLevel: 5,
        startingAtLevel: 2,
      }),
    ).toMatchObject({ kind: "linear_per_level" });
    expect(
      decode(StatBlockValueSchema, {
        kind: "caster_derived",
        source: "spell_save_dc",
      }),
    ).toEqual({ kind: "caster_derived", source: "spell_save_dc" });
    expect(
      decode(SixAbilityScoresSchema, {
        str: 10,
        dex: 12,
        con: 14,
        int: 8,
        wis: 11,
        cha: 6,
      }),
    ).toEqual({
      str: 10,
      dex: 12,
      con: 14,
      int: 8,
      wis: 11,
      cha: 6,
    });
    expect(
      decode(CreatureSpeedSchema, {
        kind: "fly",
        feet: { kind: "literal", value: 30 },
        requiresSlotLevel: 3,
      }),
    ).toMatchObject({ kind: "fly", requiresSlotLevel: 3 });
  });
});
