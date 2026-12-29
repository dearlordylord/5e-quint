# Reached stale-exception retirements

Production stays frozen at `45e71b9e65b80655e34725479f20d581596dd6d5`; no production rule changes. Each unit reaches the disputed event in actual engines and detects an isolated old fault before exact retirement. Saved expectations and classifier predicates are counted separately. The first four retirements pass [full post-removal replay](2026-12-29-retirement-recheck.json): all 382 classifications unchanged, only four metadata rows change, other 378 rows identical. The final [coherent replay](2026-12-29-qualified.md) includes all six retirements and the rebuilt dice parser: all 382 actual classifications remain unchanged, six metadata rows change and the other 376 rows are identical. F79 is the only remaining stale saved expectation.

## F43 critical Spiritual Weapon

Both engines ask 2d8, accept two eights, deal 19 damage, spend slot/Bonus Action and accept end. A normal hit asks 1d8 and deals 11. One immutable runtime fault restores missing critical doubling only in the spatial melee spell attack validator: it reaches that branch, rejects the correct two-die fill and differs from native Lean. The unchanged clean-positive test fails at reached acceptance; normal sibling still agrees. Two counter visits are function evaluations, not attacks. Source/bundle hashes stay unchanged. Independent review passed `aad2c6fd024b`, integrated as `abf87d9eb1`.

SRD `playing-the-game.md:1162` doubles attack damage dice; `spells.md:5173` gives Spiritual Weapon 1d8 plus casting modifier. Remove one saved `known` object, zero predicates: F43 had no classifier. Historical #1020 is not a claim about current issue status.

The TS-only malformed-fill control rejects one die, keeps the same hole and applies 19 once on correct retry. An initial native comparison revealed a separate parser defect accepting too few faces; it remains recorded, without claiming malformed-input agreement. Parser repair is a separate unit.

## F109 Magic Missile targeting

Two valid casts finish in both engines. Bystander: decline Counterspell, spend caster slot, Ogre 68→62, preserve the bystander's whole state. Targeted Wizard: Shield spends Reaction/slot, raises AC 12→17 and prevents dart damage. A wrong-target Shield fork rejects while session, pending question and resources stay identical. The targeted case uses the existing optional block syntax because Lean skips Shield-negated damage dice while TS consumes them; intermediate F10 question-order diagnostics remain explicit.

One scratch bundle restores the old shared target guard. One planted cast then grants bystander Shield in TS, spends its Reaction/slot and raises AC while native Lean preserves that creature. Actual `Duel.settle` differences and context match both original predicates 96/97; actual `findingOf` returns F109 before removal and no finding after filtering only those two predicates. The counter's 80 evaluations include settlement/replays, not 80 casts. Independent review passed `186028133bc8`, integrated as `c374052a03`. Source/bundle hashes remain unchanged.

SRD `spells.md:4909` permits Shield when hit by an attack roll or targeted by Magic Missile. Retire exactly two F109 predicates and one saved expectation. The permanent check pins both historical patterns and requires the reached fault to remain a difference after retirement.

## Reproduction and limits

From `formal/lean-battle-core`, use normal resource ownership and set frozen `DND_REPO`, `ORACLE_ENGINE`, actual `FUZZ_LEAN`, `ORACLE_LEAN="$FUZZ_LEAN"` and merged `FUZZ_SHEETS`, after content generation and an explicit `lake build oracle-lean oracle-primitives` (the ordinary battle gate alone does not build these executables):

```sh
node oracle/spiritual-weapon-critical-engine.test.mjs
node oracle/fuzz/magic-missile-targeting.test.mjs
```

Raw controls, faults, exact argv/exits and hashes are checkpointed under `/tmp/lean1229/suppression-next/F43` and `/tmp/lean1229/suppression-next/F109`. These are bounded action histories, without native winner, MCP readiness or MBT coverage claims. Quint MBT is unchanged. F79 remains unqualified after automatic review stopped its fault-check agent; its predicate stays in place.

## F82 Hideous Laughter duration

Three clean comparisons agree: successful repeat save removes Prone/Incapacitated and Concentration; failed repeat save retains both; waking from Sleep removes Unconscious but leaves independent Prone. The old-translation fault changes only generated Hideous Laughter content: remove bound Prone, add an independent Prone effect. Its native build passes normal proof imports. Of 817 model sources, only that file changes. Actual `Duel.step` then reports `end: TS [- X has prone] Lean []` in real Hideous Laughter context; failed-save and Sleep siblings still agree. The full original classifier identifies F82; deleting only its exact predicate leaves the reached difference unclassified.

