import { build } from "esbuild";
import { readFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const [root, out, mode] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const plugins = [];
if (mode === "correct-control") {
  plugins.push({
    name: "independent-correct-control",
    setup(b) {
      b.onLoad({ filter: /[/]fill-reducer\.ts$/ }, (args) => {
        const source = readFileSync(args.path, "utf8");
        const old = `: selections.choices.map((selection, index) =>\n            index === existingSelectionIndex ? replacement : selection,\n          ),`;
        assert.equal(
          source.split(old).length,
          2,
          "controlled replacement anchor must occur once",
        );
        const fixed = `: selections.choices\n          .filter((selection, index) =>\n            index === existingSelectionIndex ||\n            selection.kind !== "unitChoice" ||\n            !sameCreationHoleSource(selection.source, acceptedFill.hole.source))\n          .map((selection, index) =>\n            index === existingSelectionIndex ? replacement : selection),`;
        return { contents: source.replace(old, fixed), loader: "ts" };
      });
    },
  });
}
await build({
  absWorkingDir: resolve(root),
  stdin: {
    contents: `export * from "./packages/character-creation-runtime/src/index.ts";\nexport { buildUnitCatalog, srdUnitCollection } from "./packages/surface/src/surface/unit-catalog.ts";\nexport { unitId } from "./packages/shared/src/game-facts.ts";\nexport { Result } from "effect";`,
    resolveDir: resolve(root),
    sourcefile: "evaluation-entry.mjs",
    loader: "js",
  },
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node24",
  external: ["effect", "effect/*"],
  outfile: resolve(out, "runtime.mjs"),
  plugins,
  logLevel: "warning",
});
