import { describe, expect, test } from "vitest";

import { unitId } from "@dnd/shared/game-facts";
import { abilityScore } from "@dnd/shared/types";
import { traceNodeId } from "./tracer-model.ts";
import type { TraceEdge, TraceNode } from "./tracer-model.ts";
import {
  describeUseCountCap,
  traceActivationCost,
  traceActivationResource,
  traceConsumableEffectsMagicItem,
  traceConsumablePoisonMagicItem,
  traceConsumableRestorationMagicItem,
  traceResetCadence,
} from "./tracer-activated-abilities.ts";
import { idGen } from "./tracer-rule-labels.ts";

function traceState(): {
  readonly nodes: TraceNode[];
  readonly edges: TraceEdge[];
} {
  return { nodes: [], edges: [] };
}

describe("Surface activated-ability tracing", () => {
  test("traces a sequenced Action plus Bonus Action activation", () => {
    const { nodes, edges } = traceState();

    traceActivationCost(
      { kind: "action_plus_bonus_action" },
      traceNodeId("procedure"),
      nodes,
      edges,
      idGen(),
    );

    expect(nodes.map((node) => node.atomKind)).toEqual([
      "action_quota",
      "bonus_action_quota",
    ]);
    expect(edges).toHaveLength(2);
  });

  const potionUse = {
    activationCost: { kind: "bonus_action" },
    recipient: {
      kind: "drink_or_administer",
      administerRangeFeet: 5,
      requirement: "swallow",
    },
  } as const;
  const hours = (amount: number) =>
    ({ kind: "timed", value: { amount, unit: "hour" } }) as const;

  test("traces what a used up item ends", () => {
    const { nodes, edges } = traceState();

    const procedure = traceConsumableRestorationMagicItem(
      {
        family: "consumable_restoration",
        ...potionUse,
        effects: [
          { kind: "cure_magical_contagions" },
          { kind: "remove_condition", condition: ["blinded", "poisoned"] },
          { kind: "remove_exhaustion", levels: "all" },
          { kind: "maximize_hit_point_dice", duration: hours(24) },
        ],
      },
      nodes,
      edges,
      idGen(),
    );

    const effects = nodes.filter(({ category }) => category === "effect");
    expect(effects.map(({ label }) => label)).toEqual([
      "cure_magical_contagions",
      "remove_condition\nblinded, poisoned",
      "remove_exhaustion\nall levels",
      "maximize_hit_point_dice\nmost HP from each die spent",
    ]);
    for (const { id } of effects)
      expect(edges).toContainEqual({
        from: procedure,
        to: id,
        relation: "applies",
      });
    expect(edges.filter(({ from }) => from === effects[3]?.id)).toHaveLength(1);
  });

  test("traces a poison's damage, its save and what a failure does", () => {
    const { nodes, edges } = traceState();

    const procedure = traceConsumablePoisonMagicItem(
      {
        family: "consumable_poison",
        ...potionUse,
        damage: {
          amount: { kind: "fixed", expr: { dice: 4, dieSize: 6 } },
          damageType: "poison",
        },
        savingThrow: {
          ability: "con",
          dc: { kind: "fixed", dc: 13 },
          onFail: {
            kind: "apply_condition",
            condition: "poisoned",
            duration: hours(1),
          },
        },
      },
      nodes,
      edges,
      idGen(),
    );

    const labelled = (label: string) =>
      nodes.find((node) => node.label === label)?.id;
    const save = labelled("save_gate\nCON save DC 13");
    expect(edges).toEqual(
      expect.arrayContaining([
        {
          from: procedure,
          to: labelled("damage\n4d6 poison"),
          relation: "applies",
        },
        { from: procedure, to: save, relation: "applies" },
        {
          from: save,
          to: labelled("apply_condition\npoisoned"),
          relation: "branches_on_fail",
        },
      ]),
    );
  });

  test("traces what a used up item gives and for how long", () => {
    const { nodes, edges } = traceState();

    traceConsumableEffectsMagicItem(
      {
        family: "consumable_effects",
        activationCost: { kind: "bonus_action" },
        recipient: {
          kind: "drink_or_administer",
          administerRangeFeet: 5,
          requirement: "swallow",
        },
        duration: { kind: "timed", value: { amount: 1, unit: "hour" } },
        effects: [
          {
            kind: "grant_resistance",
            damageType: { kind: "all_damage_types" },
          },
          {
            kind: "grant_resistance",
            damageType: {
              kind: "hole",
              holeId: "synthetic_damage_type",
              label: "Damage type",
              value: {
                kind: "choice",
                label: "Damage type",
                options: ["cold", "fire"],
              },
            },
          },
          { kind: "effect_of_spell", spellId: unitId("bless") },
          {
            kind: "effect_of_spell",
            spellId: unitId("enlarge_reduce"),
            modeId: "reduce",
          },
          {
            kind: "effect_of_spell",
            spellId: unitId("haste"),
            aftermath: "none",
          },
          { kind: "apply_condition", condition: "invisible" },
          {
            kind: "grant_speed",
            speedKind: "climb",
            feet: { kind: "walk_speed" },
          },
          {
            kind: "modify_roll_advantage",
            mode: "advantage",
            on: ["ability_check"],
            abilityCheckTrigger: { kind: "climb" },
            skillFilter: { kind: "fixed", skills: ["athletics"] },
          },
          {
            kind: "set_ability_score",
            ability: "str",
            value: abilityScore(21),
            mode: "floor",
          },
        ],
      },
      nodes,
      edges,
      idGen(),
    );

    const effects = nodes.filter(({ category }) => category === "effect");
    expect(effects.map(({ label }) => label)).toEqual([
      "grant_resistance\nall damage",
      "grant_resistance\none of cold, fire",
      "effect_of_spell\nbless",
      "effect_of_spell\nenlarge_reduce, reduce",
      "effect_of_spell\nhaste, nothing as it ends",
      "apply_condition\ninvisible",
      "grant_speed\nclimb equal to Speed",
      "modify_roll_advantage\nadvantage on athletics checks to climb",
      "set_ability_score\nstr at least 21",
    ]);
    expect(nodes.map(({ atomKind }) => atomKind)).toContain(
      "bonus_action_quota",
    );
    expect(
      nodes.filter(({ category }) => category === "lifecycle"),
    ).toMatchObject([
      { atomKind: "persist" },
      { atomKind: "expire", label: "expire\n1 hour" },
    ]);
    const [procedure] = nodes;
    expect(
      edges.filter(({ from }) => from === procedure?.id).map((e) => e.relation),
    ).toEqual(
      expect.arrayContaining([...effects.map(() => "applies"), "grants"]),
    );
  });

  test("traces an effect that its bearer can end", () => {
    const { nodes, edges } = traceState();

    traceConsumableEffectsMagicItem(
      {
        family: "consumable_effects",
        ...potionUse,
        duration: {
          kind: "timed",
          value: { amount: 1, unit: "hour" },
          earlyEnd: [{ kind: "dismissed_by_target", action: "bonus_action" }],
        },
        effects: [{ kind: "effect_of_spell", spellId: unitId("gaseous_form") }],
      },
      nodes,
      edges,
      idGen(),
    );

    expect(nodes.find(({ atomKind }) => atomKind === "expire")?.label).toBe(
      "expire\n1 hour\nor early on: dismissed_by_target:bonus_action",
    );
  });

  test("traces a duration that is rolled", () => {
    const { nodes, edges } = traceState();

    const procedure = traceConsumableEffectsMagicItem(
      {
        family: "consumable_effects",
        ...potionUse,
        duration: {
          kind: "rolled_time",
          amount: { dice: 1, dieSize: 4 },
          unit: "hour",
        },
        effects: [{ kind: "apply_condition", condition: "invisible" }],
      },
      nodes,
      edges,
      idGen(),
    );

    const lasting = nodes.filter(({ category }) => category === "lifecycle");
    expect(lasting).toMatchObject([
      { atomKind: "persist" },
      { atomKind: "expire", label: "expire\n1d4 hours" },
    ]);
    const [persist, expire] = lasting;
    expect(edges).toEqual(
      expect.arrayContaining([
        { from: procedure, to: persist?.id, relation: "grants" },
        { from: persist?.id, to: expire?.id, relation: "persists_until" },
      ]),
    );
  });

  test("describes singular study windows and uncapped ability modifiers", () => {
    const { nodes, edges } = traceState();

    traceActivationCost(
      { kind: "study", hours: 1, withinDays: 1 },
      traceNodeId("procedure"),
      nodes,
      edges,
      idGen(),
    );

    expect(nodes[0]?.label).toContain("within 1 day");
    expect(
      describeUseCountCap({
        kind: "ability_modifier",
        ability: "wis",
      }),
    ).toBe("max = WIS modifier");
  });

  test("traces optional charge-pool initialization and lifetime limits", () => {
    const { nodes, edges } = traceState();

    const resourceId = traceActivationResource(
      {
        kind: "charge_pool",
        cap: { kind: "fixed", uses: 5 },
        initialCount: {
          kind: "fixed",
          expr: { dice: 1, dieSize: 4, flat: 1 },
        },
        lifetimeAbsorptionCap: 20,
      },
      nodes,
      edges,
      idGen(),
    );

    expect(resourceId).toBe("pool1");
    expect(nodes[0]?.label).toContain("initial 1d4+1");
    expect(nodes[0]?.label).toContain("lifetime absorb <= 20");
  });

  test("traces every time and combined-rest reset cadence", () => {
    const { nodes, edges } = traceState();
    const ids = idGen();

    traceResetCadence(
      { kind: "short_or_long_rest" },
      traceNodeId("resource"),
      nodes,
      edges,
      ids,
    );
    traceResetCadence(
      { kind: "century" },
      traceNodeId("resource"),
      nodes,
      edges,
      ids,
    );
    traceResetCadence(
      {
        kind: "elapsed_days",
        days: 3,
        regain: {
          kind: "fixed",
          expr: { dice: 1, dieSize: 4 },
        },
        startsWhen: "resource_empty",
      },
      traceNodeId("resource"),
      nodes,
      edges,
      ids,
    );
    traceResetCadence(
      {
        kind: "elapsed_hours",
        hours: 1,
      },
      traceNodeId("resource"),
      nodes,
      edges,
      ids,
    );
    traceResetCadence(
      {
        kind: "elapsed_hours",
        hours: 8,
        regain: {
          kind: "fixed",
          expr: { dice: 1, dieSize: 6 },
        },
      },
      traceNodeId("resource"),
      nodes,
      edges,
      ids,
    );

    expect(nodes.map((node) => node.atomKind)).toEqual([
      "rest_window",
      "rest_window",
      "duration_window",
      "duration_window",
      "duration_window",
      "duration_window",
    ]);
    expect(nodes.some((node) => node.label.includes("after pool empty"))).toBe(
      true,
    );
    expect(edges).toEqual(
      nodes.map((node) => ({
        from: traceNodeId("resource"),
        to: node.id,
        relation: "persists_until",
      })),
    );
  });
});
