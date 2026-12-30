import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

export const hash = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
export async function buildMissingCharmClassificationFault(sourceRoot, directory) {
  const relative = 'packages/battle-runtime/src/battle-reducer/spells-damage-fills.ts';
  const target = path.join(sourceRoot, relative), before = hash(target);
  // Before52b52bc966 the area-control save did not declare its avoided Charmed
  // condition, so the unchanged Elf trait could not contribute Advantage.
  const from = 'saveGatedAreaControl: () => ["charmed", "incapacitated"] as const,';
  const to = 'saveGatedAreaControl: () => (feyAncestryFaultHits++, []),';
  const { build } = await import(pathToFileURL(path.join(sourceRoot, 'node_modules/esbuild/lib/main.js')).href);
  const entryFile = path.join(sourceRoot, 'formal/lean-battle-core/oracle/adapters/engine-entry.ts');
  const entry = fs.readFileSync(entryFile, 'utf8') + `\nexport { feyAncestryFaultHits } from ${JSON.stringify(target)};\n`;
  const outfile = path.join(directory, 'missing-charm-classification.mjs');
  let matches = 0;
  await build({ stdin: { contents: entry, loader: 'ts', resolveDir: path.join(sourceRoot, 'packages/character-battle-runtime/src') },
    bundle: true, platform: 'node', format: 'esm', target: 'node22', logLevel: 'warning', outfile,
    plugins: [{ name: 'missing-charm-classification', setup(api) {
      api.onLoad({ filter: /\.ts$/ }, args => {
        if (args.path !== target) return;
        const source = fs.readFileSync(target, 'utf8'); matches = source.split(from).length - 1;
        assert.equal(matches, 1, 'restore exactly one area-control avoided-condition branch');
        return { contents: 'export let feyAncestryFaultHits = 0;\n' + source.replace(from, to), loader: 'ts' };
      });
    } }] });
  assert.equal(matches, 1); assert.equal(hash(target), before, 'production source stays unchanged');
  return { outfile, source: relative, sourceSha256: before, sourceAfterSha256: hash(target),
    entrySha256: hash(entryFile), bundleSha256: hash(outfile), matches, from, to,
    historicalFix: '52b52bc9660c134edecf76d7c82bb9b640aae43e' };
}
