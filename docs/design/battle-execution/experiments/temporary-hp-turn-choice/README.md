# Heroism and an existing Temporary Hit Point buffer

Base `923679023b9628290918b7a2cf984828f6f07fb4`. The [SRD expectations](expectations.md) were committed before the experiment. The minimal case starts a level-1 Wizard with 7 ordinary HP and 4 Temporary HP. A level-1 Bard casts the catalog's Heroism with a +3 modifier, supplying the required observation that the touched Wizard is willing. At Bard End Turn the Wizard is due a 3-point buffer. The pending choice must belong to the Wizard's turn. The fixture requires both legal answers to complete that End Turn, leave the Wizard with 4 or 3 Temporary HP as selected, leave ordinary HP at 7, and keep one of the Bard's two level-1 slots expended.

The minimum supplies the original buffer at battle admission. The unqualified two-spell variant earns it through False Life. None of these mechanics appear in the 512-input deck or the four curated scenes at the base. The fixture drives existing native Runtime mechanics using catalog spells and typed battle admission. It does not execute the shared ordered-hit procedure, exercise author publication, run Quint MBT, or play through MCP.

## Reproduce the minimal case

From the experiment checkout, use the guarded Node 24 server command.

```bash
/workspace/.bedr-offload/offload --node 24 bash -c '
  . scripts/resource-lock-owner.sh
  with_resource_lock_owner scripts/with-broad-workspace-lock.sh \
    pnpm exec vitest run docs/design/battle-execution/experiments/temporary-hp-turn-choice/experiment.test.ts -t minimal --maxWorkers=1
'
```

## Setup attempts

One launch failed before queueing because the login shell reset the Node path. One older queued run was canceled with no result; its orphaned remote process was identified and stopped separately. Five TSX test invocations failed before a battle began because a CommonJS path imported a Vitest helper. The first Vitest invocation reached Heroism and stopped at an invalid targeting reply. That revision supplied an ordinary target answer for a different creature. The corrected fixture supplies the required willingness fact through the existing helper. These seven launches that produced errors yielded zero executions at the Temporary Hit Point boundary.

## Executed result

The corrected [Node 24 server run](minimal-node24.log) on `35aa64d45305f03ef30869cd4ac96927ccdf7c60` passed one test, with three skipped. End Turn paused for the Wizard's choice with the Bard still active and 4 Temporary HP. Each of two answers completed the same pending turn from a separate fixture replay. The Wizard became active at 3 Temporary HP on replacement and 4 on keeping the existing amount. Both retained 7 ordinary HP and left the Bard one slot. There was no rule mismatch at this boundary.

This verifies one native interaction between a Heroism turn-start grant and an existing buffer across two branches. It adds zero executed shared-Core interaction sets and zero deeper compositions. The False Life, cleanup, and empty-buffer variants were not executed through the rule. Seven setup errors or refusals and a separate cancellation preceded the first semantic execution. The return on execution time was low for the shared-Core priority, so the series stopped here.

The [scenario source snapshot](experiment.test.ts.txt) is archived as text here. The executable source is on branch `research/1349-core-non-damage`, qualified source `35aa64d45305f03ef30869cd4ac96927ccdf7c60`, with the receipt committed in `79ed34034f`. This evidence archive does not add the exploratory native test to the integrated research path or to production.
