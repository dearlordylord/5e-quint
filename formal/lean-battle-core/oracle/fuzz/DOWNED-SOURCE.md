# Downed source before a fresh Horde Breaker

This standalone regression plays one existing engine route. It does not install
a new law in `Duel` or change production battle rules.

A Ranger 3 Hunter starts at 1 HP. Its admitted longsword hits an admitted Warlock
with Hellish Rebuke. The primary hit deals 4 damage. Accepting the offered Rebuke
spends the Warlock's Reaction and pact slot, then deals 4 fire damage to the
Ranger. The Ranger becomes unconscious at 0 HP. The engine must not offer a fresh
Horde Breaker decision or roll for that original attack root.

The comparison declines the actual Rebuke offer, accepts Horde Breaker, selects
a Skeleton as the second target, rolls, and completes the attack. The Skeleton
loses 4 HP. Both branches retain the primary hit's damage. This follows A190's
distinction between a fresh attack and work that has already begun.

A third branch starts the Ranger at 5 HP and accepts the same Rebuke. The Ranger
is left at 1 HP and is still offered Horde Breaker, so losing the offer to any
Reaction fails the test.

The same rule, without the fork and replay controls, is also held by the Vitest
test `is no longer offered Horde Breaker after Hellish Rebuke` in
`packages/battle-runtime/src/action-after-reaction.test.ts`, which CI runs.

The source plant builds a separate engine in memory. It bypasses exactly the
`followUpAttackIsLost` early return, only for the downed Ranger's Horde Breaker.
The build requires one source match. The run requires the branch to be reached
and the real engine to return the forbidden decision. The test rejects that
offer. Disabling the new assertion fails the expected-finding check. A final
clean run passes, and production source and clean bundle hashes remain unchanged.

The planted branch reaches the same removed guard three times as the test
continues through use, target, and roll questions. This is one planted scenario,
not three independent faults. With the new assertion disconnected for that
continuation, existing `checkRoll` rejects the attempted attack roll at 0 HP
before submission. The new check detects the earlier offer. It does not establish
unique detection of the completed fault.

The test also refuses an answer of the wrong type and a reaction from an
ineligible responder, then recovers with each original token. It forks while
Rebuke is pending, completes and discards a declined-Rebuke sibling, completes a
taken-Rebuke sibling, and verifies that the source session and pending fields
stay unchanged. A fresh replay of the exact prefix reaches the same snapshot.
The fixture-local assertion is pure; repeated checks cannot accumulate a witness.

Run from the repository root with the normal resource wrapper:

```sh
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm exec node formal/lean-battle-core/oracle/fuzz/downed-source-engine.test.mjs
```

Set `DOWNED_SOURCE_KEEP_EVIDENCE=1` to retain the temporary directory printed by
the test. It contains full actual transaction receipts, token identity numbers,
child logs, build hashes, and the expected failure with the property disabled.
Maps and Sets serialize with their entries. The occurrence number in each root
is local to the fixture, not an engine-issued attack occurrence ID.

The temporary adapter uses the current tracked adapter code with two exact
substitutions. It redirects the data directory and reads tracked `sheets.json`
instead of the optional generated sheet inventory. Transaction settlement and
fork behavior stay unchanged. The test facade records real input and return
values and delegates to the real engine. It does not create accepted transitions.

Use the actual accepted target fill to identify the Horde Breaker target. The
adapter's `ask().against` display retains the original target on this route.
Issue #1581 tracks that separate defect. An earlier diagnostic used the invalid
semantic selection `hordeBreaker`; the admitted typed selection in this fixture
is `nearbyDifferentTargetSameWeaponAttack`. That earlier setup failure is not a
product negative control.

The test excludes already-begun follow-ups, Cleave, other spells, survival
exceptions, damage-application ordering, public MCP play, and all-law readiness.
It does not authorize the paused Law 8 trace or claim general causal damage
coverage. `pnpm test:formal-engine-controls` also runs this test, and the
separate nightly controls job runs that route. It is not a required check.
