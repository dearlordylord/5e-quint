import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

export const damageSource = "packages/battle-runtime/src/battle-reducer/spells-damage-fills.ts";

export async function buildSpiritualWeaponCriticalFault(sourceRoot, entryFile, directory) {
  const { build } = createRequire(path.join(sourceRoot, "package.json"))("esbuild");
  const target = fs.realpathSync(path.join(sourceRoot, damageSource));
  const from = "      (critical ? 2 : 1),\n    dieSize: damage.expr.dieSize,\n  });\n  return validation?.reason ?? null;";
  const to = "      (critical\n        ? invocation.procedure === \"spatialMeleeSpellAttackProxy\"\n          ? (spiritualWeaponCriticalFaultHits++, 1)\n          : 2\n        : 1),\n    dieSize: damage.expr.dieSize,\n  });\n  return validation?.reason ?? null;";
  const entry = fs.readFileSync(entryFile, "utf8") + `\nexport { spiritualWeaponCriticalFaultHits } from ${JSON.stringify(target)};\n`;
  const outfile = path.join(directory, "wrong-critical-proxy-count.mjs");
  let matches = 0;
  await build({
    stdin: { contents: entry, loader: "ts", resolveDir: path.join(sourceRoot, "packages/character-battle-runtime/src") },
    bundle: true, platform: "node", format: "esm", target: "node22", logLevel: "warning", outfile,
    plugins: [{ name: "spiritual-weapon-critical-fault", setup(api) {
      api.onLoad({ filter: /\.ts$/ }, (args) => {
        if (args.path !== target) return;
        const source = fs.readFileSync(target, "utf8");
        matches = source.split(from).length - 1;
        if (matches !== 1) throw Error(`critical proxy fault: expected one validator branch, found ${matches}`);
        return { contents: "export let spiritualWeaponCriticalFaultHits = 0;\n" + source.replace(from, to),
          loader: "ts", resolveDir: path.dirname(target) };
      });
    } }],
  });
  if (matches !== 1) throw Error("critical proxy fault: validator source was not loaded");
  return { outfile, source: damageSource, matches, from, to };
}
