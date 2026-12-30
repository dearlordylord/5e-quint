import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {Battle,opening,play} from './adapters/ts.mjs';
import {compareCase} from './compare.mjs';

const {br}=await import(pathToFileURL(path.resolve(process.env.ORACLE_ENGINE)));
const isUnlimited = ({resource}) => resource.kind === 'use_count' && resource.cap.kind === 'unlimited';
const base={roster:[
  {id:'barbarian',sheet:'barbarian1',init:30,team:'party',with:{content:true,level:15,maxHp:140,
    subclass:'barbarian_path_of_the_berserker',features:['extra-attack','fast-movement','retaliation'],answers:['retaliation'],uses:{}}},
  {id:'fighter',sheet:'fighter1',init:20,team:'foes'},
]};
const fixtures=[{name:'unlimited-retaliation',fixture:base},
  ...(process.env.UNLIMITED_OPENING_CASE?[{name:'saved-opening',fixture:JSON.parse(fs.readFileSync(process.env.UNLIMITED_OPENING_CASE))}]:[])];
function nativeReplay(testCase) {
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'unlimited-resource-'));
  try {
    const sheetPath=path.join(directory,'sheets.json'),casePath=path.join(directory,'case.json');
    fs.writeFileSync(sheetPath,JSON.stringify({...JSON.parse(fs.readFileSync('oracle/sheets.generated.json')),...JSON.parse(fs.readFileSync('oracle/sheets.json'))}));
    fs.writeFileSync(casePath,JSON.stringify(testCase));
    const child=spawnSync(process.env.ORACLE_LEAN,['--content',sheetPath,casePath],{encoding:'utf8',maxBuffer:16*1024*1024});
    assert.equal(child.status,0,child.stderr);
    const result=JSON.parse(child.stdout);
    assert.equal(result.error,undefined);
    return result;
  } finally { fs.rmSync(directory,{recursive:true,force:true}); }
}
const reports=[];
for(const {name,fixture} of fixtures){
  const report={name};
  try{
    const testCase={...fixture,inputs:['dodge']},battle=new Battle(testCase),session=battle.session;
    const live=session.state.combatants.get('barbarian'),resources=live.origin.resources,saved=structuredClone(resources);
    const row=opening(battle);
    assert.equal(battle.session,session);
    assert.equal(battle.session.state.combatants.get('barbarian').origin.resources,resources);
    assert.deepEqual(resources,saved,'observation leaves all finite/unlimited runtime state unchanged');
    const unlimited=resources.filter(r=>isUnlimited(r));
    assert.ok(unlimited.length,'real runtime supplied an explicitly unlimited resource');
    report.unlimited=unlimited;
    report.invalid=Object.entries(row.state.creatures.barbarian.uses).filter(([,v])=>typeof v!=='number'||!Number.isFinite(v))
      .map(([word,v])=>({word,type:typeof v,value:String(v)}));
    if(process.env.ORACLE_LEAN){
      report.openingNative=nativeReplay({...fixture,inputs:[]});
      report.openingComparison=compareCase({...fixture,inputs:[]},{log:[row]},report.openingNative);
      assert.equal(report.openingComparison.status,'ok',report.openingComparison.error??report.openingComparison.text);
    }
    for(const resource of unlimited){
      assert.equal(resource.resource.kind,'use_count');
      assert.equal(resource.resource.cap.kind,'unlimited');
      assert.equal(Object.hasOwn(resource,'usesRemaining'),false);
      assert.equal(typeof resource.usedThisTurn,'boolean');
      assert.equal(Object.hasOwn(row.state.creatures.barbarian.uses,battle.resourceName('barbarian',resource)),false,
        'unlimited uses are not fabricated as finite counts');
    }
    const finite=resources.filter(r=>!isUnlimited(r));
    assert.ok(finite.some(r=>typeof r.usesRemaining==='number'),'finite use-count sibling is reached');
    for(const resource of finite) assert.equal(row.state.creatures.barbarian.uses[battle.resourceName('barbarian',resource)],
      br.characterBattleResourceIsPointPool(resource)?resource.pointsRemaining:resource.usesRemaining);
    assert.deepEqual(row,JSON.parse(JSON.stringify(row)),'direct observations already have the serialized shape');
    report.ts={log:[row,play(battle,'dodge')]};
    assert.equal(report.ts.log[1].result,'accepted');
    if(process.env.ORACLE_LEAN){
      report.native=nativeReplay(testCase);
      assert.equal(report.native.error,undefined);
      report.comparison=compareCase(testCase,report.ts,report.native);
      assert.equal(report.comparison.status,'ok',report.comparison.error??report.comparison.text);
      // A malformed finite SDK record stays visible to the unchanged strict guard.
      const badBattle=new Battle({...fixture,inputs:[]}),badLive=badBattle.session.state.combatants.get('barbarian');
      const counted=badLive.origin.resources.find(r=>typeof r.usesRemaining==='number');
      const replace=(replacement)=>{
        const combatants=new Map(badBattle.session.state.combatants);
        combatants.set('barbarian',{...badLive,origin:{...badLive.origin,resources:badLive.origin.resources.map(r=>r===counted?replacement:r)}});
        badBattle.session={...badBattle.session,state:{...badBattle.session.state,combatants}};
      };
      replace({...counted,usesRemaining:0});
      report.finiteZero=opening(badBattle).state.creatures.barbarian.uses[badBattle.resourceName('barbarian',counted)];
      assert.equal(report.finiteZero,0,'a finite zero is not treated as unlimited or absent');
      const {usesRemaining,...missing}=counted;
      replace(missing);
      report.missingFinite=compareCase({...fixture,inputs:[]},{log:[opening(badBattle)]},{log:[report.native.log[0]]});
      assert.equal(report.missingFinite.infrastructure,true);
      assert.match(report.missingFinite.error,/TS printed a malformed creature/);
    }
    report.status='pass';
  }catch(error){report.status='fail';report.error=error.stack;process.exitCode=1;}
  reports.push(report);
}
if(process.env.UNLIMITED_EVIDENCE)fs.writeFileSync(process.env.UNLIMITED_EVIDENCE,JSON.stringify(reports,null,2)+'\n');
console.log(JSON.stringify(reports.map(({name,status,error,comparison,invalid})=>({name,status,error,comparison:comparison?.status,invalid}))));
assert.ok(reports.every(r=>r.status==='pass'),'actual unlimited resources have no fabricated finite observation');
