import { Schema } from "effect";
import { describe, expect, test } from "vitest";

import barbarianMindlessRageInput from "../../content/barbarian_mindless_rage.json";
import barbarianRageInput from "../../content/barbarian_rage.json";
import bardicInspirationInput from "../../content/bard_bardic_inspiration.json";
import fighterActionSurgeInput from "../../content/fighter_action_surge.json";
import fighterInput from "../../content/class_fighter.json";
import clericInput from "../../content/class_cleric.json";
import clericSearUndeadInput from "../../content/cleric_sear_undead.json";
import warlockInput from "../../content/class_warlock.json";
import wizardInput from "../../content/class_wizard.json";
import monkDeflectAttacksInput from "../../content/monk_deflect_attacks.json";
import wizardArcaneRecoveryInput from "../../content/wizard_arcane_recovery.json";
import javelinOfLightningInput from "../../content/magic_item_javelin_of_lightning.json";
import druidWildResurgenceInput from "../../content/druid_wild_resurgence.json";
import sorcererFontOfMagicInput from "../../content/sorcerer_font_of_magic.json";
import { traceWeaponTemplateUnit } from "../interpreter/tracer-equipment.ts";
import { traceMagicItemUnit } from "../interpreter/tracer-feature-sources.ts";
import {
  BarbarianClassFeatureRecordSchema,
  BardClassFeatureRecordSchema,
  ClassContainerOnlyRecordSchema,
  ClassRecordSchema,
  chargedItemHolderResistances,
  FeatureAugmentMechanicsSchema,
  FighterClassFeatureRecordSchema,
  ListPreparedSpellcastingClassRecordSchema,
  NonSpellcastingClassRecordSchema,
  NonWizardClassRecordSchema,
  PactMagicClassRecordSchema,
  ReactionRollOrDamageReductionMechanicsSchema,
  ResourceExchangeSchema,
  ResourceExchangesMechanicsSchema,
  SpellcastingClassRecordSchema,
  WizardClassFeatureRecordSchema,
  WizardClassRecordSchema,
} from "./schema-nonspell.ts";
import {
  decodeMagicItemRecordSync,
  decodeWeaponTemplateRecordSync,
} from "./schema.ts";
import type { ItemDestructionPolicy } from "./types.ts";

const decode = <A>(schema: Schema.ConstraintDecoder<A>, input: unknown): A =>
  Schema.decodeUnknownSync(schema)(input);

const decodeReactionReduction = Schema.decodeUnknownSync(
  ReactionRollOrDamageReductionMechanicsSchema,
  { onExcessProperty: "error" },
);

