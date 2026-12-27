import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = fileURLToPath(new URL("../../../../../", import.meta.url));
const lifecycle = "packages/battle-runtime/src/battle-reducer/interrupt-lifecycle.ts";
const leaves = "packages/battle-runtime/src/battle-reducer/creature-state-leaves.ts";
const plants = {
  "missing-shield-debit": { file: lifecycle,
    from: 'const activeState = spendInterruptChoiceReaction(\n    stateWithActiveInterrupt,\n    choiceTurnResource,\n    input.fill.value.responderId,\n  );',
    to: 'const shield = responder.origin.kind === "character" && responder.origin.classLevels.length === 1 && responder.origin.classLevels[0]?.className === "wizard" && Number(responder.origin.classLevels[0].level) === 5 && frame.trigger === "attackHit" && choice.subject.command === "castTriggeredReactionSpell" && responder.origin.execution.procedureBindings.some((binding) => binding.procedureRef === choice.subject.procedureRef && binding.procedure.kind === "spellInvocation" && binding.procedure.execution.procedure === "triggeredArmorDefense" && binding.procedure.execution.spellCombiningKey === "shield" && binding.procedure.execution.access.tag === "prepared" && binding.procedure.execution.resource.tag === "spellSlot" && binding.procedure.execution.resource.slotPool === "spellcasting" && Number(binding.procedure.execution.resource.slotLevel) === 1);\n  const activeState = shield ? (reactionFaultHits++, stateWithActiveInterrupt) : spendInterruptChoiceReaction(\n    stateWithActiveInterrupt,\n    choiceTurnResource,\n    input.fill.value.responderId,\n  );' },
  "missing-debit": { file: lifecycle,
    from: '? spendOpportunityAttackReaction(state, responderId)', to: '? (reactionFaultHits++, state)' },
  "second-use": { file: leaves,
    from: '(combatant.reactionAvailable ||\n      hasOpportunityAttackReactionOfAHead(combatant))', to: '(reactionFaultHits++, true)' },
  "missing-refund": { file: lifecycle,
    from: 'state: unspentIds.reduce(stateWithUnspentReaction, input.state),', to: 'state: (reactionFaultHits++, input.state),' },
  "spurious-refund": { file: lifecycle,
    from: ': completeResolvedActiveInterruptIfPending(\n        interruptResult,\n        input.execution,\n      );',
    to: ': completeResolvedActiveInterruptIfPending(\n        interruptResult.tag === "needsHoles" && activeInterrupt.subject.command === "retaliationAttack" && input.resolution.fills.some((fill) => fill.kind === "targetChoice")\n          ? { ...interruptResult, state: (reactionFaultHits++, stateWithUnspentReaction(interruptResult.state, activeInterrupt.responderId)) }\n          : interruptResult,\n        input.execution,\n      );' },
};

/** Transform exactly one real source branch in memory. Production files remain byte-identical. */
export async function buildReactionFault(name, directory) {
  const plant = plants[name], target = path.join(root, plant.file);
  let matches = 0;
  const entry = fs.readFileSync(path.join(root, "formal/lean-battle-core/oracle/adapters/engine-entry.ts"), "utf8")
    + `\nexport { reactionFaultHits } from ${JSON.stringify(target)};\n`;
  const outfile = path.join(directory, `${name}.mjs`);
  await build({ stdin: { contents: entry, loader: "ts", resolveDir: path.join(root, "packages/character-battle-runtime/src") },
    bundle: true, platform: "node", format: "esm", target: "node22", logLevel: "warning", outfile,
    plugins: [{ name: "reaction-fault", setup(api) {
      api.onLoad({ filter: /\.ts$/ }, (args) => {
        if (args.path !== target) return;
        const source = fs.readFileSync(target, "utf8");
        matches = source.split(plant.from).length - 1;
        if (matches !== 1) throw Error(`${name}: expected one source branch, found ${matches}`);
        return { contents: "export let reactionFaultHits = 0;\n" + source.replace(plant.from, plant.to), loader: "ts" };
      });
    } }] });
  if (matches !== 1) throw Error(`${name}: source was not loaded`);
  return { name, outfile, source: plant.file, matches };
}
