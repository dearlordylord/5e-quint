# Can shared Core apply non-hit damage before a Move response?

The goal is general rule composition through the existing Runtime owner. Native Move already takes Spike damage, offers Ready, calls a shared Ray and returns. That does not show that shared Core applies the original damage or decides whether its response is offered. Equal final HP cannot establish that connection.

## Accepted experiment

After the frozen 0eb qualification, explore [shape A](two-shapes.md). Native Move prepares one damage application; a scoped shared callee applies it and decides on the actual damage amount. [Independent Sol review](independent-contract-review.md) allows this bounded shape and traces its dependency through the existing owner. [Fable's static review](fable-review.md), on 0eb, rejects widening root selection and specifies the restore substitution control. The coordinator accepted the experiment after independent final qualification review allowed 0eb. These are planning results, not executed behavior.

The [implementation sketch](implementation-plan.md) lists provisional types, ownership and stops. Runtime keeps admission, questions, replay and publication. Only the selected implementation ID is retained. Loading a bound ID without its dependency must refuse before replay. An unbound fresh Move remains native. No production route changes. Battle Execution #1349 owns the temporary deployment adapter. Remove it with the replaced native branch and its dedicated retained selection only after both sides use the same call protocol and the migration gates authorize cutover.

## What distinguishes it from a native substitute?

[Independent expectations](independent-expectations.md) precede implementation. Start with 22 HP and four Temporary HP. Four Spike damage leave 22 HP and zero Temporary HP. The real receipt has damage amount four and HP loss zero. A supplied perceivable Ready trigger must still be offered. First confirm that baseline without changing Runtime.

Apply the same prepared damage through the selected shared callee. Changing only its predicate from positive damage amount to positive HP loss must remove both Runtime Ready and the fixture notification, while preserving the real HP write. Changing only the legacy predicate must affect the explicit native control and leave the selected callee and fixture unchanged.

Restoration without the bound dependency must refuse. A callee armed to refuse after loading must be reached by a fresh legal Move. Otherwise native replay could return the same HP and Ready without running shared Core. Restore, correction, a new same-payload Move and a real End Turn remain required.

## Limits

The planning snapshots predate implementation; the recorded bounded results are distinguished next. The first baseline or mismatched question stops that path before another answer. Multiple damage requests, carrying, other Move families, arbitrary consequence composition, Spark renaming, MCP deployment and a new Quint bridge remain outside this first probe. The existing Quint-to-TypeScript bridge remains intact. Passing this probe alone cannot authorize production migration.

## Independent handoff reading

[Terra read the draft without changing it](handoff-read-review.md). That reading found an ambiguous order in the plan: releasing Ready on Move A would spend the held spell before Move B. The corrected plan declines A, admits fresh B and releases Ray on B, with a separate poisoned-B branch. The older roadmap action is now labeled historical. The reading predates the successful native 4/0 baseline; that result will be recorded with its own source and run evidence.

## Recorded bounded results

The [Runtime archive](runtime-evidence/README.md) preserves the unchanged legacy 4/0 baseline, the initial two test type errors and the subsequent eight passing focused cases with full Runtime types. These runs uploaded explicit working changes; `eae87c9966` later commits that implementation and is not the recorded clean run SHA. Native Move remains the owner. The selected common callee invokes the real prepared application, offers Ready at 4/0, refuses restoration without its bound dependency, survives refusal and correction, reaches the poison callee on fresh B and completes Ray and End Turn. [Independent source review](runtime-independent-review-eae.md) allows this bounded source and names missing checks.

The [second fixture host](fixture-evidence/receipt.md) actually writes Temporary HP and ordinary HP, records 4/0 and 4/4, rejects a consumed preparation before another write, accepts a fresh one and stays silent at zero. Its initial run used source `61d650c2fb` plus an explicitly untracked kernel dependency; the bytes, patch and logs are archived. [Independent review](fixture-independent-review-c131.md) notes that its original observer assertion ran after another application. The corrected fixture snapshot places that assertion immediately after each application; both source versions are preserved.

The [independently authored Quint bridge](quint-evidence/receipt.md) on clean `c4fb01562b` passes full Runtime types, Quint gates and one actual Rust replay at seed 1349 with initialization plus 16 semantic transitions. It uses pure owning rules for damage, Temporary HP, movement and attacks and compares real selected Runtime observations after each action. Loading and refusing a repeated answer are separate protocol assertions inside decline. [Independent review](quint-independent-review-154.md) covers the original trace and source projection correction; the final archived log supplies the later c4fb run. The earlier 53 comparisons are unchanged and were not rerun here. This is one fixed trace, not exhaustive generation or a same-SHA qualification of the later refactor.

## Why the first refactor was blocked

The first causal checks passed ten focused Runtime cases, the second host, both directions of predicate mutation and full Runtime types, then failed the unchanged complexity gate. Source `a42022047a` reduced complexity but [independent review blocked it](runtime-independent-block-a420.md): the refactor removed the sole call that validates retained sessions before restoration. Its later test run also stopped at a wrongly wrapped envelope matcher after three passing cases. Earlier behavior and green complexity do not override that source blocker. The first failures are retained separately.

[The minimal fix review](retained-validation-fix-review-25c.md) verifies the original validation loop after dependency lookup and before reconstruction. [New regression expectations](retained-validation-regression-expectations.md) isolate it using a settled native save with no selected dependency. A correct clone must restore; a typed reference to an absent casting must fail with the exact retained-consistency message. Deleting that loop must make the regression fail. Clean `4ccb536304` passes eleven focused cases, the second fixture, all three mutation directions, full Runtime types and unchanged complexity. The [completed final archive](runtime-evidence/README.md#clean-4ccb-focused-completion) records that the loop-deletion mutant actually accepts the malformed native save and fails the regression. [Independent review](final-4ccb-independent-review.md) closes that defect, preserving the rejected a420 result. Production remains native.

## Unified source awaiting generated review

Clean `b2ac5224ec68b40fb3a533e9c25f866924b34486`, tree `d0bbd83729638b76448e4bf5f929199096a9204b`, combines the corrected Move and byte-identical c4fb model/driver. [Its focused run](runtime-evidence/README.md#combined-clean-b2ac-focused-checks) passes eleven Runtime cases, the fixture, full Runtime types and the strict sixteen-transition trace, with source clean before and after. This closes the earlier split-source limitation for these positive checks. It does not transfer the 0eb full-suite, MCP or regeneration qualification. The first full regeneration is isolated; inspect its output and get independent review before freezing the next qualification source.
