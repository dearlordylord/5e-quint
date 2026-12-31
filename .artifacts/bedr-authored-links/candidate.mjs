// One immutable catalog per test scenario. Only admission reads this fixture.
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const definitions = new Map();
export function install(sources) {
  definitions.clear();
  for (const source of sources)
    definitions.set(source.id, source.spellCombiningKey);
}
export function resolve(id) {
  return definitions.get(id);
}
const changes = {
  "spell-procedure-profiles/triggered-armor-defense.ts": [
    [
      'const SHIELD_MAGIC_MISSILE_SPELL_ID = unitId("magic_missile");',
      'import {resolve as definitionFor} from "' + import.meta.url + '";',
    ],
    [
      "namedTrigger.spellId === SHIELD_MAGIC_MISSILE_SPELL_ID",
      "definitionFor(namedTrigger.spellId) !== undefined",
    ],
    [
      "negationEffect.spellId !== SHIELD_MAGIC_MISSILE_SPELL_ID",
      "definitionFor(negationEffect.spellId) === undefined",
    ],
    [
      "projectedNegationEffect.spellId === SHIELD_MAGIC_MISSILE_SPELL_ID",
      "definitionFor(projectedNegationEffect.spellId) !== undefined",
    ],
    [
      "effectFacts.armorClassBonus === undefined ||",
      `mechanics.castingTime.trigger.triggers.find(t=>t.kind==="targeted_by_named_spell").spellId !== mechanics.phases[0].effects.find(e=>e.spellId!==undefined).spellId || effectFacts.armorClassBonus === undefined ||`,
    ],
    [
      "armorClassBonus: effectFacts.armorClassBonus,",
      "armorClassBonus: effectFacts.armorClassBonus, protectedFrom: definitionFor(mechanics.phases[0].effects.find(e=>e.spellId!==undefined).spellId),",
    ],
    [
      "armorClassBonus: facts.armorClassBonus,",
      "armorClassBonus: facts.armorClassBonus, protectedFrom: facts.protectedFrom,",
    ],
  ],
  "spell-procedure-execution-admission.ts": [
    [
      "repeatedDamageAllocation: (value) => ({",
      "repeatedDamageAllocation: (value) => ({ definition: value.spell.spellCombiningKey,",
    ],
    [
      "negatesRepeatedDamageAllocation: value.negatesRepeatedDamageAllocation,",
      "negatesRepeatedDamageAllocation: value.negatesRepeatedDamageAllocation, protectedFrom: value.protectedFrom,",
    ],
  ],
  "spell-cast-interrupt-frame.ts": [
    [
      "spellProcedure: input.invocation.procedure,",
      "spellProcedure: input.invocation.procedure, definition: input.invocation.definition,",
    ],
  ],
  "triggered-armor-defense-reaction.ts": [
    [
      "invocation.negatesRepeatedDamageAllocation",
      "invocation.negatesRepeatedDamageAllocation && invocation.protectedFrom !== undefined && invocation.protectedFrom === frame.definition",
    ],
  ],
  "spells-active-effects.ts": [
    [
      "invocation.negatesRepeatedDamageAllocation,",
      "invocation.negatesRepeatedDamageAllocation, protectedFrom: invocation.protectedFrom,",
    ],
  ],
  "spells-resolve-prepared-slot.ts": [
    [
      "repeatedDamageAllocationNegatedForTarget(state, target)",
      "repeatedDamageAllocationNegatedForTarget(state, target, invocation.definition)",
    ],
  ],
  "spells-damage-fills.ts": [
    [
      "function repeatedDamageAllocationNegatedForTarget(\n  state: BattleState,\n  target: BattleCreatureState,",
      "function repeatedDamageAllocationNegatedForTarget(state, target, definition,",
    ],
    [
      "effect.negatesRepeatedDamageAllocation,",
      "effect.negatesRepeatedDamageAllocation && definition !== undefined && effect.protectedFrom === definition,",
    ],
  ],
};
if (process.env.LINKED === "1")
  registerHooks({
    load(url, context, next) {
      const entry = Object.entries(changes).find(
        ([path]) =>
          url.includes("/packages/battle-runtime/src/") &&
          url.endsWith("/" + path),
      );
      if (!entry) return next(url, context);
      let source = readFileSync(new URL(url), "utf8");
      for (const [from, to] of entry[1]) {
        assert.equal(source.split(from).length, 2, from);
        source = source.replace(from, to);
      }
      return { shortCircuit: true, format: "module-typescript", source };
    },
  });
if (process.env.OMIT === "trigger")
  delete changes["triggered-armor-defense-reaction.ts"];
if (process.env.OMIT === "damage") changes["spells-damage-fills.ts"].pop();
