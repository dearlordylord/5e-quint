import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import { supportedBattleUnitRef } from "./battle-runtime.test-support.ts";

export function syntheticMarkedDamageFeature() {
  return supportedBattleUnitRef(
    decodeUnitRecordSync({
      kind: "class_feature",
      id: "synthetic_mark_echo",
      name: "Synthetic Mark Echo",
      className: "ranger",
      acquiredAtLevel: 11,
      provenance: {
        kind: "synthetic-test",
        section: "secondary-damage",
      },
      mechanics: {
        family: "marked_damage_secondary_target",
        spellId: "hunters_mark",
        optional: true,
        trigger: {
          kind: "deal_damage_to_creature_marked_by_your_spell",
        },
        usageLimit: { kind: "once_per_turn" },
        target: {
          kind: "different_creature_you_can_see",
          withinFeetOfOriginalTarget: 30,
        },
        damage: { kind: "marked_spell_extra_damage" },
      },
    }),
  );
}
