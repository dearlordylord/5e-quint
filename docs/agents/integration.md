# Pull request integration

For the agent assigned to deliver reviewed pull requests to master. This is the
standing workflow; a handoff holds the current queue and run state, not policy.
[CONTRIBUTING](../../CONTRIBUTING.md) owns acceptance criteria.

## Queue selection

Before taking newer work, reconcile older assigned PRs with their current author
head, base and status. Recheck a hold when its inputs change. Record the actual
remaining blocker, its owner and the next action. A previously observed failure
is not evidence that a later author revision still fails.

Continue an older actionable PR in the nearest suitable composition. Work waiting
on an actual external result may overlap preparation of the next composition;
keep an owner and a route back to the older result through landing.

## Repair a failed integration

Retain the failing head, job link, raw failure and enough source context to explain
it. Diagnose the failure and repair it at the owning boundary. Preserve the
original failure as a failure.

Once the repair has the necessary review and its focused owning checks pass,
publish the corrected head promptly within the assignment's existing permission.
Do not wait for unrelated jobs on the superseded red head just to complete its
archive or look for additional failures. Preserve completed results; unfinished
jobs may be cancelled by the workflow's normal concurrency. A cancelled check
is not a pass. If another old-head result later arrives, assess whether it also
affects the corrected head.

The final head still needs every required CI gate green before merging. A focused
pass qualifies the repair, not the whole integration.

Reuse a completed expensive stage when its relevant source, generated inputs,
configuration and preconditions remain unchanged. In particular, a correction to
an expected test message does not by itself require repeating generation or API
validation: check the actual input dependencies, then retain or rerun the stage
accordingly. Follow [regeneration](regeneration.md) when its inputs do change.

When CI exposes an omitted consumer, include that existing complete test file in
the affected early verification selection before the next expensive stage. Keep
the dependency in the verification planner and its selection tests, rather than
copying a growing list of one-off cases into instructions. Use the actual plan
with the owning command renderer; a plan alone does not prove execution. See
[focused verification](verification.md).