SRD `spells.md:3188` gives both conditions for the duration, and `:3190` ends the spell on a successful repeat save. `rules-glossary.md:1507` leaves Prone when Unconscious ends, explaining the independent Sleep control. Independent review passed `ada7d7aee8`, integrated as `2ee713485b`. Retire one saved expectation and one predicate (original index 27). Source/native/bundle inputs stay unchanged outside the disposable fault build. Run `F82_QUALIFY=1 node oracle/fuzz/hideous-laughter.test.mjs` with the configured environment above. Full raw evidence is in `/tmp/lean1229/suppression-next/F82`.

## F86 Blessed Healer

Clean controls agree: wounded other target 60→68 and Cleric 52→55; full-HP other target grants no Cleric healing; self-healing restores 52→60 without an extra benefit. Each spends one slot. One scratch native executable restores only the old full-target healing guard. Its actual Duel reports `cure-wounds: TS [] Lean [X.hp: N -> N]` with real `said blessed-healer` context and healer facts. `findingOf` identifies F86; exact removal leaves the difference unclassified. Wounded/self siblings stay unchanged; restored clean runs agree.

Nine scenario executions are three profiles across clean/fault/restored, not nine completed battles or nine identically shaped raw pairs. Three marker evaluations belong to one full-target fault history. The compiled-object fault is executable-only, without proof-validation claims. All 821 original source/native/link input hashes stay unchanged. Independent review passed `2ecc730fbf`, integrated as `5ecaf5dfc0`.

SRD `classes.md:3007` requires a slotted spell restoring another creature's HP; `playing-the-game.md:1207` caps healing at maximum HP. Retire one saved expectation and the exact `healer-alone` predicate (original index 37). Run `node oracle/fuzz/blessed-healer-native.test.mjs` with the configured environment above. Evidence is in `/tmp/lean1229/suppression-next/F86`.

## F30 Fey Ancestry

The complete two-engine fixture verifies Advantage against Hypnotic Pattern's Charm, ordinary Hold Person initial save and ordinary repeat save. Concrete production holes expose those modes; premature save refusal preserves state. One immutable runtime fault removes only area-control avoided-condition classification. The actual Hypnotic Pattern hole becomes ordinary, rejects two dice and reproduces the saved comparison exactly. Hold Person controls remain ordinary and agree under that bundle, with no fault-branch visits. Counts of 29 prefix evaluations and 87 separate Duel evaluations are not casts. Independent review passed `17167799cc`, integrated as `72cc242ccb`.

SRD `character-origins.md:229` grants Fey Ancestry Advantage against Charmed; `spells.md:3255` makes Hypnotic Pattern inflict Charmed, while `spells.md:3216` gives Hold Person Paralysis. Remove one saved expectation and zero predicates: F30 has none among the original 109. This does not close broader historical #1284. Run `F30_QUALIFY=1 node oracle/fuzz/fey-ancestry.test.mjs` using the common environment. Evidence is in `/tmp/lean1229/suppression-next/F30`.

## F35 stat-block Confusion

Monster and character histories reach the actual turn-start 1d10, behavior 2's blocked attack, failed repeat save, next-turn 10 with a legal missed attack, successful repeat save and no next behavior die. Pending die/save refusal forks preserve question, session, accepted ledger and state; native negatives are checked separately. One immutable runtime fault removes only the stat-block rolled-turn binding. Actual `end & dice 2` exactly reproduces historical TS unexpected-input versus native acceptance. The clean hole assertion fails on that reached fault. The character sibling still agrees. One phase-local binding evaluation, two total evaluations, are not multiple casts. Independent review passed `17b5dc3399`, integrated as `b577260f40`.

SRD `spells.md:1157` requires the turn-start die, `:1173` forbids movement/actions on 2–6, `:1181` permits chosen behavior on 9–10, and `:1186` ends the spell on successful repeat save. Remove one saved expectation and zero predicates: F35 has none. Other bindings/spells in historical #1283 remain unqualified. Run `node oracle/fuzz/confusion-binding.test.mjs`. Evidence is in `/tmp/lean1229/suppression-next/F35`.
