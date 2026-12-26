// Run only under the owning scheduled resource wrapper. No test helper injects state.
import { appendFileSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const repo = resolve(process.env.SOURCE_ROOT ?? '/workspace/typescript/igor-1218-semantic-menus');
const out = resolve(process.env.OUTPUT_DIR ?? import.meta.dirname);
const surface = process.argv[2];
if (!['regular', 'chatgpt'].includes(surface ?? '')) throw Error('Specify regular or chatgpt');
const sha = (p: string) => createHash('sha256').update(readFileSync(p)).digest('hex');
const log = (record: any) => appendFileSync(`${out}/${surface}.jsonl`, JSON.stringify({ at: new Date().toISOString(), ...record }) + '\n');
const git = (...args: string[]) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim();
const binding = JSON.parse(readFileSync(process.env.SOURCE_BINDING ?? `${import.meta.dirname}/source-binding.json`, 'utf8'));
if (binding.driverSha256 !== sha(import.meta.filename)) throw Error('Driver binding mismatch');
const hashes = () => Object.fromEntries(Object.entries(binding.paths).map(([p, expected]) => {
  const actual = existsSync(`${repo}/${p}`) ? sha(`${repo}/${p}`) : null;
  if (actual !== expected) throw Error(`Source binding mismatch: ${p}`);
  return [p, actual];
}));
const initialHashes = hashes();
if (git('rev-parse', 'HEAD') !== binding.head) throw Error('HEAD binding mismatch');
log({ stage: 'source', repo, head: binding.head, hashes: initialHashes, status: git('status', '--porcelain'), node: process.version, driverSha256: sha(import.meta.filename), command: process.argv });
const requireHere = createRequire(`${repo}/packages/mcp/package.json`);
const load = (specifier: string) => import(pathToFileURL(requireHere.resolve(specifier)).href);
const { Schema } = await load('effect');
const { BattleFillSchema } = await import(pathToFileURL(`${repo}/packages/battle-runtime/src/index.ts`).href);
const { Client } = await load('@modelcontextprotocol/sdk/client/index.js');
const { InMemoryTransport } = await load('@modelcontextprotocol/sdk/inMemory.js');
const { createMcpApplicationServices } = await import(pathToFileURL(`${repo}/packages/mcp/src/composition-root.ts`).href);
const { createDndMcpProtocolServer } = await import(pathToFileURL(`${repo}/packages/mcp/src/protocol-server.ts`).href);
const host = createDndMcpProtocolServer(createMcpApplicationServices(), undefined, { toolSurface: surface, requestIdentity: { tag: 'localProcess' } });
const client = new Client({ name: '1218-public-semantic-menus', version: '1' });
const [ct, st] = InMemoryTransport.createLinkedPair();
let menuFailure = false;
let chosenWeaponChange: any;
let chosenActorId: string | undefined;
let session: string | undefined, last: any, raw: any, selected: any, battleStarted = false;
const toolDefinitions = new Map<string, any>();
const all = (x: any, predicate: (x: any) => boolean, found: any[] = []): any[] => {
  if (x && typeof x === 'object') { if (predicate(x)) found.push(x); for (const value of Object.values(x)) all(value, predicate, found); }
  return found;
};
const check = (name: string, ok: any, detail?: any) => { log({ stage: 'assertion', name, ok: !!ok, detail }); if (!ok) throw Error(name); };
async function call(name: string, args: any = {}, allowError = false) {
  const definition = toolDefinitions.get(name);
  const schema = definition?.inputSchema;
  if (schema?.type !== 'object' || !schema.properties || typeof schema.properties !== 'object')
    throw Error(`No discovered object input schema for ${name}; no arguments guessed`);
  const admitsSession = Object.hasOwn(schema.properties, 'playSessionId');
  if (!admitsSession && Object.hasOwn(args, 'playSessionId'))
    throw Error(`Discovered ${name} schema does not admit playSessionId`);
  const actual = { ...(session && admitsSession ? { playSessionId: session } : {}), ...args };
  try { raw = await client.callTool({ name, arguments: actual }); }
  catch (error) { log({ name, arguments: actual, transportError: String(error) }); throw error; }
  try { last = JSON.parse(raw.content[0].text); } catch { last = raw.structuredContent ?? raw; }
  log({ name, arguments: actual, raw, payload: last });
  auditMenu((last.operation?.result?.envelope ?? last.operation?.result?.battleEnvelope)?.frontier?.acts, 'canonical-returned-frontier');
  auditMenu(last.chatGptBattleOperations?.acts ?? raw.structuredContent?.chatGptBattleOperations?.acts, 'presented-returned-frontier');
  if (name === 'create_play_session') session = last.playSessionId;
  if (raw.isError && !allowError) throw Error(`${name}: ${JSON.stringify(last)}`);
  return last;
}
const env = () => last.operation?.result?.envelope ?? last.operation?.result?.battleEnvelope;
const frontier = () => selected ? { holes: selected.initialHoles, replaySubject: selected.subject } : env()?.frontier;
const checkpoint = () => env()?.checkpoint;
async function createCaster() {
  await call('create_play_session');
  const draftId = `draft:semantic-menus-${surface}`;
  let p = await call('create_character_draft', { draftId });
  const selectedSavant = new Set<string>();
  for (let pass = 0; pass < 80; pass++) {
    const r = p.operation.result, holes = r.holes ?? r.result?.holes ?? [];
    if (!holes.length) {
      await call('finalize_character', { draftId });
      const chars = await call('list_characters');
      const characterId = all(chars, x => typeof x.characterId === 'string').map(x => x.characterId).find(x => x.includes(`semantic-menus-${surface}`));
      check('public-finalized-character-id', characterId);
      return characterId;
    }
    const h = holes[0]; let fill;
    if (h.kind === 'progression') fill = { kind: h.kind, holeId: h.holeId, classPath: Array(5).fill('class_wizard') };
    else if (h.kind === 'abilityScores') fill = { kind: h.kind, holeId: h.holeId, method: 'standardArray', value: { str: 8, dex: 13, con: 14, int: 15, wis: 12, cha: 10 } };
    else if (h.kind === 'choice') {
      let options = h.options ?? [];
      if (h.holeId.includes('class_wizard:c:wizard_spellbook_choices')) options = options.filter((x: any) => !selectedSavant.has(x.optionId));
      const preferred = ['dancing_lights', 'magic_missile', 'shield', 'levitate', 'weapon_dagger'];
      const rank = (x: any) => preferred.includes(x.optionId) ? 100 - preferred.indexOf(x.optionId) : 0;
      options = [...options].sort((a: any, b: any) => rank(b) - rank(a));
      const optionIds = options.slice(0, h.cardinality?.count ?? h.cardinality?.min ?? 1).map((x: any) => x.optionId);
      fill = { kind: h.kind, holeId: h.holeId, optionIds };
      if (h.holeId.includes('wizard_evocation_savant:c:wizard_spellbook_choices')) optionIds.forEach((id: string) => selectedSavant.add(id));
    } else throw Error(`Unrecognized actual creation question: ${JSON.stringify(h)}`);
    const applied = await call('apply_character_creation_choices', { draftId, expectedRevision: r.storedDraft?.revision ?? r.draft?.revision, fills: [fill] });
    check('creation-fill-accepted', applied.operation.result.result?.tag === 'accepted');
    p = await call('get_character_creation_choices', { draftId });
  }
  throw Error('Public creation did not settle within 80 offered questions');
}
function auditMenu(acts: any, scope: string) {
  if (!Array.isArray(acts)) return;
  const groups = new Map<string, any[]>();
  for (const act of acts) {
    check('menu-has-label-and-summary', typeof act.label === 'string' && typeof act.summary === 'string', act);
    const key = JSON.stringify([act.label, act.summary]);
    groups.set(key, [...(groups.get(key) ?? []), act]);
  }
  const duplicates = [...groups.values()].filter(group => group.length > 1);
  log({ stage: 'frontier-menu-audit', scene, scope, acts, duplicateGroups: duplicates });
  if (duplicates.length) menuFailure = true;
}
async function discover() {
  selected = undefined;
  await call('discover_battle_acts');
  const regular = env()?.frontier?.acts ?? [];
  const presented = surface === 'chatgpt' ? (last.chatGptBattleOperations?.acts ?? raw.structuredContent?.chatGptBattleOperations?.acts ?? []) : regular;
  check('actual-presented-menu', presented.length > 0);
  const groups = new Map<string, any[]>();
  for (const a of presented) { const k = JSON.stringify([a.label, a.summary]); groups.set(k, [...(groups.get(k) ?? []), a]); }
  log({ stage: 'menu', regular, acts: presented, duplicateGroups: [...groups.values()].filter(g => g.length > 1), scope: 'This scene only; unrelated duplicate groups are not silently waived.' });
  if ([...groups.values()].some(g => g.length > 1)) { menuFailure = true; log({stage:'sticky-menu-failure'}); }
  return { regular, presented };
}
async function fill(h: any, answer: any, allowError = false) {
  const subject = frontier()?.replaySubject ?? selected?.subject;
  selected = undefined;
  const f = Schema.decodeUnknownSync(BattleFillSchema)({ kind: h.kind, holeId: h.holeId, ...answer });
  return call(surface === 'regular' ? 'fill_battle_hole' : 'provide_battle_input', surface === 'regular' ? { subject, fill: f } : { fill: f }, allowError);
}
async function endTurn() {
  const { regular, presented } = await discover();
  const a = presented.find((a: any) => a.label === 'End Turn'); check('offered-end-turn', a);
  if (surface === 'chatgpt') { const ready = a.readyCalls?.[0]; check('offered-end-turn-call', ready); await call(ready.tool, ready.arguments); }
  else { const actual = regular.find((x: any) => x.label === 'End Turn'); await call('end_turn', { actorId: actual.subject.actorId }); }
}

// This table declares facts only in response to an actual issued question.
// Unknown question shapes are written out for an adaptive follow-up; no fallback fill.
const outcomes: any[] = [];
let scene = '';
async function answerCurrent(h: any) {
  if (h.kind === 'weaponDropPosition') return { value: { positionId: `${scene}:dropped-quarterstaff` } };
  if (h.kind === 'targetChoice' && h.attack) {
    const a = h.attack;
    check('asked-attack-selection', a.actorId && a.selection && a.targetConstraint);
    // Our table places the Ogre 5 feet away, without cover. These are reports
    // to an issued attackTargetDistance question, not inferred coordinates.
    check('offered-attack-target', h.choices?.includes('target'), h);
    const requested = a.factRequests ?? [];
    const distance: any = { kind: 'attackTargetDistance', actorId: a.actorId, targetId: 'target', ...a.selection, distanceFeet: 5 };
    // Actual RuledCover schema names only nonzero grades. Omission reports no cover.
    if (requested.some((r:any) => r.kind === 'attackTargetDistance' && r.field === 'targetSightFacts')) distance.targetSightFacts = { hasSightLine: true, illumination: 'brightLight' };
    // The attacker likewise has no cover; omit attackerCover.
    // This visible, brightly-lit scene does not assert a cannot-see fact.
    return { value: 'target', spatialFacts: [distance, ...(a.targetConstraint.kind === 'rangedRange' ? [{ kind: 'rangedAttackEnemyProximity', attackerId: a.actorId, procedureRef: a.selection.procedureRef, enemies: [] }] : [])] };
  }
  if (h.kind === 'attackRoll') return { value: { total: 5, d20TestRoll: ['advantage','disadvantage'].includes(h.rollMode) ? { tag: 'multiple', first: 2, second: 2, rollMode: h.rollMode } : { tag: 'single', naturalD20: 2 } } };
  if (h.kind === 'movableLightPlacement' && h.mode === 'reposition' && h.requiresTableSpatialFact === true) {
    check('asked-active-light-identities', Array.isArray(h.activeLightIds) && h.activeLightIds.length > 0, h);
    check('asked-movement-limits', h.rangeFeet >= 20 && h.maxMoveFeet >= 10 && h.spacingFeet >= 10, h);
    const lights = h.activeLightIds.map((lightId:string, index:number) => ({ lightId, positionId: `${scene}:moved-${index}`, distanceFromCasterFeet: 20, moveDistanceFeet: 10, nearestSiblingDistanceFeet: 10 }));
    return { value: h.form === 'combinedMediumForm' ? { mode: h.mode, form: h.form, light: lights[0] } : { mode: h.mode, form: h.form, lights } };
  }
  if (h.kind === 'movableLightPlacement' && h.mode === 'cast' && h.requiresTableSpatialFact === true) {
    check('placement-asked-range-and-form', Number.isFinite(h.rangeFeet) && h.rangeFeet >= 10 && ['separateLights','combinedMediumForm'].includes(h.form), h);
    const light = { positionId: `${scene}:light-a`, distanceFromCasterFeet: 10 };
    return { value: h.form === 'combinedMediumForm' ? { mode: h.mode, form: h.form, light } : { mode: h.mode, form: h.form, lights: [{ ...light, nearestSiblingDistanceFeet: 10 }, { positionId: `${scene}:light-b`, distanceFromCasterFeet: 10, nearestSiblingDistanceFeet: 10 }] } };
  }
  writeFileSync(`${out}/${surface}-${scene}-pending.json`, JSON.stringify({ scene, frontier: frontier(), payload: last, raw }, null, 2));
  throw Error(`ADAPTIVE_BOUNDARY: unsupported actual ${h.kind}; current frontier saved, no fact guessed`);
}
async function chooseSceneAct(kind: string) {
  const { regular, presented } = await discover();
  const predicate = (a: any) => {
    if (kind === 'separateLights' || kind === 'combinedMediumForm')
      return a.initialHoles?.some((h: any) => h.kind === 'movableLightPlacement' && h.mode === 'cast' && h.form === kind);
    const w = a.subject?.weaponChange;
    return a.presentation?.kind === 'attack' && a.presentation.name === (kind === 'equip' ? 'Quarterstaff' : 'Unarmed Strike') && w?.kind === kind && (kind === 'equip' ? w.slot === 'offWeapon' && /Equip Dagger/.test(a.summary) : /(?:Stow|Drop) Quarterstaff/.test(a.summary));
  };
  let offer: any;
  if (surface === 'regular') {
    const candidates = regular.filter(predicate);
    check('one-current-semantic-regular-offer', candidates.length === 1, candidates);
    offer = candidates[0]; selected = offer;
    chosenWeaponChange = offer.subject?.weaponChange; chosenActorId = offer.subject?.actorId;
  } else {
    // ChatGPT intentionally does not expose subjects. Select meaningful text,
    // then verify the issued subject/form after executing its offered ready call.
    const words = kind === 'separateLights' ? /separate lights/i : kind === 'combinedMediumForm' ? /combined Medium form/i : kind === 'equip' ? /Equip Dagger.*off.hand/i : kind === 'stow' ? /Stow Quarterstaff/i : /Drop Quarterstaff/i;
    const candidates = presented.filter((a: any) => words.test(a.summary) && (kind.endsWith('Lights') || kind === 'combinedMediumForm' || /Quarterstaff/.test(a.summary) && a.label === 'Attack' && (kind === 'equip' || /with Unarmed Strike/.test(a.summary))));
    check('one-current-semantic-chatgpt-offer', candidates.length === 1, candidates);
    offer = candidates[0]; const ready = offer.readyCalls?.[0];
    check('issued-semantic-ready-call', ready?.tool && ready.arguments);
    await call(ready.tool, ready.arguments);
    if (['equip','stow','drop'].includes(kind)) check('issued-weapon-change-matches-selection', frontier()?.replaySubject?.weaponChange?.kind === kind, frontier());
    if (['equip','stow','drop'].includes(kind)) { chosenWeaponChange = frontier()?.replaySubject?.weaponChange; chosenActorId = frontier()?.replaySubject?.actorId; }
    else check('issued-light-form-matches-selection', frontier()?.holes?.some((h:any) => h.kind === 'movableLightPlacement' && h.form === kind), frontier());
  }
  log({ stage: 'selected-current-offer', scene, offer });
}
async function settle() {
  for (let step = 0; step < 20; step++) {
    if (!selected && last.operation?.result?.result?.tag === 'resolved') return;
    const h = frontier()?.holes?.[0];
    check('issued-next-question', h, frontier());
    log({ stage: 'current-question', scene, hole: h });
    await fill(h, await answerCurrent(h));
  }
  throw Error('Action did not settle within 20 issued questions');
}
async function selectOffered(predicate: (a:any) => boolean, name: string) {
  const { regular, presented } = await discover();
  const matches = regular.filter(predicate);
  check(`${name}-one-offered-subject`, matches.length === 1, matches);
  const act = matches[0];
  if (surface === 'regular') {
    if (act.initialHoles?.length) selected = act;
    else await call('resolve_battle_act', { subject: act.subject });
  } else {
    const visible = presented.filter((a:any) => a.label === act.label && a.summary === act.summary);
    check(`${name}-one-visible-text-choice`, visible.length === 1, visible);
    const ready = visible[0].readyCalls?.[0];
    check(`${name}-actual-ready-call`, ready?.tool && ready.arguments, visible[0]);
    await call(ready.tool, ready.arguments);
  }
  return act;
}
async function weaponConsequence(kind:string) {
  const change = chosenWeaponChange;
  check('selected-change-retained', change?.kind === kind && chosenActorId, change);
  await endTurn();
  await endTurn();
  check('caster-next-turn', checkpoint()?.currentActorId === chosenActorId, checkpoint());
  const { regular } = await discover();
  const changes = regular.filter((a:any) => a.subject?.actorId === chosenActorId && a.subject?.weaponChange?.objectId === change.objectId);
  if (kind === 'equip') {
    check('equipped-object-now-stowable', changes.some((a:any) => a.subject.weaponChange.kind === 'stow'), changes);
    check('equipped-object-now-droppable', changes.some((a:any) => a.subject.weaponChange.kind === 'drop'), changes);
    check('equipped-object-no-same-slot-equip', !changes.some((a:any) => a.subject.weaponChange.kind === 'equip' && a.subject.weaponChange.slot === change.slot), changes);
  } else {
    check('unequipped-object-not-stowable-or-droppable', !changes.some((a:any) => ['stow','drop'].includes(a.subject.weaponChange.kind)), changes);
    check('unequipped-owned-object-can-be-equipped-again', changes.some((a:any) => a.subject.weaponChange.kind === 'equip'), changes);
    const pickups = regular.filter((a:any) => a.subject?.actorId === chosenActorId && a.subject?.objectId === change.objectId && ['pickUpHeldWeapon','pickUpWeaponToCarry'].includes(a.subject?.command));
    check('ground-vs-stowed-public-pickup-distinction', kind === 'drop' ? pickups.length > 0 : pickups.length === 0, pickups);
  }
  log({stage:'weapon-custody-observable-consequence', scene, selectedChange:change, nextTurnOffers:changes, scope:'Public admission behavior, not direct objectCustody storage projection.'});
}
const lightRows = () => (checkpoint()?.lightEmitters ?? []).filter((e:any) => e.sourceCombatantId === 'caster');
async function lightConsequence(form:string) {
  const created = lightRows();
  const expected = form === 'separateLights' ? 2 : 1;
  check('derived-light-count-and-form', created.length === expected && created.every((e:any) => e.attachment?.form === form && e.emission?.kind === 'dim' && e.emission?.radiusFeet === 10), created);
  const caster = checkpoint()?.combatants?.find((c:any) => c.combatantId === 'caster');
  check('caster-concentrates-with-owned-occurrence', caster?.concentrating === true && caster.activeEffectOccurrences?.some((e:any) => e.activeEffectKind === 'movableLightManifestation'), caster);
  const identity = (rows:any[]) => rows.map((e:any) => ({ effectRef:e.effectRef, activeEffectKind:e.activeEffectKind }));
  const occurrences = identity(caster.activeEffectOccurrences);
  await call('read_battle_state');
  check('public-reread-retains-light-identities', JSON.stringify(lightRows()) === JSON.stringify(created), lightRows());
  await selectOffered((a:any) => a.subject?.tag === 'bonusActionSpell' && a.presentation?.invocation?.procedure === 'movableLightManifestation', 'move-light');
  await settle();
  check('light-move-resolved', last.operation?.result?.result?.tag === 'resolved', last);
  await call('read_battle_state');
  const moved = lightRows();
  check('light-movement-preserves-ids-and-procedure', moved.length === expected && moved.every((e:any,index:number) => e.attachment?.lightId === created[index].attachment?.lightId && e.sourceProcedureRef === created[index].sourceProcedureRef && e.attachment?.positionId === `${scene}:moved-${index}`), {created,moved});
  check('movement-preserves-effect-occurrence', JSON.stringify(identity(checkpoint()?.combatants?.find((c:any) => c.combatantId === 'caster')?.activeEffectOccurrences ?? [])) === JSON.stringify(occurrences));
  await selectOffered((a:any) => a.subject?.command === 'endConcentration', 'end-concentration');
  await call('read_battle_state');
  check('ended-concentration-removes-lights', lightRows().length === 0 && checkpoint()?.combatants?.find((c:any) => c.combatantId === 'caster')?.concentrating === false, checkpoint());
}
let success = false;
try {
  await host.server.connect(st); await client.connect(ct);
  const discoveredTools = await client.listTools(); log({ stage: 'tools', tools: discoveredTools });
  for (const tool of discoveredTools.tools) toolDefinitions.set(tool.name, tool);
  for (const kind of ['equip','stow','drop','separateLights','combinedMediumForm']) {
    scene = kind;
    const characterId = await createCaster();
    const blocks = await call('list_stat_blocks', { query: 'Ogre' });
    const block = all(blocks, (x:any) => x.statBlockId === 'stat_block_ogre')[0]; check('offered-ogre', block);
    await call('inspect_stat_block', { statBlockId: block.statBlockId });
    await call('start_battle', { battleId: `battle:semantic-${surface}-${scene}`, initiativeMode: 'direct', companionAdmissions: [], initialCombatants: [
      { kind: 'characterSession', characterId, combatantId: 'caster', initiative: 20, ammunitionStocks: [] },
      { kind: 'statBlock', statBlockId: block.statBlockId, combatantId: 'target', initiative: 10, ammunitionStocks: [], admissionSource: { kind: 'encounterParticipant' } },
    ] }); battleStarted = true;
    await chooseSceneAct(kind); await settle();
    check('offered-action-resolved', last.operation?.result?.result?.tag === 'resolved', last);
    await call('read_battle_state');
    log({ stage:'public-consequence', scene, checkpoint: checkpoint(), payload:last });
    if (kind === 'separateLights' || kind === 'combinedMediumForm') await lightConsequence(kind);
    else await weaponConsequence(kind);
    await endTurn(); await call('end_battle'); battleStarted = false;
    const final = await call('read_play_session');
    check('battle-cleanly-closed', final.projection?.battleState?.tag === 'none', final);
    log({ stage:'scene-complete', scene, final }); outcomes.push({ scene, resolved:true, ended:true, consequence: ['equip','stow','drop'].includes(kind) ? 'ASSERTED_PUBLIC_NEXT_TURN_CUSTODY_ADMISSION' : 'ASSERTED_PUBLIC_LIGHT_CREATE_REREAD_MOVE_END' });
  }
  check('all-discovered-menus-unique', !menuFailure);
  success = true;
} catch (error) { log({ stage:'failure', scene, error:String(error), stack:(error as Error).stack }); process.exitCode = 1; }
finally {
  if (battleStarted) { try { const cancellation = last.operation?.result?.actionCancellation ?? last.chatGptBattleOperations?.cancellation ?? raw.structuredContent?.chatGptBattleOperations?.cancellation; if (cancellation?.kind === 'available') { await call(cancellation.tool, cancellation.arguments); check('failure-cleanup-cancel-accepted', !raw.isError, last); } await call('end_battle'); const closed = await call('read_play_session'); check('failure-cleanup-battle-closed', closed.projection?.battleState?.tag === 'none', closed); } catch(error) { log({stage:'cleanup-failure', error:String(error)}); process.exitCode = 1; } }
  await client.close(); await host.server.close();
  const finalHashes = hashes(); check('source-bytes-unchanged', JSON.stringify(initialHashes) === JSON.stringify(finalHashes));
  writeFileSync(`${out}/${surface}-receipt.json`, JSON.stringify({ success, capabilityReady:false, reason:'Authorship is not execution; unknown questions and wrong-answer obligations require actual qualification.', menuFailure, outcomes, head:binding.head, initialHashes, finalHashes, driverSha256:sha(import.meta.filename), jsonlSha256:sha(`${out}/${surface}.jsonl`), node:process.version, limits:['Custody is verified by next-turn offered weapon changes, not internal storage. Reread is persistence within one public connection, not process restart.','Unknown current questions fail closed; no actual execution claimed by driver authorship.'] }, null, 2));
}
