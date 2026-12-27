# Can a Core procedure resume without knowing how the game was saved?

[Design record](https://github.com/dearlordylord/5e-quint/blob/ea2bdce7c6/docs/design/battle-execution/README.md#can-the-wizard-end-the-turn) · [Issue #1349](https://github.com/dearlordylord/5e-quint/issues/1349) · [Previous State and Commands comparison](comparison/README.md)

This research branch keeps the running game at `7fc1b91ee804172f2656438545a92fa7f23b648e`. Open [the interactive walkthrough](1349-production.html) locally. Try both Concentration results and follow the Wizard into the next turn.

- Start with [the rule that delegates the hit](common/current-touch.test.ts.fixture) and [the proposed healing interface](common/receipt.test.ts.fixture). A free amount lets a caller heal from the wrong hit.
- Compare [the second calculation](red-overlay/paid-touch-parent.ts.fixture) with [the complete transaction result](common/native-delegated-parent.ts.fixture). Both leave the Wizard at 17 HP and the Fighter at 24. Only one lets the Wizard end the turn.
- Compare [a declined offer](common/decline-refusal-judge.test.ts.fixture) and [a failure to report an accepted choice](common/accepted-observer.ts.fixture). Neither justifies asking the player to decide again.
- For the separate production bug, see [#1708](https://github.com/dearlordylord/5e-quint/issues/1708) and [its seven-row reproduction](1708/all-routes.patch).

Compare [which caster can still use Shield](slot-use/README.md) when the casting cost comes from a spell slot or Magic Initiate. The experiment reverses the payment sources to catch a separate assumption in the offer query.

## Reproduce the comparison

Use Node 24.22.3 and an installed pnpm checkout. Run these commands separately from the repository root.

```bash
bash research/1349/run.sh good
bash research/1349/run.sh red
```

The runner permits research-only commits above the pinned project. It refuses
changes or untracked files outside this kit, creates a fresh temporary lab beside
the runtime sources, verifies exact source hashes, runs strict TypeScript and
focused Vitest, then removes its lab. Existing files are never overwritten.
It uses the original resource-owner wrapper, broad resource lock, outer Vitest
flock, one worker and disabled file parallelism. No install is performed.

The `.fixture` suffix keeps inert sources out of automatic test discovery. The runner reconstructs each lab from the file list and checks the hashes. The [historical comparison](comparison/README.md) uses an earlier revision and its own runner.

The good run passed 122 examples. The red run intentionally failed four and passed 104. Two examples exposed a retained call and two could not find End Turn. These are test cases, including negative controls. They do not measure how many SRD rules are supported.

## Other trials

- [Native sequencing](Unique/after.diff) kept the original result but removed no duplicate production calculation. In a separate clean checkout at the pinned revision, apply [the instrumented test](Unique/proof.diff) or reconstruct it with [fixture.py](Unique/fixture.py). Redirect its fixed temporary prefix to an empty private directory with a `reference` subdirectory before execution. Compare the original and extracted implementations. The [removal control](Unique/removal.diff) deliberately omits healing.
- [Shield eligibility](Shield/production.patch) was shared with the [lab caller](Shield/lab-only.patch). That alone could not correct the timing of slot expenditure.
- The three #1708 diagnostic patches are alternatives. Apply one at a time on an unmodified base. They document the failure before repair.

These experiments leave production execution unchanged. They do not establish cross-process delivery, performance, complete SRD coverage or exact paid-hit play through both MCP surfaces and production MBT.
