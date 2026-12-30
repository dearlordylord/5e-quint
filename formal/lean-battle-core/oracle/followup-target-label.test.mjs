import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { Battle, play, opening } from './adapters/ts.mjs';
import { compareCase } from './compare.mjs';
import { scenarios } from './fuzz/test-support/horde-routing-cases.mjs';

const reports = [];
for (const scenario of scenarios().filter(row => ['hit-use', 'miss-use'].includes(row.name))) {
  const hit = scenario.name === 'hit-use', original = hit ? 'hillgiant' : 'adultgreendragon', secondary = hit ? 'wizard' : 'warlock';
  const report = { name: scenario.name, original, secondary, testCase: scenario.testCase };
  try {
    const battle = new Battle(scenario.testCase), log = [opening(battle)];
    for (const input of scenario.testCase.inputs) {
      const result = play(battle, input);
      log.push(result);
      assert.equal(result.result, 'accepted', JSON.stringify(input));
      if (typeof input === 'string' && input.startsWith('attack '))
        assert.equal(battle.ask().against, original, 'the ordinary attack retains its own target');
      if (typeof input === 'string' && input.startsWith('hunters-prey.horde ')) {
        const pending = battle.pending, session = battle.session, frontier = pending.frontier;
        const accepted = structuredClone(frontier.acceptedFills), targets = [...pending.targets];
        const chosen = accepted.filter(fill => fill.kind === 'targetChoice' && fill.holeId === 'battle:hunters-prey:horde-breaker:target');
        assert.equal(chosen.length, 1);
        assert.equal(chosen[0].value, secondary, 'actual production admission names the secondary target');
        report.frontier = { ask: battle.ask(), hole: battle.hole, acceptedFills: accepted, originalTargets: targets };
        assert.equal(report.frontier.ask.kind, 'attack-roll');
        assert.equal(report.frontier.ask.against, secondary);
        assert.equal(battle.session, session, 'observing the target never changes the runtime session');
        assert.equal(battle.pending, pending, 'observing the target never replaces pending work');
        assert.equal(battle.pending.frontier, frontier);
        assert.deepEqual(frontier.acceptedFills, accepted);
        assert.deepEqual(pending.targets, targets, 'original attack target remains separate from follow-up target');
        assert.equal(targets[0], original);
      }
    }
    report.ts = { log };
    const final = log.at(-1).state;
    assert.equal(final.ask.kind, 'command');
    assert.equal(final.creatures[original].hp, hit ? 101 : 207);
    assert.equal(final.creatures[secondary].hp, hit ? 17 : 7, 'actual follow-up damage reaches only its admitted target');
    if (process.env.ORACLE_LEAN) {
      const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'followup-target-label-'));
      try {
        const sheets = { ...JSON.parse(fs.readFileSync('oracle/sheets.generated.json')), ...JSON.parse(fs.readFileSync('oracle/sheets.json')) };
        const sheetPath = path.join(directory, 'sheets.json'), casePath = path.join(directory, 'case.json');
        fs.writeFileSync(sheetPath, JSON.stringify(sheets));
        fs.writeFileSync(casePath, JSON.stringify(scenario.testCase));
        const child = spawnSync(process.env.ORACLE_LEAN, ['--content', sheetPath, casePath], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
        assert.equal(child.status, 0, child.stderr);
        report.native = JSON.parse(child.stdout);
        assert.equal(report.native.error, undefined);
        report.comparison = compareCase(scenario.testCase, report.ts, report.native);
        assert.equal(report.comparison.status, 'ok', report.comparison.text);
      } finally { fs.rmSync(directory, { recursive: true, force: true }); }
    }
    report.status = 'pass';
  } catch (error) { report.status = 'fail'; report.error = error.stack; process.exitCode = 1; }
  reports.push(report);
}
if (process.env.TARGET_LABEL_EVIDENCE) fs.writeFileSync(process.env.TARGET_LABEL_EVIDENCE, JSON.stringify(reports, null, 2) + '\n');
console.log(JSON.stringify(reports.map(({ name, status, error, comparison }) => ({ name, status, error, comparison: comparison?.status }))));
assert.ok(reports.length === 2 && reports.every(row => row.status === 'pass'), 'both real follow-up targets and damage paths pass');
