# Repeated manual-question qualification

`repeated-question-engine.test.mjs` qualifies one bounded part of #1380 law1.
It does not add a game capability or change an engineering allowance.

From the repository root, with Node 24 and frozen pnpm dependencies installed:

```sh
pnpm exec bash formal/lean-battle-core/oracle/setup-ts.sh
pnpm exec python3 formal/lean-battle-core/tools/port/port.py --generate
mkdir -p formal/lean-battle-core/oracle/fuzz/.work
pnpm exec python3 formal/lean-battle-core/oracle/fuzz/pool.py \
  formal/lean-battle-core/oracle/fuzz/.work/pool.json
export ORACLE_ENGINE="$PWD/formal/lean-battle-core/oracle/.engine/engine.mjs"
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-broad-workspace-lock.sh \
  pnpm exec node formal/lean-battle-core/oracle/fuzz/repeated-question-engine.test.mjs
```

The worker reads `.work/pool.json`, so the test needs it even though its battles
are fixed cases. The test leaves `.work/new` and `.work/last.json` of an earlier
run alone. It prints its temporary evidence directory, outside the repository,
and keeps checkpoints, facade traces, worker results and timing measurements
there.

The test-only engine facade captures an actually offered attack-roll question.
Each supplied miss first settles in the real engine. The facade then reissues
the captured valid operation through the real engine and returns that old
question again. This is a deliberately corrupt engine return, not a legal
battle or a driver that repeatedly calls its own answer callback. Trace records
distinguish supplied-answer settlements from the extra frontier reissues.

The existing guard rejects the 81st answer batch before requesting another
answer. The worker saves its committed prefix and 80 actual accepted answers.
The failed candidate remains uncommitted. Exact diagnostic replay reproduces
the same finding. A pass-through replay completes after the first miss because
the clean engine no longer asks the repeated questions. Unrequested recorded
answers are not claimed as accepted.

A separate plant blocks the third answer before real settlement, after two
accepted answers. The existing 15-second command deadline kills the worker.
Its checkpoint retains the pending answer separately from accepted operations.
Exact replay reaches that same pending operation. Both failures are followed by
a fresh seed that completes real engine work. The pass-through hit control also
reaches real attack-roll and damage fills.

Startup 20s, command 15s, seed 90s, answer 80 and automatic 40 limits are unchanged.
These fixtures do not show all generator paths, legal battle completion,
MCP play, Lean agreement or whole #1380 completion.
`pnpm test:formal-engine-controls` prepares the engine, sheets and pool and runs
this file in its own Node process. The separate nightly controls job runs that
route and retains the logs and temporary evidence.
