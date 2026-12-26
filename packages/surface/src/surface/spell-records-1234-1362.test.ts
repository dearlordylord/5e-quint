import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import blade from "../../content/blade_barrier.json";
import sword from "../../content/arcane_sword.json";
import sunbeam from "../../content/sunbeam.json";
import sunburst from "../../content/sunburst.json";
import cloud from "../../content/incendiary_cloud.json";
import sprite from "../../content/stat_block_sprite.json";
import { decodeSpellRecordSync, decodeStatBlockRecordSync } from "./schema.ts";
import { srdUnitCollection } from "./unit-catalog-data.ts";
import { traceAttachmentAndAreaEffectAtom } from "../interpreter/tracer-effect-attachments-areas.ts";
import { traceOutcomeEffectAtom } from "../interpreter/tracer-effect-outcomes.ts";
import { idGen } from "../interpreter/tracer-rule-labels.ts";
import type { TraceNode } from "../interpreter/tracer-model.ts";
import { EffectAtomSchema, OngoingEffectSchema } from "./schema-spell.ts";

// Independent facts: SRD 5.2.1 spells.md:574–583, 796–798, 3350–3353,
// 5354–5358, 5367–5371. These records are not a claim of playable spells.
const concentration = (amount: number) => ({
  kind: "concentration",
  upTo: { unit: "minute", amount },
});

// name, record, level, school, range, components, duration (spells.md lines).
const headers = [
  [
    "Blade Barrier, 787-794",
    blade,
    6,
    "evocation",
    { kind: "point", feet: 90 },
    { v: true, s: true, m: false },
    concentration(10),
  ],
  [
    "Arcane Sword, 570-577",
    sword,
    7,
    "evocation",
    { kind: "point", feet: 90 },
    {
      v: true,
      s: true,
      m: "a miniature sword worth 250+ GP",
      materialCostGp: 250,
    },
    concentration(1),
  ],
  [
    "Sunbeam, 5345-5352",
    sunbeam,
    6,
    "evocation",
    { kind: "self" },
    { v: true, s: true, m: "a magnifying glass" },
    concentration(1),
  ],
  [
    "Sunburst, 5360-5367",
    sunburst,
    8,
    "evocation",
    { kind: "point", feet: 150 },
    { v: true, s: true, m: "a piece of sunstone" },
    { kind: "instantaneous" },
  ],
  [
    "Incendiary Cloud, 3341-3348",
    cloud,
    8,
    "conjuration",
    { kind: "point", feet: 150 },
    { v: true, s: true, m: false },
    {
      ...concentration(1),
      earlyEnd: [{ kind: "area_dispersed_by_strong_wind" }],
    },
  ],
] as const;

