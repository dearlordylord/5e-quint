// Mirrors packages/shared-algebras/proofs/rule-core/unit-feature-potent-cantrip-core-examples.qnt.
import { describe, expect, test } from "vitest";

import {
  spellOutcomeTriggerFires,
  type SpellOutcomeFacts,
  type SpellOutcomeTrigger,
} from "./spell-outcome-trigger.ts";

const cantripAtACreature = { spellLevel: 0, target: "creature" } as const;
const missedCantripAtACreature: SpellOutcomeFacts = cantripAtACreature;
// Potent Cantrip: "When you cast a cantrip at a creature and you miss with the
// attack roll or the target succeeds on a saving throw against the cantrip".
const potentCantripTriggers: readonly SpellOutcomeTrigger[] = [
  { on: "attackMissed", filter: cantripAtACreature },
  { on: "savingThrowSucceeded", filter: cantripAtACreature },
];

function potentCantripFires(
  event: SpellOutcomeTrigger["on"],
  facts: SpellOutcomeFacts,
): boolean {
  return potentCantripTriggers.some((trigger) =>
    spellOutcomeTriggerFires(trigger, event, facts),
  );
}

describe("Spell Outcome Triggers", () => {
  test("Potent Cantrip fires on a missed cantrip or a successful save at a creature", () => {
    expect(potentCantripFires("attackMissed", missedCantripAtACreature)).toBe(
      true,
    );
    expect(
      potentCantripFires("savingThrowSucceeded", missedCantripAtACreature),
    ).toBe(true);
  });

  test("Potent Cantrip needs a cantrip at a creature", () => {
    expect(
      potentCantripFires("attackMissed", {
        ...missedCantripAtACreature,
        target: "object",
      }),
    ).toBe(false);
    expect(
      potentCantripFires("attackMissed", {
        ...missedCantripAtACreature,
        spellLevel: 1,
      }),
    ).toBe(false);
  });

  test("a filter that names no facet fires for every spell at its outcome", () => {
    const anySpell: SpellOutcomeTrigger = { on: "attackMissed", filter: {} };
    expect(
      spellOutcomeTriggerFires(anySpell, "attackMissed", {
        spellLevel: 3,
        target: "object",
      }),
    ).toBe(true);
    expect(
      spellOutcomeTriggerFires(
        anySpell,
        "savingThrowSucceeded",
        missedCantripAtACreature,
      ),
    ).toBe(false);
  });
});
