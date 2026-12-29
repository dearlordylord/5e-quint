# Combined Runtime qualification on Node 24

The source under test is `7580abf05dcc6e8de190211eaadd300697bcc291`, based on the combined `5332652b16`. The change keeps the damage result and the checks that govern which answers can resume it. Movement damage still rejects duplicate answers for a consumed question. Tactical Shift still opens a response only for one positive damage application with a source, and leaves an owed heal for the live state after the response. The saved healing movement still requires its original feature.

The [first refactor run](b94a2af115-complexity.log) finds only the self-healing finisher above its allowed complexity. The follow-up moves the single-damage response selection into its own procedure. The [next run](7580abf05d-complexity-and-authored-id.log) passes the unchanged complexity baseline and reaches the authored identity certificate. The earlier classification of `healAfterMovement` as the spell Heal is gone. The certificate check reports four changed fingerprints in three other source files. The integration regeneration owns that generated certificate.

The [table-fact check](7580abf05d-table-facts.log) stops at a manually written fact in `tactical-shift-return-public.test.ts:206`. It runs before the focused Runtime tests in that batch. The separate [Runtime run](7580abf05d-focused-and-types.log) on the same source passes all 65 tests across four files and the full Runtime typecheck. The tests cover 44 Cunning Strike cases, 19 native Spike Growth cases, one Tactical Shift selected-identity case, and one carried-creature Spike Growth case. This batch checks those Runtime callers and the package types. Regeneration, Quint replay and MCP play are tracked separately.

The runs use Node 24.22.3 and pnpm 10.29.3 on the dedicated ARM server. Invoke the commands in a clean checkout of the named source under the normal resource guard. Each batch stops at its first failed stage.

```bash
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm check:complexity
with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm check:authored-id-dispatch
```

```bash
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm check:test-table-facts
```

```bash
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --filter @dnd/battle-runtime exec vitest run \
  src/battle-runtime-cunning-strike.test.ts \
  src/tactical-shift-selected-identity.test.ts \
  src/unit-profile-admission-spike-growth-movement-hazard.test.ts \
  src/battle-runtime-monk-focus-carried-spike-growth.test.ts --maxWorkers=1 --bail=1
with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --filter @dnd/battle-runtime typecheck
```
