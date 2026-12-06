import { describe, expect, test } from "vitest";
import { Result } from "effect";

import grazeInput from "../../content/mastery_graze.json";
import nickInput from "../../content/mastery_nick.json";
import vexInput from "../../content/mastery_vex.json";
import { decodeUnitRecordSync } from "../surface/schema.ts";
import { describeAttackOutcomeTrigger } from "./tracer-rule-labels.ts";
import { traceUnit as traceUnitResult } from "./tracer-public.ts";
import {
  traceAtomKinds,
  type Trace,
  type TraceFinalizationIssues,
} from "./tracer-model.ts";

function finalizedTrace(
  result: Result.Result<Trace, TraceFinalizationIssues>,
): Trace {
  if (Result.isFailure(result)) {
    throw new Error(
      `Unexpected invalid trace: ${JSON.stringify(result.failure)}`,
    );
  }
  return result.success;
}

const traceUnit = (unit: Parameters<typeof traceUnitResult>[0]): Trace =>
  finalizedTrace(traceUnitResult(unit));

describe("Surface Weapon Mastery trace projections", () => {
  test.each([
    {
      input: grazeInput,
      atomKinds: [
        "attack_roll",
        "damage",
        "mastery_root",
        "on_miss_window",
        "target",
      ],
      labels: [
        "attack_roll\n(attack_missed: weapon, against creature)",
        "on_miss_window\n(wielder choice)",
        "target\n(primary)",
        "damage\nattack_ability_modifier\nweapon_damage_type\nattack_ability_modifier_only",
      ],
      edges: [
        ["attack_roll", "on_miss_window", "opens_window"],
        ["attack_roll", "target", "attaches_to"],
        ["on_miss_window", "damage", "grants"],
        ["damage", "target", "attaches_to"],
        ["mastery_root", "attack_roll", "roots"],
      ],
    },
    {
      input: nickInput,
      atomKinds: [
        "action_timing_replacement",
        "light_property_extra_attack",
        "mastery_root",
        "use_count",
      ],
      labels: [
        "light_property_extra_attack\noptional true",
        "action_timing_replacement\nbonus_action -> attack_action",
        "use_count\nonce per turn",
      ],
      edges: [
        [
          "light_property_extra_attack",
          "action_timing_replacement",
          "replaces_with",
        ],
        ["action_timing_replacement", "use_count", "consumes"],
        ["mastery_root", "light_property_extra_attack", "roots"],
      ],
    },
    {
      input: vexInput,
      atomKinds: [
        "attack_roll",
        "mastery_root",
        "modify_roll_advantage",
        "on_hit_window",
        "target",
        "turn_end_window",
      ],
      labels: [
        "attack_roll\n(attack_damage_dealt: weapon, against creature)",
        "modify_roll_advantage\nadvantage on attack_roll ×1",
        "turn_end_window\n(attacker's next turn)",
      ],
      edges: [
        ["attack_roll", "on_hit_window", "opens_window"],
        ["attack_roll", "target", "attaches_to"],
        ["on_hit_window", "modify_roll_advantage", "grants"],
        ["modify_roll_advantage", "target", "attaches_to"],
        ["modify_roll_advantage", "turn_end_window", "persists_until"],
        ["mastery_root", "attack_roll", "roots"],
      ],
    },
  ])(
    "projects $input.id without losing its rule facts",
    ({ input, atomKinds, labels, edges }) => {
      const trace = traceUnit(decodeUnitRecordSync(input));
      const atomKindByNodeId = new Map(
        trace.nodes.map(({ id, atomKind }) => [id, atomKind]),
      );

      expect(trace.unitId).toBe(input.id);
      expect(traceAtomKinds(trace)).toEqual(atomKinds);
      expect(trace.nodes.map(({ label }) => label)).toEqual(
        expect.arrayContaining(labels),
      );
      expect(
        trace.edges.map(({ from, to, relation }) => [
          atomKindByNodeId.get(from),
          atomKindByNodeId.get(to),
          relation,
        ]),
      ).toEqual(edges);
    },
  );
});

describe("Surface Attack Outcome Trigger labels", () => {
  test("labels the event and each alternative by the facets it names", () => {
    expect(
      describeAttackOutcomeTrigger({
        kind: "attack_outcome",
        on: "attack_hit",
        filter: {
          anyOf: [
            {
              attackSource: "weapon",
              attackRange: "melee",
              target: "creature",
            },
            { attackSource: "unarmed_strike" },
          ],
        },
      }),
    ).toBe(
      "(attack_hit: weapon, melee attack, against creature or unarmed_strike)",
    );
  });

  test("labels a trigger without a filter as firing for any attack", () => {
    expect(
      describeAttackOutcomeTrigger({
        kind: "attack_outcome",
        on: "critical_hit",
      }),
    ).toBe("(critical_hit: any attack)");
  });

  test("labels the ability, turn and weapon mastery facets", () => {
    expect(
      describeAttackOutcomeTrigger({
        kind: "attack_outcome",
        on: "attack_made",
        filter: {
          anyOf: [
            {
              attackAbility: "str",
              turn: "your_turn",
              weaponMastery: "usable",
            },
          ],
        },
      }),
    ).toBe("(attack_made: str-based, on your_turn, weapon mastery usable)");
  });

  test("labels the weapon category, usage and properties facets", () => {
    expect(
      describeAttackOutcomeTrigger({
        kind: "attack_outcome",
        on: "attack_hit",
        filter: {
          anyOf: [
            {
              weaponCategory: "martial",
              weaponUsage: "melee",
              weaponProperties: ["light", "finesse"],
            },
          ],
        },
      }),
    ).toBe(
      "(attack_hit: martial weapon, melee weapon, with light and finesse)",
    );
  });

  test("labels the act that granted the attack", () => {
    expect(
      describeAttackOutcomeTrigger({
        kind: "attack_outcome",
        on: "attack_hit",
        filter: {
          anyOf: [{ target: "creature", grantedBy: "flurry_of_blows" }],
        },
      }),
    ).toBe("(attack_hit: against creature, granted by flurry_of_blows)");
  });
});
