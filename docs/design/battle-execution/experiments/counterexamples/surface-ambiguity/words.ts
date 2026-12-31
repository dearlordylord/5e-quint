// What becomes of a record when an existing Surface word is added to it: does
// Surface still decode it, and does the native reader still admit it? Whether
// the battle then asks about sight is in hunt-surface-ambiguity-lawful.test.ts.
// Run: pnpm exec tsx words.ts
import { registeredSpellProcedureDeclarations } from "../../../../../../packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/registry.ts";
import { projectSpellDefinitionRuleFacts } from "../../../../../../packages/battle-runtime/src/procedure-admission/spell-definition-rule-facts.ts";
import {
  changedUnit,
  unitOf,
} from "../../rule-contract/from-surface/records.ts";

const readers = (unit: any): string => {
  const source = {
    mechanics: unit.mechanics,
    spellDefinitionRuleFacts: projectSpellDefinitionRuleFacts(unit.mechanics),
  } as any;
  return (
    Object.entries(registeredSpellProcedureDeclarations())
      .flatMap(([procedure, { admission }]: [string, any]) =>
        admission.kind === "authored" &&
        admission.admitMechanics(source).tag === "supported"
          ? [procedure]
          : [],
      )
      .join(", ") || "nobody"
  );
};
/** Every node of the record that `wanted` accepts gets the word. */
function add(node: any, wanted: (node: any) => boolean, word: object): number {
  if (typeof node !== "object" || node === null) return 0;
  const here = wanted(node) ? 1 : 0;
  if (here) Object.assign(node, word);
  return Object.values(node).reduce(
    (sum: number, child) => sum + add(child, wanted, word),
    here,
  );
}
const choosesTarget = (node: any) =>
  ["one", "choose_up_to", "any_number"].includes(node.mode);
const rollMode = (node: any) =>
  node.kind === "modify_roll_advantage" && node.on.includes("attack_roll");
const extra = (node: any) =>
  node.kind === "damage" && node.amount?.kind === "fixed";
const proposals: readonly (readonly [
  string,
  readonly string[],
  (node: any) => boolean,
  object,
])[] = [
  [
    'visibility: "caster_can_see"',
    "animal_friendship bane charm_person dissonant_whispers healing_word hex hideous_laughter hunters_mark magic_missile sacred_flame blindness_deafness enthrall hold_person levitate mind_spike mass_healing_word".split(
      " ",
    ),
    choosesTarget,
    { visibility: "caster_can_see" },
  ],
  [
    // Where one target is chosen, only a selection that names creatures has a
    // place for the word.
    'visibility: "caster_can_see", with targetKinds: ["creature"]',
    ["healing_word", "mind_spike"],
    choosesTarget,
    { visibility: "caster_can_see", targetKinds: ["creature"] },
  ],
  [
    'affects: "rolls_against_self"',
    ["blur", "faerie_fire", "guiding_bolt"],
    rollMode,
    { affects: "rolls_against_self" },
  ],
  [
    'affects: "self_roll"',
    ["vicious_mockery", "ray_of_enfeeblement", "heat_metal"],
    rollMode,
    { affects: "self_roll" },
  ],
  [
    'kind: "add_attack_damage_dice"',
    ["divine_favor", "hex", "hunters_mark"],
    extra,
    { kind: "add_attack_damage_dice" },
  ],
];
for (const [word, ids, wanted, value] of proposals) {
  console.log(`\n${word}`);
  for (const id of ids) {
    let places = 0;
    try {
      const changed = changedUnit(id, (mechanics) => {
        places = add(mechanics, wanted, value);
      });
      const after = readers(changed);
      console.log(
        `  ${id}: ${places} place(s), decodes; read by ${readers(unitOf(id))}, afterwards by ${after}`,
      );
    } catch (error) {
      if (!String(error).includes("SchemaError")) throw error;
      console.log(`  ${id}: ${places} place(s), Surface refuses it there`);
    }
  }
}
// A record that says the opposite must not be read as before.
console.log("\nthe opposite word");
for (const [ids, affects] of [
  [["blur", "faerie_fire", "guiding_bolt"], "self_roll"],
  [["vicious_mockery", "ray_of_enfeeblement"], "rolls_against_self"],
] as const)
  for (const id of ids)
    console.log(
      `  ${id} with affects: "${affects}": read by ${readers(changedUnit(id, (mechanics) => add(mechanics, rollMode, { affects })))}`,
    );
const phantasm = changedUnit("phantasmal_force", (mechanics) => {
  mechanics.initialPhase.onSuccess = { kind: "end_current_effect" };
});
console.log(
  `\nonSuccess: "end_current_effect"\n  phantasmal_force: decodes; read by ${readers(unitOf("phantasmal_force"))}, afterwards by ${readers(phantasm)}`,
);
