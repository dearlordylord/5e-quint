# Hellish Rebuke after a follow-up attack

The focused qualification passes for candidate `149913dae4963ddd84d315fef97886b59840c552`: Horde Breaker and Cleave now carry the existing requested damage-reaction facts through the adapter’s second-target answer. The production engine requests a visible source within 60 feet; the adapter previously omitted that answer in this branch. Attack distance alone does not establish sight. The repair calls the existing `damageFacts(hole)`, which preserves each currently requested reactor, source, admitted spell binding and range. No production or native rule change was needed.

[The machine-readable receipt](2026-12-29-rebuke-facts.json) records eleven focused checks with distinct meanings:

| Checks | What was verified |
| --- | --- |
| Six complete command histories | Ordinary TS/native comparisons agree for Horde and Cleave Rebuke use/decline, a no-slot history and a spent-Reaction history. All supplied inputs are accepted. |
| Two unfinished offer diagnostics | Both engines reach Warlock’s real Rebuke choice. The strict comparator retains `DIFF` because the case ends at a question; these are not added to agreements. |
| Two TS-only unseen controls | The actual requested follow-up sight report is false. Damage stands, no Rebuke is offered, and slot/Reaction remain available. Native grammar cannot express this report, so no native unseen comparison is claimed. |
| One old-adapter control | Removing only the new forwarding expression reproduces the reached command-versus-Rebuke-offer `DIFF`; the positive offer assertion catches it. This is one adapter variant in one history, not a production-engine fault. |

Horde damages Warlock from 10 to 7 HP; Cleave damages Warlock from 10 to 5 HP. At either actual offer the level-1 slot and Reaction remain available. Using Rebuke spends both and asks for the attacker’s Dexterity save. The failed save and actual 2d10 faces 3+4 deal seven Fire damage: Ranger 92→85 or Fighter 44→37. Declining preserves the attacker’s HP and Warlock’s resources. All four responses return to command with one attack still owed by the primary Attack action.

The no-slot control spends Warlock’s last slot on a real earlier Rebuke, then passes through Warlock’s own turn to restore its Reaction. The later Horde hit leaves HP 1, zero slots and an available Reaction, without a new offer. The spent-Reaction control uses a legal level-2 Warlock with two Pact Magic slots and the identical prepared Rebuke. An earlier real use leaves one slot but no Reaction; the later Cleave hit leaves HP 6 and offers none. These histories receive no damage-reaction request and forward none. They do not seed fabricated resource state or alter generated preparation.

The SRD fixes the trigger: “Reaction, which you take in response to taking damage from a creature that you can see within 60 feet of yourself” ([spells.md:3129](../../../../.references/srd-5.2.1/spells.md#L3129)). Range is 60 feet at line 3130, components are V/S at 3131, and Dexterity save/2d10 Fire/half damage is at 3134. [Cleave, equipment.md:98](../../../../.references/srd-5.2.1/equipment.md#L98), omits a positive ability modifier from the second hit; [Horde Breaker, classes.md:6823](../../../../.references/srd-5.2.1/classes.md#L6823), makes the second attack with the same weapon. The adapter uses its existing explicit table convention for visible/in-range sources and answers only the requested admitted bindings; it does not infer visibility from the supplied five-foot attack distance.

Run 3 recorded formal HEAD `dbecb37f3d864822ce392af11fc214747ba56494` while the four candidate files were uncommitted. Their tested hashes match the later candidate commit `149913dae4963ddd84d315fef97886b59840c552`. Independent review passed those exact committed bytes and independently re-evaluated the saved comparisons. All eleven recorded input/config/source/runtime hashes are equal before and after. Production is frozen at `45e71b9e65b80655e34725479f20d581596dd6d5`; engine SHA-256 is `37ae1468615ad2d584d2074dd4e5f5b5ce7eedfb0339804f33c184fe4a168be3`, native is `b5014f5c3668566eb15786969ea154ccae32a29641ad3b8b4c22ee6c5d27b9f9`. Node is 24.22.3. No native build, install or regeneration was required.

Exact successful command, from `/tmp/lean1229/rebuke-facts-worktree`:

```sh
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad bash /tmp/lean1229/rebuke-facts/run-3.sh > /tmp/lean1229/rebuke-facts/run-3.log 2>&1
```

The retained script fixes its own formal CWD, PATH, frozen production/engine/native and output directory, then executes `node oracle/fuzz/rebuke-facts.test.mjs`. It exited 0. Exact script text, input hashes and raw-file hashes are in the JSON receipt. Raw TS/native operations, pending questions and observations remain under `/tmp/lean1229/rebuke-facts/run-3`; the original pre-repair mismatch remains byte-for-byte in `pre-repair-original.json`. The unchanged existing Horde runner is owned by the integrator.

Earlier exploratory run 1 and run 2’s incorrect unfinished-prefix assertion are retained separately. They contribute no final agreement or battle counts. The final runner preserves that unfinished `DIFF` and qualifies complete consequences separately. The exact unfinished fixture lives under test support, leaving the public saved-case inventory unchanged. No observation normalization, native auto-decline, suppression, generator, preparation, pool, workflow or Quint change is included.

These checks contain zero terminal battles, native winners or new production defects. They qualify the two reached follow-up sources and requested-fact forwarding, not every damage source or spatial condition. They make no MCP readiness or Quint MBT claim. This receipt covers the focused run only; combined-run and full-inventory results are outside its scope.
