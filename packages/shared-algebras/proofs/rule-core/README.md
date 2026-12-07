# Rule-core proof constraints

- stateful proof modules own their state variables and import stateless
  procedures;

- integration modules stay shallow and measured;

- QNT fixtures are projection-shaped rule facts, not Surface mirrors.

QCORE proofs do not enumerate authored Surface Unit ids or act as a catalog
coverage mechanism. Concrete Unit identity coverage belongs to
`plans/unit-profile-coverage/` and runtime projection tests.

Callers must establish `canApplyResolvedDamageToPositiveHitPoints(...)` before
using `applyResolvedDamageToPositiveHitPoints(...)`.

- Runtime drivers must call production reducers/procedure modules, not
  duplicate reducer logic in test code.

- Projections should compare only QCORE-observable facts: scalar resources,
  holes, flags, and one discriminated last outcome. Derivable facts are
  projected, not stored as independent MBT variables. Full battle snapshots,
  authored Surface records, and catalog breadth are outside these lanes.

- Fixture bounds must be explicit.

When an effect that lowers Hit Point Maximum is modeled, reaching 0 must make
the creature dead. Current positive-HP damage does not implement maximum drains.
