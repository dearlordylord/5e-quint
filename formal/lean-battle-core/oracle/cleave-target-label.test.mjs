import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Battle, opening, play } from './adapters/ts.mjs';
import { compareCase } from './compare.mjs';
import { Lean } from './fuzz/duel.mjs';
const testCase = {
  roster: [
    { id:'fighter',sheet:'fighter5',init:25,team:'party',hp:5,
      with:{ level:5,maxHp:44,mastery:true,content:true,uses:{},weapon:'greataxe',grip:'two_handed',features:['mastery-cleave','extra-attack'] } },
    { id:'caster',sheet:'warlock1',init:20,team:'foes' },
    { id:'ally',sheet:'fighter5',init:15,team:'party' },
    { id:'second',sheet:'skeleton',init:5,team:'foes' },
  ],
  inputs:['attack caster','d20 15','dice 5','hellish-rebuke','d20 1','dice 2 2',
    'mastery-cleave @second:near-mastery-cleave','d20 15','dice 5'],
};
const battle = new Battle(testCase), report = { testCase,ts:{log:[opening(battle)]} };
for (const input of testCase.inputs) {
  const result = play(battle,input);
  report.ts.log.push(result);
  assert.equal(result.result,'accepted');
  if (input === 'attack caster') assert.equal(battle.ask().against,'caster');
  if (input.startsWith('mastery-cleave')) {
    const session = battle.session,pending = battle.pending,frontier = pending.frontier;
    const fills = structuredClone(frontier.acceptedFills), targets = [...pending.targets];
    const selected = fills.filter(fill=>fill.kind==='targetChoice'&&fill.holeId==='battle:weapon-mastery-cleave:target');
    report.frontier = { ask:battle.ask(),hole:battle.hole,acceptedFills:fills,originalTargets:targets };
    assert.equal(selected.length,1);
    assert.equal(selected[0].value,'second');
    assert.equal(report.frontier.hole.holeId,'battle:weapon-mastery-cleave:attack-roll');
    assert.equal(report.frontier.ask.against,'second');
    assert.equal(battle.session,session);
    assert.equal(battle.pending,pending);
    assert.equal(battle.pending.frontier,frontier);
    assert.deepEqual(frontier.acceptedFills,fills);
    assert.deepEqual(pending.targets,targets);
    assert.deepEqual(targets,['caster']);
  }
}
const final = report.ts.log.at(-1).state;
assert.equal(final.creatures.fighter.hp,1);
assert.equal(final.creatures.second.hp,8);
assert.equal(final.ask.kind,'command');
if (process.env.ORACLE_LEAN) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(),'cleave-target-label-'));
  const sheets = path.join(directory,'sheets.json');
  fs.writeFileSync(sheets,JSON.stringify({...JSON.parse(fs.readFileSync('oracle/sheets.generated.json')),...JSON.parse(fs.readFileSync('oracle/sheets.json'))}));
  const native = new Lean(process.env.ORACLE_LEAN,sheets);
  try {
    report.native = await native.ask(testCase);
    report.comparison = compareCase(testCase,report.ts,report.native);
    assert.equal(report.comparison.status,'ok',report.comparison.text);
  } finally { native.stop();fs.rmSync(directory,{recursive:true,force:true}); }
}
if (process.env.CLEAVE_TARGET_EVIDENCE) fs.writeFileSync(process.env.CLEAVE_TARGET_EVIDENCE,JSON.stringify(report,null,2)+'\n');
console.log('PASS: survived primary Rebuke, observed accepted Cleave target, actual secondary damage and command recovery.');
