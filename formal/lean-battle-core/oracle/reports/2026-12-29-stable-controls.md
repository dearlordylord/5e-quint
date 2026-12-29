# Stable turn controls on fresh master

Goal: distinguish a Stable creature's automatic turn from an actual Death Saving Throw and ordinary command eligibility after the movement and Animate Dead merges.

The published 18-input Heroism witness repeats unchanged on production `8158f86cc8788d4a13c3598961eedd832304cf08`. Its opening and first 17 inputs agree. Only input 18 differs. Production grants the Stable fighter 3 Temporary Hit Points; the unchanged formal native grants none. Five matched controls agree. This is a reproduced formal scheduling gap, with no production defect, model repair, proof change, suppression change, or capability-readiness claim.

The [replayable probe](../fuzz/stable-turn-probe.mjs), [exact frozen fixture](../fuzz/test-support/stable-heroism.json), and [selected observations and hashes](2026-12-29-stable-controls.json) retain the qualification. The complete local receipts are under `/tmp/lean-day29/stable/run-4/`. An independent agent repeated all six histories on the final source under `/tmp/lean-day29/stable/independent-evidence-review-final/`. All six complete with the same results. Its receipt SHA-256 is `608f300867fd581afd4168d4f0e6265578269a1b394532226c5f2c3ae3a06bfa`.

## What ran

Each history runs through the real production adapter and the published old native, with one output row per input plus the opening. No random histories were generated. The production engine SHA-256 is `65a8e9eb93ebbea8f88319033e0ee3a96b636596620844ae055465c422f26c26`. Its revision stamp matches the production checkout. The old native SHA-256 is `cfc406afc4e60ac249a70579d0fb5a3e1a9d126ef330bf3630ca24d52d64e061`, matching the [published Stable probe](2026-12-29-stable-probe.json). Its model source revision is `f39ac1ba5225213c5f757ea10939be6ef5ff9821`. Tracked `Dnd/`, `Dnd.lean`, `oracle/OracleRun.lean`, `lakefile.toml`, and `lean-toolchain` are unchanged between that source and current master. No native recompilation is claimed.

The exact fixture SHA-256 is `40d7ced8dfa3c566da7955b98e2bee0ccd054aae49b12d789e2d31517f2e520e`. The probe checks this hash and the old native hash before play. Across the run, 937 file hashes remain unchanged. They cover the fixture, executable, engine and stamp, adapter, comparator, supporting JavaScript, generated input tables, and Lean source. This establishes input stability for these executions, not universal correctness.

| History | Inputs | Comparison | Reached behavior |
| --- | ---: | --- | --- |
| Exact published Stable/Heroism | 18 | Expected difference at input 18 only | Three actual successful Death Saves establish Stable. Heroism spends one slot and installs the Bard's amount-3 start grant. At the next start, production Temporary HP changes 0 to 3; native remains 0. Both return the next ordinary command to friend. |
| Quiet Stable, Heroism absent | 17 | Agreement | Same three successes. No Heroism cast, no Stable Death Save. Production visits fighter and advances to friend's command. Temporary HP remains 0. |
| Quiet Stable, Heroism ended | 22 | Agreement | Same Stable prefix and paid cast. A real attack reduces Bard HP 10 to 6. An actual failed Concentration save removes Heroism before the Stable start. No Stable Death Save; Temporary HP remains 0. |
| Unsuccessful third save | 19 | Agreement | The third roll is 9, leaving two successes and one failure. The next turn asks a real fourth Death Save before Heroism grants Temporary HP. Another 9 leaves two successes and two failures, without death. |
| Natural 20 and command | 20 | Agreement | Same unsuccessful third save. An actual fourth-save 20 restores 1 HP, Heroism grants 3 Temporary HP, and the fighter takes an actual Dodge. |
| Refused answer and retry | 20 | Agreement | A two-value `d20 15 15` answer to the fourth Death Save is refused. Full raw production state and pending transaction remain identical. Native public state also remains identical. A valid 9 resumes to the same two-success/two-failure outcome. |

These are six executed histories, five agreements, and one exact old-fault reproduction. The 18-input witness is a repetition of an existing history. The other five are matched controls. No battle reaches a winner. The refusal history has four accepted Death Save rolls and five answer attempts; the refused attempt does not count as another Death Save.

