# Wave 4: feature fan-out brief

## Goal

We are testing whether Lean 4 dissolves the rule combinatorics of D&D 5e battle
(many advantage sources, save modifiers, reactions, extra actions and attacks,
all combining), which state exploration (Quint/TLA) cannot handle. Rules are now
data; the interpreter and the global theorems (readiness, progress/no deadlock,
turn termination, replay, framing) are proved once for every well-formed rule
set. You add ONE feature. The number we want from you is how many lines you had
to change outside your own file. The target is zero beyond registration.

## Read first (in your worktree)

BRIEF.md (rules 1, 4–8, 10–12 apply), FEATURES.md (the how-to, the whole
contract), Dnd/Features/Shield.lean and Dodge.lean (worked examples),
then the parts of Dnd/Core.lean and Dnd/Rules.lean you need.

## Rules

1. You may create `Dnd/Features/<Name>.lean` and `scenarios/<name>.txt` +
   `.expected`, and add your two registration lines to `Dnd/Registry.lean`.
   Nothing else. You may NOT edit the interpreter, Core, Rules, Main, or any
   global proof. If the feature cannot be expressed, or a local theorem needs a
   lemma that `Dnd/Rules.lean` lacks, do not work around it by editing shared
   files: prove the lemma inside your own file if you can, and report exactly
   what was missing. If it truly cannot be done, report ISSUES with the exact
   missing capability. That is a valuable result, not a failure.
2. Follow the SRD 5.2.1 text of your feature. The production repo at
   the monorepo root holds the SRD text: search one of its
   subdirectories, never the mount root, and do not modify that repo. List
   every simplification.
3. Local theorems: what the SRD promises for your feature, quantified over any
   rule set containing it and any other active effects. Include at least one
   INTERACTION theorem with another feature or with arbitrary other effects
   (e.g. your advantage plus any disadvantage source gives a normal roll; your
   bonus adds to Shield's; your effect survives or ends when ...).
4. Scenario: hand-compute the expected numbers before comparing with the exe.
   Include a line where your feature meets Dodge or Shield if that is possible.
5. Mutation check: at least 3 plausible wrong versions of your data (wrong
   duration, wrong die, wrong cost, wrong trigger, missing concentration); each
   must break a local theorem or `wf`. A mutant nothing catches means a missing
   theorem: add it.
6. Lean is at ~/.elan/bin (`export PATH="$HOME/.elan/bin:$PATH"`). Gate:
   `./check.sh` prints GATE PASS and `./scenarios/run.sh` passes. The first
   build of your worktree compiles everything and takes a few minutes on a
   loaded machine.
7. Commit on your branch: `git -c user.name=swarm -c user.email=swarm@local commit`.
   Local only. Never ask a person a question.

## Report (final message)

PASS / ISSUES / BLOCKED, then:
- lines of data, lines of local proof, lines changed outside your feature file
  and scenarios (list each one; registration counts separately)
- local theorems in plain words, and which `Dnd/Rules.lean` lemmas carried them
- lemmas you had to prove yourself that belong in the shared library
- anything the vocabulary could not express and what you did instead
- mutants and what caught each
- simplifications against the SRD
- wall-clock time you spent, split roughly into data / proofs / scenario /
  waiting for builds
