import { unitId } from "@dnd/shared/game-facts";
import { Result } from "effect";
import { expect, test } from "vitest";
import { traceClassFeatureMechanics } from "../interpreter/tracer-feature-mechanics.ts";
import type { TraceNode } from "../interpreter/tracer-model.ts";
import { idGen } from "../interpreter/tracer-rule-labels.ts";
import {
  decodeUnitRecordResult,
  decodeUnitRecordSync,
  MarkedDamageSecondaryTargetMechanicsSchema,
} from "./schema.ts";
import { readSurfaceSchemaRole } from "./schema-base.ts";
import type { MarkedDamageSecondaryTargetMechanics } from "./types.ts";

const mechanics = {
  family: "marked_damage_secondary_target",
  spellId: unitId("synthetic_beacon_mark"),
  trigger: { kind: "deal_damage_to_creature_marked_by_your_spell" },
  optional: true,
  usageLimit: { kind: "once_per_turn" },
  target: {
    kind: "different_creature_you_can_see",
    withinFeetOfOriginalTarget: 30,
  },
  damage: { kind: "marked_spell_extra_damage" },
} as const satisfies MarkedDamageSecondaryTargetMechanics;
const feature = {
  kind: "class_feature",
  id: "synthetic_beacon_pursuit",
  name: "Synthetic Beacon Pursuit",
  className: "ranger",
  acquiredAtLevel: 11,
  provenance: {
    kind: "synthetic-test",
    section: "marked-damage-secondary-target",
  },
  mechanics,
};

test("an optional secondary damage procedure depends on the owner's named mark spell", () => {
  const unit = decodeUnitRecordSync(feature);
  if (unit.kind !== "class_feature")
    throw new Error("Expected a class feature.");
  expect(unit.mechanics).toEqual(mechanics);
  expect(
    readSurfaceSchemaRole(
      MarkedDamageSecondaryTargetMechanicsSchema.fields.spellId.ast,
    ),
  ).toEqual({
    category: "dependency",
    relation: "spell-reference",
    targetKind: "unit",
  });
  const nodes: TraceNode[] = [];
  traceClassFeatureMechanics(unit.mechanics, nodes, [], idGen());
  expect(nodes).toHaveLength(1);
  expect(nodes[0]?.atomKind).toBe(mechanics.family);
  for (const fact of [
    mechanics.spellId,
    mechanics.trigger.kind,
    "optional",
    mechanics.usageLimit.kind,
    mechanics.target.kind,
    "30 feet of marked creature",
    mechanics.damage.kind,
  ])
    expect(nodes[0]?.label).toContain(fact);
});

test("secondary damage stays optional and uses the owning mark and its secondary-target conditions", () => {
  expect(
    Result.isFailure(
      decodeUnitRecordResult({ ...feature, className: "fighter" }),
    ),
  ).toBe(true);
  for (const changed of [
    { spellId: "" },
    { optional: false },
    { trigger: { kind: "hit_creature_with_weapon" } },
    { usageLimit: { kind: "once_per_round" } },
    { target: { ...mechanics.target, kind: "enemy" } },
    { target: { ...mechanics.target, withinFeetOfOriginalTarget: 31 } },
    { target: { ...mechanics.target, withinWeaponRange: true } },
    { damage: { kind: "same_as_attack" } },
    { damage: { ...mechanics.damage, dice: { dice: 2, dieSize: 6 } } },
  ])
    expect(
      Result.isFailure(
        decodeUnitRecordResult({
          ...feature,
          mechanics: { ...mechanics, ...changed },
        }),
      ),
    ).toBe(true);
});
