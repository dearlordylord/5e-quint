---
status: superseded by ADR-0009
---

# Battle Runtime Holes do not expose partial state

The original decision kept open procedures separate from committed Battle
snapshots so rejected input could be retried without publishing partial progress.
It proposed replaying ordinary fills and interrupt choices from a caller-owned
prefix.

[ADR 0009](0009-battle-continuation-checkpoints-and-frontiers.md) replaced that
interrupt design with runtime-owned durable checkpoints. The earlier replay
proposal is historical, not the current interrupt contract.
