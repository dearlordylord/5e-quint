# Ordered-hit fixture roll sources

Branch `1349-roll-source-fixture-sol`, frozen at `706259537e864fe219f9f43fb6a5b0ae9f93ed31`. Base `db407240179290f66dfac9fea01bd0fc0e93aa4b`. The red check was committed as `d705eac34c3cb3494fabda024925e377248cc300`. The locked red run used the same files before committing the red check.

The adapter reads every registered rule's passive source array through a typed world query and projects the combined sources with the existing D20 Test rule. An explicit accepted forfeit makes that attack normal and adds its hit rider. Each rule owns its applicability and contributes a descriptive source. Brutal Strike owns its eligibility check, question and rider. Fixture callers supply Strength, own turn, prior Reckless Attack use, and availability. A decline allows a later eligible choice. An accepted forfeit consumes the opportunity to forgo Advantage on that roll.

## Executable result

- The five frozen rows close one failing expressivity set in two registration orders. Both earlier mixed-source failures become normal one-die misses, with the answer admitted. The three single-source or no-source controls pass in both revisions.
- Reckless Attack plus Faerie Fire offers Brutal Strike in each source order. Accepting yields one die, 10 HP loss (4 weapon and 6 rider) and a 15-foot Speed reduction. Declining yields two dice and 4 HP loss with no rider. The accepted miss deals zero. With the same rule instances, an attack against a different target gets two dice from ongoing Reckless Attack alone and deals 4 weapon damage after the fixture explicitly supplies spent availability.
- Reckless Attack plus Poisoned yields one die without an offer. Faerie Fire without Reckless Attack grants two dice without an offer. A synthetic rule can supply two opposed grants. The synthetic choice controls skip an ineligible provider, continue past a decline, and stop offering after acceptance.
- The red Brutal Strike test and the mutation that drops only the Reckless Attack grant both refuse the one-die answer with `Invalid fixture answer: swing attack (advantage)`. The last-writer mutation repeats exactly the two frozen mixed-source divergences. The fixture core SHA-256 was restored to `a1193ee6187d7baa6b9b17204732283906f6f6678638eccc387895df7a19c684`.
- The original four series outputs are byte-identical to the corresponding checked-in `3be48e9702` logs. The seeded runner still shows 488 ordered-hit passes across 32 configured sets and one known Spark identity failure among 66 primitive executions. The pressure runner makes 11,160 Shortbow executions across 24 distinct behavior sets. Diverse pending work completes 41 executions across four sets. These runs establish regression parity for the fixture.
- Both existing Aura fixtures exit 0 and retain two passing variants apiece. They cover a held or replacement Aura causing Ray Disadvantage and a missing Aura allowing Shield to block Ray.

All executable results here are synchronous fixture evidence. The commit changes experiment sources and callers. The production ordered-hit file has SHA-256 `9fe32b9d44a606ef0c0e86c814a4b0eb24c478ef48c8ee772e561277ebb37906` throughout.

## Reproduce

Node v24.20.0 and pnpm 10.29.3. Run from the named worktree with installed workspace dependencies.

```sh
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad bash /tmp/1349-roll-source-evidence-sol/checks.sh
```

`checks.log` records the commands, exits and source hashes for the tree before freezing. `frozen-comparison.log` records comparison against the checked-in previous outputs and verifies the package diff is empty.

## Focused TypeScript

The frozen tree and the base both exit 2 with byte-identical diagnostic output for the D20 module's transitive Runtime graph. The sole diagnostic is TS2322 at `packages/battle-runtime/src/battle-reducer/persistent-spatial-spell-procedures.ts:306`, a missing `glyphStoredSpellReleaseReplay` field. The check reports zero fixture diagnostics. The Runtime diagnostic prevents reporting a clean typecheck.

```sh
ordered=docs/design/battle-execution/experiments/ordered-hit
series=docs/design/battle-execution/experiments/composition-series
pnpm exec tsc --noEmit --strict --types node --module NodeNext --moduleResolution NodeNext --allowImportingTsExtensions "$ordered/"*.ts "$series/"*.ts
```

The base command adds `packages/battle-runtime/src/d20-test-circumstance.ts` to expose the same import graph before the fixture began importing it. Both commands ran through the local broad lock. See `typescript.log`, `typescript.base.log`, and their status files.