describe("Surface non-spell schema readers", () => {
  function sharedChargeItemFixture() {
    const activation = {
      activationId: "restore_spark",
      poolId: "glimmer",
      chargeCost: 1,
      activationCost: { kind: "standard_action", action: "magic" },
      condition: { kind: "holding_item" },
      phase: {
        kind: "direct",
        attachment: { kind: "self" },
        effects: [
          {
            kind: "heal_hp",
            amount: { kind: "fixed", expr: { dice: 1, dieSize: 4 } },
            target: "self",
          },
        ],
      },
    };
    const second = {
      ...activation,
      activationId: "restore_flare",
      chargeCost: 2,
    };
    const mechanics = {
      family: "shared_charge_pool",
      pool: {
        kind: "charge_pool",
        poolId: "glimmer",
        cap: { kind: "fixed", uses: 4 },
      },
      activations: [activation, second],
    };
    const record = {
      kind: "magic_item",
      id: "synthetic_glimmer_coil",
      name: "Synthetic Glimmer Coil",
      rarity: "uncommon",
      requiresAttunement: false,
      destruction: { kind: "none" },
      provenance: {
        kind: "synthetic-test",
        section: "Shared charge Pool fixture",
      },
      mechanics,
    };

    return { record, mechanics, activation, second };
  }

  test("reads the synthetic held item's last-charge d20 policy separately from its activations", () => {
    const { record, mechanics, activation, second } = sharedChargeItemFixture();
    const destruction = {
      kind: "last_charge_roll",
      die: 20,
      destroyOn: 1,
    } as const satisfies ItemDestructionPolicy;
    const item = {
      ...record,
      destruction,
      mechanics: {
        ...mechanics,
        activations: [activation, { ...second, chargeCost: 3 }],
      },
    };
    expect(decodeMagicItemRecordSync(item)).toEqual(item);
    const withoutRoll = { ...item, destruction: record.destruction };
    expect(decodeMagicItemRecordSync(withoutRoll)).toEqual(withoutRoll);
    for (const invalid of [
      { kind: "last_charge_roll", die: 20 },
      { ...destruction, die: "20" },
      { ...destruction, kind: "permanent_on_empty" },
      { ...destruction, rolled: 1 },
    ]) {
      expect(() =>
        decodeMagicItemRecordSync({ ...item, destruction: invalid }),
      ).toThrow(/destruction/);
    }
    expect(() =>
      decodeMagicItemRecordSync({
        ...item,
        mechanics: {
          ...item.mechanics,
          pool: { ...mechanics.pool, destruction },
        },
      }),
    ).toThrow(/pool/);
  });

  test("admits and traces an item's spells cast with charges from one Pool", () => {
    const { record, mechanics } = sharedChargeItemFixture();
    const pool = {
      ...mechanics.pool,
      recharge: {
        kind: "dawn",
        regain: { kind: "fixed", expr: { dice: 1, dieSize: 3, flat: 1 } },
      },
    };
    const ranged = {
      spellId: "synthetic_bolt",
      condition: { kind: "holding_item" },
      castLevels: { minimum: 2, maximum: 4 },
      chargeCost: { atMinimumLevel: 1, perHigherLevel: 1 },
      saveDc: { kind: "fixed", dc: 13 },
    };
    const single = {
      spellId: "synthetic_glow",
      condition: { kind: "holding_item" },
      castLevels: { minimum: 1, maximum: 1 },
      chargeCost: { atMinimumLevel: 4 },
      areaOverride: { kind: "cone", lengthFeet: 45 },
      allowedOptions: ["drop", "halt"],
    };
    const withCastings = (...castings: readonly unknown[]) => ({
      ...record,
      mechanics: { family: "spellcasting_charge_pool", pool, castings },
    });
    const decoded = decodeMagicItemRecordSync(withCastings(ranged, single));
    expect(decoded).toEqual(withCastings(ranged, single));

    const trace = traceMagicItemUnit(decoded);
    const casts = trace.nodes.filter(
      ({ atomKind }) => atomKind === "cast_spell_from_item",
    );
    expect(casts.map(({ label }) => label)).toEqual([
      "cast_spell_from_item\nsynthetic_bolt\nlevels 2-4\ncharge cost 1-3\nsave DC 13",
      "cast_spell_from_item\nsynthetic_glow\nlevels 1-1\ncharge cost 4-4\narea cone 45 ft\noptions drop, halt",
    ]);
    const chargePools = trace.nodes.filter(
      ({ atomKind }) => atomKind === "charge",
    );
    expect(chargePools).toHaveLength(1);
    expect(trace.edges.filter(({ relation }) => relation === "spends")).toEqual(
      casts.map(({ id }) => ({
        from: id,
        to: chargePools[0]?.id,
        relation: "spends",
      })),
    );
    expect(
      trace.nodes.find(({ atomKind }) => atomKind === "duration_window")?.label,
    ).toBe("duration_window\ndaily at dawn (refill 1d3+1)");
    const withoutRecharge = traceMagicItemUnit(
      decodeMagicItemRecordSync({
        ...withCastings(single),
        mechanics: {
          family: "spellcasting_charge_pool",
          pool: mechanics.pool,
          castings: [single],
        },
      }),
    );
    expect(
      withoutRecharge.nodes.filter(
        ({ atomKind }) => atomKind === "duration_window",
      ),
    ).toEqual([]);

    const passive = {
      condition: { kind: "holding_item" },
      grants: [{ kind: "grant_resistance", damageType: "acid" }],
    };
    const withPassive = (changes: object) => ({
      ...record,
      mechanics: {
        ...withCastings(single).mechanics,
        passive: { ...passive, ...changes },
      },
    });
    const resisting = decodeMagicItemRecordSync(withPassive({}));
    expect(resisting).toEqual(withPassive({}));
    expect(
      [resisting, decoded, decodeMagicItemRecordSync(record)].map((item) =>
        "mechanics" in item &&
        (item.mechanics.family === "spellcasting_charge_pool" ||
          item.mechanics.family === "shared_charge_pool")
          ? chargedItemHolderResistances(item.mechanics)
          : undefined,
      ),
    ).toEqual([["acid"], [], []]);
    const { nodes, edges } = traceMagicItemUnit(resisting);
    const idOf = (atom: string) =>
      nodes.find(({ atomKind }) => atomKind === atom)?.id;
    expect(
      nodes.find(({ atomKind }) => atomKind === "grant_resistance")?.label,
    ).toBe("grant_resistance\nacid");
    expect(edges).toContainEqual({
      from: idOf("grant"),
      to: idOf("grant_resistance"),
      relation: "grants",
    });
    for (const [changes, issue] of [
      [{ grants: [] }, /grants/],
      [{ condition: { kind: "wearing_item" } }, /condition/],
    ] as const)
      expect(() => decodeMagicItemRecordSync(withPassive(changes))).toThrow(
        issue,
      );

    for (const [invalid, issue] of [
      [{ ...single, spellId: ranged.spellId }, /Duplicate item spell/],
      [
        { ...single, castLevels: { minimum: 3, maximum: 2 } },
        /Highest cast level is below the lowest/,
      ],
      [
        { ...single, castLevels: { minimum: 1, maximum: 2 } },
        /needs a range of cast levels/,
      ],
      [
        { ...single, chargeCost: { atMinimumLevel: 1, perHigherLevel: 1 } },
        /needs a range of cast levels/,
      ],
      [
        { ...single, chargeCost: { atMinimumLevel: 5 } },
        /exceeds the Pool cap/,
      ],
      [{ ...single, allowedOptions: [] }, /allowedOptions/],
      [{ ...single, allowedOptions: ["halt", "halt"] }, /allowedOptions/],
      [{ ...single, allowedOptions: ["sing"] }, /allowedOptions/],
      [{ ...single, areaOverride: { kind: "cone", lengthFeet: 0 } }, /length/],
      [
        {
          ...single,
          castLevels: { minimum: 1, maximum: 3 },
          chargeCost: { atMinimumLevel: 1, perHigherLevel: 2 },
        },
        /exceeds the Pool cap/,
      ],
    ] as const)
      expect(() =>
        decodeMagicItemRecordSync(withCastings(ranged, invalid)),
      ).toThrow(issue);
  });

  test("admits and traces charges that a worn item's wearer throws to detonate as a spell", () => {
    const { record } = sharedChargeItemFixture();
    const mechanics = {
      family: "thrown_spell_detonation",
      pool: {
        kind: "charge_pool",
        poolId: "embers",
        cap: { kind: "fixed", uses: 5 },
        initialCount: { kind: "fixed", expr: { dice: 1, dieSize: 4, flat: 1 } },
      },
      activationCost: { kind: "standard_action", action: "magic" },
      condition: { kind: "wearing_item" },
      throwRangeFeet: 30,
      detonation: {
        spellId: "synthetic_burst",
        castLevel: 2,
        saveDc: { kind: "fixed", dc: 13 },
      },
      furtherCharges: { diceEach: 2, maximumDice: 9 },
    };
    const withMechanics = (changes: object) => ({
      ...record,
      mechanics: { ...mechanics, ...changes },
    });
    const decoded = decodeMagicItemRecordSync(withMechanics({}));
    expect(decoded).toEqual(withMechanics({}));

    const { nodes, edges } = traceMagicItemUnit(decoded);
    const [detonation, ...others] = nodes.filter(
      ({ atomKind }) => atomKind === "detonate_as_spell",
    );
    expect(others).toEqual([]);
    expect(detonation?.label).toBe(
      "detonate_as_spell\nsynthetic_burst\nlevel 2\nsave DC 13\nthrown 30 ft\neach further charge +2 dice, maximum 9",
    );
    const pool = nodes.find(({ atomKind }) => atomKind === "charge");
    expect(edges).toContainEqual({
      from: detonation?.id,
      to: pool?.id,
      relation: "spends",
    });
    expect(
      edges.filter(
        ({ from, relation }) =>
          from === detonation?.id && relation === "requires",
      ),
    ).toHaveLength(1);

    const { initialCount: _count, ...uncounted } = mechanics.pool;
    for (const [invalid, issue] of [
      [{ condition: { kind: "holding_item" } }, /condition/],
      [{ throwRangeFeet: 0 }, /throwRangeFeet/],
      [{ pool: uncounted }, /initialCount/],
      [{ detonation: { ...mechanics.detonation, castLevel: 0 } }, /castLevel/],
      [{ furtherCharges: { diceEach: 0, maximumDice: 9 } }, /diceEach/],
    ] as const)
      expect(() => decodeMagicItemRecordSync(withMechanics(invalid))).toThrow(
        issue,
      );
  });

  test("admits and traces a thrown weapon that can become a bolt", () => {
    const [variant] = javelinOfLightningInput.variants;
    if (variant === undefined) throw new Error("Expected one variant.");
    const { mechanics } = variant.magic;
    const withMechanics = (changes: object) => ({
      ...javelinOfLightningInput,
      variants: [
        {
          ...variant,
          magic: { ...variant.magic, mechanics: { ...mechanics, ...changes } },
        },
      ],
    });
    const decoded = decodeWeaponTemplateRecordSync(withMechanics({}));
    expect(decoded).toEqual(javelinOfLightningInput);

    const { nodes, edges } = traceWeaponTemplateUnit(decoded);
    const labelOf = (kind: string) =>
      nodes.filter(({ atomKind }) => atomKind === kind).map((n) => n.label);
    expect(labelOf("weapon_template_root")).toEqual([
      "weapon_template_root\nJavelin of Lightning\n(weapon_javelin)",
    ]);
    expect(labelOf("replace_damage_type")).toEqual([
      "replace_damage_type\npiercing -> lightning\nwielder may, on a hit",
    ]);
    expect(labelOf("throw_weapon_as_bolt")).toEqual([
      "throw_weapon_as_bolt\ntarget within 120 ft\n5-ft-wide Line between thrower and target\nDEX save DC 13\n4d6 lightning, half on a success\nreturns to hand",
    ]);
    const idOf = (kind: string) =>
      nodes.find(({ atomKind }) => atomKind === kind)?.id;
    for (const spent of ["use_count", "attack_slot"])
      expect(edges).toContainEqual({
        from: idOf("throw_weapon_as_bolt"),
        to: idOf(spent),
        relation: "consumes",
      });

    const { bolt } = mechanics;
    for (const [invalid, issue] of [
      [{ activationCost: { kind: "bonus_action" } }, /activationCost/],
      [{ resetCadence: { kind: "never" } }, /resetCadence/],
      [
        {
          resource: { kind: "use_count", cap: { kind: "fixed", uses: 2 } },
        },
        /uses/,
      ],
      [{ bolt: { ...bolt, targetRangeFeet: 0 } }, /targetRangeFeet/],
      [{ bolt: { ...bolt, onSuccess: { kind: "no_effect" } } }, /onSuccess/],
    ] as const)
      expect(() =>
        decodeWeaponTemplateRecordSync(withMechanics(invalid)),
      ).toThrow(issue);
  });

  test("admits and traces an activation that one visible creature saves against", () => {
    const { record, mechanics, activation, second } = sharedChargeItemFixture();
    const phase = {
      kind: "save_gate",
      target: { kind: "one_visible_creature_within_range", rangeFeet: 30 },
      ability: "wis",
      dc: { kind: "fixed", dc: 13 },
      onFail: {
        kind: "apply_condition",
        condition: "paralyzed",
        duration: { kind: "timed", value: { unit: "minute", amount: 2 } },
        repeatSave: {
          cadence: "end_of_target_turn",
          onSuccess: "ends_on_target",
        },
      },
    };
    const withPhase = (authored: unknown) => ({
      ...record,
      mechanics: {
        ...mechanics,
        activations: [activation, { ...second, phase: authored }],
      },
    });
    const decoded = decodeMagicItemRecordSync(withPhase(phase));
    expect(decoded).toMatchObject({
      mechanics: { activations: [{ phase: activation.phase }, { phase }] },
    });

    const { nodes, edges } = traceMagicItemUnit(decoded);
    const [, flare] = nodes.filter(({ atomKind }) => atomKind === "activate");
    const reached = (from: string | undefined, relation: string) =>
      edges.flatMap((edge) =>
        edge.from === from && edge.relation === relation
          ? nodes.filter(({ id }) => id === edge.to)
          : [],
      );
    expect(reached(flare?.id, "attaches_to").map(({ label }) => label)).toEqual(
      ["one_visible_creature_within_range\n30 ft"],
    );
    const [save, ...otherSaves] = reached(flare?.id, "applies");
    expect(otherSaves).toEqual([]);
    expect(save?.label).toBe("save_gate\nWIS save DC 13");
    const [condition] = reached(save?.id, "branches_on_fail");
    expect(condition?.label).toBe("apply_condition\nparalyzed");
    expect(
      reached(condition?.id, "grants").map(({ atomKind }) => atomKind),
    ).toEqual(["persist"]);
    expect(reached(save?.id, "repeats_as").map(({ label }) => label)).toEqual([
      "repeat_save\ncadence: end_of_target_turn\non success: ends_on_target",
    ]);

    for (const [invalid, issue] of [
      [{ ...phase, target: { ...phase.target, rangeFeet: 0 } }, /rangeFeet/],
      [{ ...phase, target: { ...phase.target, kind: "self" } }, /target/],
      [{ ...phase, dc: { kind: "fixed", dc: 0 } }, /dc/],
      [
        { ...phase, onFail: { ...phase.onFail, repeatSave: undefined } },
        /repeatSave/,
      ],
      [{ ...phase, effects: activation.phase.effects }, /effects/],
    ] as const)
      expect(() => decodeMagicItemRecordSync(withPhase(invalid))).toThrow(
        issue,
      );
  });

  test("admits and traces two held Magic activations spending from one charge Pool", () => {
    const { record, mechanics, activation, second } = sharedChargeItemFixture();
    const decoded = decodeMagicItemRecordSync(record);
    expect(decoded).toMatchObject({ mechanics });
    const recharge = {
      kind: "dawn",
      regain: { kind: "fixed", expr: { dice: 1, dieSize: 3 } },
    };
    const withRecharge = (authoredRecharge: unknown) => ({
      ...record,
      mechanics: {
        ...mechanics,
        pool: { ...mechanics.pool, recharge: authoredRecharge },
      },
    });
    const rechargeable = decodeMagicItemRecordSync(withRecharge(recharge));
    expect(rechargeable).toMatchObject({
      mechanics: { pool: { recharge } },
    });
    expect(() =>
      decodeMagicItemRecordSync(
        withRecharge({ ...recharge, kind: "long_rest" }),
      ),
    ).toThrow();
    expect(() =>
      decodeMagicItemRecordSync(
        withRecharge({
          ...recharge,
          regain: { ...recharge.regain, expr: { dice: 0, dieSize: 3 } },
        }),
      ),
    ).toThrow();
    for (const malformed of [
      null,
      undefined,
      {
        ...recharge,
        regain: { ...recharge.regain, expr: { dice: 1, dieSize: 0 } },
      },
      {
        ...recharge,
        regain: { ...recharge.regain, expr: { dice: 1, dieSize: 3, flat: 0 } },
      },
    ])
      expect(() => decodeMagicItemRecordSync(withRecharge(malformed))).toThrow(
        /recharge/,
      );
    expect(decoded).not.toHaveProperty("mechanics.pool.recharge");
    const traceWithoutRecharge = traceMagicItemUnit(decoded);
    expect(
      traceWithoutRecharge.nodes.filter(
        (node) => node.atomKind === "duration_window",
      ),
    ).toEqual([]);
    const trace = traceMagicItemUnit(rechargeable);
    const pools = trace.nodes.filter((node) => node.atomKind === "charge");
    const procedures = trace.nodes.filter(
      (node) => node.atomKind === "activate",
    );
    const spends = trace.edges.filter((edge) => edge.relation === "spends");
    expect(pools).toHaveLength(1);
    const windows = trace.nodes.filter(
      (node) => node.atomKind === "duration_window",
    );
    expect(windows.map((node) => node.label)).toEqual([
      "duration_window\ndaily at dawn (refill 1d3)",
    ]);
    expect(
      trace.edges.filter((edge) => edge.relation === "persists_until"),
    ).toEqual([
      { from: pools[0]?.id, to: windows[0]?.id, relation: "persists_until" },
    ]);
    expect(procedures.map((node) => node.label)).toEqual([
      "activate\nrestore_spark\ncharge cost 1",
      "activate\nrestore_flare\ncharge cost 2",
    ]);
    expect(spends.map((edge) => edge.from)).toEqual(
      procedures.map((node) => node.id),
    );
    expect(new Set(spends.map((edge) => edge.to))).toEqual(
      new Set(pools.map((node) => node.id)),
    );

    const rejectsActivation = (invalid: unknown, issue: RegExp) => {
      expect(() =>
        decodeMagicItemRecordSync({
          ...record,
          mechanics: { ...mechanics, activations: [activation, invalid] },
        }),
      ).toThrow(issue);
    };
    rejectsActivation(
      { ...second, poolId: "missing" },
      /declared charge Pool\s+at \["mechanics"\]\["activations"\]\[1\]\["poolId"\]/,
    );
    rejectsActivation(
      { ...second, activationId: activation.activationId },
      /Duplicate activation ID\s+at \["mechanics"\]\["activations"\]\[1\]\["activationId"\]/,
    );
    rejectsActivation(
      { ...second, chargeCost: 5 },
      /exceeds the Pool cap\s+at \["mechanics"\]\["activations"\]\[1\]\["chargeCost"\]/,
    );
    rejectsActivation({ ...second, chargeCost: 0 }, /chargeCost/);
    rejectsActivation({ ...second, chargeCost: 0.5 }, /chargeCost/);
    rejectsActivation(
      { ...second, condition: { kind: "wearing_item" } },
      /condition/,
    );
    rejectsActivation(
      { ...second, activationCost: { kind: "bonus_action" } },
      /activationCost/,
    );
    rejectsActivation(
      { ...second, phase: { ...second.phase, kind: "save_gate" } },
      /phase/,
    );
    rejectsActivation({ ...second, recharge: {} }, /recharge/);

    const activationWithAmount = (amount: unknown) => ({
      ...second,
      phase: {
        ...second.phase,
        effects: [{ kind: "heal_hp", amount, target: "self" }],
      },
    });
    const fixedAmount = (expr: unknown) => ({ kind: "fixed", expr });
    const signedAmount = fixedAmount({ dice: 2, dieSize: 6, flat: -1 });
    const signedActivation = activationWithAmount(signedAmount);
    expect(
      decodeMagicItemRecordSync({
        ...record,
        mechanics: {
          ...mechanics,
          activations: [activation, signedActivation],
        },
      }),
    ).toMatchObject({
      mechanics: { activations: [activation, signedActivation] },
    });

    rejectsActivation(
      activationWithAmount({
        kind: "linked",
        link: { kind: "damage_dealt", scale: "full" },
      }),
      /amount/,
    );
    rejectsActivation(
      activationWithAmount({ kind: "resource_spent" }),
      /amount/,
    );
    for (const dice of [0, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
      rejectsActivation(
        activationWithAmount(fixedAmount({ dice, dieSize: 4 })),
        /dice/,
      );
    }
    rejectsActivation(
      activationWithAmount(fixedAmount({ dice: 1, dieSize: 7 })),
      /dieSize/,
    );
    for (const flat of [
      0.5,
      Number.MIN_SAFE_INTEGER - 1,
      Number.MAX_SAFE_INTEGER + 1,
    ]) {
      rejectsActivation(
        activationWithAmount(fixedAmount({ dice: 1, dieSize: 4, flat })),
        /flat/,
      );
    }
    rejectsActivation(
      activationWithAmount(
        fixedAmount({ dice: 1, dieSize: 4, abilityModifier: "wis" }),
      ),
      /abilityModifier/,
    );

    for (const uses of [0, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
      expect(() =>
        decodeMagicItemRecordSync({
          ...record,
          mechanics: {
            ...mechanics,
            pool: { ...mechanics.pool, cap: { ...mechanics.pool.cap, uses } },
          },
        }),
      ).toThrow(/uses/);
    }
  });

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

  test("rejects resource exchanges that repeat a spend", () => {
    const decodeExchanges = Schema.decodeUnknownSync(
      ResourceExchangesMechanicsSchema,
    );
    const mechanics = druidWildResurgenceInput.mechanics;
    const [slotExchange] = mechanics.exchanges;
    expect(decodeExchanges(mechanics)).toEqual(mechanics);
    expect(() =>
      decodeExchanges({
        ...mechanics,
        exchanges: [slotExchange, slotExchange],
      }),
    ).toThrow("A feature's resource exchanges must have distinct spends.");
  });

  test("rejects a resource exchange whose amounts name a missing side", () => {
    const decodeExchange = Schema.decodeUnknownSync(ResourceExchangeSchema);
    const [slotForPoints, pointsForSlot] =
      sorcererFontOfMagicInput.mechanics.exchanges;
    const message =
      "Points gained for a Spell Slot need a spent Spell Slot, and points spend only on a Spell Slot cost table.";
    expect(decodeExchange(slotForPoints)).toEqual(slotForPoints);
    expect(decodeExchange(pointsForSlot)).toEqual(pointsForSlot);
    expect(() =>
      decodeExchange({ ...slotForPoints, spend: pointsForSlot.spend }),
    ).toThrow(message);
    expect(() =>
      decodeExchange({ ...pointsForSlot, spend: slotForPoints.spend }),
    ).toThrow(message);
    expect(() =>
      decodeExchange({ ...slotForPoints, gain: pointsForSlot.gain }),
    ).toThrow(message);
  });

  test("reads Sear Undead's failed-save damage roll on Turn Undead from level 5", () => {
    const decodeAugment = Schema.decodeUnknownSync(
      FeatureAugmentMechanicsSchema,
    );
    const mechanics = clericSearUndeadInput.mechanics;
    expect(decodeAugment(mechanics)).toEqual(mechanics);
    const [roll] = mechanics.additions;
    expect(() =>
      decodeAugment({
        ...mechanics,
        additions: [
          {
            ...roll,
            dice: {
              ...roll?.dice,
              count: { kind: "ability_modifier", ability: "wis", minimum: 0 },
            },
          },
        ],
      }),
    ).toThrow();
    expect(
      clericInput.featureGrants.find(
        (grant) => grant.unitId === clericSearUndeadInput.id,
      )?.level,
    ).toBe(clericSearUndeadInput.acquiredAtLevel);
  });

  test("rejects a feature augment that repeats an addition kind", () => {
    const decodeAugment = Schema.decodeUnknownSync(
      FeatureAugmentMechanicsSchema,
    );
    const mechanics = barbarianMindlessRageInput.mechanics;
    const [immunity] = mechanics.additions;
    expect(decodeAugment(mechanics)).toEqual(mechanics);
    expect(() =>
      decodeAugment({ ...mechanics, additions: [immunity, immunity] }),
    ).toThrow("A feature augment must not repeat an addition kind.");
  });
});
