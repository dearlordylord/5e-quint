# Does "rules are data" scale to 500-1000 rules?

**Verdict: ISSUES.** It scales, but not as written. `by decide` stops working
between 50 and 200 synthetic features. A per-module split with a linear
duplicate check keeps `Registry.lean` at a few seconds at 1000. That fix is
measured here. It is applied since wave 7, see METRICS.md and `Dnd/Compose.lean`. The numbers below are
of the code before that, and the variants of the generator that they name are gone.

## Setup

* Commit measured: `6965125ddd5e0e3882eeacdf9319b7051d1488f0`.
* Lean 4.37.1 (`6be762c4573d467cf3159beda61a8e74cc269a36`), aarch64 Linux, core only.
* 12 cores, 58 GB RAM. **The machine was shared and heavily loaded** (load
  average 20-130). One sample per cell unless two are shown. Wall times can be
  off by several times; CPU seconds are steadier, but also vary (one identical
  check took 15, 30 and 69 CPU s).
* N = synthetic features added to the 19 real modules. They rotate through the
  data of ExtraAttack (passive), GuidingBolt (attack roll), Fireball (save),
  Shield (reaction) and HoldPerson (concentration), with fresh ids and no theorems.

| N | actions | reactions | effects | passives |
|--:|--:|--:|--:|--:|
| 0 | 21 | 6 | 13 | 1 |
| 50 | 51 | 26 | 43 | 11 |
| 200 | 141 | 86 | 133 | 41 |
| 500 | 321 | 206 | 313 | 101 |
| 1000 | 621 | 406 | 613 | 201 |

Times are `wall s / CPU s`. Memory is the sampled RSS peak of the process tree.

## Unchanged code (`by decide`)

| N | clean `lake build` | `Registry.lean` alone | memory (build) | `decide` for WF |
|--:|--|--|--:|--|
| 0 | 133 / 159 | 3.4 / 1.9 | 3.5 GB | ok |
| 50 | 109 / 191 | 1.6 / 1.7 | 3.9 GB | ok |
| 200 | fails (96 / 145) | fails in 1.0 | 3.7 GB | maximum recursion depth |
| 500 | fails (247 / 379) | fails in 2.4 | 4.2 GB | maximum recursion depth |
| 1000 | fails (705 / 675) | fails in 2.3 | 4.3 GB | maximum recursion depth |

`allRules_singleBlows` fails the same way. The failing build times stop at
`Registry.lean`, so they exclude `Combos`, `Main` and the executable.

## Fixes, `Registry.lean` alone

| Variant | N=200 | N=500 | N=1000 |
|--|--|--|--|
| `decide` + `maxRecDepth 100000` (extra, not on the list) | ok 93 / 59, 1.7 GB | not measured | not measured |
| 1. `decide +kernel` | ok 24 / 15 and 309 / 69, 1.7 GB | ok **1404 / 599**, 6.3 GB | **no result in 900 s** (8 GB cap) |
| 2. Bool checker with `rfl` | none exists in the repo | | |
| 3a. per-module split, `Nodup` by `decide +kernel` | ok 31 / 12 and 55 / 19, 0.8 GB | ok 175 / 84, 2.2 GB | **fails**, `maxHeartbeats` 200000 (161 / 122, 6.7 GB) |
| 3b. per-module split, bitmask `Nodup` | ok 2.2 / 1.4 and 5.6 / 2.7 | ok 3.9 / 2.4 | ok **4.6 / 3.7**, 0.75 GB |

At N=1000 an uncapped `decide +kernel` run was also killed by hand after about
19 minutes (11.7 CPU min, 6.9 GB, unfinished).

## Full clean build with fix 3b

`Combos.lean` also runs `by decide` over `allRules`. With only `Registry.lean`
fixed, the build stops there with a recursion-depth error at N=200. For these
rows `Combos.lean` was switched to `decide +kernel`.

| N | clean `lake build` | memory | `Combos.lean` in that build |
|--:|--|--:|--:|
| 200 | 370 / 364 | 4.1 GB | 13 s |
| 500 | 621 / 556 | 4.2 GB | 35 s |
| 1000 | 406 / 676 | 3.9 GB | 10 s |

All three succeed. The wall times are not monotonic because the load differed
(about 90, 130 and 45). CPU time grows by roughly 0.5 s per feature.

