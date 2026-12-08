# Semantic review boundaries

The [Traits server](traits-server.mjs) and [client](traits-client.mjs) remain
optional operator tools. Removing the project skill retired automatic discovery;
it did not turn their output into a mandatory check. Review scope and permission
for sending repository material to a provider remain explicit decisions. A saved
preference records the operator's approved wording and actions, not an inferred
new mandate. Private and unrelated inputs stay outside the selected scope.

[Summary validation](traits-review-summary.mjs) checks report shape. An empty
selection, unavailable provider, or missing approval is not a clean semantic
review. The [PR report renderer](../review-report.mjs) likewise formats evidence
and checks HTTP destinations; it cannot establish independent review or whether
the cited evidence proves a claim. Its supported URLs exclude fragments.

Semantic review distinguishes a missing prerequisite from a valid negative,
empty, or unchanged result. Syntax lints catch selected forms, while the owning
types and behavior tests establish that distinction for actual operations.
