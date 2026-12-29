# Can shared Core apply non-hit damage before a Move response?

The goal is general rule composition through the existing Runtime owner. Native Move already takes Spike damage, offers Ready, calls a shared Ray and returns. That does not show that shared Core applies the original damage or decides whether its response is offered. Equal final HP cannot establish that connection.

## Accepted experiment

After the frozen 0eb qualification, explore [shape A](two-shapes.md). Native Move prepares one damage application; a scoped shared callee applies it and decides on the actual damage amount. [Independent Sol review](independent-contract-review.md) allows this bounded shape and traces its dependency through the existing owner. [Fable's static review](fable-review.md), on 0eb, rejects widening root selection and specifies the restore substitution control. The coordinator accepted the experiment after independent final qualification review allowed 0eb. These are planning results, not executed behavior.

The [implementation sketch](implementation-plan.md) lists provisional types, ownership and stops. Runtime keeps admission, questions, replay and publication. Only the selected implementation ID is retained. Loading a bound ID without its dependency must refuse before replay. An unbound fresh Move remains native. No production route changes.

## What distinguishes it from a native substitute?

[Independent expectations](independent-expectations.md) precede implementation. Start with 22 HP and four Temporary HP. Four Spike damage leave 22 HP and zero Temporary HP. The real receipt has damage amount four and HP loss zero. A supplied perceivable Ready trigger must still be offered. First confirm that baseline without changing Runtime.

Apply the same prepared damage through the selected shared callee. Changing only its predicate from positive damage amount to positive HP loss must remove both Runtime Ready and the fixture notification, while preserving the real HP write. Changing only the legacy predicate must affect the explicit native control and leave the selected callee and fixture unchanged.

Restoration without the bound dependency must refuse. A callee armed to refuse after loading must be reached by a fresh legal Move. Otherwise native replay could return the same HP and Ready without running shared Core. Restore, correction, a new same-payload Move and a real End Turn remain required.

## Limits

No implementation or executable result is claimed here. The first baseline or mismatched question stops that path before another answer. Multiple damage requests, carrying, other Move families, arbitrary consequence composition, Spark renaming, MCP deployment and a new Quint bridge remain outside this first probe. The existing Quint-to-TypeScript bridge remains intact. Passing this probe alone cannot authorize production migration.

## Independent handoff reading

[Terra read the draft without changing it](handoff-read-review.md). That reading found an ambiguous order in the plan: releasing Ready on Move A would spend the held spell before Move B. The corrected plan declines A, admits fresh B and releases Ray on B, with a separate poisoned-B branch. The older roadmap action is now labeled historical. The reading predates the successful native 4/0 baseline; that result will be recorded with its own source and run evidence.
