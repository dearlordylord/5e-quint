# Independent checks for Battle Execution

The BEDR planner owns the question, delegation and decision. An independent verifier owns the prediction and experiment. The [Lean roadmap](ROADMAP.md) records research priorities. The [execution laws](EXECUTION-LAWS.md) record what a result can establish. A replacement planner can start here with a checkout and the BEDR decision record.

## When to request a check

Before extending an execution mechanism to more rules, name a result that would change the decision. For example, can two different attack implementations return to the right pending defender? Reuse an existing check when it already distinguishes the competing outcomes. Ordinary commits need no extra approval or CI job.

1. **Replay** an existing case if a relevant implementation, rule or observation changed. Pin the tested revisions. Inspect the actual delta when master advances. Rerun only affected checks.
2. **Delegate one new case** when an important interaction remains untested. Start with one independent worker, one legal pair and a fault the check must detect. Keep the implementer out of the prediction. Use a separate checkout. The planner can delegate directly without a Lean supervisor, chat history, private log or running service.
3. **Commission a proof** when a decision depends on a general claim and the pair shows why examples alone are inadequate. First price the smallest model and identify a corresponding production observation. Stop if building the adapter would dominate the decision.

## What survives a change of planner

Keep the request with the existing BEDR experiment or issue. Give the next planner a durable pointer in the handoff and keep the last owner and next action current. For work still in progress, record the branch and commit, the last completed check and the unresolved question. Check those before dispatching so two people do not repeat the same experiment.

Copy this brief and fill in the brackets. Give the verifier the decision and sources. Keep the implementer's predicted output separate until the verifier records their own.

> Decide whether [specific behavior] justifies [transfer, revision or pause]. Compare [candidate SHA and entry point] with [reference SHA or independent rule]. Read [SRD, project rulings and current contract]. Vary [one fact]. Observe [pending decision, payer and next action]. Spend [budget] and stop at [boundary]. Record the prediction before inspecting the implementation. Return the smallest reproducible counterexample or the precise scope that passed. Report to [planner and durable decision record].

If the target exists only on a research branch, identify the selected implementation and show it actually ran. A silent fallback can produce the same HP and the wrong conclusion. Use the project's [architecture](../../ARCHITECTURE.md#executable-owners) and [verification instructions](../../docs/agents/verification.md). Preserve Quint MBT. Keep production changes separate. Search GitHub first and file or enrich a reproducible issue for every confirmed production defect.

## How to decide

- Record the exact route, initial facts, requested decisions, accepted answers, refusals, payments and first divergence. State which of Lean, production and experimental Core actually ran. If one cannot express the case, identify the first unsupported step. Two engines agreeing cannot settle an SRD question by vote.
- Demonstrate a legal control and a reached failure, such as a historical build that skipped a caller. A setup failure is inconclusive. Distinguish a planted fault from an ordinary product failure. Report incremental setup and execution cost separately.
- Return a pinned report, rerun command and remaining uncertainty. The planner records whether to proceed within the tested scope, narrow the change or pause it, with the reason and next owner. An inconclusive check earns no coverage. If it cannot change the decision, stop.
- Test process restart only when the decision depends on persistence or an existing case supports a cheap extra comparison. Returning from a Reaction and retrying an invalid answer are ordinary play. Neither requires a restart exercise.
