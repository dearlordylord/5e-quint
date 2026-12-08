# Rule-core proof constraints

Stateful proof modules own their state variables and import stateless
procedures.

QNT fixtures are projection-shaped rule facts, not Surface mirrors.

QCORE proofs do not enumerate authored Surface Unit ids or act as a catalog
coverage mechanism. Concrete Unit identity coverage belongs to
`plans/unit-profile-coverage/` and runtime projection tests.

Callers must establish `canApplyResolvedDamageToPositiveHitPoints(...)` before
using `applyResolvedDamageToPositiveHitPoints(...)`.

When an effect that lowers Hit Point Maximum is modeled, reaching 0 must make
the creature dead. Current positive-HP damage does not implement maximum drains.
