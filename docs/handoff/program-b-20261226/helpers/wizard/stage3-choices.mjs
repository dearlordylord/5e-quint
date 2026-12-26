#!/usr/bin/env node
import assert from 'node:assert/strict';
import { lifecycleTransition } from './lifecycle-state.mjs';
import { createHash, randomUUID } from 'node:crypto';
import { appendFile, chmod, mkdir, readFile, readdir, realpath, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const options = Object.fromEntries(process.argv.slice(2).map((arg) => {
  assert(arg.startsWith('--') && arg.includes('='), 'Use --key=value arguments');
  return [arg.slice(2, arg.indexOf('=')), arg.slice(arg.indexOf('=') + 1)];
}));
const repo = resolve(options.repo ?? process.cwd());
const expectedHead = options['expected-head'];
assert(expectedHead?.match(/^[0-9a-f]{40}$/), '--expected-head must name the exact checkout SHA');
const surfaces = (options.surface ?? 'regular,chatgpt').split(',');
assert(surfaces.length && surfaces.every((surface) => ['regular', 'chatgpt'].includes(surface)));
assert(new Set(surfaces).size === surfaces.length);
const mode = options.mode ?? 'discover';
assert(['discover', 'interactive'].includes(mode));
const output = resolve(options.out ?? join(dirname(new URL(import.meta.url).pathname), 'runs', `${new Date().toISOString().replaceAll(':', '-')}-${randomUUID()}`));
const outputRelativeToRepo = relative(repo, output);
assert(outputRelativeToRepo === '..' || outputRelativeToRepo.startsWith('../'), 'Receipt directory must remain outside the repository');
assert(!process.env.DND_ADMIN_MIRROR_URL && !process.env.DND_ADMIN_MIRROR_SESSION_ID, 'Unset admin mirror configuration before local qualification');
const privateDirectory = join(output, 'private');
await mkdir(dirname(output), { recursive: true });
await mkdir(output, { recursive: false });
await mkdir(privateDirectory, { mode: 0o700 });
await chmod(privateDirectory, 0o700);
const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trimEnd();
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const secretValues = new Set();
const secretKey = /guest.*(?:grant|token|secret)|access.?token|refresh.?token|authorization|cookie|password|client.?secret/i;
function rememberSecrets(value) {
  if (Array.isArray(value)) value.forEach(rememberSecrets);
  else if (value && typeof value === 'object') for (const [key, child] of Object.entries(value)) {
    if (secretKey.test(key) && typeof child === 'string') secretValues.add(child);
    rememberSecrets(child);
  }
  else if (typeof value === 'string') {
    try { rememberSecrets(JSON.parse(value)); } catch {}
  }
}
function redact(value) {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, secretKey.test(key) ? '[REDACTED]' : redact(child)]));
  if (typeof value === 'string') {
    try { return JSON.stringify(redact(JSON.parse(value))); } catch {}
    for (const secret of secretValues) if (secret) value = value.replaceAll(secret, '[REDACTED]');
  }
  return value;
}
async function save(name, value, isPrivate = false) {
  rememberSecrets(value);
  await writeFile(join(isPrivate ? privateDirectory : output, name), JSON.stringify(isPrivate ? value : redact(value), null, 2) + '\n', { mode: isPrivate ? 0o600 : 0o644 });
}
async function sourceManifest() {
  assert.equal(git('rev-parse', 'HEAD'), expectedHead, 'Checkout moved away from the requested head');
  assert.equal(git('status', '--porcelain', '--untracked-files=all'), '', 'Qualification requires a clean owned checkout');
  const paths = execFileSync('git', ['-C', repo, 'ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
  const hashes = {};
  for (const path of paths) hashes[path] = sha256(await readFile(join(repo, path)));
  return { head: expectedHead, files: hashes, aggregateSha256: sha256(JSON.stringify(hashes)) };
}
const before = await sourceManifest();
await save('source-before.json', before);
const repoRequire = createRequire(join(repo, 'packages/mcp/package.json'));
const resolveFromCheckout = (name) => repoRequire.resolve(name);
const physicalRepo = await realpath(repo);
async function ownedPath(path) {
  const physical = await realpath(path);
  const relativePath = relative(physicalRepo, physical);
  assert(relativePath !== '..' && !relativePath.startsWith('../') && !relativePath.startsWith('/'), `Dependency path escapes selected checkout: ${path}`);
  return physical;
}
async function dependency(name) {
  const resolvedEntry = await ownedPath(resolveFromCheckout(name));
  let directory = dirname(resolvedEntry);
  for (;;) {
    try {
      const bytes = await readFile(join(directory, 'package.json'));
      const info = JSON.parse(bytes);
      if (info.name === name || name.startsWith(`${info.name}/`)) return { request: name, name: info.name, version: info.version, resolvedEntry, packageJson: join(directory, 'package.json'), packageJsonSha256: sha256(bytes), entrySha256: sha256(await readFile(resolvedEntry)) };
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
    const parent = dirname(directory);
    assert.notEqual(parent, directory, `Cannot locate installed package metadata for ${name}`);
    directory = parent;
  }
}
async function installedInputs() {
  const nodeModules = await ownedPath(join(repo, 'node_modules'));
  const mcpNodeModules = await ownedPath(join(repo, 'packages/mcp/node_modules'));
  const declaredLock = await readFile(join(repo, 'pnpm-lock.yaml'));
  const installedLock = await readFile(await ownedPath(join(repo, 'node_modules/.pnpm/lock.yaml')));
  assert(declaredLock.equals(installedLock), 'Installed pnpm lock must byte-match the committed frozen lock');
  const dependencies = await Promise.all(['@modelcontextprotocol/sdk/client/index.js', 'effect', 'tsx'].map(dependency));
  const declaredWorkspace = new Map();
  for (const directory of await readdir(join(repo, 'packages'), { withFileTypes: true })) {
    if (!directory.isDirectory()) continue;
    try {
      const path = join(repo, 'packages', directory.name);
      const info = JSON.parse(await readFile(join(path, 'package.json'), 'utf8'));
      declaredWorkspace.set(info.name, await ownedPath(path));
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  const workspace = new Map();
  async function visit(packageJson) {
    const bytes = await readFile(packageJson);
    const info = JSON.parse(bytes);
    if (workspace.has(info.name)) return;
    workspace.set(info.name, { packageJson, sha256: sha256(bytes) });
    const lookup = createRequire(packageJson);
    for (const name of Object.keys(info.dependencies ?? {}).filter((name) => name.startsWith('@dnd/'))) {
      let selected;
      for (const directory of lookup.resolve.paths(name) ?? []) {
        try { selected = await ownedPath(join(directory, name)); break; }
        catch (error) { if (error.code !== 'ENOENT') throw error; }
      }
      assert(selected, `Missing installed workspace dependency ${name}`);
      assert.equal(selected, declaredWorkspace.get(name), `Installed ${name} must resolve to the selected checkout's declared workspace package`);
      await visit(join(selected, 'package.json'));
    }
  }
  await visit(join(repo, 'packages/mcp/package.json'));
  return { nodeModules, mcpNodeModules, declaredLockSha256: sha256(declaredLock), installedLockSha256: sha256(installedLock), dependencies, workspace: Object.fromEntries(workspace) };
}
const installedBefore = await installedInputs();
await save('installed-before.json', installedBefore);
await save('environment.json', { node: process.version, executable: process.execPath, pnpm: execFileSync('pnpm', ['--version'], { cwd: repo, encoding: 'utf8' }).trim(), repo, expectedHead, surfaces, mode, transport: 'SDK InMemoryTransport', identity: 'localProcess', tenure: 'process-lifetime; not saved', driverSha256: sha256(await readFile(new URL(import.meta.url))), lifecycleHelperSha256: sha256(await readFile(new URL('./lifecycle-state.mjs', import.meta.url))), ...installedBefore });
const { Client } = await import(pathToFileURL(resolveFromCheckout('@modelcontextprotocol/sdk/client/index.js')).href);
const { InMemoryTransport } = await import(pathToFileURL(resolveFromCheckout('@modelcontextprotocol/sdk/inMemory.js')).href);
const { createMcpApplicationServices } = await import(pathToFileURL(join(repo, 'packages/mcp/src/composition-root.ts')).href);
const { createDndMcpProtocolServer } = await import(pathToFileURL(join(repo, 'packages/mcp/src/protocol-server.ts')).href);


const summary={head:expectedHead,scope:'Current public character choices only; stop before finalization',surfaces:{},failures:[]};
function payload(raw){if(raw.structuredContent!==undefined)return raw.structuredContent;const t=raw.content?.find(x=>x.type==='text');assert(t,'No JSON response');return JSON.parse(t.text);}
let callCount=0;
for(const surface of surfaces){
 let client,host;
 try{
  client=new Client({name:'wall-frontier-wizard9-progression',version:'0.1.0'});
  host=createDndMcpProtocolServer(createMcpApplicationServices(),undefined,{toolSurface:surface,requestIdentity:{tag:'localProcess'}});
  const [ct,st]=InMemoryTransport.createLinkedPair();await host.server.connect(st);await client.connect(ct);
  const tools=new Map();let cursor;
  do{const page=await client.listTools(cursor?{cursor}:{});await save(`${surface}-tools-${cursor??'first'}.json`,page);for(const t of page.tools)tools.set(t.name,t);cursor=page.nextCursor;}while(cursor);
  let session;
  async function call(name,args={}){assert(++callCount<=900,'Maximum tool call budget exceeded');assert(tools.has(name),`Not advertised: ${name}`);const actual=session?{...args,playSessionId:session}:args;const raw=await client.callTool({name,arguments:actual});await save(`${surface}-call-${String(callCount).padStart(3,'0')}-${name}.json`,{arguments:actual,response:raw});await save(`${surface}-${name}.json`,{arguments:actual,response:raw});assert(!raw.isError,`${name} refused`);return payload(raw);}
  const created=await call('create_play_session');assert.equal(typeof created.playSessionId,'string');session=created.playSessionId;
  await call('create_character_draft',{});
  const creationFile=JSON.parse(await readFile(join(output,`${surface}-create_character_draft.json`),'utf8'));
  const createdDraft=payload(creationFile.response);const result=createdDraft.operation?.result??createdDraft;
  const draftId=result.draft?.draftId;assert.equal(typeof draftId,'string','Copy actual returned draft identity; stop if response differs');
  const choices=await call('get_character_creation_choices',{draftId});
  await save(`${surface}-choices-before-progression.json`,choices);
  const current=choices.operation?.result??choices;
  assert.equal(current.draft?.draftId,draftId);
  const revision=current.draft.revision;assert(Number.isSafeInteger(revision)&&revision>=0);
  const progressions=current.holes.filter(h=>h.kind==='progression');assert.equal(progressions.length,1);
  const hole=progressions[0];const wizard=hole.classes.filter(c=>c.label==='Wizard');assert.equal(wizard.length,1);
  const classId=wizard[0].classUnitId;
  const frontier=hole.capabilities.classLevelFrontiers.find(f=>f.classUnitId===classId);
  assert(frontier?.throughClassLevel>=9,'Current Wizard frontier does not admit level 9');
  const input=current.creationInputs.find(i=>i.holeId===hole.holeId);assert(input,'Current progression input missing');
  const schema=input.fillSchema;const props=schema.properties;
  assert.deepEqual(props.kind.enum,['progression']);assert(props.holeId.enum.includes(hole.holeId));
  const pathSchema=props.classPath;assert(pathSchema.minItems<=9&&pathSchema.maxItems>=9);
  const firstRef=pathSchema.prefixItems[0].$ref;assert(firstRef?.startsWith('#/$defs/'));
  const firstType=schema.$defs[firstRef.slice('#/$defs/'.length)];assert.equal(firstType.type,'string');assert(firstType.enum.includes(classId));
  assert(pathSchema.items.anyOf.some(t=>t.$ref===firstRef),'Fixed higher-level class IDs not offered');
  const fill={kind:'progression',holeId:hole.holeId,classPath:Array(9).fill(classId)};
  await save(`${surface}-progression-proposal.json`,{draftId,expectedRevision:revision,frontier,fill,fillSchema:schema});
  await call('apply_character_creation_choices',{draftId,expectedRevision:revision,fills:[fill]});
  const after=await call('get_character_creation_choices',{draftId});
  await save(`${surface}-choices-after-progression.json`,after);
  const accepted=(raw)=>{const r=raw.operation?.result??raw;assert.equal(r.result?.tag,'accepted','Domain rejection or unknown application result; retained raw response');return r;};
  const applied=JSON.parse(await readFile(join(output,`${surface}-apply_character_creation_choices.json`),'utf8'));accepted(payload(applied.response));
  let state=after.operation?.result??after;let learnedLabels;const decisions=[];
  const normalized=(label)=>label.toLowerCase().replaceAll('_',' ').trim();
  function choose(h){
    if(h.kind==='abilityScores'){assert(h.methods.includes('standardArray'));return {kind:'abilityScores',holeId:h.holeId,method:'standardArray',value:{str:8,dex:13,con:14,int:15,wis:12,cha:10}};}
    assert.equal(h.kind,'choice','Unknown hole kind');assert.equal(h.cardinality.tag,'exactly','Unknown cardinality');
    const n=h.cardinality.count;assert(Number.isSafeInteger(n)&&n>=1);const options=h.options;assert(Array.isArray(options));
    const key=h.source.choiceKey??h.source.path;let ordered;
    const prefer=(labels)=>{const wanted=labels.map(x=>x.toLowerCase());return [...options].sort((a,b)=>{const rank=x=>{const i=wanted.indexOf(normalized(x.label));return i<0?999:i;};return rank(a)-rank(b);});};
    if(key==='draft.background')ordered=prefer(['Guard','Soldier']);
    else if(key==='draft.species')ordered=prefer(['Dwarf']);
    else if(key==='draft.languages')ordered=prefer(['Dwarvish','Draconic']);
    else if(key==='draft.alignment')ordered=prefer(['Neutral Good']);
    else if(key==='class_skill_proficiency_choice')ordered=prefer(['Arcana','Investigation']);
    else if(key==='class_subclass_choice')ordered=prefer(['Evoker']);
    else if(key==='class_feature_feat_choice')ordered=prefer(['Ability Score Improvement']);
    else if(key==='class_feature_ability_score_increase_choice')ordered=prefer(['INT +2','INT +1, CON +1']);
    else if(key==='background_ability_score_increase')ordered=prefer(['CON +2, DEX +1','DEX +1, CON +2']);
    else if(['class_equipment_choice','background_equipment_choice','background_tool_choice'].includes(key))ordered=options;
    else if(key==='wizard_cantrip_choices')ordered=options;
    else if(key==='wizard_spellbook_choices'){const wall=options.find(o=>normalized(o.label)==='wall of force');assert(wall,'Wall is not currently offered');ordered=[wall,...options.filter(o=>o!==wall)];learnedLabels=ordered.slice(0,n).map(o=>o.label);}
    else if(key==='wizard_prepared_spell_choices'){assert(learnedLabels,'Spellbook must be chosen first');const available=options.filter(o=>learnedLabels.includes(o.label));const wall=available.find(o=>normalized(o.label)==='wall of force');assert(wall,'Learned Wall not currently preparable');ordered=[wall,...available.filter(o=>o!==wall)];}
    else throw Error(`Unknown public choice semantics: ${JSON.stringify(h.source)}`);
    assert(ordered.length>=n,'Insufficient current options');return {kind:'choice',holeId:h.holeId,optionIds:ordered.slice(0,n).map(o=>o.optionId)};
  }
  for(let step=0;state.holes.length;step++){
    assert(step<100,'Choice revision bound exceeded');
    const h=state.holes[0];const input=state.creationInputs.find(i=>i.holeId===h.holeId);assert(input,'Current fill schema absent');const fill=choose(h);const schema=input.fillSchema;assert(schema.properties.kind.enum.includes(fill.kind));assert(schema.properties.holeId.enum.includes(fill.holeId));
    if(fill.kind==='choice'){const a=schema.properties.optionIds;assert(fill.optionIds.length>=a.minItems&&fill.optionIds.length<=a.maxItems);assert(new Set(fill.optionIds).size===fill.optionIds.length);assert(fill.optionIds.every(id=>a.items.enum.includes(id)));}
    else {assert(schema.properties.method.enum.includes(fill.method));for(const [key,value] of Object.entries(fill.value)){const s=schema.properties.value.properties[key];assert(s&&value>=s.minimum&&value<=s.maximum);}}
    const revision=state.draft.revision;assert(Number.isSafeInteger(revision));decisions.push({revision,hole:h,fillSchema:schema,fill});await save(`${surface}-decisions.json`,decisions);
    accepted(await call('apply_character_creation_choices',{draftId,expectedRevision:revision,fills:[fill]}));
    const discovered=await call('get_character_creation_choices',{draftId});state=discovered.operation?.result??discovered;assert(state.draft.revision>revision,'Accepted fill did not advance draft revision');await save(`${surface}-revision-${state.draft.revision}-choices.json`,discovered);
  }
  await save(`${surface}-final-choices-no-finalization.json`,state);
  summary.surfaces[surface]={initialChoicesCaptured:true,wizardProgressionSubmitted:9,resultingChoicesCaptured:true,temporary:true,battleStarted:false,cleanup:'No battle started; draft/session are process-lifetime, released when server closes. No save/delete call.'};
 }catch(error){summary.failures.push(`${surface}: ${String(error)}`);process.exitCode=1;}
 finally{try{await client?.close();}catch(e){summary.failures.push(`${surface} clientclose: ${String(e)}`);process.exitCode=1;}try{await host?.server.close();}catch(e){summary.failures.push(`${surface} serverclose: ${String(e)}`);process.exitCode=1;}}
}
try{const after=await sourceManifest();await save('source-after.json',after);assert.deepEqual(after,before);const deps=await installedInputs();await save('installed-after.json',deps);assert.deepEqual(deps,installedBefore);summary.sourceStable=true;summary.dependenciesStable=true;}catch(e){summary.failures.push(String(e));process.exitCode=1;}
await save('receipt.json',summary);console.log(JSON.stringify(redact(summary)));
