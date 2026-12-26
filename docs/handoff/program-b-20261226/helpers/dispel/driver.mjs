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
const mode = options.mode ?? 'interactive';
assert.equal(mode, 'interactive', 'This bounded scenario requires caller-driven interactive play');
const rosterQueries = (options.roster ?? '').split(',');
assert.deepEqual(rosterQueries, ['Unicorn', 'Skeleton'], 'Use --roster=Unicorn,Skeleton; IDs still come from the current catalog');
const ammunitionPerKind = Number(options['ammunition-per-kind']);
assert(Number.isSafeInteger(ammunitionPerKind) && ammunitionPerKind > 0, 'Supply an explicit positive --ammunition-per-kind table inventory choice');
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

const authored = new Map();
for (const filename of await readdir(join(repo, 'packages/surface/content'))) {
  if (!filename.endsWith('.json')) continue;
  const record = JSON.parse(await readFile(join(repo, 'packages/surface/content', filename), 'utf8'));
  for (const item of Array.isArray(record) ? record : [record]) {
    if (authored.has(item.id)) assert.deepEqual(authored.get(item.id).record, item);
    authored.set(item.id, { record: item, path: `packages/surface/content/${filename}` });
  }
}
const summary = { head: expectedHead, sourceSha256: before.aggregateSha256, scenario: 'Unicorn protected against a catalog Skeleton attack; post-Pass action-ready frontier', claim: 'Caller-driven protocol transcript only; attack selection, spell projection or clean shutdown alone does not qualify attack or Stealth consequences', automaticConsequenceQualification: false, rosterQueries, ammunitionPerKind, surfaces: {}, failures: [] };
const opened = new Map();
let sequence = 0;
function payloadOf(raw) {
  if (raw.structuredContent !== undefined) return raw.structuredContent;
  const block = raw.content?.find((entry) => entry.type === 'text');
  assert(block, 'No structured JSON or text response');
  return JSON.parse(block.text);
}
function envelopeOf(result) { return result?.operation?.result?.envelope ?? result?.operation?.result?.battleEnvelope; }
function offersOf(table) { return table.last?.chatGptBattleOperations?.acts ?? envelopeOf(table.last)?.frontier?.acts ?? []; }
function holesOf(table) {
  const frontier = envelopeOf(table.last)?.frontier;
  return frontier?.kind === 'interruptDecision' ? [frontier.decisionHole] : frontier?.holes ?? (table.waitingToStart ? table.selected?.initialHoles : []) ?? [];
}
function stateOf(table) { return table.last?.projection?.battleState ?? table.last?.operation?.result?.session?.battleState; }
async function call(table, name, args = {}, stateful = true) {
  assert(table.tools.has(name), `${table.surface} does not advertise ${name}`);
  const routed = stateful && table.playSessionId ? { ...args, playSessionId: table.playSessionId } : args;
  const entry = { sequence: ++sequence, at: new Date().toISOString(), surface: table.surface, tool: name, arguments: routed };
  try {
    const raw = await table.client.callTool({ name, arguments: routed });
    rememberSecrets(raw);
    entry.response = raw;
    const payload = payloadOf(raw);
    table.last = payload;
    table.waitingToStart = false;
    await appendFile(join(privateDirectory, 'transcript.jsonl'), JSON.stringify(entry) + '\n', { mode: 0o600 });
    await appendFile(join(output, 'transcript.jsonl'), JSON.stringify(redact(entry)) + '\n');
    if (raw.isError || payload?.operation?.result?.tag === 'invalid' || payload?.operation?.result?.result?.tag === 'invalid') throw new Error(`${name} returned a refusal; see transcript entry ${sequence}`);
    const lifecycle = lifecycleTransition(table, name, { isError: raw.isError, structuredContent: payload });
    if (lifecycle) {
      Object.assign(table, lifecycle);
      summary.surfaces[table.surface].ended = lifecycle.ended;
      table.selected = undefined;
    }
    return payload;
  } catch (error) {
    entry.transportOrCallError = String(error);
    await save(`error-${sequence}.json`, entry, true);
    await save(`error-${sequence}.json`, entry);
    throw error;
  }
}
function schemaOperation(schema, kind) {
  if (!schema || typeof schema !== 'object') return undefined;
  const discriminator = schema.properties?.kind;
  if ((discriminator?.const === kind || discriminator?.enum?.includes(kind)) && (schema.required ?? []).every((key) => key === 'kind')) return { kind };
  for (const value of Object.values(schema)) {
    if (value && typeof value === 'object') {
      const found = schemaOperation(value, kind);
      if (found) return found;
    }
  }
}
async function inspect(table, tool, argumentName, id, field) {
  const result = await call(table, tool, { [argumentName]: id }, false);
  assert.equal(typeof result[field], 'string', `${tool} must return ${field}`);
  const served = JSON.parse(result[field]);
  const source = authored.get(id);
  assert(source, `${id} has no authored record in this checkout`);
  assert.deepEqual(served, source.record, `${tool} record differs from authored source ${source.path}`);
  await save(`${table.surface}-catalog-${id}.json`, { id, source: source.path, authoredSha256: before.files[source.path], servedRecordSha256: sha256(JSON.stringify(served)), served });
  return served;
}
function resolveSchema(root, node) {
  const visited = new Set();
  while (node?.$ref) {
    const reference = node.$ref;
    assert(reference.startsWith('#/$defs/') && !visited.has(reference), 'Unknown or cyclic setup schema reference');
    visited.add(reference);
    node = root.$defs?.[reference.slice('#/$defs/'.length)];
  }
  assert(node && typeof node === 'object', 'Missing advertised setup schema node');
  return node;
}
function catalogAmmunitionStocks(table, record) {
  const root = table.tools.get('start_battle')?.inputSchema;
  assert(root, 'No advertised start_battle schema');
  const participants = resolveSchema(root, root.properties?.initialCombatants);
  const participant = resolveSchema(root, participants.items ?? participants.prefixItems?.[0]);
  const branches = participant.anyOf ?? participant.oneOf ?? [participant];
  const statBlocks = branches.map((branch) => resolveSchema(root, branch)).filter((branch) => {
    const kind = resolveSchema(root, branch.properties?.kind);
    return kind.const === 'statBlock' || kind.enum?.includes('statBlock');
  });
  assert.equal(statBlocks.length, 1, 'Cannot identify the actual Stat Block setup branch');
  const stocks = resolveSchema(root, statBlocks[0].properties?.ammunitionStocks);
  assert.equal(stocks.type, 'array');
  const stock = resolveSchema(root, stocks.items ?? stocks.prefixItems?.[0]);
  assert(stock.required?.includes('ammunition') && stock.required?.includes('remaining'), 'Unknown ammunition stock entry contract');
  const ammunition = resolveSchema(root, stock.properties?.ammunition);
  const remaining = resolveSchema(root, stock.properties?.remaining);
  assert.equal(remaining.type, 'integer');
  assert((remaining.minimum ?? -Infinity) <= ammunitionPerKind && (remaining.maximum ?? Infinity) >= ammunitionPerKind, 'Requested inventory count is outside the advertised schema');
  const kinds = new Set();
  function visit(value) {
    if (Array.isArray(value)) value.forEach(visit);
    else if (value && typeof value === 'object') for (const [key, child] of Object.entries(value)) {
      if (key === 'ammunition') {
        assert.equal(typeof child, 'string', 'Unknown authored ammunition shape; stop for actual schema');
        assert(ammunition.enum?.includes(child) || ammunition.const === child, 'Authored ammunition is not advertised by the current setup schema');
        kinds.add(child);
      } else visit(child);
    }
  }
  assert(record.statBlock && typeof record.statBlock === 'object', 'Missing served Stat Block body');
  visit(record.statBlock);
  return [...kinds].sort().map((ammunition) => ({ ammunition, remaining: ammunitionPerKind }));
}
async function discover(table) {
  await call(table, 'discover_battle_acts');
  const offers = offersOf(table);
  const pairs = offers.map(({ label, summary }) => JSON.stringify([label, summary]));
  const duplicates = pairs.filter((pair, index) => pairs.indexOf(pair) !== index);
  const inventory = { currentActorId: stateOf(table)?.currentActorId, offers, duplicates, holes: holesOf(table), navigation: table.last.chatGptBattleOperations, unresolvedInputs: table.last.unresolvedInputs };
  await save(`${table.surface}-discovery-${sequence}.json`, inventory);
  summary.surfaces[table.surface].discoveries.push({ sequence, actorId: inventory.currentActorId, offerCount: offers.length, duplicates });
  assert.equal(duplicates.length, 0, 'Two offered acts have the same label and summary');
  return inventory;
}
async function finishTurn(table) {
  const inventory = await discover(table);
  assert.equal(holesOf(table).length, 0, 'A question is pending; do not guess its answer');
  if (table.surface === 'chatgpt') {
    const ready = inventory.offers.flatMap((offer) => offer.readyCalls ?? []).find((entry) => entry.tool === 'end_turn');
    assert(ready, 'No returned readyCall ends this turn');
    return call(table, ready.tool, structuredClone(ready.arguments));
  }
  assert(inventory.currentActorId, 'The current response has no actor');
  return call(table, 'end_turn', { actorId: inventory.currentActorId });
}
async function boot(surface) {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const host = createDndMcpProtocolServer(createMcpApplicationServices(), undefined, { toolSurface: surface, requestIdentity: { tag: 'localProcess' } });
  const client = new Client({ name: 'exact-head-records-qualification', version: '0.1.0' });
  const table = { surface, host, client, tools: new Map(), last: undefined, selected: undefined, playSessionId: undefined, started: false, ended: false };
  opened.set(surface, table);
  summary.surfaces[surface] = { discoveries: [], ended: false, temporary: true };
  await host.server.connect(serverTransport);
  await client.connect(clientTransport);
  let cursor;
  do {
    const page = await client.listTools(cursor ? { cursor } : {});
    await save(`${surface}-tools-${cursor ?? 'first'}.json`, page);
    for (const tool of page.tools) table.tools.set(tool.name, tool);
    cursor = page.nextCursor;
  } while (cursor);
  await call(table, 'describe_mcp_workflow', {}, false);
  const roster = [];
  for (const [index, query] of rosterQueries.entries()) {
    const listed = await call(table, 'list_stat_blocks', { query }, false);
    const matches = listed.statBlocks.filter((row) => row.name.toLowerCase() === query.toLowerCase());
    assert.equal(matches.length, 1, `Expected one actual catalog match for ${query}`);
    const row = matches[0];
    assert.equal(row.size.kind, 'fixed', 'Alternative size needs an actual table choice');
    assert.equal(row.usesDependOnLair, false, 'Lair-dependent entry needs an actual table choice');
    const served = await inspect(table, 'inspect_stat_block', 'statBlockId', row.statBlockId, 'statBlockRecordJson');
    assert.equal(served.kind, 'statBlock');
    assert.equal(served.name, query);
    if (query === 'Skeleton') assert.equal(served.statBlock?.creatureType, 'undead', 'The served attacker must actually be undead');
    roster.push({ kind: 'statBlock', statBlockId: row.statBlockId, combatantId: `records-${index}`, initiative: 20 - index, ammunitionStocks: catalogAmmunitionStocks(table, served), admissionSource: { kind: 'encounterParticipant' } });
  }
  summary.surfaces[surface].setupRoster = structuredClone(roster);
  await save(`${surface}-setup-roster.json`, { roster, inventoryCountChosenByCaller: ammunitionPerKind });
  const catalog = await call(table, 'list_catalog_units', {}, false);
  const units = Object.values(catalog.unitsByKind).flat();
  for (const name of ['Bless', 'Project Image', 'Summon Dragon', 'Create Undead', 'Animate Objects', 'Create Food and Water', 'Wall of Force']) {
    const rows = units.filter((unit) => unit.name.toLowerCase() === name.toLowerCase());
    assert.equal(rows.length, 1, `Expected one catalog Unit named ${name}`);
    await inspect(table, 'inspect_catalog_unit', 'unitId', rows[0].id, 'unitRecordJson');
  }
  const created = await call(table, 'create_play_session', {}, false);
  assert.equal(typeof created.playSessionId, 'string');
  table.playSessionId = created.playSessionId;
  summary.surfaces[surface].tenure = created.tenure;
  await call(table, 'read_play_session');
  await call(table, 'start_battle', { battleId: `records-discovery-${surface}`, initiativeMode: 'initialSetup', initialCombatants: roster, companionAdmissions: [] });
  assert.equal(stateOf(table)?.tag, 'initialInitiativeSetup', 'Follow the actual setup state before discovering acts');
  const finalizeTool = surface === 'chatgpt' ? 'finalize_initial_initiative_setup' : 'battle_lifecycle';
  assert(table.last.nextOperations?.includes(finalizeTool) || table.last.chatGptBattleOperations?.tools?.includes(finalizeTool), 'Setup response does not offer finalization route');
  const operation = schemaOperation(table.tools.get(finalizeTool).inputSchema, 'finalizeInitialInitiativeSetup');
  assert(operation, 'Advertised schema has no zero-fact finalize operation');
  await call(table, finalizeTool, { operation });
  await discover(table);
  return table;
}
async function cleanup(table) {
  try {
    if (table.started && !table.ended) {
      await call(table, 'read_battle_state');
      const cancellation = table.last?.operation?.result?.actionCancellation ?? table.last?.chatGptBattleOperations?.cancellation;
      if (cancellation?.kind === 'available') await call(table, cancellation.tool, structuredClone(cancellation.arguments));
      await call(table, 'end_battle');
    }
    if (table.started && table.ended) {
      await call(table, 'read_play_session');
      assert.equal(stateOf(table)?.tag, 'none', 'end_battle did not clear the battle');
    }
  } finally {
    await table.client.close();
    await table.host.server.close();
  }
}
let interactiveLines;
async function interactive() {
  const lines = interactiveLines = createInterface({ input: process.stdin, crlfDelay: Infinity });
  process.stdout.write(JSON.stringify({ event: 'ready', output, surfaces, temporary: true, instruction: 'Sessions last only for this process. Send one JSON command per line. No automatic target, roll or geometry answers.' }) + '\n');
  for await (const line of lines) {
    if (!line.trim()) continue;
    const command = JSON.parse(line);
    if (command.op === 'quit') break;
    const table = opened.get(command.surface);
    assert(table, 'Select one of the running surfaces');
    try {
      if (command.op === 'discover') await discover(table);
      else if (command.op === 'endTurn') await finishTurn(table);
      else if (command.op === 'take') {
        const offer = offersOf(table)[command.offerIndex];
        assert(offer, 'No current offer at that index; discover again');
        table.selected = structuredClone(offer);
        table.waitingToStart = false;
        if (surfaceOfOffer(offer) === 'readyCall') {
          assert(offer.readyCalls.length === 1 || Number.isInteger(command.callIndex), 'Select one actual readyCall with callIndex');
          const ready = offer.readyCalls[command.callIndex ?? 0];
          assert(ready, 'No readyCall at the selected index');
          await call(table, ready.tool, structuredClone(ready.arguments));
        } else if (offer.subject && (offer.initialHoles ?? []).length === 0) await call(table, 'resolve_battle_act', { subject: structuredClone(offer.subject) });
        else {
          assert(offer.subject && offer.initialHoles?.length, 'Offer requires actual table facts; use its returned arguments and the advertised tool');
          table.waitingToStart = true;
        }
      } else if (command.op === 'reaction') {
        const navigation = table.last?.chatGptBattleOperations;
        assert(table.surface === 'chatgpt' && navigation?.kind === 'reactionDecision', 'Use an actual current ChatGPT Reaction readyCall');
        assert(Number.isInteger(command.callIndex), 'Select an actual Reaction readyCall index');
        const ready = navigation.readyCalls?.[command.callIndex];
        assert(ready, 'No current Reaction readyCall at this index');
        await call(table, ready.tool, structuredClone(ready.arguments));
      } else if (command.op === 'answer') {
        assert(envelopeOf(table.last)?.frontier?.kind !== 'interruptDecision', 'Select the current Reaction readyCall, or use the exact regular protocol fill with its retained initiating subject; ordinary answer does not route Reactions');
        const hole = holesOf(table).find((hole) => hole.holeId === command.fill?.holeId);
        assert(hole, 'Fill holeId must match a current returned question; the protocol validates the fill kind');
        if (table.surface === 'chatgpt') await call(table, 'provide_battle_input', { fill: command.fill });
        else {
          const subject = envelopeOf(table.last)?.frontier?.replaySubject ?? table.selected?.subject;
          assert(subject, 'No returned subject to answer');
          await call(table, 'fill_battle_hole', { subject: structuredClone(subject), fill: command.fill });
        }
      } else if (command.op === 'call') {
        assert(!/save_play_session|delete_saved_play_session|^create_play_session$/.test(command.tool), 'Keep the retained temporary session; this driver never saves, deletes or silently replaces it');
        await call(table, command.tool, command.arguments ?? {}, !['describe_mcp_workflow', 'list_stat_blocks', 'inspect_stat_block', 'list_catalog_units', 'inspect_catalog_unit'].includes(command.tool));
      }
      else throw new Error(`Unknown driver operation ${command.op}`);
      process.stdout.write(JSON.stringify(redact({ event: 'response', surface: table.surface, payload: table.last, offers: offersOf(table), holes: holesOf(table) })) + '\n');
    } catch (error) {
      summary.failures.push(`${table.surface} command ${command.op}: ${String(error)}`);
      process.exitCode = 1;
      process.stdout.write(JSON.stringify(redact({ event: 'refusal', surface: table.surface, error: String(error), response: table.last })) + '\n');
      await call(table, 'read_battle_state');
    }
  }
}
function surfaceOfOffer(offer) { return offer.readyCalls?.length ? 'readyCall' : 'subject'; }
try {
  for (const surface of surfaces) await boot(surface);
  if (mode === 'interactive') await interactive();
  else for (const table of opened.values()) { await finishTurn(table); await discover(table); }
} catch (error) {
  summary.failures.push(String(error));
  process.exitCode = 1;
} finally {
  for (const table of opened.values()) {
    try { await cleanup(table); } catch (error) { summary.failures.push(`${table.surface} cleanup: ${String(error)}`); process.exitCode = 1; }
  }
  try {
    const after = await sourceManifest();
    await save('source-after.json', after);
    assert.equal(after.aggregateSha256, before.aggregateSha256, 'Checkout input bytes changed during play');
    summary.sourceStable = true;
    const installedAfter = await installedInputs();
    await save('installed-after.json', installedAfter);
    assert.deepEqual(installedAfter, installedBefore, 'Installed inputs changed during protocol play');
    summary.installedInputsStable = true;
  } catch (error) { summary.failures.push(String(error)); process.exitCode = 1; }
  try {
    await save('receipt.json', summary);
    process.stdout.write(JSON.stringify(redact({ event: 'finished', output, ...summary })) + '\n');
  } finally {
    interactiveLines?.close();
    if (interactiveLines) process.stdin.destroy();
  }
}
