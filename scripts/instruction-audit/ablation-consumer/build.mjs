import { build } from "esbuild";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const [root, output] = process.argv.slice(2).map((path) => resolve(path));
mkdirSync(output, { recursive: true });
const result = await build({
  absWorkingDir: root,
  entryPoints: ["packages/mcp/examples/resume-battle-input.ts"],
  bundle: true,
  packages: "external",
  platform: "node",
  format: "esm",
  target: "node24",
  minifyWhitespace: true,
  legalComments: "none",
  metafile: true,
  outfile: resolve(output, "consumer.mjs"),
  logLevel: "warning",
});
const forbidden = Object.keys(result.metafile.inputs).filter(
  (path) => path !== "packages/mcp/examples/resume-battle-input.ts",
);
writeFileSync(
  resolve(output, "build-inputs.private.json"),
  JSON.stringify({ inputs: result.metafile.inputs, forbidden }, null, 2) + "\n",
);
if (forbidden.length > 0) {
  throw new Error(
    `Consumer imported implementation internals: ${forbidden.join(", ")}`,
  );
}
