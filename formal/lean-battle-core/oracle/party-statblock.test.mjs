// Case team overrides are caller input; production has no winner/team subsystem.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
assert.equal(process.env.PARTY_STATBLOCK_QUALIFY, '1');
const core=fileURLToPath(new URL('../',import.meta.url));process.chdir(core);
assert.equal(spawnSync('bash',[path.resolve(core,'../../scripts/assert-resource-lock.sh'),'broad']).status,0);
const directory=process.env.PARTY_STATBLOCK_EVIDENCE_DIR??fs.mkdtempSync(path.join(os.tmpdir(),'party-statblock-'));
fs.mkdirSync(directory,{recursive:true});
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const write=(name,value)=>fs.writeFileSync(path.join(directory,name),JSON.stringify(value,(_k,v)=>v instanceof Map?{map:[...v]}:v instanceof Set?{set:[...v]}:v,2)+'\n');
const hash=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const entries=[];
for(const sheet of ['skeleton','srd-skeleton','fighter5'])for(const team of ['omitted','party','foes','neutral','',null,1])
 entries.push({sheet,team,entry:{id:'probe',sheet,init:25,...(team==='omitted'?{}:{team})}});
const rebuke=read('oracle/fuzz/test-support/party-statblock-rebuke.json');
const terminal=read(process.env.PARTY_TERMINAL_CASE??'oracle/cases/party-skeleton-victory.json');
write('entries.json',entries);write('cases.json',[rebuke,terminal]);
write('sheets.json',{...read('oracle/sheets.generated.json'),...read('oracle/sheets.json')});
if(process.argv.includes('--prepare'))process.exit(0);
assert.ok(process.env.ORACLE_ENGINE&&process.env.ORACLE_LEAN&&process.env.PARTY_OLD_LEAN&&process.env.PARTY_BASELINE_PROFILE);
const {Battle,opening,play}=await import('./adapters/ts.mjs');
const {Lean}=await import('./fuzz/duel.mjs');
const {compareCase}=await import('./compare.mjs');
const files=[fileURLToPath(import.meta.url),'oracle/OracleRun.lean','oracle/PartyStatblockProbe.lean','oracle/README.md',
 'oracle/fuzz/test-support/party-statblock-rebuke.json',process.env.PARTY_TERMINAL_CASE??'oracle/cases/party-skeleton-victory.json',
 'oracle/adapters/ts.mjs','oracle/sheets.generated.json','oracle/sheets.json','oracle/vocabulary.generated.json','oracle/vocabulary.json',
 process.env.ORACLE_ENGINE,process.env.ORACLE_LEAN,process.env.PARTY_OLD_LEAN,process.env.PARTY_BASELINE_PROFILE];
const fingerprints=()=>Object.fromEntries(files.map(f=>[f,hash(f)]));
const receipt={status:'BLOCKED',node:process.version,revision:spawnSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).stdout.trim(),
 productionRevision:spawnSync('git',['-C',process.env.DND_REPO,'rev-parse','HEAD'],{encoding:'utf8'}).stdout.trim(),before:fingerprints(),results:[]};
