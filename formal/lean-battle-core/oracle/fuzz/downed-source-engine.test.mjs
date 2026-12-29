import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { build } from "esbuild";

const repo = process.env.DND_REPO ?? fileURLToPath(new URL("../../../../", import.meta.url));
const directory = fs.mkdtempSync(path.join(os.tmpdir(), "oracle-downed-source-"));
const support = fileURLToPath(new URL("./test-support/", import.meta.url));
const sourceFile = path.join(repo, "packages/battle-runtime/src/battle-reducer/attack-main.ts");
const hash = (filename) => createHash("sha256").update(fs.readFileSync(filename)).digest("hex");
const sourceHash = hash(sourceFile);
const guard = 'if (followUpAttackIsLost(input)) return { tag: "ok", state: input.state };';
const planted = `if (followUpAttackIsLost(input)) {
  if (procedure === "huntersPreyHordeBreaker" && input.subject.actorId === "ranger" && Number(input.state.combatants.get("ranger")?.hp) === 0) {
    globalThis.__downedSourcePlantReached = (globalThis.__downedSourcePlantReached ?? 0) + 1;
  } else return { tag: "ok", state: input.state };
}`;
const adapterPath = fileURLToPath(new URL("../adapters/ts.mjs", import.meta.url));
const adapter = fs.readFileSync(adapterPath, "utf8");
const here = "const here = path.dirname(fileURLToPath(import.meta.url));";
const sheets = 'const sheets = { ...read("sheets.generated.json"), ...read("sheets.json") };';
for (const anchor of [here, sheets]) assert.equal(adapter.split(anchor).length - 1, 1);
fs.writeFileSync(path.join(directory, "adapter.mjs"), adapter.replace(here, `const here = ${JSON.stringify(path.dirname(adapterPath))};`).replace(sheets, 'const sheets = read("sheets.json");'));

async function bundle(name, fault) {
  let matches = 0;
  const outfile = path.join(directory, `${name}.mjs`);
  await build({
    stdin: { contents: fs.readFileSync(new URL("../adapters/engine-entry.ts", import.meta.url), "utf8"), resolveDir: path.join(repo, "packages/character-battle-runtime/src"), loader: "ts" },
    bundle: true, platform: "node", format: "esm", target: "node22", outfile, logLevel: "warning",
    plugins: fault ? [{ name: "downed-source-single-guard", setup(builder) {
      builder.onLoad({ filter: /\/battle-reducer\/attack-main\.ts$/ }, ({ path: filename }) => {
        assert.equal(filename, sourceFile);
        const contents = fs.readFileSync(filename, "utf8");
        matches = contents.split(guard).length - 1;
        assert.equal(matches, 1, "the source plant must replace exactly one lost-follow-up guard");
        return { contents: contents.replace(guard, planted), loader: "ts" };
      });
    } }] : [],
  });
  assert.equal(matches, fault ? 1 : 0);
  return outfile;
}

function run(engine, mode, expectedExit = 0) {
  const result = spawnSync(process.execPath, [path.join(support, "downed-source-engine-worker.mjs"), mode], {
    env: { ...process.env, ORACLE_REAL_ENGINE: engine, ORACLE_ENGINE: path.join(support, "downed-source-engine-facade.mjs"), DOWNED_SOURCE_ADAPTER: path.join(directory, "adapter.mjs"), DOWNED_SOURCE_EVIDENCE: directory },
    encoding: "utf8", timeout: 30_000, maxBuffer: 10_000_000,
  });
  fs.writeFileSync(path.join(directory, `${mode}.stdout.log`), result.stdout ?? "");
  fs.writeFileSync(path.join(directory, `${mode}.stderr.log`), result.stderr ?? "");
  assert.equal(result.error, undefined);
  assert.equal(result.signal, null);
  assert.equal(result.status, expectedExit, `${mode}: ${result.stderr}`);
  if (mode === "property-off") assert.match(result.stderr, /Expected downed-follow-up-offer finding/);
  process.stdout.write(result.stdout);
}

try {
  const clean = await bundle("clean-engine", false);
  const cleanHash = hash(clean);
  // Before the plant is built: an engine without the guard must fail on the rule, not on the plant's missing anchor.
  run(clean, "clean");
  const fault = await bundle("planted-engine", true);
  run(fault, "planted");
  run(fault, "property-off", 1);
  run(clean, "restored");
  assert.equal(hash(sourceFile), sourceHash, "the plant must never edit production source");
  assert.equal(hash(clean), cleanHash, "the clean engine bundle must remain unchanged");
  const inputs = [
    adapterPath,
    fileURLToPath(new URL("../adapters/engine-entry.ts", import.meta.url)),
    ...["downed-source-engine-worker.mjs", "downed-source-engine-check.mjs", "downed-source-engine-facade.mjs", "downed-source-engine.json"].map((file) => path.join(support, file)),
  ];
  fs.writeFileSync(path.join(directory, "build-receipt.json"), JSON.stringify({ sourceFile, sourceHash, cleanHash, plantedHash: hash(fault), adapterHash: hash(adapterPath), inputs: Object.fromEntries(inputs.map((file) => [file, hash(file)])), guardMatches: 1, sourceUnchanged: true, cleanBundleUnchanged: true }, null, 2));
  console.log(`Downed-source bounded engine regression passed. Evidence ${directory}`);
} finally {
  if (!process.env.DOWNED_SOURCE_KEEP_EVIDENCE) fs.rmSync(directory, { recursive: true, force: true });
}
