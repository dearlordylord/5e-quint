// Mirrors the trigger cases of packages/shared-algebras/proofs/rule-core/unit-feature-potent-cantrip-core-examples.qnt.
import { describe, expect, test } from "vitest";

import {
  spellOutcomeTriggerFires,
  type SpellOutcomeFacts,
  type SpellOutcomeTrigger,
} from "./spell-outcome-trigger.ts";

const cantripAtACreature: SpellOutcomeFacts = {
  spellLevel: 0,
  target: "creature",
};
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
    expect(potentCantripFires("attackMissed", cantripAtACreature)).toBe(true);
    expect(potentCantripFires("savingThrowSucceeded", cantripAtACreature)).toBe(
      true,
    );
  });

  test("Potent Cantrip needs a cantrip at a creature", () => {
    expect(
      potentCantripFires("attackMissed", {
        ...cantripAtACreature,
        target: "object",
      }),
    ).toBe(false);
    expect(
      potentCantripFires("attackMissed", {
        ...cantripAtACreature,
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
        cantripAtACreature,
      ),
    ).toBe(false);
  });
});