const lean=new Lean(process.env.ORACLE_LEAN,path.join(directory,'sheets.json'));
const old=new Lean(process.env.PARTY_OLD_LEAN,path.join(directory,'sheets.json'));
const tsRun=testCase=>{const battle=new Battle(testCase),log=[opening(battle)];for(const input of testCase.inputs)log.push(play(battle,input));return{log};};
const accepted=output=>{assert.equal(output.error,undefined,'setup failure is not a battle');assert.ok(output.log.slice(1).every(r=>r.result==='accepted'),JSON.stringify(output));};
try{
 const inspect=spawnSync('lake',['env','lean','oracle/PartyStatblockProbe.lean'],{encoding:'utf8',env:{...process.env,
  PARTY_NATIVE_SHEETS:path.join(directory,'sheets.json'),PARTY_NATIVE_ENTRIES:path.join(directory,'entries.json'),
  PARTY_NATIVE_CASES:path.join(directory,'cases.json'),PARTY_NATIVE_OUTPUT:path.join(directory,'native-inspection.json')}});
 fs.writeFileSync(path.join(directory,'native-inspection.log'),inspect.stdout+inspect.stderr);assert.equal(inspect.status,0,'native loader inspection must run normally');
 const observed=read(path.join(directory,'native-inspection.json')),baseline=read(process.env.PARTY_BASELINE_PROFILE);
 for(let i=0;i<entries.length;i++){
  const {sheet,team}=entries[i],now=observed.entries[i],before=baseline.entries[i];
  if(['omitted','party','foes'].includes(team)){
   assert.equal(now.error,undefined);assert.equal(before.error,undefined);
   const expected=team==='omitted'?(sheet==='fighter5'?'party':'foes'):team;
   assert.equal(now.loaded.team,expected);
   assert.equal(now.loaded.profileWithoutTeam,before.loaded.profileWithoutTeam,'repair preserves entire old non-team Creature profile');
   const defaultProfile=observed.entries[entries.findIndex(e=>e.sheet===sheet&&e.team==='omitted')].loaded.profileWithoutTeam;
   assert.equal(now.loaded.profileWithoutTeam,defaultProfile,'explicit valid override changes only team');
   receipt.results.push({kind:'loader-profile',sheet,team,expected,status:'PASS'});
  }else{
   assert.ok(now.error,'invalid explicit team refuses setup, not silently assigned');
   receipt.results.push({kind:'invalid-team-setup',sheet,team,error:now.error,status:'PASS'});
  }
 }
 const oldPrefix=await old.ask(rebuke),newPrefix=await lean.ask(rebuke),tsPrefix=tsRun(rebuke);
 write('rebuke-prefix.json',{testCase:rebuke,old:oldPrefix,native:newPrefix,ts:tsPrefix,comparison:compareCase(rebuke,tsPrefix,newPrefix)});
 accepted(oldPrefix);accepted(newPrefix);accepted(tsPrefix);
 assert.deepEqual(oldPrefix.log.at(-1).state.ask,{kind:'finished',winner:'foes'});
 assert.equal(oldPrefix.log.at(-1).state.creatures.ally.hp,13,'old false winner leaves declared party ally alive');
 for(const output of [newPrefix,tsPrefix]){
  const end=output.log.at(-1).state;
  assert.equal(end.ask.kind,'command');assert.equal(end.actor,'caster');
  assert.equal(end.creatures.fighter.hp,0);assert.equal(end.creatures.fighter.life,'dying');
  assert.equal(end.creatures.ally.hp,13);assert.equal(end.creatures.ally.life,'alive');
  assert.equal(end.creatures.caster.hp,2);assert.deepEqual(end.creatures.caster.slots,[0]);
  assert.equal(end.creatures.second.hp,13);
  assert.deepEqual(output.log[3].state.ask,{kind:'reaction',by:'caster',options:['hellish-rebuke']});
  assert.equal(output.log[4].state.creatures.caster.reaction,false);
 }
 assert.equal(compareCase(rebuke,tsPrefix,newPrefix).status,'ok');
 const prefixState=observed.cases[0].at(-1).state;
 assert.equal(prefixState.winner,null);assert.equal(prefixState.roster[2].team,'party');assert.equal(prefixState.roster[2].hp,13);
 assert.equal(baseline.cases[0].at(-1).state.winner,'foes');
 assert.equal(baseline.cases[0][0].roster[2].team,'foes');
 receipt.results.push({kind:'actual-rebuke-prefix',status:'PASS',old:'premature-foes-with-party-ally-alive',candidate:'nonterminal-caster-command'});
 const native=await lean.ask(terminal),ts=tsRun(terminal),comparison=compareCase(terminal,ts,native);
 write('terminal.json',{testCase:terminal,native,ts,comparison});accepted(native);accepted(ts);
 for(const output of [native,ts]){
  assert.equal(output.log[1].state.ask.kind,'attack-roll');assert.equal(output.log[2].state.ask.kind,'dice');
  const end=output.log.at(-1).state;assert.equal(end.creatures.ally.hp,13);assert.equal(end.creatures.ally.life,'alive');
  assert.equal(end.creatures.foe.hp,0);assert.equal(end.creatures.foe.life,'dead');
 }
 assert.deepEqual(native.log.at(-1).state.ask,{kind:'finished',winner:'party'});
 assert.equal(ts.log.at(-1).state.ask.kind,'command','production has no winner concept');
 assert.equal(comparison.status,'ok',comparison.text);
 assert.equal(observed.cases[1].at(-1).state.winner,'party');
 receipt.results.push({kind:'actual-terminal',status:'PASS',nativeWinner:'party',productionWinnerClaimed:false});
 for(const invalid of ['neutral',null]){
  const testCase=structuredClone(terminal);testCase.roster[0].team=invalid;
  const output=await lean.ask(testCase);write(`invalid-team-${invalid===null?'null':'label'}.json`,{testCase,native:output});
  assert.ok(output.error);assert.equal(output.log.length,0,'invalid roster has no admitted battle rows');
  receipt.results.push({kind:'invalid-team-document',team:invalid,status:'PASS',battles:0});
 }
 receipt.status='PASS';
}catch(error){receipt.status='FAIL';receipt.error={message:error.message,stack:error.stack};throw error;}
finally{lean.stop();old.stop();receipt.after=fingerprints();write('receipt.json',receipt);assert.deepEqual(receipt.after,receipt.before,'qualified bytes remain unchanged');}
console.log(JSON.stringify({status:receipt.status,counts:{loaderProfiles:9,invalidLoaderSetups:12,pairedAttackHistories:2,nativeWinners:1,productionWinners:0,invalidDocuments:2}},null,2));
