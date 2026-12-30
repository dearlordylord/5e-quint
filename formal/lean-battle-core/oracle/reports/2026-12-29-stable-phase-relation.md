# Stable phase composition

The scheduler remains unchanged. `StablePhaseRelation.lean` relates an already selected slot's actual `turnFrames` dispatch to procedure answers through public `step`, including `answer` and `settle`, allowing real effects instead of `SameBody`. Entry requires a nondead actor, empty stack, no ending/winner/decided outcome, no actual Death Save question and no Recharge work. This isolated selected-slot entry does not repair existing `startFrames` or `nextTurn`.

`runAuto_append_of_done` proves a fully discharged automatic prefix composes with its suffix from the resulting state and context. `unwind_prefix_of_done` lifts this to actual procedure frames. `dispatched_path_is_run` proves composed answer paths are actual public `run`, with only input edges after their explicit dispatch token is consumed. Public steps can still legitimately start later actors' turns.

The checked instance is a synthetic well-formed forced start reaction: durable mark 81, a real 1d4 Temporary HP question, then durable mark 82. The selected participant is Stable at 0 HP. The pending state is `Ready` because of its real question, not a command. `pending_is_suffix` identifies the continuation after mark 81 executes. Actual `Need.reject` accepts `dice [3]`; public `step` resumes the suffix and settles to another `Ready` state. The original participant remains dying at 0 HP, Temporary HP 3, marks exactly `[82,81]`; the next pending grant belongs to actor 1. This is formal interpreter execution, not production play or Heroism qualification.

The negative control actually redispatches the original pending slot: marks become `[81,81]` and its question reopens. Existing `Creature.pay` prepends marks; Recharge scope survives turn boundaries, making duplication observable. Actual `dice [5]` is rejected, and retrying `dice [3]` from the same retained state succeeds. No callback count is inferred from unchanged Temporary HP.

```sh
source scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-broad-workspace-lock.sh formal/lean-battle-core/oracle/check-stable-phase-relation.sh
```

Author and independent exact-script runs passed, exit 0: warm `Dnd.Invariant` validation (23 jobs, not a full build), then ordinary Lean `v4.37.1` with warnings as errors. Four printed proof dependencies contain only `propext`, `Classical.choice`, and `Quot.sound`. Source SHA `9cfc73d130e8a036825d64a64b3bf28dde0f1e5269b61afc3ed12ec57af13d95`; script SHA `1d31ef02f1cb5b7d62e0023b28607fc81afd917445e5a9de2ff9e33a63e7f34e`.

Receipts `final-check.log`, `independent-evidence-check.log`, commands and failures are in `/tmp/lean-day29/wave4/proof/`. An incorrect pending-context premise was tested directly: actual spawning also records `answers = turnStarts`; the final proof retains that context. Final execution uses `set -euo pipefail` so hashing cannot mask failure. Independent rules and evidence reviews passed.

No `Dnd` source, old theorem, native binary, production code or Quint bridge changes. No full gate, scenario or matched replay credit. Remaining work is to connect slot selection/actual Death Save eligibility to these phases, prove finite quiet traversal with duration/end effects and terminal precedence, and retain public frame/turn/fuel guarantees. The prior end-dismissal residual still blocks wholesale replacement under the old body-preserving contract. Six Stable histories remain historical evidence, not new runs.