The N=1000 build took 406 s, over the 5 minute limit for leaving synthetic files
registered, so they are **not** registered in the commit. It might pass on an idle
machine; not measured.

## Which clauses are local

From `RuleSet.WF` in `Dnd/WellFormed.lean`:

| Clause | Scope |
|--|--|
| every action `a.WF`, every reaction `r.WF` | one item |
| `concentrationWF` | one item |
| applied effects are listed in `effects` | one module, because each module's `wf` holds on its own |
| action, reaction and effect ids are `Nodup` | **cross-module** |

The composition theorem is short and is proved (`wf_compose` in
`tools/scale/Compose.lean`):

> If every module's rules are WF, and the merged action ids, reaction ids and
> effect ids each have no duplicate, then the merged rule set is WF.

The same file has `nodupBits`, a duplicate check that keeps the seen ids as bits
of one `Nat`, with its soundness proof. No `sorry`, `axiom` or `native_decide`.

`SingleBlows` is also local to one item. The split variants check it globally
with `decide +kernel`, which was cheap (no step over about 1 s at N=1000).

## What limits the time

Measured:

* The first limit is elaborator recursion depth, not time.
* The second is checking clauses over the merged lists. CPU seconds per clause at
  N=200, after subtracting about 1.2 s of import: action-id `Nodup` 10,
  reaction-id 4, effect-id 15, applied effects of actions listed 11, of reactions
  12, all per-item clauses together about 2. So the duplicate and membership
  checks, which compare list elements pairwise, are about 95%.
* The split removes the membership checks, and the bitmask removes the
  quadratic `Nodup`.
* Growth of the whole check from 200 to 500 is steep: 15-69 to 599 CPU s for
  2.4 times the features, and 1.7 to 6.3 GB.

Guess: each comparison is dear because the kernel re-reduces `allRules` (a
`foldr` of appends) instead of working on an evaluated list. That would explain
about 1 ms per id comparison and the growth above quadratic. Not tested.

## Interpreter at run time

`battle` binaries at each N, 41 runs each, load about 20-30. Minimum wall ms
(medians are noisy; both are in `tools/scale/scenario.txt`).

| Case | N=0 | N=200 | N=500 | N=1000 |
|--|--:|--:|--:|--:|
| start-up, no input | 2.7 | 1.5 | 3.1 | 3.0 |
| `combo-long` scenario | 1.7 | 2.2 | 3.8 | 6.2 |
| 2000 x (`dodge`, `end`) | 9.5 | 29 | 52 | 93 |
| short battle, real features | 1.9 | 1.8 | 2.6 | 3.8 |
| same battle, last synthetic features | - | 1.9 | 3.1 | 4.2 |

Lookups and scans are linear in the number of rules. At N=1000 that is about
20 microseconds extra per input, which does not matter. Finding the last id
instead of an early one made no clear difference.

## To adopt fix 3b

Not done, and it needs changes outside the generator:

* `WellFormed` or a new file gets `wf_compose` and `nodupBits`.
* The registry needs each module's `wf` proof. The generator writes a nested
  `List.forall_mem_cons` term, which needs `maxRecDepth` raised, so a feature
  would register on two lines. Carrying `wf` as a field of `Module` would keep
  one line (untested).
* `Combos.lean` needs `decide +kernel` or proofs that do not enumerate `allRules`.

## Not measured

* Repeat samples, or anything on an idle machine.
* `decide` with raised `maxRecDepth` above N=200, or its `maxHeartbeats` limit.
* The value of N between 50 and 200 where `decide` first fails.
* Synthetic features with local theorems. Real feature files carry proofs, so a
  real 1000-feature build would be much slower than these numbers. Synthetic
  files under fix 3b carry only `theorem wf`.
* Incremental rebuild after editing one feature.
* Rules that refer to each other's effects, or ops and triggers outside the five
  copied shapes.
* Interpreter cost with many effects active on a creature at once.

## Reproduce

```
tools/gen_synthetic.py N [--variant decide|deep|kernel|split|split-bits]
tools/gen_synthetic.py --clean        # restore Registry.lean and Combos.lean
tools/scale_bench.sh OUT decide 0 50 200 500 1000
tools/scale_variants.sh OUT 200 500 1000
tools/scenario_bench.py .lake/build/bin/battle N
```

`scale_variants.sh` at N=1000 ends with the uncapped `decide +kernel` run, which
needs well over 7 GB.

Raw rows are in `tools/scale/results.jsonl`.
