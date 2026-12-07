# Command Delegated End Turn Atomic Replay Projection

## Status and owners

The implementation already shares replay projection through
[turn-boundary lifecycle](../packages/battle-runtime/src/battle-reducer/turn-boundary-lifecycle.ts)
and [replay continuation](../packages/battle-runtime/src/battle-reducer/replay-continuation.ts).
Use those typed owners for exhaustive result handling and canonical snapshot
construction, and the [Command procedure owner](../packages/battle-runtime/src/battle-reducer/compelled-behavior-procedures.ts)
for option behavior. The original private Command-helper sketch is superseded;
it does not authorize replacing the shared continuation architecture.

[Public Drop checkpoint, rejected-fill retry, and single resolved outcome tests](../packages/battle-runtime/src/unit-profile-admission-command-control-options.test.ts)
qualify the finite weapon/owned-item cases recorded in the
[audit receipt](../scripts/instruction-audit/command-atomic-replay-open.json).
They do not establish the remaining contracts below. In particular, the Grovel
continuation test expects Prone and consumed Command in `subjectContinuation`;
its coherent snapshot does not prove equality with the incoming committed state.
The public/inner-continuation distinction remains unresolved, rather than grounds
for rolling back valid continuation progress.

## Remaining observable acceptance contracts

1. **Atomic public boundary.** Until the enclosing Battle Act resolves, every
   externally visible pre-resolution state and snapshot must describe the same
   last-committed replay root. Unresolved or rejected nested End Turn input must
   expose no provisional Command progress. The enclosing Command subject must
   remain coherent with that boundary. Resolve the public/inner-continuation
   distinction above through public evidence before claiming this contract.
2. **Committed interrupts.** After an accepted or declined Opportunity Attack
   commits, its post-interrupt state becomes the replay root for a later End Turn
   frontier. Preserve its decision, damage, reaction expenditure, and other
   resource changes while withholding subsequent provisional Command progress.
3. **Metadata.** Preserve ordered holes, accepted-fill frontier, route events,
   precise invalid reason/message and other legitimate diagnostics or non-state
   metadata. Resolved results retain every outcome collection and other real
   result metadata unchanged before option-specific resolved processing. Drop
   outcomes appear only after Drop and delegated End Turn resolve, never in
   unresolved or invalid results; its finite qualified cases are linked above.
4. **Replay.** Callers retain accepted fill prefixes and answer requested holes
   through the existing protocol. Replaying each unresolved option reaches the
   same result as uninterrupted execution from its corresponding committed
   boundary. Invalid nested fills retain the preceding committed snapshot,
   accepted prefix, routing and precise diagnostics. The linked Drop cases cover
   only their recorded checkpoint/retry path.
5. **Every option.** All five Command delegation paths use the shared operation,
   with no alternate inline state/subject projection. Approach delegates End Turn
   only when movement reaches within 5 feet of the commander; movement that does
   not reach that distance must not end the turn. Drop, Flee, Grovel and Halt keep
   their existing option behavior and sequencing.

## Required qualification

- Exercise the real public battle subject and interrupt resolution boundaries
  with real result branches and canonical snapshots. A private projection call
  is justified only for a branch unreachable through a realistic public scenario.
  Assert complete relevant branches; do not compare duplicated projection
  expressions or reduce the real result union to a prototype union.
- Grovel must suspend in delegated End Turn and qualify the atomic public
  boundary without provisional prone application or Command consumption.
  Approach must cover both reaching within 5 feet and movement that does not.
  Flee and Halt must each reach their End Turn paths. Keep the qualified Drop
  cases linked above rather than recreating their assertions in this document.
- Cover accepted **and** declined Opportunity Attacks followed by a nested End
  Turn hole. Prove retained committed interrupt effects and hidden subsequent
  provisional progress, replay equivalence for each unresolved option, rejected
  nested input preservation, and full metadata retention from the contracts above.
- Keep deterministic Command admission/movement suites and the Command
  option/next-turn, ordering, and ability/skill MBT witnesses passing against
  their QNT owners. Existing Quint remains the Command semantics authority;
  change it only if it models the affected snapshot boundary, without adding
  formal state merely to mirror TypeScript structure.
- Run focused tests first, then the repository's public typecheck, test and
  quality commands under the shared verification lock policy. After significant
  changes, repeat RAW traceability, ubiquitous-language/domain modeling,
  architecture/connascence and standards/spec review until convergence; fix
  reasonable findings or reject them with concrete evidence.

## Scope and authority

This is a result-projection bug fix, not an exact-parity refactor. Preserve Command
selection, movement/pathfinding, prone application, object dropping, Halt
restrictions, End Turn semantics, Opportunity Attack eligibility and existing RAW
option effects. Add no options, authored content, extensions or assumptions.

Retain the data-driven continuation boundary: no function-valued continuations,
staged interpreter, workflow/procedure-step algebra, authored/executable DSL,
registry, adapter layer or generalization across reducers/spatial procedures.
Derive the replay root and snapshot from canonical existing facts; add no stored
state, separately authored snapshot, duplicate subject identity or outcome model.
Option-specific resolved processing stays outside shared projection.

Public hole, fill, subject, route, interrupt, session and MCP protocols remain
unchanged. Broaden a schema only if a real integration test proves it cannot
represent the invariant, and revise this specification first. Discarded prototype
TUI, fixtures, toy types and parity comparisons are not implementation evidence.

- [RAW Command authority](../.references/srd-5.2.1/spells.md)
- [Battle continuation contract](../packages/battle-runtime/README.md#runtime-protocol)
- [Formal-model architecture](../docs/adr/0001-forest-of-qnt-slices.md)
- [Existing rules-kernel obligations](rules-kernel-coverage/obligations.jsonl)
- [Original specification and prototype rationale](https://github.com/dearlordylord/5e-quint/blob/825f142319b5972375807c3b5f3657555c2f3432/plans/COMMAND_DELEGATED_END_TURN_ATOMIC_REPLAY_SPEC.md)
