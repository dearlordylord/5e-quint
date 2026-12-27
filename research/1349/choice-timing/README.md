# When does the attacker choose Cold?

Conjure Minor Elementals lets the attacker choose an extra damage type on each attack. The [ordinary spell attack](https://github.com/dearlordylord/5e-quint/blob/7fc1b91ee8/packages/battle-runtime/src/battle-reducer/spells-resolve.ts#L3429-L3495) asks on an apparent hit, before offering Shield. The [first sequential attack](../common/cast.ts.fixture) offered Shield first. Final HP can hide that difference.

A fresh implementer changed [the attack](cast.ts.fixture) and [the hit](hit.ts.fixture) without seeing the [four tests](choice-shield.test.ts.fixture). Compare the questions before comparing HP.

| Natural d20 | Defender | Expected sequence after the roll                                     |
| ----------- | -------- | -------------------------------------------------------------------- |
| 1           | No offer | End the attack                                                       |
| 8           | Shield   | Choose Cold, cast Shield, miss, leave 60 HP                          |
| 15          | Shield   | Choose Cold, cast Shield, roll 4d8 Thunder and 2d8 Cold, leave 47 HP |
| 15          | Decline  | Choose Cold, decline, roll the same two groups, leave 47 HP          |

Each defense runs live and from a detached checkpoint at the Shield offer. The attack checks the original roll against current AC. It carries the chosen contributions across the response. Shield leaves those sources intact. A response that removes a source would require a separate ruling on whether its contribution survives.

## Reproduce

Use the research branch at its original project revision with Node 24.22.3 and installed pnpm dependencies. Run from the repository root.

```bash
bash research/1349/choice-timing/run.sh before
bash research/1349/choice-timing/run.sh after
```

The first run failed three cases at the first question. The natural 1 passed. After the change, all 126 cases in 35 files passed. The second overlays two files on the same [laboratory](../common), checks types and runs the full set with the four new cases. The engine stays unchanged.

Keep the historical project revision for this comparison. On the later [Hunter’s Mark branch](https://github.com/dearlordylord/5e-quint/commit/04c0334aa7), both [controls for the old omission](../common/legacy-control.test.ts.fixture) fail because they supply only the orb’s dice. That branch already asks for the mark’s dice too.

## Why not check every answer the same way?

A valid answer to a later hit can arrive before its question. We tried rejecting any answer whose ID and kind failed to match the questions returned by the existing prefix lookup. That lookup knows about questions listed with the original offer as well as questions in a pending transaction. It does not describe every accepted input.

In a separate installed checkout at `04c0334aa73c950ac163b489b683d13e05b126f5`, apply [the isolated probe](strict-admission.patch) from this folder. It changes only transaction admission. Use the project's resource locks and run the following two files.

```bash
pnpm --filter @dnd/battle-runtime test --maxWorkers=1 --no-file-parallelism \
  src/battle-runtime-readied-attack-transaction.test.ts \
  src/battle-runtime-transaction-sr04.test.ts
```

Eleven of the 24 cases failed with this probe. A readied attack supplies spatial facts with the reactor’s decision to release it. The probe rejects the release before the attack roll. A second failure concerns which accepted answers survive an invalid roll. Preserve both controls when changing the protocol. This experiment rules out applying this lookup indiscriminately to today's callers. It leaves open a design where all callers submit only explicit answers to open questions.

## Can the two fixes share a check?

[PR #1710](https://github.com/dearlordylord/5e-quint/pull/1710) rejects a completed Concentration save sent again during the parent attack. Its change conflicts with the damage choice check in [the #1660 branch](https://github.com/dearlordylord/5e-quint/commit/75f46eccca949ca761c7c9038c776e09a08cd951). Both need the question at the answer's position in the batch. The [combined experiment](combined-admission.patch) checks those two kinds and leaves the existing spatial fact protocol alone.

In an isolated checkout of `75f46eccca`, bring over the two test files from `8905bf9070` using the diff below. Apply `combined-admission.patch` from this directory, then run the focused tests under the same locks. This is a proposed conflict resolution. Neither branch includes it.

```bash
git diff dd4d46a7c9 8905bf9070 -- '*test.ts' | git apply -
# Apply combined-admission.patch here.
pnpm --filter @dnd/battle-runtime test --maxWorkers=1 --no-file-parallelism \
  src/battle-runtime-transaction- src/battle-runtime-readied-attack-transaction.test.ts \
  src/chromatic-orb-chained-spell.test.ts src/unit-profile-admission-warding-bond.test.ts
```

All 137 cases across seven files passed with the combined check. These include returned and restored retries, partial Warding Bond saves, and a choice that would cross a Shield offer.
