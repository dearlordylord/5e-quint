// pnpm exec node .artifacts/bedr-glue-query/check.mjs
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
const p = JSON.parse(
  execFileSync("dhall-to-json", ["--file", "relation.dhall"], {
    cwd: new URL(".", import.meta.url),
  }),
);
const { cost } = p.options.find((o) => o.id === "trip");
assert.equal(p.trigger.sourceUnitId, p.producer);
assert.equal(p.trigger.kind, "deal_sneak_attack_damage");
const need = {
  hit: "A",
  source: p.trigger.sourceUnitId,
  role: cost.kind,
  dieSize: cost.dieSize,
};
// Synthetic pool instances for one actor. Role is a premise supplied by admission.
const base = {
  hit: "A",
  source: p.producer,
  role: "sneak_attack_damage_dice",
  dieSize: p.dice.dieSize,
  count: p.dice.dice.find((d) => d.atLevel === 5).count,
};
const rows = [
  { ...base, id: "outer" },
  { ...base, id: "other hit", hit: "B" },
  { ...base, id: "other source", source: "synthetic_peer" },
  { ...base, id: "other role", role: "unrelated" },
  { ...base, id: "other die", dieSize: 8 },
  { ...base, id: "empty", count: 0 },
];
function explain(request, pools, keys = p.keys) {
  return pools.map((pool) => {
    const failed = keys.filter((k) => pool[k] !== request[k]);
    if (pool.count < cost.dice) failed.push("count");
    return { id: pool.id, failed };
  });
}
const ids = (...args) =>
  explain(...args)
    .filter((x) => !x.failed.length)
    .map((x) => x.id)
    .sort();
assert.deepEqual(ids(need, rows), ["outer"]);
assert.deepEqual(ids({ ...need, source: "synthetic_peer" }, rows), [
  "other source",
]);
assert.deepEqual(ids(need, rows.slice(1)), []);
console.table(explain(need, rows));
for (const key of ["hit", "source", "role", "dieSize"]) {
  const result = ids(
    need,
    rows,
    p.keys.filter((k) => k !== key),
  );
  assert.equal(result.length, 2);
  console.log("omit", key, result);
}
// Independent instances with identical descriptors. No valid tie breaker in this query.
const twin = { ...base, id: "twin" };
for (const pools of [
  [...rows, twin],
  [twin, ...rows],
]) {
  assert.deepEqual(ids(need, pools), ["outer", "twin"]);
  const restored = JSON.parse(JSON.stringify({ selected: "outer" }));
  const remaining = pools.filter((pool) => pool.id !== restored.selected);
  assert.deepEqual(ids(need, remaining), ["twin"]);
  assert.ok(!ids(need, remaining).includes(restored.selected));
}
console.log(
  "Full relation still ambiguous. Rerunning after removal would silently switch pools.",
);
// The host owns instance identity. A failed lookup reports absence only.
// The applicable rule must decide what absence means for play.
function lookup(request, pools, selected) {
  const candidates = ids(request, pools).filter(
    (id) => selected === undefined || selected === id,
  );
  if (!candidates.length) return { kind: "absent" };
  if (candidates.length > 1) return { kind: "multiple" };
  return { kind: "bound", id: candidates[0] };
}
const bound = lookup(need, rows);
assert.deepEqual(bound, { kind: "bound", id: "outer" });
const saved = JSON.parse(JSON.stringify(bound));
const both = [twin, ...rows];
assert.deepEqual(lookup(need, both), { kind: "multiple" });
assert.deepEqual(lookup(need, both, saved.id), bound);
assert.deepEqual(lookup(need, [twin], saved.id), { kind: "absent" });
assert.deepEqual(lookup(need, [twin]), { kind: "bound", id: "twin" });
assert.deepEqual(lookup(need, [{ ...base, id: "outer", hit: "B" }], saved.id), {
  kind: "absent",
});
console.log("Saved binding resists reorder, substitution and wrong hit.");