describe("area and ongoing spell record fidelity", () => {
  test.each(headers)(
    "%s: header",
    (_name, record, level, school, range, components, duration) => {
      expect(record.mechanics).toMatchObject({ level, school });
      expect(record.mechanics.castingTime).toEqual({ kind: "action" });
      expect(record.mechanics.range).toEqual(range);
      expect(record.mechanics.components).toEqual(components);
      expect(record.mechanics.duration).toEqual(duration);
    },
  );
  test("Blade Barrier gives cover and Difficult Terrain where it appears", () => {
    expect(blade.mechanics.attachment.value.origin).toEqual({
      kind: "point_within_range",
    });
    expect(blade.mechanics.initialPhase.attachment).toEqual(
      blade.mechanics.attachment,
    );
    expect(blade.mechanics.operations.slice(0, 2)).toEqual([
      {
        trigger: { kind: "passive" },
        effect: { kind: "area_is_difficult_terrain" },
      },
      {
        trigger: { kind: "passive" },
        effect: { kind: "grant_cover", cover: "three_quarters" },
      },
    ]);
  });
  test("Arcane Sword attacks a creature or object when it appears", () => {
    expect(sword.mechanics.initialPhase).toEqual(
      expect.objectContaining({
        kind: "attack_roll",
        attackKind: "melee_spell_attack",
        attachment:
          sword.mechanics.operations[0]?.effect.effects[1]?.attachment,
        onHit: sword.mechanics.operations[0]?.effect.effects[1]?.onHit,
        onMiss: [{ kind: "none" }],
      }),
    );
    // The sword hovers within range.
    expect(sword.mechanics.attachment.value).toEqual({
      kind: "location",
      description: "within range",
    });
    expect(sword.mechanics.operations[0]?.effect.effects[1]?.onMiss).toEqual([
      { kind: "none" },
    ]);
    expect(
      sword.mechanics.initialPhase.attachment.value.selection,
    ).toMatchObject({
      mode: "one",
      relativePosition: {
        attachmentHoleId: sword.mechanics.attachment.holeId,
        feet: 5,
      },
    });
  });
  test("Sunbeam's Line, its repeat and its light", () => {
    expect(sunbeam.mechanics.attachment.value).toEqual({
      kind: "area",
      shape: { kind: "line", lengthFeet: 60, widthFeet: 5 },
      origin: { kind: "self" },
    });
    const save = {
      kind: "save_gate",
      ability: "con",
      dc: { kind: "caster_spell_save_dc" },
      onSuccess: { kind: "half_damage" },
    };
    expect(sunbeam.mechanics.initialPhase).toMatchObject(save);
    expect(sunbeam.mechanics.initialPhase.attachment).toEqual(
      sunbeam.mechanics.attachment,
    );
    expect(sunbeam.mechanics.operations).toMatchObject([
      {
        trigger: { kind: "passive" },
        effect: {
          kind: "emit_bright_and_dim_illumination",
          brightRadiusFeet: 30,
          dimAdditionalFeet: 30,
        },
      },
      {
        trigger: {
          kind: "on_caster_spends_action",
          cost: { kind: "standard_action", action: "magic" },
        },
        effect: save,
      },
    ]);
    for (const failed of [
      sunbeam.mechanics.initialPhase.onFail,
      sunbeam.mechanics.operations[1]?.effect.onFail,
    ]) {
      expect(failed?.kind).toBe("composite");
      expect(failed?.effects?.[1]).toEqual({
        kind: "apply_condition",
        condition: "blinded",
        duration: "start_of_caster_next_turn",
      });
    }
  });
  test("Sunburst's and Incendiary Cloud's Spheres", () => {
    expect(sunburst.mechanics.phases[0]?.attachment.value).toEqual({
      kind: "area",
      shape: { kind: "sphere", radiusFeet: 60 },
      origin: { kind: "point_within_range" },
    });
    expect(cloud.mechanics.attachment.value).toEqual({
      kind: "area",
      shape: { kind: "sphere", radiusFeet: 20 },
      origin: { kind: "point_within_range" },
    });
    expect(cloud.mechanics.initialPhase.attachment).toEqual(
      cloud.mechanics.attachment,
    );
  });
  test("Blade Barrier shares the save budget and describes a hollow ring", () => {
    expect(blade.mechanics.attachment.value.shape.options).toEqual([
      {
        kind: "wall_volume",
        maxLengthFeet: 100,
        maxHeightFeet: 20,
        thicknessFeet: 5,
      },
      {
        kind: "wall_ring",
        maxDiameterFeet: 60,
        maxHeightFeet: 20,
        thicknessFeet: 5,
      },
    ]);
    const save = {
      kind: "save_gate",
      ability: "dex",
      dc: { kind: "caster_spell_save_dc" },
      onFail: {
        kind: "damage",
        damageType: "force",
        amount: { kind: "fixed", expr: { dice: 6, dieSize: 10 } },
      },
      onSuccess: { kind: "half_damage" },
    };
    const limit = {
      kind: "once_per_turn",
      limitGroup: "blade_barrier_save_per_turn",
    };
    expect(blade.mechanics.initialPhase).toMatchObject({
      ...save,
      usageLimit: limit,
    });
    expect(blade.mechanics.operations.slice(2)).toEqual(
      ["on_creature_enters_area", "on_creature_ends_turn_in_area"].map(
        (kind) => ({ trigger: { kind }, effect: save, usageLimit: limit }),
      ),
    );
  });
  test("Arcane Sword moves and attacks with one later-turn bonus action", () => {
    expect(sword.mechanics.operations).toHaveLength(1);
    expect(sword.mechanics.operations[0]).toMatchObject({
      trigger: {
        kind: "on_caster_spends_action",
        cost: { kind: "bonus_action" },
        laterTurnsOnly: true,
      },
      effect: {
        kind: "composite_ongoing",
        effects: [
          {
            kind: "reposition_attachment",
            maxMoveFeet: 30,
            destination: { kind: "visible_space", chooser: "caster" },
          },
          {
            kind: "attack_roll",
            attackKind: "melee_spell_attack",
            attachment: {
              value: {
                selection: {
                  targetKinds: ["creature", "object"],
                  relativePosition: {
                    kind: "within_feet_of_attachment",
                    feet: 5,
                  },
                },
              },
            },
            onHit: [
              {
                kind: "damage",
                damageType: "force",
                amount: {
                  kind: "fixed",
                  expr: { dice: 4, dieSize: 12, spellcastingMod: true },
                },
              },
            ],
          },
        ],
      },
    });
  });
  test("Sunbeam deals 6d8 without slot scaling", () => {
    expect(sunbeam.mechanics.initialPhase.onFail.effects[0]).toEqual({
      kind: "damage",
      damageType: "radiant",
      amount: { kind: "fixed", expr: { dice: 6, dieSize: 8 } },
    });
    expect(
      sunbeam.mechanics.operations[1]?.effect.onFail?.effects?.[0],
    ).toEqual(sunbeam.mechanics.initialPhase.onFail.effects[0]);
  });
  test("Sunburst has a one-minute condition on an instantaneous spell", () => {
    expect(sunburst.mechanics.duration).toEqual({ kind: "instantaneous" });
    expect(sunburst.mechanics.phases[0]).toMatchObject({
      kind: "save_gate",
      ability: "con",
      dc: { kind: "caster_spell_save_dc" },
      onFail: {
        kind: "composite",
        effects: [
          {
            kind: "damage",
            damageType: "radiant",
            amount: { kind: "fixed", expr: { dice: 12, dieSize: 6 } },
          },
          {
            kind: "apply_condition",
            condition: "blinded",
            duration: { unit: "minute", amount: 1 },
          },
        ],
      },
      onSuccess: { kind: "half_damage" },
      repeatSaves: [
        { cadence: "end_of_target_turn", onSuccess: "ends_on_target" },
      ],
    });
  });
  test("Incendiary Cloud's appearance and three later saves share one limit", () => {
    const limit = {
      kind: "once_per_turn",
      limitGroup: "incendiary_cloud_save_per_turn",
    };
    const save = {
      kind: "save_gate",
      ability: "dex",
      dc: { kind: "caster_spell_save_dc" },
      onFail: {
        kind: "damage",
        damageType: "fire",
        amount: { kind: "fixed", expr: { dice: 10, dieSize: 8 } },
      },
      onSuccess: { kind: "half_damage" },
    };
    expect(cloud.mechanics.initialPhase).toMatchObject({
      ...save,
      usageLimit: limit,
    });
    expect(cloud.mechanics.duration.earlyEnd).toEqual([
      { kind: "area_dispersed_by_strong_wind" },
    ]);
    expect(cloud.mechanics.operations.slice(0, 2)).toEqual([
      {
        trigger: { kind: "passive" },
        effect: { kind: "area_is_heavily_obscured" },
      },
      {
        trigger: { kind: "on_caster_turn_start" },
        effect: {
          kind: "move_area",
          distanceFeet: 10,
          direction: "away_from_caster",
        },
      },
    ]);
    expect(cloud.mechanics.operations.slice(2)).toEqual(
      [
        "on_area_moves_into_creature_space",
        "on_creature_enters_area",
        "on_creature_ends_turn_in_area",
      ].map((kind) => ({ trigger: { kind }, effect: save, usageLimit: limit })),
    );
  });
  test("all actual records decode", () => {
    for (const record of [blade, sword, sunbeam, sunburst, cloud])
      expect(() => decodeSpellRecordSync(record)).not.toThrow();
  });
  test("condition duration codec accepts spans and existing labels, rejecting malformed spans", () => {
    const decode = Schema.decodeUnknownSync(EffectAtomSchema, {
      onExcessProperty: "error",
    });
    const encode = Schema.encodeSync(EffectAtomSchema);
    for (const duration of [
      undefined,
      "current_turn",
      "end_of_next_turn",
      "end_of_caster_next_turn",
      "spell_duration",
      "until_long_rest_or_greater_restoration",
      "start_of_caster_next_turn",
      { unit: "minute", amount: 1 },
    ]) {
      const effect = {
        kind: "apply_condition",
        condition: "blinded",
        ...(duration === undefined ? {} : { duration }),
      };
      expect(encode(decode(effect))).toEqual(effect);
    }
    for (const duration of [
      { unit: "minute", amount: 0 },
      { unit: "minute", amount: 1.5 },
      { unit: "year", amount: 1 },
      { unit: "minute", amount: 1, upcastTiers: [] },
    ])
      expect(() =>
        decode({ kind: "apply_condition", condition: "blinded", duration }),
      ).toThrow();
  });
  test("unlisted spells remain outside the published Unit catalog", () => {
    for (const id of [
      "blade_barrier",
      "arcane_sword",
      "sunbeam",
      "sunburst",
      "incendiary_cloud",
    ])
      expect(srdUnitCollection.units.some((unit) => unit.id === id)).toBe(
        false,
      );
  });
  test("stat block effects do not accept the spell-only condition timer", () => {
    expect(() => decodeStatBlockRecordSync(sprite)).not.toThrow();
    const bad = {
      ...sprite,
      statBlock: {
        ...sprite.statBlock,
        actions: sprite.statBlock.actions.map((action, index) =>
          index === 0
            ? {
                ...action,
                procedure: {
                  ...action.procedure,
                  onHit: [
                    {
                      kind: "apply_condition",
                      condition: "blinded",
                      duration: { unit: "minute", amount: 1 },
                    },
                  ],
                },
              }
            : action,
        ),
      },
    };
    expect(() => decodeStatBlockRecordSync(bad)).toThrow();
  });
  test("ongoing object attacks require explicit attachment-relative reach", () => {
    const decode = Schema.decodeUnknownSync(OngoingEffectSchema, {
      onExcessProperty: "error",
    });
    const attack = {
      kind: "attack_roll",
      attackKind: "melee_spell_attack",
      onHit: [{ kind: "none" }],
      onMiss: [{ kind: "none" }],
    };
    const reach = {
      kind: "within_feet_of_attachment",
      attachmentHoleId: "arcane_sword",
      feet: 5,
    };
    const withSelection = (selection: unknown) => ({
      ...attack,
      attachment: { kind: "target", selection },
    });
    for (const targetKinds of [
      ["creature", "object"],
      ["object", "creature"],
    ])
      expect(() =>
        decode(
          withSelection({
            mode: "one",
            targetKinds,
            relativePosition: reach,
          }),
        ),
      ).not.toThrow();
    expect(() =>
      decode(withSelection({ mode: "one", targetKinds: ["creature"] })),
    ).not.toThrow();
    expect(() =>
      decode(
        withSelection({
          mode: "one",
          targetKinds: ["creature"],
          relativePosition: reach,
        }),
      ),
    ).not.toThrow();
    expect(() => decode(attack)).not.toThrow();
    for (const selection of [
      { mode: "one", targetKinds: ["creature", "object"] },
      { mode: "one", targetKinds: ["location"], relativePosition: reach },
      {
        mode: "one",
        targetKinds: ["creature", "object"],
        relativePosition: { ...reach, feet: 0 },
      },
    ])
      expect(() => decode(withSelection(selection))).toThrow();
  });
  test("trace renders a fixed duration and preserves a relative duration", () => {
    const nodes: TraceNode[] = [];
    const ids = idGen();
    traceOutcomeEffectAtom(
      {
        kind: "apply_condition",
        condition: "blinded",
        duration: { unit: "minute", amount: 1 },
      },
      nodes,
      ids,
      undefined,
      () => null,
    );
    traceOutcomeEffectAtom(
      {
        kind: "apply_condition",
        condition: "blinded",
        duration: "end_of_next_turn",
      },
      nodes,
      ids,
      undefined,
      () => null,
    );
    expect(nodes.map((node) => node.label)).toEqual([
      "apply_condition\nblinded\nduration: 1 minute",
      "apply_condition\nblinded\nuntil: end_of_next_turn",
    ]);
  });
  test("trace distinguishes visible destinations from unoccupied ones", () => {
    const nodes: TraceNode[] = [];
    for (const kind of ["visible_space", "visible_unoccupied_space"] as const)
      traceAttachmentAndAreaEffectAtom(
        {
          kind: "reposition_attachment",
          maxMoveFeet: 30,
          destination: { kind, chooser: "caster" },
        },
        nodes,
        idGen(),
        undefined,
        () => null,
      );
    expect(nodes.map((node) => node.label)).toEqual([
      "reposition_attachment\nmax 30 ft\ndest: caster visible space",
      "reposition_attachment\nmax 30 ft\ndest: caster visible unoccupied space",
    ]);
  });
});
