set -euo pipefail
out=/srv/logs/1349-aura-sight-types-compare-claude2; mkdir "$out"
cand=$PWD; base=/tmp/1349-5155-mcp-qualification
[ "$(git rev-parse HEAD)" = 9948e1f17fdabb38791320e080ee5041bf721df0 ] && [ -z "$(git status --porcelain)" ]
[ "$(git -C $base rev-parse HEAD)" = 5155aac409cfbcef955189422829d5b5f22e28ce ] && [ -z "$(git -C $base status --porcelain)" ]
. scripts/resource-lock-owner.sh
for side in base cand; do root=${!side}; node - "$root" > "$out/$side.tsconfig.json" <<'JS'
const fs = require("node:fs"); const root = process.argv[2]; const e = root + "/docs/design/battle-execution/experiments/";
const files = ["ordered-hit/fixture-observer-sight.ts","ordered-hit/rules.ts","ordered-hit/pressure.ts","ordered-hit/trial.ts","composition-series/aura-blinded-rebuke.ts","composition-series/diverse-pending-work.ts","composition-series/scenarios.ts","composition-series/rebuke-self-source-control.ts"].map(f => e + f).filter(f => fs.existsSync(f));
const paths = {}; for (const p of ["shared", "shared-algebras"]) { const x = JSON.parse(fs.readFileSync(`${root}/packages/${p}/package.json`)).exports ?? {}; for (const [k, v] of Object.entries(x)) { const t = typeof v === "string" ? v : v.types ?? v.import ?? v.default; paths["@dnd/" + p + k.slice(1)] = [`${root}/packages/${p}/${t.replace(/^\.\//, "")}`]; } }
console.log(JSON.stringify({ extends: root + "/tsconfig.workspace.json", include: files, compilerOptions: { typeRoots: [root + "/node_modules/@types"], lib: ["ES2023"], paths } }, null, 2));
JS
done
export out cand base
rc=0
with_resource_lock_owner scripts/with-resource-lock.sh broad bash -c '
for side in base cand; do (cd "${!side}"; r=0; pnpm exec tsc -p "$out/$side.tsconfig.json" > "$out/$side.log" 2>&1 || r=$?; echo $r > "$out/$side.exit") & done; wait' > "$out/lock.log" 2>&1 || rc=$?
echo "$rc" > "$out/runner.exit"
for side in base cand; do echo "$side exit $(cat $out/$side.exit)"; sed -E "s/\([0-9]+,[0-9]+\)//" "$out/$side.log" | grep "error TS" | sed "s#^.*experiments/#experiments/#" | sort > "$out/$side.errors"; wc -l < "$out/$side.errors"; done
echo NEW; comm -13 "$out/base.errors" "$out/cand.errors" | cut -c1-300; echo FIXED; comm -23 "$out/base.errors" "$out/cand.errors" | cut -c1-200
tar -C /srv/logs -czf "$out.tar.gz" "${out##*/}"
