# Lean model of the battle rules

See the [battle roadmap](ROADMAP.md) for current work. BEDR planners can [delegate an independent check](BEDR-VERIFICATION.md) or choose an [execution law](EXECUTION-LAWS.md) to investigate.

A model of the D&D 5e battle rules (SRD 5.2.1) in Lean 4, with proofs about every battle that it can play, and three comparisons that check it:

* the scenarios, battles with an expected output;
* the oracle, which plays the same battles in this model and in the production TypeScript engine, and compares some functions with Quint;
* the fuzzer, which does the same with random battles.

One interpreter runs the rules, and the rules are data. Most of them are translated from the authored content in `packages/surface/content`. The translation is not committed: a script writes it.

Production does not use this folder. Where the two engines disagree, either can be wrong, and the known disagreements are on record with a verdict.

## Reporting research

Lead with the behavior tested, what would have gone wrong and what remains
unknown. Omit translated record counts unless asked about translation workload.
A count supplied in the input is not itself a request to report workload.
They cannot measure rule coverage, correctness or portability. A translated
spell may expose only its cost. See [choosing a research question](ROADMAP.md#choosing-a-research-question)
for the evidence a result needs.

Lean, unit tests and MCP play do not replace the
[Quint-to-production MBT bridge](../../ARCHITECTURE.md#executable-owners).

## What is needed

* [elan](https://github.com/leanprover/elan). It installs the Lean version of `lean-toolchain`.
* Python 3 and Node 22 or later.
* `pnpm install --frozen-lockfile` at the root of the main repository, for the engine and for Quint.

The scripts take the main repository around this folder, or the checkout that `DND_REPO` names. They only read it.

## Run

From this folder. The times are for a build that is up to date, on the machine of the last wave. A first build takes several minutes more, from 1.5 on an idle machine to over 5 on a busy one.

| Command | What it does and prints | Time |
|---|---|---|
| `python3 tools/port/port.py --generate` | Writes `Dnd/Content/` and `oracle/*.generated.json` from the content. The other scripts call it themselves. Prints how many files changed | under 1 s if nothing has changed, about 1 min if something has |
| `./check.sh` | Builds everything, and refuses warnings, `sorry` and other escape hatches. Prints `GATE PASS` or `GATE FAIL` with the reason | 1 s |
| `./scenarios/run.sh` | Plays the scenarios. Prints `ok` or `FAIL` for each, with the diff | 2 s |
| `oracle/run.sh` | Plays the cases of `oracle/cases/` in both engines, and checks the functions against Quint. Prints `ok`, `DIFF` or `SKIP` for each case, and the counts | 30 s |
| `oracle/fuzz/run.sh 1 300` | Plays the random battles of seeds 1 to 300 in both engines. Prints a line for each battle, then each new disagreement as a small case, and the counts as the last line | 2 to 3 min |

Each has the exit status 0 if all is well. The oracle fails for a disagreement or an unplayed case that is not on record, the fuzzer for a new disagreement or if too few battles reach their end.

The workflow "Lean battle core" runs all of these every night against the engine and the content of the day. It is no required check and never runs on a pull request. A red run blocks nothing: it asks somebody to look.

## Read further

* [oracle/README.md](oracle/README.md): what the comparison does and does not compare, the case format, and findings F1 to F73.
* [oracle/fuzz/README.md](oracle/fuzz/README.md): how the fuzzer works, and what it cannot see.
* [oracle/fuzz/FINDINGS.md](oracle/fuzz/FINDINGS.md): findings F74 to F111, with the rule text and a verdict.
* [PORTING.md](PORTING.md): how to add a rule. [PORT-SWARM.md](PORT-SWARM.md) is about the translator.

`METRICS.md` is history: the measurements of the waves in which this was built. It is not kept up to date.
