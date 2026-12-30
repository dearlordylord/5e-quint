set -euo pipefail
cand=$PWD; base=/tmp/1349-5155-mcp-qualification
[ "$(git -C $base rev-parse HEAD)" = 5155aac409cfbcef955189422829d5b5f22e28ce ] && [ -z "$(git -C $base status --porcelain)" ]
for side in base cand; do root=${!side}; node - "$root" > "$out/$side.tsconfig.json" <<'JS'
const fs = require("node:fs"); const root = process.argv[2]; const e = root + "/docs/design/battle-execution/experiments/";
const files = ["ordered-hit", "composition-series"].flatMap(d => fs.readdirSync(e + d).filter(f => f.endsWith(".ts")).map(f => `${d}/${f}`)).concat(["admitted-step-boundary/author-label-collision.ts", "admitted-step-boundary/spark-admission/owner.ts"]).map(f => e + f).filter(f => fs.existsSync(f));
const paths = {}; for (const p of ["shared", "shared-algebras"]) { const x = JSON.parse(fs.readFileSync(`${root}/packages/${p}/package.json`)).exports ?? {}; for (const [k, v] of Object.entries(x)) { const t = typeof v === "string" ? v : v.types ?? v.import ?? v.default; paths["@dnd/" + p + k.slice(1)] = [`${root}/packages/${p}/${t.replace(/^\.\//, "")}`]; } }
console.log(JSON.stringify({ extends: root + "/tsconfig.workspace.json", include: files, compilerOptions: { typeRoots: [root + "/node_modules/@types"], lib: ["ES2023"], paths } }, null, 2));
JS
done
for side in base cand; do (cd "${!side}"; r=0; pnpm exec tsc -p "$out/$side.tsconfig.json" > "$out/$side.log" 2>&1 || r=$?; echo $r > "$out/$side.exit") & done; wait
for side in base cand; do echo "$side exit $(cat $out/$side.exit)"; sed -E "s/\([0-9]+,[0-9]+\)//" "$out/$side.log" | (grep "error TS" || true) | sed "s#^.*experiments/#experiments/#" | sort > "$out/$side.errors"; wc -l < "$out/$side.errors"; done
echo NEW; comm -13 "$out/base.errors" "$out/cand.errors" | cut -c1-400; echo FIXED; comm -23 "$out/base.errors" "$out/cand.errors" | cut -c1-300
echo "Errors in the changed programs:"; grep -E "author-label-collision|spark-admission|ordered-hit/(core|trial)|composition-series/(run|scenarios)" "$out/cand.log" || echo none
