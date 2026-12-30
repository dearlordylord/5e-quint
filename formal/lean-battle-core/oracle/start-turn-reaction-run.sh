#!/usr/bin/env bash
set -euo pipefail
repo="$(git rev-parse --show-toplevel)"
cd "$repo"
output="${START_TURN_EVIDENCE:?Set START_TURN_EVIDENCE to a fresh directory}"
mkdir -p "$output"
output="$(realpath "$output")"
. scripts/resource-lock-owner.sh
if [[ "${START_TURN_GUARDED:-}" != 1 ]]; then
  export START_TURN_GUARDED=1 START_TURN_EVIDENCE="$output"
  with_resource_lock_owner scripts/with-resource-lock.sh broad bash "$0"
  exit "$?"
fi
sha256sum formal/lean-battle-core/oracle/start-turn-reaction{.test.ts,.config.mjs,.tsconfig.json,-run.sh} > "$output/probe.sha256"
node --version > "$output/node.version"
pnpm --version > "$output/pnpm.version"
git status --porcelain=v1 > "$output/status.before"
pnpm exec tsc --project formal/lean-battle-core/oracle/start-turn-reaction.tsconfig.json --noEmit --singleThreaded > "$output/typecheck.log" 2>&1
checkouts="${START_TURN_CHECKOUTS:-$output/checkouts}"
mkdir -p "$checkouts"
for revision in ${START_TURN_REVISIONS:-b0954f013bc025935839b86aa8d89d2111b6a156 36b60fdfe431ff7003ccf8cec1d912829f9f0e52 89c8833be7fc414f01d96e567ba70a9f3e22aad5}; do
  full="$(git rev-parse "$revision^{commit}")"
  run="$output/$full"
  mkdir "$run"
  checkout="$repo"
  if [[ "$full" != "$(git rev-parse HEAD)" ]]; then
    checkout="$checkouts/$full"
    [[ -d "$checkout" ]] || git worktree add --detach "$checkout" "$full" > "$run/checkout.log" 2>&1
    [[ "$(git -C "$checkout" rev-parse HEAD)" == "$full" ]]
    git -C "$checkout" diff --exit-code -- packages plans .references
    node --input-type=module - "$repo" "$checkout" "$run" <<'JS'
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const [source, checkout, output] = process.argv.slice(2);
for (const file of ['pnpm-lock.yaml', 'pnpm-workspace.yaml']) assert.deepEqual(fs.readFileSync(path.join(source,file)), fs.readFileSync(path.join(checkout,file)), `Changed dependency input ${file}`);
const links = [];
function link(origin, destination) {
  const real = fs.realpathSync(origin);
  const target = real.startsWith(source + '/packages/') && !real.includes('/node_modules/') ? path.join(checkout, path.relative(source, real)) : real;
  if (!fs.existsSync(destination)) fs.symlinkSync(target, destination);
  assert.equal(fs.realpathSync(destination), fs.realpathSync(target));
  links.push({origin, destination, target: fs.realpathSync(destination)});
}
if (!fs.existsSync(path.join(checkout, 'node_modules'))) fs.symlinkSync(path.join(source, 'node_modules'), path.join(checkout, 'node_modules'));
const manifests = execFileSync('git', ['ls-files', 'packages/*/package.json'], {cwd: source, encoding:'utf8'}).trim().split('\n');
for (const manifest of manifests) {
  const current = JSON.parse(fs.readFileSync(path.join(source,manifest)));
  const historical = JSON.parse(fs.readFileSync(path.join(checkout,manifest)));
  delete current.scripts; delete historical.scripts;
  assert.deepEqual(current, historical, `Changed dependency/resolution metadata ${manifest}`);
  const from = path.join(source, path.dirname(manifest), 'node_modules');
  if (!fs.existsSync(from)) continue;
  const to = path.join(checkout, path.dirname(manifest), 'node_modules');
  fs.mkdirSync(to, {recursive:true});
  for (const name of fs.readdirSync(from)) {
    if (name.startsWith('@')) {
      fs.mkdirSync(path.join(to, name), {recursive:true});
      for (const child of fs.readdirSync(path.join(from,name))) link(path.join(from,name,child), path.join(to,name,child));
    } else link(path.join(from,name), path.join(to,name));
  }
}
for (const suffix of ['.test.ts','.config.mjs']) {
  const file = 'formal/lean-battle-core/oracle/start-turn-reaction' + suffix;
  fs.mkdirSync(path.dirname(path.join(checkout,file)), {recursive:true});
  fs.copyFileSync(path.join(source,file), path.join(checkout,file));
  assert.deepEqual(fs.readFileSync(path.join(checkout,file)), fs.readFileSync(path.join(source,file)));
}
fs.writeFileSync(path.join(output,'dependency-links.json'), JSON.stringify(links,null,2)+'\n');
JS
  fi
  rc=0
  (cd "$checkout"; START_TURN_REVISION="$full" START_TURN_EVIDENCE="$run" pnpm exec vitest run --config formal/lean-battle-core/oracle/start-turn-reaction.config.mjs --reporter=default --reporter=json --outputFile.json="$run/vitest.json") > "$run/run.log" 2>&1 || rc=$?
  echo "$rc" > "$run/exit"
  node --input-type=module - "$run" "$full" <<'JS'
