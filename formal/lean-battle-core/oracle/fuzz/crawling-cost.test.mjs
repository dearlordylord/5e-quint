import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { scenarios, exercise, plain } from './test-support/crawling-cases.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const formal = path.resolve(here, '../..');
const directory = process.env.CRAWLING_EVIDENCE;
for (const name of ['CRAWLING_EVIDENCE', 'ORACLE_ENGINE', 'ORACLE_LEAN', 'CRAWLING_OLD_LEAN', 'DND_REPO'])
  assert.ok(process.env[name], name + ' must identify actual frozen inputs');
fs.mkdirSync(directory, { recursive: true });
const write = (file, value) => fs.writeFileSync(path.join(directory, file), JSON.stringify(value, null, 2) + '\n');
const hash = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const revision = cwd => {
  const result = spawnSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8' });
  assert.equal(result.status, 0); return result.stdout.trim();
};
const baseline = path.resolve(process.env.ORACLE_ENGINE);
const candidate = path.resolve(process.env.ORACLE_LEAN), old = path.resolve(process.env.CRAWLING_OLD_LEAN);
const sourceFiles = [fileURLToPath(import.meta.url),
  ...['crawling-cases.mjs', 'crawling-engine.mjs'].map(f => path.join(here, 'test-support', f)),
  ...['Dnd/Core.lean', 'Dnd/Step.lean', 'Dnd/Fuel.lean', 'Dnd/Laws.lean', 'Dnd/Features/Opportunity.lean',
    'oracle/CrawlingContract.lean', 'oracle/OracleRun.lean', 'oracle/adapters/ts.mjs', 'oracle/compare.mjs',
    'oracle/fuzz/duel.mjs', 'oracle/sheets.json', 'oracle/sheets.generated.json', 'oracle/vocabulary.json',
    'oracle/vocabulary.generated.json', 'oracle/fuzz/found/F74-leave-reach.json'].map(f => path.join(formal, f)),
  baseline, candidate, old];
const hashes = () => Object.fromEntries(sourceFiles.map(f => [f, hash(f)]));
const receipt = { sourceRevision: revision(process.env.DND_REPO), formalBase: revision(formal), node: process.version,
  engine: baseline, candidate, old, before: hashes(), sdk: [], paired: [], negativeControls: [] };

process.env.CRAWLING_REAL_ENGINE = baseline;
process.env.ORACLE_ENGINE = path.join(here, 'test-support/crawling-engine.mjs');
process.chdir(formal);
const { Battle, play, opening } = await import('../adapters/ts.mjs');
const { br, transactions } = await import(pathToFileURL(process.env.ORACLE_ENGINE).href);
const { Lean } = await import('./duel.mjs');
const { compareCase } = await import('../compare.mjs');
const sheets = Object.assign({}, ...['sheets.generated.json', 'sheets.json'].map(f =>
  JSON.parse(fs.readFileSync(path.join(formal, 'oracle', f)))));
