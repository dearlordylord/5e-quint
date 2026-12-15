import { SpellSlotLevel } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import { srdUnitCollection } from "../surface/unit-catalog.ts";
import type {
  ClassFeatureMechanics,
  MagicItemMechanics,
} from "../surface/types.ts";
import {
  describeCommandCost,
  describeCommandRange,
  maTag,
} from "./tracer-creature-actions.ts";
import { formatPrimaryAbilityExpression } from "./tracer-character-sources.ts";
import { traceActionRestriction } from "./tracer-action-restrictions.ts";
import { traceEffectModeChoice } from "./tracer-activation.ts";
import { traceDuration } from "./tracer-duration.ts";
import { traceActionAndRollEffectAtom } from "./tracer-effect-actions-rolls.ts";
import {
  describeFeatureChoiceChange,
  describePassiveOperationWindow,
  traceClassFeatureMechanics,
} from "./tracer-feature-mechanics.ts";
import { traceMagicItemMechanics } from "./tracer-feature-sources.ts";
import { traceRiderExpiry } from "./tracer-mastery.ts";
import { traceNodeId } from "./tracer-model.ts";
import type { TraceEdge, TraceNode } from "./tracer-model.ts";
import { idGen } from "./tracer-rule-labels.ts";

describe("Surface trace helper branches", () => {
  test("traces a class cantrip damage modifier without inventing an improvement", () => {
    const mechanics: Extract<
      ClassFeatureMechanics,
      { readonly family: "class_cantrip_damage_ability_modifier" }
    > = {
      family: "class_cantrip_damage_ability_modifier",
      cantripSourceClassName: "cleric",
      ability: "wis",
    };
    const nodes: TraceNode[] = [];
    traceClassFeatureMechanics(mechanics, nodes, [], idGen());
    expect(nodes).toHaveLength(1);
    expect(nodes[0]?.atomKind).toBe("class_cantrip_damage_ability_modifier");
    expect(nodes[0]?.label).toBe(
      "class_cantrip_damage_ability_modifier\ncleric cantrips\nwis to damage",
    );
  });

  test.each([
    [
      "resource_exchanges",
      [
        "1 spell slot → 1 expended druid_wild_shape use (no_unexpended_uses)",
        "once per own turn",
        "1 druid_wild_shape use → created level 1 spell slot until long_rest",
        "once until long rest finished",
      ],
    ],
    [
      "chosen_prepared_spell_access",
      [
        "choose 2",
        "cleric | druid | wizard",
        "always_prepared",
        "replace 1 on class_level_gain",
      ],
    ],
    [
      "feature_augment",
      [
        "barbarian_rage",
        "immune to charmed, frightened while active",
        "charmed, frightened end on activation",
      ],
    ],
    ["marked_creature_defenses_disclosure", ["hunters_mark"]],
    [
      "attack_roll_defense_choice",
      [
        "choose_one",
        "short_or_long_rest",
        "opportunity_attack",
        "same_attacker_against_self",
        "end_of_current_turn",
      ],
    ],
    [
      "prepared_spell_rest_replacement",
      [
        "short_rest_completion",
        "replace 1",
        "class_spellcasting → own_spellbook",
        "minimum spell level 1",
      ],
    ],
  ] as const)("traces canonical %s execution facts", (family, facts) => {
    const unit = srdUnitCollection.units.find(
      (unit) =>
        unit.kind === "class_feature" && unit.mechanics.family === family,
    );
    if (unit?.kind !== "class_feature")
      throw new Error(`Missing ${family} fixture`);
    const nodes: TraceNode[] = [];
    const edges: TraceEdge[] = [];
    traceClassFeatureMechanics(unit.mechanics, nodes, edges, idGen());
    expect(nodes.some((node) => node.atomKind === family)).toBe(true);
    const labels = nodes.map((node) => node.label).join("\n");
    for (const fact of facts) expect(labels).toContain(fact);
    if (family === "attack_roll_defense_choice") expect(edges).toHaveLength(2);
  });

  test.each([
    [
      "bard_font_of_inspiration",
      [
        "finish short rest: all expended bard_bardic_inspiration uses",
        "1 spell slot → 1 expended bard_bardic_inspiration use",
      ],
    ],
    [
      "sorcerer_sorcerous_restoration",
      [
        "finish short rest: expended sorcerer_font_of_magic points up to half_class_level_rounded_down (optional), once until long rest finished",
      ],
    ],
    [
      "wizard_arcane_recovery",
      [
        "finish short rest: expended spell slots, combined level up to half_class_level_rounded_up, slot level < 6 (optional), once until long rest finished",
      ],
    ],
    [
      "warlock_magical_cunning",
      [
        "activation one_minute_rite: expended pact slots up to half_maximum_rounded_up, all at class level 20 (optional), once until long rest finished",
      ],
    ],
    [
      "monk_uncanny_metabolism",
      [
        "roll Initiative: all expended monk_monks_focus uses (optional), once until long rest finished",
      ],
    ],
    [
      "druid_natural_recovery",
      [
        "finish short rest: expended spell slots, combined level up to half_class_level_rounded_up, slot level < 6 (optional), once until long rest finished",
      ],
    ],
    [
      "sorcerer_sorcery_incarnate",
      [
        "sorcerer_innate_sorcery",
        "activate when no_unexpended_uses: spend 2 sorcerer_font_of_magic points",
        "2 Metamagic options per spell while active",
      ],
    ],
    [
      "cleric_sear_undead",
      [
        "cleric_turn_undead",
        "optional roll: wis modifier d8 (min 1) radiant damage to each creature that fails the save",
      ],
    ],
  ] as const)("traces %s's resource facts", (unitId, facts) => {
    const unit = srdUnitCollection.units.find(
      (candidate) => candidate.id === unitId,
    );
    if (unit?.kind !== "class_feature")
      throw new Error(`Missing ${unitId} fixture`);
    const nodes: TraceNode[] = [];
    traceClassFeatureMechanics(unit.mechanics, nodes, [], idGen());
    const labels = nodes.map((node) => node.label).join("\n");
    for (const fact of facts) expect(labels).toContain(fact);
  });

  test("traces each part of a composite acquisition option under its option id", () => {
    const unit = srdUnitCollection.units.find(
      (candidate) => candidate.id === "sorcerer_elemental_affinity",
    );
    if (unit?.kind !== "class_feature")
      throw new Error("Missing Elemental Affinity fixture");
    const nodes: TraceNode[] = [];
    const edges: TraceEdge[] = [];
    const [choiceId] = traceClassFeatureMechanics(
      unit.mechanics,
      nodes,
      edges,
      idGen(),
    );
    const fireTargets = edges
      .filter((edge) => edge.from === choiceId && edge.relation === "fire")
      .map((edge) => nodes.find((node) => node.id === edge.to));
    expect(fireTargets.map((node) => node?.atomKind)).toEqual([
      "grant",
      "spell_damage_roll_ability_modifier",
    ]);
    expect(fireTargets[1]?.label).toBe(
      "spell_damage_roll_ability_modifier\ndeals fire\ncha to 1 damage roll",
    );
    expect(edges.filter((edge) => edge.from === choiceId)).toHaveLength(10);
  });

  test("omits an unconfigured Pact Slot recovery upgrade from the trace", () => {
    const unit = srdUnitCollection.units.find(
      (candidate) => candidate.id === "warlock_magical_cunning",
    );
    if (
      unit?.kind !== "class_feature" ||
      unit.mechanics.family !== "resource_recovery" ||
      unit.mechanics.recovery.recovers.kind !== "expended_pact_slots_up_to"
    ) {
      throw new Error("Missing Pact Slot recovery fixture");
    }
    const nodes: TraceNode[] = [];
    traceClassFeatureMechanics(
      {
        ...unit.mechanics,
        recovery: {
          ...unit.mechanics.recovery,
          recovers: {
            kind: unit.mechanics.recovery.recovers.kind,
            cap: unit.mechanics.recovery.recovers.cap,
          },
        },
      },
      nodes,
      [],
      idGen(),
    );
    const recovery = nodes.find(
      (node) => node.atomKind === "resource_recovery",
    );
    expect(recovery?.label).toContain(
      "expended pact slots up to half_maximum_rounded_up",
    );
    expect(recovery?.label).not.toContain("all at class level");
  });

  test("describes optional creature-control facts", () => {
    const actionControl = {
      initiative: "own_roll",
      commandCost: { kind: "action" },
    } as const;

    expect(maTag(undefined)).toBe("");
    expect(maTag({ kind: "literal", value: 2 })).toBe("\nmultiattack ×2");
    expect(describeCommandCost(actionControl)).toBe("action");
    expect(describeCommandRange(actionControl)).toBe("range unspecified");
  });

  test("describes both primary-ability expression kinds", () => {
    expect(
      formatPrimaryAbilityExpression({
        kind: "all_of",
        abilities: ["str", "dex"],
      }),
    ).toBe("str and dex");
    expect(
      formatPrimaryAbilityExpression({
        kind: "any_of",
        abilities: ["int", "wis"],
      }),
    ).toBe("int or wis");
  });

  test("keeps unrestricted actions and duration branches terse", () => {
    const nodes: TraceNode[] = [];
    const edges: TraceEdge[] = [];
    const ids = idGen();

    traceActionRestriction(
      { kind: "none" },
      traceNodeId("target"),
      nodes,
      edges,
      ids,
    );
    traceDuration(
      { kind: "permanent" },
      traceNodeId("procedure"),
      nodes,
      edges,
      ids,
    );
    traceDuration(
      {
        kind: "slot_tiered",
        base: {
          kind: "concentration",
          upTo: { amount: 1, unit: "minute" },
        },
        tiers: [
          { atSlot: SpellSlotLevel.make(8), duration: { kind: "permanent" } },
          {
            atSlot: SpellSlotLevel.make(9),
            duration: { kind: "permanent", endsOn: ["dispel"] },
          },
        ],
      },
      traceNodeId("tiered-procedure"),
      nodes,
      edges,
      ids,
    );

    expect(nodes.map((node) => node.label)).toEqual([
      "persist\npermanent",
      "slot_tiered_duration\nbase: concentration up to 1 minute\nslot >= 8: permanent\nslot >= 9: permanent until dispel",
    ]);
    expect(edges).toEqual([
      expect.objectContaining({ from: "procedure", relation: "grants" }),
      expect.objectContaining({
        from: "tiered-procedure",
        relation: "grants",
      }),
    ]);
  });

  test("omits null outcomes from activation effect modes", () => {
    const nodes: TraceNode[] = [];
    const edges: TraceEdge[] = [];

    traceEffectModeChoice(
      {
        label: "Synthetic mode",
        options: [
          {
            id: "synthetic_none",
            displayName: "No Effect",
            effects: [{ kind: "none" }],
          },
        ],
      },
      traceNodeId("procedure"),
      traceNodeId("attachment"),
      null,
      nodes,
      edges,
      idGen(),
    );

    expect(nodes.some((node) => node.atomKind === "none")).toBe(false);
  });

  test("uses a hole id when an ability filter has no authored label", () => {
    const nodes: TraceNode[] = [];

    traceActionAndRollEffectAtom(
      {
        kind: "modify_roll_advantage",
        mode: "advantage",
        on: ["ability_check"],
        abilityFilter: {
          kind: "hole",
          holeId: "synthetic_ability",
          value: {
            kind: "choice",
            label: "Synthetic ability",
            options: ["str"],
          },
        },
      },
      nodes,
      idGen(),
    );

    expect(nodes.at(-1)?.label).toContain("ability: synthetic_ability");
  });

  test("describes both feature-choice replacement cadences", () => {
    expect(describeFeatureChoiceChange({ kind: "never" })).toBe(
      "no replacement",
    );
    expect(describeFeatureChoiceChange({ kind: "class_level", count: 1 })).toBe(
      "change 1 on class_level",
    );
  });

  test("describes singular and conditional passive windows", () => {
    expect(
      describePassiveOperationWindow({
        trigger: { kind: "elapsed_time", amount: 1, unit: "hour" },
        effect: { kind: "none" },
      }),
    ).toBe("duration_window\nevery 1 hour");
    expect(
      describePassiveOperationWindow({
        trigger: { kind: "elapsed_time", amount: 2, unit: "day" },
        predicate: {
          kind: "at_hp_threshold",
          comparison: "lte",
          threshold: 1,
        },
        effect: { kind: "none" },
      }),
    ).toBe("duration_window\nevery 2 days\nif HP <= 1");
  });

  test("traces every admitted composite class-feature family", () => {
    const mechanicsFor = <Family extends ClassFeatureMechanics["family"]>(
      family: Family,
    ): Extract<ClassFeatureMechanics, { readonly family: Family }> => {
      const unit = srdUnitCollection.units.find(
        (candidate) =>
          candidate.kind === "class_feature" &&
          candidate.mechanics.family === family,
      );
      if (
        unit === undefined ||
        unit.kind !== "class_feature" ||
        unit.mechanics.family !== family
      ) {
        throw new Error(`Missing canonical ${family} mechanics fixture`);
      }
      // The decoded Unit and immediately preceding family guard establish the
      // generic Extract branch; TypeScript does not preserve that correlation.
      return unit.mechanics as Extract<
        ClassFeatureMechanics,
        { readonly family: Family }
      >;
    };
    const parts = [
      mechanicsFor("passive"),
      mechanicsFor("activation"),
      mechanicsFor("alternate_action_cost"),
      mechanicsFor("on_hit_trigger"),
      mechanicsFor("save_damage_replacement"),
      mechanicsFor("reaction_roll_or_damage_reduction"),
    ] as const;
    const nodes: TraceNode[] = [];
    const edges: TraceEdge[] = [];

    traceClassFeatureMechanics(
      { family: "composite", parts },
      nodes,
      edges,
      idGen(),
    );

    expect(nodes.length).toBeGreaterThan(parts.length);
  });

  test("traces every admitted composite magic-item family", () => {
    const mechanicsFor = <Family extends MagicItemMechanics["family"]>(
      family: Family,
    ): Extract<MagicItemMechanics, { readonly family: Family }> => {
      for (const unit of srdUnitCollection.units) {
        if (
          unit.kind === "magic_item" &&
          !("variants" in unit) &&
          unit.mechanics.family === family
        ) {
          // The decoded Unit and local family guard establish the requested
          // generic Extract branch; TypeScript does not preserve the correlation.
          return unit.mechanics as Extract<
            MagicItemMechanics,
            { readonly family: Family }
          >;
        }
        if (unit.kind === "class_feature" && unit.mechanics.family === family) {
          // Magic-item composite components reuse this decoded mechanics shape;
          // the local family guard establishes the requested Extract branch.
          return unit.mechanics as Extract<
            MagicItemMechanics,
            { readonly family: Family }
          >;
        }
      }
      throw new Error(`Missing canonical ${family} mechanics fixture`);
    };
    const onHitUnit = srdUnitCollection.units.find(
      (unit) =>
        unit.kind === "mastery" && unit.mechanics.family === "on_hit_trigger",
    );
    if (
      onHitUnit === undefined ||
      onHitUnit.kind !== "mastery" ||
      onHitUnit.mechanics.family !== "on_hit_trigger"
    ) {
      throw new Error("Missing canonical on-hit mechanics fixture");
    }
    // The schema deliberately shares mastery on-hit mechanics with magic-item
    // composite parts; the decoded kind/family guard proves this branch.
    const onHit = onHitUnit.mechanics as Extract<
      MagicItemMechanics,
      { readonly family: "on_hit_trigger" }
    >;
    const activation = mechanicsFor("activation");
    if (activation.resource === undefined || activation.phases === undefined) {
      throw new Error(
        "Canonical magic-item activation fixture lacks reaction prelude facts",
      );
    }
    const triggeredReaction = {
      ...activation,
      family: "triggered_reaction",
      activationCost: { kind: "reaction" },
      resource: activation.resource,
      phases: activation.phases,
      range: { kind: "self" },
      interruptsTrigger: true,
    } as const satisfies Extract<
      MagicItemMechanics,
      { readonly family: "triggered_reaction" }
    >;
    const parts = [
      mechanicsFor("passive"),
      activation,
      triggeredReaction,
      onHit,
    ] as const;
    const nodes: TraceNode[] = [];
    const edges: TraceEdge[] = [];
    const ids = idGen();

    traceMagicItemMechanics(onHit, nodes, edges, ids);
    traceMagicItemMechanics({ family: "composite", parts }, nodes, edges, ids);

    expect(nodes.length).toBeGreaterThan(parts.length);
  });

  test("traces remaining rider expiries and optional feat labels", () => {
    const nodes: TraceNode[] = [];
    const edges: TraceEdge[] = [];
    const ids = idGen();

    traceRiderExpiry(
      { kind: "end_of_next_turn" },
      traceNodeId("effect"),
      nodes,
      edges,
      ids,
    );
    traceRiderExpiry(
      { kind: "caster_turn_start" },
      traceNodeId("effect"),
      nodes,
      edges,
      ids,
    );

    expect(nodes).toHaveLength(2);
    expect(edges).toEqual(
      nodes.map((node) => ({
        from: traceNodeId("effect"),
        to: node.id,
        relation: "persists_until",
      })),
    );
  });
});
