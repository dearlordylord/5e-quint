---
name: state-machine-workflow
description: Execute a user-selected task through persisted state-machine transitions when the user requests this mode, including “run this task as a state machine”, and resume that authorized task. Use for execution and maintained state graphs; a request only to explain or draw a machine does not select execution mode.
---

# Unenforced caller contracts

Record the database path and instance ID in the response or handoff. On resume,
inspect that instance before acting.

Before an authorized external effect, use the controller's operation reservation
protocol. Reconcile an unresolved operation against an actual provider receipt
or authoritative artifact before another dispatch.

On user stop, limit exhaustion or a blocking unknown outcome, persist the stop
with the current revision.