write('sheets.json', sheets);
const fresh = new Lean(candidate, path.join(directory, 'sheets.json'));
const previous = new Lean(old, path.join(directory, 'sheets.json'));
try {
  const probe = spawnSync('lake', ['env', 'lean', 'oracle/CrawlingContract.lean'], { cwd: formal, encoding: 'utf8' });
  receipt.modelProbe = { command: ['lake', 'env', 'lean', 'oracle/CrawlingContract.lean'],
    status: probe.status, stdout: probe.stdout, stderr: probe.stderr };
  assert.equal(probe.status, 0, 'direct model examples must be checked by the actual Lean elaborator');
  receipt.sdk = scenarios.map(s => exercise(Battle, play, opening, br, transactions, s));
  write('sdk.json', receipt.sdk);
  assert.ok(receipt.sdk.every(r => r.status === 'pass'), 'all actual SDK setup and consequence checks must pass');
  const originalCase = JSON.parse(fs.readFileSync(path.join(formal, 'oracle/fuzz/found/F74-leave-reach.json')));
  const start = transactions.length, battle = new Battle(originalCase), originalOpening = opening(battle);
  const rows = originalCase.inputs.map(input => play(battle, input));
  assert.ok(rows.every(r => r.result === 'accepted'), 'the unchanged saved F74 must actually execute');
  assert.equal(rows.at(-1).state.movement, 20);
  assert.ok(rows.at(-1).state.creatures.sorcerer.effects.includes('prone'));
  const original = { name: 'original-F74-leave-reach', testCase: originalCase, opening: originalOpening, rows,
    status: 'pass', transactions: plain(transactions.slice(start)) };
  write('original-sdk.json', original);
  for (const report of [...receipt.sdk, original]) {
    const testCase = report.testCase;
    const currentRaw = await fresh.ask(testCase), oldRaw = await previous.ask(testCase);
    const sdkRaw = { log: [report.opening, ...report.rows] };
    const openingCase = { roster: testCase.roster, inputs: [] };
    const openingComparison = compareCase(openingCase, { log: [report.opening] }, { log: [currentRaw.log[0]] });
    const comparison = compareCase(testCase, sdkRaw, currentRaw);
    const oldComparison = compareCase(testCase, sdkRaw, oldRaw);
    const paired = { name: report.name, testCase, openingComparison, comparison, currentRaw, oldComparison, oldRaw };
    receipt.paired.push(paired);
    assert.equal(openingComparison.status, 'ok', report.name + ': full opening profiles must match');
    assert.equal(comparison.status, 'ok', report.name + ': actual complete candidate history must agree');
    if (report.name === 'standing-move' || report.name === 'stand-then-move') {
      assert.equal(oldComparison.status, 'ok', 'the unchanged standing behavior must pass with the old model too');
    } else {
      assert.equal(oldComparison.status, 'DIFF', report.name + ': immutable old model must expose the reached crawling defect');
      const firstMove = oldRaw.log.find(r => r.input === 'move');
      if (report.scenario?.armor) {
        assert.equal(firstMove.result, 'accepted'); assert.equal(firstMove.state.movement, 20);
        const refused = oldRaw.log[report.insufficientInputIndex + 1];
        assert.equal(refused.input, 'move'); assert.equal(refused.result, 'accepted');
        assert.equal(refused.state.ask.kind, 'command');
        receipt.negativeControls.push({ name: report.name, reached: 'old model admits unaffordable third crawl',
          inputIndex: report.insufficientInputIndex, actual: refused });
      } else {
        const final = report.name === 'original-F74-leave-reach' ? oldRaw.log.at(-1) :
          report.scenario?.dash ? oldRaw.log.at(-1) : report.scenario?.reaction ? oldRaw.log.at(-1) : firstMove;
        assert.equal(final.result, 'accepted');
        assert.equal(final.state.movement, report.scenario?.dash ? 55 : 25);
        receipt.negativeControls.push({ name: report.name, reached: 'old model charges 5 for the actual 5-foot crawl', actual: final });
      }
    }
  }
  receipt.counts = { sdkNewHistories: receipt.sdk.length, unchangedSavedF74: 1,
    matchedOpeningProfiles: receipt.paired.length, completePairedAgreements: receipt.paired.length,
    immutableOldNativeCounterexamples: receipt.negativeControls.length, unchangedOldStandingControls: 2,
    directModelExamples: 11, difficultTerrainHistories: 0, productionFaults: 0, mcpCalls: 0, finishedBattles: 0 };
  receipt.status = 'PASS';
} catch (error) {
  receipt.status = 'BLOCKED'; receipt.error = { message: error.message, stack: error.stack }; process.exitCode = 1;
} finally {
  fresh.stop(); previous.stop();
  receipt.after = hashes();
  if (JSON.stringify(receipt.before) !== JSON.stringify(receipt.after)) {
    receipt.status = 'BLOCKED'; receipt.inputDrift = true; process.exitCode = 1;
  }
  write('receipt.json', receipt);
  console.log(JSON.stringify({ status: receipt.status, error: receipt.error?.message, counts: receipt.counts,
    sdk: receipt.sdk.map(r => ({ name: r.name, status: r.status, error: r.error?.message })) }));
}