import fs from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';
const [directory, revision] = process.argv.slice(2);
const read = name => JSON.parse(fs.readFileSync(path.join(directory,name), 'utf8'));
const report = read('vitest.json');
assert.equal(report.numTotalTests, 2, 'Both real histories must execute; setup/import failures are not regression evidence');
if (revision === 'b0954f013bc025935839b86aa8d89d2111b6a156') {
  assert.equal(report.numFailedTests, 2);
  const caster = 'unit-profile-spell-caster', responder = 'unit-profile-spell-target';
  const hp = (state,id) => state.combatants.map.find(([key])=>key===id)[1].hp;
  const witness = {};
  for (const name of ['declined','accepted']) {
    const {rows} = read(name+'.json');
    assert.equal(rows.filter(r=>r.operation?.subject?.mode?.tag==='cast' && r.operation.fills.length===0).length, 2);
    const ready = rows.find(r=>r.operation?.subject?.mode?.tag==='ready');
    assert.equal(ready.result.tag, 'settled');
    assert.equal(ready.operation.subject.actorId, responder);
    assert.equal(ready.before.state.combatants.map.find(([id])=>id===caster)[1].activeEffects.filter(e=>e.kind==='persistentAreaSaveDamage').length, 2);
    const decisions = rows.filter(r=>!r.refused && r.operation?.kind==='interruptDecision');
    assert.equal(decisions[0].operation.fill.value.kind, name==='accepted'?'resolve':'decline');
    assert.equal(decisions[0].operation.fill.value.responderId, responder);
    assert.equal(decisions[0].result.tag, 'needsHoles');
    assert.equal(hp(decisions[0].before.state,'regression-C'),100);
    const invalid = rows.filter(r=>!r.refused && r.result?.tag==='invalid');
    if (name==='accepted') {
      assert.equal(invalid.length,0);
      const final = rows.find(r=>r.final);
      assert.equal(final.windows,1);
      assert.equal(hp(final.final,'regression-C'),92);
      assert.equal(hp(final.final,'regression-D'),96);
      assert.equal(hp(final.final,caster),99);
      witness[name] = {firstBiteHp:92, expected:96, secondBiteHp:96, casterHp:99};
    } else {
      assert.equal(decisions.length,2);
      assert.equal(invalid.length,1);
      assert.equal(invalid[0].result.resolution.message,'Single start-turn occurrence continuation does not match its retained occurrence.');
      const fill = invalid[0].operation.fills[0];
      assert.equal(fill.kind,'rolledDice');
      assert.ok(fill.holeId.includes('regression-D'));
      assert.deepEqual(fill.value,[{results:[1,1,1,1]}]);
      assert.equal(hp(invalid[0].before.state,'regression-C'),92);
      witness[name] = {firstBiteHp:92, expected:96, secondBiteRefusal:invalid[0].result.resolution.message};
    }
  }
  fs.writeFileSync(path.join(directory,'historical-witness.json'),JSON.stringify(witness,null,2)+'\n');
} else assert.equal(report.numPassedTests,2);
JS
  if [[ "$full" == b0954f013bc025935839b86aa8d89d2111b6a156 ]]; then
    [[ "$rc" != 0 ]] || { echo "Historical defect was not reached" >&2; exit 1; }
  else
    [[ "$rc" == 0 ]] || exit "$rc"
  fi
done
git status --porcelain=v1 > "$output/status.after"
cmp "$output/status.before" "$output/status.after"
sha256sum --check "$output/probe.sha256" > "$output/source-unchanged.log"
