# Independent bridge for non-hit Move damage

Base Runtime eae87c9966. Independently derived expectations come from the
frozen review in /tmp/1349-core-nonhit-independent-expectations.md, SRD
Spike Growth, difficult-terrain movement, Temporary Hit Points, Ready,
Ray of Frost, and initiative. Runtime source supplies the input adapter only.

## Reuse

The ordinary Move model already covers release on A and settling B without a
held Ray, with no starting Temp HP. Unopposed Ready Movement covers a child
movement. Movement return-order covers Tactical Shift or pre-path, its own
nested branch and healing. Spike Growth hazard covers damage and movement
in isolation. Tactical Shift Core return already exercises Temp HP but owns a
Bonus Action procedure. Adding a standalone scoped model avoids rewiring any
of these five lanes. Import existing pure Quint operations for damage against
Temp HP, Spike segment damage, movement cost, and attack roll determination.
Use no stateful model import.

## Model surface

New battle-runtime-scoped-nonhit-move.mbt.qnt and
src/scoped-nonhit-move.mbt.test.ts. Shared-memory scene. Track current
actor, question and owning action, mover HP/Temp HP/speed/movement spent,
published movements, Spike Concentration/slot and Ray held/Reaction/
Concentration/slot. The non-hit receipt carries source/target, positive
amount, actual HP loss and absence of an attack hit. A and B both cost 10 ft.
An accepted damage receipt is independent of HP loss. A consumes four Temp HP,
decline preserves Ray; B takes four ordinary HP, then releases the still
held Ray. The attack with natural 10 + 5 vs AC 13 hits, costing one Reaction
and dealing one d8; Ray reduces Speed by 10. End Turn changes actor to Druid.
Use the declared exact 2+2+4 scenario. No damage dice drawn from Runtime.

## Driver

Derive operation input and projections from actual discovered acts/frontiers,
using the plain transaction entry. Keep selected Move and selected Ray route
wrappers as delegating harness configuration. Their behavior is production
non-hit and ordered-hit procedures. Compare all semantic observations directly
against the trace after each transition, stopping on first divergence.
Attach restore, missing-bound-ID and duplicate-answer refusal checks to the
A decline adapter as independent Runtime protocol assertions. Model only the
semantic decline, supply no extra game transitions for serialization plumbing.
Keep questions, identities and exact envelopes compared where the production
protocol owns them. Retain all previous models and drivers untouched.

## Run

Use approved Node 24 offload with MBT lock inside the command. Preserve model
typecheck/simulation and focused trace output locally. SSH exit 255 means
retrieve durable logs, with no retry.
