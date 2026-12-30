import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createHash } from "node:crypto";

const defaultRoot = fileURLToPath(new URL("../../../../../", import.meta.url));
export const hash = (file) => createHash("sha256").update(fs.readFileSync(file)).digest("hex");

export async function buildRetainedConcentrationFault(directory) {
  const root = process.env.DND_REPO ?? defaultRoot;
  const sourceName = "packages/battle-runtime/src/battle-reducer/interrupt-execution.ts";
  const target = path.join(root, sourceName), before = hash(target);
  const from = "? breakBattleConcentration(actionDeclaredState, frame.casterId)";
  const to = "? (actionDeclaredState.combatants.get(frame.casterId)?.concentration ? (concentrationReplacementFaultHits++, actionDeclaredState) : breakBattleConcentration(actionDeclaredState, frame.casterId))";
  const { build } = await import(pathToFileURL(path.join(root, "node_modules/esbuild/lib/main.js")).href);
  const entry = fs.readFileSync(path.join(root, "formal/lean-battle-core/oracle/adapters/engine-entry.ts"), "utf8")
    + `\nexport { concentrationReplacementFaultHits } from ${JSON.stringify(target)};\n`;
  const outfile = path.join(directory, "retained-concentration.mjs");
  let matches = 0;
  await build({ stdin: { contents: entry, loader: "ts", resolveDir: path.join(root, "packages/character-battle-runtime/src") },
    bundle: true, platform: "node", format: "esm", target: "node22", logLevel: "warning", outfile,
    plugins: [{ name: "retain-prior-concentration", setup(api) {
      api.onLoad({ filter: /\.ts$/ }, (args) => {
        if (args.path !== target) return;
        const source = fs.readFileSync(target, "utf8");
        matches = source.split(from).length - 1;
        if (matches !== 1) throw Error(`retained Concentration plant needs one source branch; found ${matches}`);
        return { contents: "export let concentrationReplacementFaultHits = 0;\n" + source.replace(from, to), loader: "ts" };
      });
    } }] });
  if (matches !== 1 || hash(target) !== before) throw Error("fault must load exactly one source branch and leave its bytes unchanged");
  return { name: "retain-prior-concentration-before-save", outfile, source: sourceName, sourceSha256: before,
    sourceAfterSha256: hash(target), engineSha256: hash(outfile), matches };
}
