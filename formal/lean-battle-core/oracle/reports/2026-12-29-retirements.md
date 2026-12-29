# Reached stale-exception retirements

Production stays frozen at `45e71b9e65b80655e34725479f20d581596dd6d5`; no production rule changes. Each unit reaches the disputed event in actual engines and detects an isolated old fault before exact retirement. Saved expectations and classifier predicates are counted separately. Post-retirement full-inventory verification is pending.

## F43 critical Spiritual Weapon

Both engines ask 2d8, accept two eights, deal 19 damage, spend slot/Bonus Action and accept end. A normal hit asks 1d8 and deals 11. One immutable runtime fault restores missing critical doubling only in the spatial melee spell attack validator: it reaches that branch, rejects the correct two-die fill and differs from native Lean. The unchanged clean-positive test fails at reached acceptance; normal sibling still agrees. Two counter visits are function evaluations, not attacks. Source/bundle hashes stay unchanged. Independent review passed `aad2c6fd024b`, integrated as `abf87d9eb1`.

SRD `playing-the-game.md:1162` doubles attack damage dice; `spells.md:5173` gives Spiritual Weapon 1d8 plus casting modifier. Remove one saved `known` object, zero predicates: F43 had no classifier. Historical #1020 is not a claim about current issue status.

The TS-only malformed-fill control rejects one die, keeps the same hole and applies 19 once on correct retry. An initial native comparison revealed a separate parser defect accepting too few faces; it remains recorded, without claiming malformed-input agreement. Parser repair is a separate unit.

## F109 Magic Missile targeting

Two valid casts finish in both engines. Bystander: decline Counterspell, spend caster slot, Ogre 68→62, preserve the bystander's whole state. Targeted Wizard: Shield spends Reaction/slot, raises AC 12→17 and prevents dart damage. A wrong-target Shield fork rejects while session, pending question and resources stay identical. The targeted case uses the existing optional block syntax because Lean skips Shield-negated damage dice while TS consumes them; intermediate F10 question-order diagnostics remain explicit.

One scratch bundle restores the old shared target guard. One planted cast then grants bystander Shield in TS, spends its Reaction/slot and raises AC while native Lean preserves that creature. Actual `Duel.settle` differences and context match both original predicates 96/97; actual `findingOf` returns F109 before removal and no finding after filtering only those two predicates. The counter's 80 evaluations include settlement/replays, not 80 casts. Independent review passed `186028133bc8`, integrated as `c374052a03`. Source/bundle hashes remain unchanged.

SRD `spells.md:4909` permits Shield when hit by an attack roll or targeted by Magic Missile. Retire exactly two F109 predicates and one saved expectation. The permanent check pins both historical patterns and requires the reached fault to remain a difference after retirement.

## Reproduction and limits

From `formal/lean-battle-core`, use normal resource ownership and set frozen `DND_REPO`, `ORACLE_ENGINE`, actual `FUZZ_LEAN` and merged `FUZZ_SHEETS`, after content generation/build:

```sh
node oracle/spiritual-weapon-critical-engine.test.mjs
node oracle/fuzz/magic-missile-targeting.test.mjs
```

Raw controls, faults, exact argv/exits and hashes are checkpointed under `/tmp/lean1229/suppression-next/F43` and `/tmp/lean1229/suppression-next/F109`. These are bounded action histories, without native winner, MCP readiness or MBT coverage claims. Quint MBT is unchanged. F79 remains unqualified after automatic review stopped its fault-check agent; its predicate stays in place.

## F82 Hideous Laughter duration

Three clean comparisons agree: successful repeat save removes Prone/Incapacitated and Concentration; failed repeat save retains both; waking from Sleep removes Unconscious but leaves independent Prone. The old-translation fault changes only generated Hideous Laughter content: remove bound Prone, add an independent Prone effect. Its native build passes normal proof imports. Of 817 model sources, only that file changes. Actual `Duel.step` then reports `end: TS [- X has prone] Lean []` in real Hideous Laughter context; failed-save and Sleep siblings still agree. The full original classifier identifies F82; deleting only its exact predicate leaves the reached difference unclassified.

SRD `spells.md:3188` gives both conditions for the duration, and `:3190` ends the spell on a successful repeat save. `rules-glossary.md:1507` leaves Prone when Unconscious ends, explaining the independent Sleep control. Independent review passed `ada7d7aee8`, integrated as `2ee713485b`. Retire one saved expectation and one predicate (original index 27). Source/native/bundle inputs stay unchanged outside the disposable fault build. Run `node oracle/fuzz/hideous-laughter.test.mjs` with the configured environment above. Full raw evidence is in `/tmp/lean1229/suppression-next/F82`.

## F86 Blessed Healer

Clean controls agree: wounded other target 60→68 and Cleric 52→55; full-HP other target grants no Cleric healing; self-healing restores 52→60 without an extra benefit. Each spends one slot. One scratch native executable restores only the old full-target healing guard. Its actual Duel reports `cure-wounds: TS [] Lean [X.hp: N -> N]` with real `said blessed-healer` context and healer facts. `findingOf` identifies F86; exact removal leaves the difference unclassified. Wounded/self siblings stay unchanged; restored clean runs agree.

Nine scenario executions are three profiles across clean/fault/restored, not nine completed battles or nine identically shaped raw pairs. Three marker evaluations belong to one full-target fault history. The compiled-object fault is executable-only, without proof-validation claims. All 821 original source/native/link input hashes stay unchanged. Independent review passed `2ecc730fbf`, integrated as `5ecaf5dfc0`.

SRD `classes.md:3007` requires a slotted spell restoring another creature's HP; `playing-the-game.md:1207` caps healing at maximum HP. Retire one saved expectation and the exact `healer-alone` predicate (original index 37). Run `node oracle/fuzz/blessed-healer-native.test.mjs` with the configured environment above. Evidence is in `/tmp/lean1229/suppression-next/F86`.
