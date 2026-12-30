---
name: integrate-pr
description: Integrate reviewed pull requests into this repository's master branch, reconcile the integration queue, or repair CI on an integration branch.
---

# Integrate pull requests

Use this skill when responsible for delivering other authors' pull requests to
master. It does not grant permission to push, merge, spend money or change another
author's branch; use the current assignment's authorization.

Read [CONTRIBUTING](../../../CONTRIBUTING.md) before accepting a capability or
opening an integration PR. Keep temporary queue state, commits and resource
handles in the current work record; they are not standing instructions.

- When selecting work, read [Queue selection](../../../docs/agents/integration.md#queue-selection).
- Before choosing checks, use [Focused verification](../../../docs/agents/verification.md).
- When integration CI fails, read [Repair a failed integration](../../../docs/agents/integration.md#repair-a-failed-integration).

Keep the final head's required CI gates and acceptance criteria intact. Report
what reached master separately from checks run and work still waiting.
