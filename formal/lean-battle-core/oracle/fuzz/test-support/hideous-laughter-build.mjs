import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';

export const hash = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
function modelSources(root) {
  const files = ['Dnd.lean', 'oracle/OracleRun.lean'];
  const visit = directory => {
    for (const entry of fs.readdirSync(path.join(root, directory), { withFileTypes: true })) {
      const relative = path.join(directory, entry.name);
      if (entry.isDirectory()) visit(relative);
      else if (entry.name.endsWith('.lean')) files.push(relative);
    }
  };
  visit('Dnd');
  return Object.fromEntries(files.sort().map(file => [file, hash(path.join(root, file))]));
}
export function buildIndependentProneFault(core, directory) {
  const originalSources = modelSources(core);
  const scratch = path.join(directory, 'independent-prone-model');
  fs.mkdirSync(scratch);
  for (const name of ['Dnd', 'Dnd.lean', 'lakefile.toml', 'lean-toolchain'])
    fs.cpSync(path.join(core, name), path.join(scratch, name), { recursive: true });
  fs.mkdirSync(path.join(scratch, 'oracle'));
  for (const name of ['OracleRun.lean', 'vocabulary.json'])
    fs.copyFileSync(path.join(core, 'oracle', name), path.join(scratch, 'oracle', name));
  // Ordinary Lake cache reuse: copy outputs, then let Lake validate all traces.
  // Never copy a binary or alter a trace, source theorem, or proof build target.
  fs.mkdirSync(path.join(scratch, '.lake/build'), { recursive: true });
  for (const name of ['lib', 'ir']) fs.cpSync(path.join(core, '.lake/build', name),
    path.join(scratch, '.lake/build', name), { recursive: true });
  const original = path.join(core, 'Dnd/Content/HideousLaughter.lean');
  const target = path.join(scratch, 'Dnd/Content/HideousLaughter.lean');
  const fromCondition = 'conditions := [.incapacitated, .prone]';
  const fromBody = 'body := [{ op := .saveRoll .wis (.spell a) }, { op := .applyEffect (effect v a) .target, guard := .notSaved }]';
  const source = fs.readFileSync(target, 'utf8');
  assert.equal(source.split(fromCondition).length - 1, 1);
  assert.equal(source.split(fromBody).length - 1, 1);
  const planted = source.replace(fromCondition, 'conditions := [.incapacitated]').replace(fromBody,
    fromBody.slice(0, -1) + ', { op := .applyEffect prone .target, guard := .notSaved }]');
  fs.writeFileSync(target, planted);
  const before = hash(original);
  const log = path.join(directory, 'fault-native-build.log');
  const descriptor = fs.openSync(log, 'w');
  let result;
  try { result = spawnSync('lake', ['build', 'oracle-lean'], {
    cwd: scratch, stdio: ['ignore', descriptor, descriptor], timeout: 1_800_000,
  }); } finally { fs.closeSync(descriptor); }
  assert.equal(hash(original), before, 'the original generated source remains unchanged');
  assert.equal(result.status, 0, `actual mutant must pass normal native/proof imports; see ${log}`);
  assert.deepEqual(modelSources(core), originalSources, 'the baseline model source stays unchanged');
  const faultSources = modelSources(scratch);
  assert.deepEqual(Object.keys(faultSources), Object.keys(originalSources));
  const changedSourceFiles = Object.keys(originalSources).filter(file => faultSources[file] !== originalSources[file]);
  assert.deepEqual(changedSourceFiles, ['Dnd/Content/HideousLaughter.lean']);
  const binary = path.join(scratch, '.lake/build/bin/oracle-lean');
  return { scratch, binary, binarySha256: hash(binary), source: original, sourceSha256: before,
    sourceAfterSha256: hash(original), plantedSource: target, plantedSourceSha256: hash(target),
    sourceFilesCompared: Object.keys(originalSources).length, changedSourceFiles,
    originalModelSourceSha256: createHash('sha256').update(JSON.stringify(originalSources)).digest('hex'),
    edits: { boundConditionRemoved: 1, independentInitialFailedSaveApplicationAdded: 1 }, buildLog: log };
}
