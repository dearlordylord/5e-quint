import fs from 'node:fs';
import assert from 'node:assert/strict';
import {Battle, opening, play} from './adapters/ts.mjs';
import {setup} from './fuzz/test-support/horde-routing-cases.mjs';
const cases=[
 {name:'absent-offer',prefix:[],invalid:'hunters-prey.horde @wizard:near-horde-breaker',recovery:['attack hillgiant','d20 20','dice 3 4','decline hunters-prey.horde']},
 {name:'wrong-offer',prefix:['attack hillgiant','d20 20','dice 3 4'],invalid:'divine-smite @wizard:near-horde-breaker',recovery:['decline hunters-prey.horde','attack-again hillgiant','d20 1','decline hunters-prey.horde']}
];
const reports=[];
for(const c of cases){const battle=new Battle(setup(9)),log=[opening(battle)];for(const line of c.prefix)log.push(play(battle,line));const prior=battle.second,session=battle.session,pending=battle.pending;log.push(play(battle,c.invalid));const after=battle.second;const stable=battle.session===session&&battle.pending===pending;for(const line of c.recovery)log.push(play(battle,line));reports.push({name:c.name,prior:String(prior),after:String(after),stable,log});}
if(process.env.HINT_EVIDENCE)fs.writeFileSync(process.env.HINT_EVIDENCE,JSON.stringify(reports,null,2)+'\n');
for(const [i,r]of reports.entries()){assert.equal(r.after,r.prior,'rejected target hint is restored');assert.equal(r.stable,true);assert.equal(r.log[cases[i].prefix.length+1].result,'rejected');assert.ok(r.log.slice(cases[i].prefix.length+2).every(x=>x.result==='accepted'));assert.equal(r.log.at(-1).state.ask.kind,'command');}
console.log('PASS: absent/wrong offered hints restore; real legal attacks and declines recover.');
