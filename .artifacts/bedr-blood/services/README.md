# Blood services and authority

Run `BLOOD=/path/to/blood ./run.sh` from this directory. The runner checks
process exits and diagnostic names and disables cached test verdicts.
[evidence.log](evidence.log) records Blood 0.0.26 (#be87d287). Source
inspected separately was anomalyco/blood at 5a7af90.

| Probe                                                   | Observed behavior                                                                                                                                                                                 |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| positive                                                | The same attack call chain subtracts 3 or 7 according to the Dice layer. Substituting an absent Target yields the fallback.                                                                       |
| missing-transitive, transitive-explicit, root-missing   | Missing service rows or root wiring are rejected, even for a private named helper or when the caller supplies the service.                                                                        |
| undeclared-failure, inferred-test-fail                  | A named helper must handle or declare a possible failure even with an infallible layer at the call site. A test propagates a failure without its own declared row.                                |
| layer-dependency, layer-substitutes                     | Wiring must satisfy the selected layer's own dependencies. One provide block accepts the layers in dependency-reversed textual order.                                                             |
| ambient-clock, root-ambient, helper-live, default-clock | Direct Clock access requires authority. A non-entry helper cannot grant itself Clock.Live. Main can select the live default by declaring Clock explicitly.                                        |
| helper-provide                                          | A named helper may wire the custom pure layers locally and discharge those requirements from its caller.                                                                                          |
| mutation, private-world                                 | A mutable world parameter permits direct HP assignment in its owning namespace without a service dependency. Marking the field private rejects writes from another namespace in the same package. |

The closest existing Effect analogue is the substitution of two Random
implementations in `packages/mcp/src/dice-random-test-support.test.ts`. Blood
uses language-level declarations for named function requirements and failure
propagation. World mutation still depends on access to the world and its
fields. These small fixtures do not establish conformance with any SRD rule,
transactional rollback, or a whole-program capability guarantee.
