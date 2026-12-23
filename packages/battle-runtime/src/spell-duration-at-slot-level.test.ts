import { spellSlotLevel } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { projectSpellDefinitionRuleFacts } from "./procedure-admission/spell-definition-rule-facts.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { spellDefinitionRuleFactsAtSlotLevel } from "./procedure-execution/spell-rule-facts.ts";

function durationAt(spellId: string, slotLevel: number) {
  return spellDefinitionRuleFactsAtSlotLevel(
    projectSpellDefinitionRuleFacts(spellRecord(spellId).mechanics),
    spellSlotLevel(slotLevel),
  ).duration;
}

describe("a casting's duration at its slot level", () => {
  test.each([
    { slotLevel: 4, amount: 1 },
    { slotLevel: 6, amount: 60 },
    { slotLevel: 9, amount: 480 },
  ])(
    "Concentration at level $slotLevel lasts the highest tier reached",
    ({ slotLevel, amount }) => {
      expect(durationAt("dominate_beast", slotLevel)).toEqual({
        kind: "concentration",
        upTo: { unit: "minute", amount },
      });
    },
  );

  test.each([
    { slotLevel: 2, amount: 24 },
    { slotLevel: 3, amount: 72 },
  ])(
    "a timed duration at level $slotLevel lasts the highest tier reached",
    ({ slotLevel, amount }) => {
      expect(durationAt("animal_messenger", slotLevel)).toEqual({
        kind: "timed",
        value: { unit: "hour", amount },
      });
    },
  );

  test("a duration without tiers is the same at every slot", () => {
    expect(durationAt("charm_person", 1)).toEqual(
      projectSpellDefinitionRuleFacts(spellRecord("charm_person").mechanics)
        .duration,
    );
    expect(durationAt("charm_person", 9)).toEqual(
      durationAt("charm_person", 1),
    );
    expect(durationAt("sacred_flame", 9)).toEqual({ kind: "instantaneous" });
  });
});