The actual asked Heroism target hole requires a known willing target. The replay fills that exact hole with the same-party willing fighter premise and matching source procedure. Unconscious does not establish willingness. No spatial fact is supplied outside the actual requested target hole.

## What the quiet observations establish

For each Stable history, accepted transaction snapshots at the last input show one actor transition from hostile to fighter, with the fighter's start marked `started`. They then show one adapter-generated fighter `endTurn` transaction and a transition to friend. No additional Death Save is requested. No voluntary fighter command is submitted.

These observations distinguish a quiet Stable slot from the real fourth-save question in the dying control. They do not expose every internal dispatch. Repeating an amount-3 grant could leave the same Temporary HP value, so the report takes no hidden start-dispatch-count credit. Agreement on a quiet final state also does not prove the native visited the Stable slot. The native still excludes it.

The probe runs the existing raw transition, roll, automatic-work, question-count, Reaction, and duration checks. It checks the paid Heroism slot and binding directly. The specialized Second Wind and Cleric-3 Bless resource ledgers exclude this roster, and their exclusions remain in the receipts. They supply no resource-coverage credit here. Quint MBT and MCP play were not run by this probe and remain separate obligations.

## Why no scheduler repair ships

The SRD decides the behavior. `.references/srd-5.2.1/playing-the-game.md:879` gives each participant a turn. Line 1247 says, "A Stable creature doesn't make Death Saving Throws even though it has 0 Hit Points, but it still has the Unconscious condition." Heroism's start grant is at `spells.md:3160`. Natural-20 recovery is at `playing-the-game.md:1239`. Turn occurrence, save eligibility, and ordinary readiness are different facts.

The present model has two obstacles. `Dnd/Core.lean:1156` excludes Stable from `Creature.acts`. `Dnd/Step.lean:1984` queues a Death Save from raw life `dying`, including Stable. `need` then declines the Stable save, while `startFrames` suppresses direct start dispatch because the spurious save list is nonempty. Broader Initiative admission alone would therefore still miss Heroism.

A quiet Stable slot also cannot satisfy the existing ordinary command premise in `State.AtHole` at `Dnd/Invariant.lean:43`. `nextTurn_spec` at line 728 currently proves readiness by deriving a real unstable save from `acts`. Its `nextTurn_same` premise at line 702 compares one start with exactly `s.passTurn`. A traversal across several quiet slots changes the turn and can run end effects, so that one-slot conclusion cannot silently stand for the traversal. `Dnd/Frame.lean:127`, `Dnd/Run.lean:100`, and `Dnd/Start.lean:76` consume these contracts. The current-turn reserve at `Dnd/Fuel.lean:240` is not a proved global scan budget.

The next implementation should retain a one-slot start procedure and add a separately bounded traversal, or make turn phases explicit. Before changing the executable, prove the scan reaches an actual question, a living command, or terminal outcome. The proof must cover Initiative order, wrap, state changes during quiet ends, terminal precedence, and resumption without repeated start or end work. Retain `settle_ready`, `step_ready`, the global frame, `run_fuel`, `turn_bounded`, `stack_bounded`, and `no_endTurn_bounded` with their existing conclusions. Use one shared procedure for actual Death Saving Throw eligibility. Do not make Stable command-ready or widen fuel and suppression assumptions.

## Rerun

Use an engine built by `oracle/setup-ts.sh` from the named production checkout, and retain the old native with the hash above. Generate ignored tables with the normal port command before running. From the repository root, use these arguments with paths to those artifacts:

```bash
export DND_REPO=/path/to/production-checkout
export ORACLE_ENGINE=/path/to/production-checkout/formal/lean-battle-core/oracle/.engine/engine.mjs
export ORACLE_LEAN=/path/to/published-old-native
export STABLE_EVIDENCE=/path/to/new-stable-evidence
source scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-broad-workspace-lock.sh node formal/lean-battle-core/oracle/fuzz/stable-turn-probe.mjs
```

Exit zero means the diagnostic reproduced its expected old fault and all controls passed. It does not mean Stable scheduling is repaired. A future candidate needs the same unchanged witness and engine against both natives, plus a separate traversal proof and candidate qualification.
