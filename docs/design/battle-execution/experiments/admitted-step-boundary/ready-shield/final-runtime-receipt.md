# Ready release payment and defense admission, issue #1349

Worktree `/workspace/typescript/dnd-1349-ready-defense`, branch `exp/1349-ready-defense`, base for these receipts `89542d45f718f8da48cbfb2714b8519191fb35b3`. The earlier recap for Shield against totals 14/15, native Touch handoff, and the independent causal controls is `/tmp/1349-ready-defense-51e-evidence.md`. On 895, Runtime types, 171 Vitest tests in 12 files, complexity (448 existing violations across 199 files), circular dependencies (zero per project), and table facts passed. See `/tmp/1349-ready-defense-895-final-arm.log` and `/tmp/1349-ready-defense-895-focus-complexity-arm.log`.

## Direct Ready payment

- Frozen executable counterexample `6ef53e969b2a87ce446b1bd7313b95ecdd2e4886`, `/tmp/1349-ready-defense-6ef-direct-payment-red-arm.log`, exit 1. A discovered direct Ready Ray opens the real Shield window. After Shield, the readied spell and its Concentration were cleared while the caster's Reaction erroneously remained available.
- Same assertion enters the implementation branch at `daec6c10dc`. On `4fde1d49f419920a2c58df549db38e26c74bf32a` the focused Tactical suite passed all 23 tests, including live and restored direct release. See `/tmp/1349-ready-defense-4fd-payment-arm.log`.
- The direct caster still has its Reaction at the opening ordinary question. It has spent the Reaction when the Shield window is published. On the restored run, the repeated Ray roll is refused, and the original Shield answer succeeds on the returned session and token. The same 14 misses AC 15, the Fighter has zero free Shield uses and 22 HP, the caster's held Ray/Concentration clear and Reaction remains spent, and End Turn advances to the Druid. The already-admitted native/Core release still uses its existing paid Reaction.

## Two responders

- Frozen first failure `e9a323aff17fad4483891b10b548458a6c7d8ad2`; raw log and provenance at `738a7326cdbe7e8663658ccb2bdefe8dc093b365`. In an actual selected Ready Ray window offering Deflect Attacks and Cutting Words, answering Deflect with d10=4 published the Monk's spent Reaction and a 20-point pending attack damage reduction while Cutting Words still awaited a decision.
- The original test transfers without byte changes at `047faeb2a0387c2093579991f8c32387b68fc265` (Git blob `b08f945d823dd0ecb10c218b8397bb830c2a7574`). On `c7b751e31deda5e8732ccc41f0905b40698c1118` it and 23 Tactical/Shield/Touch tests passed (24 total, 2 files, offload exit 0). See `/tmp/1349-ready-defense-c7b-deflect-arm.log`.
- Native decision admission refuses the actual attack-damage-reduction choice for the existing attack-hit replay of a Ready spell before reducing or spending. Both choices, both Reactions, Monk HP/Focus, Bard Inspiration, and the empty reduction list remain as at the accepted decision. The refusal returns the same decision envelope with a usable pending token. A Monk decline on that pair leaves Bard's Cutting Words available. Declining Bard then reaches Cold damage without either resource moving.
- Scope is safe refusal for an unsupported Ready spell reduction, not a proof of Deflect Energy, redirect, or general modifier composition on this owner. It uses no candidate knowledge or Shield identity in admission. Required existing Action/weapon regression suites remain in the wider check.

Execution runs use `/workspace/.bedr-offload/offload --pull --node 24 bash -c`, with `. scripts/resource-lock-owner.sh && with_resource_lock_owner scripts/with-resource-lock.sh broad` inside the remote command; Vitest uses `--maxWorkers=1`. ARM logs identify Node 24.22.3, pnpm 10.29.3 and aarch64. Production Core route selection is outside this change.

## Qualification follow-up

- `c7b751e31d` focused green exposed one quality violation, complexity 9 in `resolveReleaseReadiedSpellCommand` (log `/tmp/1349-ready-defense-c7b-complexity-arm.log`). Work moved into the already-existing decision about the provisional Reaction refund in `8e9b775ea8c0cead654d1b34fce6a2fc713dc66d`. Complexity then passed with the exact 448/199 baseline. Baseline and checker are byte-identical.
- On 8e9, full Runtime TypeScript caught the imported fixture's Monk Dexterity value having the wrong numeric brand, despite its runtime value already being 3. `e4ae26e1a4c9d60fe96786b15defc03eb4c00d90` uses the same armor-class modifier builder as existing armor-class fixtures. Only the test file changed from 8e9. The precise first diagnostic is in `/tmp/1349-ready-defense-8e9-final-arm.log`.
- Rules governing the caster payment are SRD 5.2.1 `.references/srd-5.2.1/rules-glossary.md:1195–1208`. The release spends a Reaction even on the caster's own turn.

The final 16-file Runtime invocation under the ARM lock was:

```sh
pnpm --dir packages/battle-runtime exec vitest run \
  src/tactical-shift-core-return.test.ts \
  src/lab1349-paid-owner/ready-defense-two-responders.test.ts \
  src/lab1349-paid-owner/composed-caller.test.ts \
  src/battle-runtime-readied-attack-transaction.test.ts \
  src/battle-runtime-cunning-strike.test.ts \
  src/suspended-grease-shield.test.ts \
  src/battle-runtime-reactions-ready-and-sight.test.ts \
  src/battle-runtime-concentration-and-readied-spells.test.ts \
  src/shield-reaction-spell.test.ts \
  src/battle-runtime-interrupt-lifecycle-continuation-boundaries.test.ts \
  src/battle-runtime-triggered-reaction-interrupt-boundaries.test.ts \
  src/tactical-master-before-shield.test.ts \
  src/accepted-attack-roll-continuation.test.ts \
  src/battle-runtime-deflect-attacks.test.ts \
  src/battle-runtime-deflect-attacks-redirect-boundaries.test.ts \
  src/heroic-inspiration-nested-ready.test.ts \
  --maxWorkers=1
```

Final exact-SHA receipt: `e4ae26e1a4c9d60fe96786b15defc03eb4c00d90`, clean checkout, Node 24.22.3 and pnpm 10.29.3 on aarch64. Runtime TypeScript exit 0. Runtime Vitest exit 0, 204 tests in all 16 requested files. Complexity exit 0 against the exact existing 448/199 baseline. Circular checks exit 0, zero per project. Test table facts exit 0, nothing new, nine existing refused-fact exceptions. Remote runner exit 0 and pulled changes back. Raw log `/tmp/1349-ready-defense-e4a-final-arm.log`.
