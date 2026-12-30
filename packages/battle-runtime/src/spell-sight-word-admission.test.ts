// Surface's word for a target that the caster must see (`visibility:
// "caster_can_see"`) never costs a spell its place in battle: each reader takes
// the record with the word and without it, and the word alone decides whether
// the caster must see the target.
import { describe, expect, test } from "vitest";
import { registeredSpellProcedureDeclarations } from "./battle-reducer/spell-procedure-profiles/registry.ts";
import { projectSpellDefinitionRuleFacts } from "./procedure-admission/spell-definition-rule-facts.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { SpellRecordSchema } from "@dnd/surface/surface/schema";
import type { SpellRecord, TargetSelection } from "@dnd/surface/surface/types";
import { Schema } from "effect";

/** Each spell with its reader and the sentence of SRD 5.2.1 spells.md. */
const SPELLS = [
  ["animal_friendship", "saveGatedCondition", 342],
  ["bane", "rollModifier", 697],
  ["blindness_deafness", "saveGatedCondition", 838],
  ["charm_person", "saveGatedCondition", 951],
  ["dissonant_whispers", "saveGatedDamage", 1845],
  ["enthrall", "rollModifier", 2147],
  ["healing_word", "directHitPointRestoration", 3107],
  ["hex", "markedDamageRider", 3173],
  ["hideous_laughter", "saveGatedConditionWithRepeat", 3188],
  ["hold_person", "saveGatedCondition", 3216],
  ["hunters_mark", "markedDamageRider", 3240],
  ["mind_spike", "saveGatedDamage", 3863],
  ["mass_healing_word", "directHitPointRestoration", 3756],
  ["sacred_flame", "saveGatedDamage", 4696],
  ["magic_missile", "repeatedDamageAllocation", 3655],
] as const;

/** The record with exactly this about sight on the creatures it chooses. */
function told(spellId: string, visibility: "caster_can_see" | undefined) {
  const record = structuredClone(spellRecord(spellId));
  const { mechanics } = record;
  const attachment =
    mechanics.family === "ongoing_effect"
      ? mechanics.attachment
      : mechanics.family === "activation"
        ? mechanics.phases.flatMap((phase) =>
            "attachment" in phase ? [phase.attachment] : [],
          )[0]
        : undefined;
  if (
    attachment?.kind !== "hole" ||
    (attachment.value.kind !== "target" && attachment.value.kind !== "mark")
  )
    throw new Error(`${spellId} chooses no creature.`);
  const { visibility: _old, ...selection } = attachment.value
    .selection as TargetSelection & { visibility?: string };
  Object.assign(attachment.value, {
    selection: {
      ...selection,
      ...(visibility === undefined ? {} : { visibility }),
    },
  });
  return Schema.decodeUnknownSync(SpellRecordSchema)(
    JSON.parse(JSON.stringify(record)),
    { onExcessProperty: "error" },
  );
}

const readersOf = ({ mechanics }: SpellRecord): readonly string[] =>
  Object.entries(registeredSpellProcedureDeclarations()).flatMap(
    ([procedure, { admission }]) =>
      admission.kind === "authored" &&
      admission.admitMechanics({
        mechanics,
        spellDefinitionRuleFacts: projectSpellDefinitionRuleFacts(mechanics),
      }).tag === "supported"
        ? [procedure]
        : [],
  );

const mustSee = ({ mechanics }: SpellRecord) =>
  projectSpellDefinitionRuleFacts(mechanics).casterMustSeeTargets;

describe.each(SPELLS)("%s", (spellId, reader) => {
  test("is read alike with the word and without it", () => {
    expect(readersOf(told(spellId, "caster_can_see"))).toEqual([reader]);
    expect(readersOf(told(spellId, undefined))).toEqual([reader]);
  });
  test("the word is the rule fact", () => {
    expect(mustSee(told(spellId, "caster_can_see"))).toBe(true);
    expect(mustSee(told(spellId, undefined))).toBeUndefined();
  });
});
