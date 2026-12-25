# Battle-core prototype: shared brief

## Goal

Find out in one day whether a full, composable model of D&D 5e (SRD 5.2.1) battle
can be proved in Lean 4 without enumerating states. Quint and Spock explode on
state. Here every theorem is by induction or case analysis over a total
function, for any roster and any HP. The thing we measure is proof effort where
rules interact, so honest numbers matter more than a green build.

## Rules for every worker

1. Lean 4.37.1 core only. No Mathlib, no other dependency, no network.
2. `Dnd/Core.lean` is frozen. Do not edit it unless your kickoff says you may.
   If you believe it must change, stop that part, finish the rest, and report
   the exact change you need and why.
3. Edit only the files your kickoff names. Other workers run in parallel in
   their own worktrees.
4. No `sorry`, `admit`, `axiom`, `native_decide`, `unsafe`, `partial`,
   `implemented_by`. All functions total. `./check.sh` must print `GATE PASS`.
5. Whole numbers and inductive types. No `String` for outcomes, no `Rat`.
   Update records with `{ c with field := v }`, never positional `⟨..⟩`.
6. Dice are inputs. Never invent a roll inside a rule.
7. State each rule's SRD source in its doc comment (section name is enough;
   the SRD text is in the monorepo root, search there if unsure of a
   rule, do not guess a rule from memory when it matters).
8. Theorems must be meaningful: universally quantified over creatures/states,
   hypotheses only `WF`-style admission facts. A handful of `example`s with
   concrete numbers is welcome as sanity checks but does not count.
9. Frame lemmas: for each state-changing rule prove which fields it leaves
   untouched (e.g. `(applyDamage c n t).armorClass = c.armorClass`), tagged
   `@[simp]`. Later modules rely on them instead of unfolding your definitions.
10. Mutation check before you report: for at least 3 of your theorems, break the
    definition in a plausible way (off by one, wrong rounding, dropped branch),
    confirm the theorem fails to build, then restore. A theorem that survives a
    wrong definition is vacuous: strengthen it. List the mutants in your report.
11. Prefer `omega`, `simp`, `grind`, `decide`, `cases`. Record where they were
    not enough.
12. Commit your work on your branch in your worktree (local commits only, never
    push). Never ask a person a question; make a reversible choice and report it.

## Report (final message)

`PASS`, `ISSUES` or `BLOCKED`, then:
- files and line counts: definitions vs proofs (rough split is fine)
- theorem list, one line each, in plain words
- mutants tried and which theorem caught each
- share of goals closed by one-line automation vs manual proof (rough)
- anything in `Core.lean` that fought you, and rules you simplified or skipped
- wall-clock build time of your module
