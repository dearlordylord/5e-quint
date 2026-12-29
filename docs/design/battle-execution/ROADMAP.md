# Battle execution roadmap

**First demonstration for the project owner.** Connect the [shared Core attack](experiments/core-ray-ready/README.md) to Battle Runtime and MCP in one playable attack as early as possible. Prioritize this over more variations of the old route. Wait for that demonstration before requesting design review from the project owner.

Start with an offered Ready release during Vampiric Touch. Show which shared procedure resolves the attack and how it reads the current battle, asks for input and applies a consequence. Keep replay decisions in Runtime. Restore while the procedure waits, correct a rejected answer and finish the original Touch once. Show the next legal action. Replace the shared procedure with the old resolver in a control run. The check must detect the substitution even when final HP match. Link the code, public play trace and control result together. Separate prototype and MCP runs leave this item open. All production checks still apply.

**First demonstration result.** [Shared Core through public Ready Ray](experiments/core-ray-ready/README.md) connects code, executed SDK sequence and causal controls. Two regular MCP cases and one existing Quint case pass independently. The old resolver is detected at the first wrong damage question. This is same-process SQLite reconstruction, not cold Core or production readiness.

**Next viable experiment, phase 1.** Run cheap executable examples of general Core composition in parallel with integration. Expand from distinct mechanics to pairs, triples and nested calls, then generated cases with minimized failures. Cover movement, control, healing, resources, durations, replacement and responses as well as damage. Keep actual shared-Core execution separate from prototype or native reference evidence. The first pressure run found a three-consequence failure; require all six lawful orders when generalizing the shared Core, rather than only removing its two-item guard. Finish combined MBT/MCP checks and require byte-stable regeneration, retaining the reviewed complexity reductions and generated output. Do not migrate more families.

**Production migration is paused.** The goal of [#1349](https://github.com/dearlordylord/5e-quint/issues/1349) is to let Core procedures call each other without knowing how play pauses or resumes. The execution mechanism should need no knowledge of Reactions. The [current transaction](migration.md#current-frontier) still owns play. The Grease repair still needs combined-checkout and production qualification; full answer-admission qualification and broader migration gates remain open.

**Pending owner decision** — none. **Last evidence** — Combined contracts `9dc2a643d0`; independent Surface `06a40474b5` publication is byte-identical and four MCP cases pass across both surfaces. All 24 existing Touch/Ray MBT cases pass independently on `9dc2a643d0`, one Quint trace and replay each, with no skips. The exact-pool bridge `9d53f31650` passes independent source review, 16 generated Rust walks and both deliberate source/payment mutations at their first wrong questions. Cold Core `7bf028ed54` now passes independently on both MCP surfaces, including the regular forced-miss and legacy-substitution controls. It covers prepared characters, held Action and one pre-roll restart, not power loss or concurrent writers. Astra accepts the Grease fix as a bounded legacy query; the requested free-Grease/paid-Shield control passes on both surfaces in the author run. The [six-row Grease Quint walk, eight public MCP games and two payment controls](experiments/grease-shield-owner/README.md) now pass independently on `2100766495`; later combined results are recorded below. Original [Core evidence](experiments/core-ray-ready/README.md) and [contract limits](experiments/contract-checks/README.md#what-remains-unqualified) remain separate. The [first combined full regeneration](experiments/integration-checks/README.md) now passes on `ea29fa23bc`, with independently reviewed generated changes. The second full run on clean `dff94402e8` is byte-stable; this qualification does not include the later consequence changes. Combined public play passes eight cases before a 90-second SDK timeout in regular cold Core; the other cold case is unrun in that command. A bounded cold-only repeat passes both surfaces with the same deadline; the first timeout remains recorded and unexplained. All eight combined Grease public cases and 34 combined Quint traces with production replay pass. Complexity, test-table facts and both package typechecks pass on `dff94402e8`.

## Before migrating more families

The public Ray demonstration enabled the three checks below. Independent expectations and counterexamples preceded their separate worktrees. The coordinator combined their bounded results at research `9dc2a643d0`; the later observer and admitted-step counterexamples remain unresolved. These are the original acceptance checks, not three more queued implementations.

1. **Who can change HP?** In the [ordered-hit trial](experiments/ordered-hit/trial.ts), give the striker 2 of 8 HP. Use the existing maul and Wizard with only Topple and Hellish Rebuke. The answers `[[8], true, [3,4], true, true, [10,10]]` end after retaliation. The striker takes 10 Fire damage after saving. [Massive Damage](../../../.references/srd-5.2.1/playing-the-game.md#L1221) kills the striker. The experiment at `ceff7fcfca` instead asks for Topple because [Rebuke](experiments/ordered-hit/rules.ts#L155) subtracts HP directly. Route retaliation through shared damage. Check death at 0 HP, no Topple, and a surviving control. Show how the next rule author avoids bypassing damage handling.
2. **Can Trip change independently?** Use a level 5 Goliath Rogue with a shortbow, Dexterity +4 and [Fire's Burn](../../assumptions/rolls-hits-and-reactions.md#L515). On a qualifying hit against a Medium target, [Trip](../../../.references/srd-5.2.1/classes.md#L7073) costs one Sneak Attack die. Expect one loss of 23 HP from weapon 4 + 4, Sneak Attack 5 + 3 and Fire 7. Resolve the failed Trip save and its response before Hellish Rebuke. Declining Sneak Attack leaves 15 damage and no Trip. Remove Trip alone without editing the other rules. Expect all three Sneak Attack dice. Vary registration order and check each source's dice.
3. **Can a second author publish that relationship?** The [decoder](../../../packages/surface/src/surface/schema-nonspell.ts#L1902) accepts a copy of published Sneak Attack with ID `synthetic_extra_dice` but rejects a Cunning Strike trigger pointing to it. This probes JSON decoding only. Try the relationship through Dhall publication, admission and play. Preserve rejection of an unrelated source. Identify the smallest reusable change and show what the second author must edit.

**General composition, not a Rebuke implementation.** The goal covers consequences from all rules. Rebuke is a counterexample. Try an independent source without a hit, such as Spike Growth, and separate the laws for any consequence from damage-specific calculations. Show what the next Unit author changes and where the executable proof ends. A private Rebuke bypass or global event bus would not settle this question.

**Next damage experiment, not a new family.** A fresh Fable/Sol check on research `a9685b9292` found a missing observer in the fixture. Both creatures start at 22 HP; an attack has +8 and 1d6 damage. With `[observer.damageTaken, hellishRebuke]` and answers `[[8], [4], true, true, [10,10]]`, the world records losses of 4 and 10 but the observer receives only 4. Declining Rebuke also yields only the original 4. Preserve the distinction between applying damage and notifying its eligible procedures. Check a common result carrying source, target, amount, actual HP loss and an optional hit; retaliation must not invent a hit. Keep Trip and its failed-save response before the response to attack damage, without a global event bus.

Bind application to a Runtime-admitted step whose key the rule author does not choose. A synthetic Spark must take 22 to 18 HP, then remain at 18 after loading and renaming its author-facing identity. A second legally admitted ray must still reach 14. Test both the repeated step and the distinct lawful step. This extends the stated authority limit; the earlier three checks did not establish it. Use this as one general-composition case alongside the cheap series, while existing integration checks continue.

The [Trip → Core Ray → original damage response](experiments/trip-ray-rebuke/README.md) now has a lawful Runtime fixture at `a2a20ae02e`: three author cases pass. An earlier independent three-case pass on `dac7f6383b` still had an inconsistent fixture input; do not relabel it as the later lawful run. The original `7c4b8a3335` shared-Core claim was withdrawn because it called the old resolver. The independent Quint bridge `3a5c98cb23` passes three Rust walks, seed 1349, 19 transitions plus initialization each, with separate read-only source review. These are three Temporary-HP configurations of one reaction order, not three new mechanic sets. Its focused typecheck passes. Independently, both public MCP surfaces pass on `f69c8661e6`, prepared characters with a 19-HP target and 13 damage/DC13, same-V8 SQLite reopen/new host. Source controls and the latest combined qualification remain pending. Initial hiding is supplied; Runtime restore is in-process. Production defaults are unchanged.

Record the observed result and remaining limits for each check. Keep family migration on hold while a failure remains unexplained or the shared contract cannot handle these cases. Continue bounded repairs and the [production checks](#7-should-migration-resume) autonomously. Passing the three checks alone does not authorize cutover.

## Cheap composition series

Use the weight `100 − 70 × (L − 1) / 19`, where `L` is the character level at which the behavior first appears. The endpoints are 100 at level 1 and 30 at level 20. Cite the first-appearance evidence and flag unknown levels. Track upgrades separately; do not count stronger numbers as a new interaction. Exclude Wish.

Count distinct mechanic interaction sets separately from input configurations, registration orders, dialogue variants, repetitions and random seeds. Preserve the first divergence before minimizing it, then rerun the smaller case. Shared-Core examples do not replace the existing Quint-to-production bridge or public play through both MCP surfaces.

The first supplied run on `bc8bc80adf` used 93 state/choice configurations and 120 registration orders for five rules: 11,160 executions and 133 distinct dialogues. These are not 11,160 different interactions. Topple with damage and Holy Aura with damage pass separately. A synthetic melee attack combining them reaches `Ordered hit supports at most two items`. The executable pressure artifact was imported; retain its negative control. A generalization must execute each consequence once in all six lawful orders. Continue into independent non-attack sources and non-damage consequences; report unsupported cases rather than filling their state by hand.

**Series 1 result.** [Reproducible ordering result and controls](experiments/ordered-pressure/README.md), research `b4c39711db`, closes the three-consequence limit independently. All six orders at two registrations finish, and both the old-limit and ignored-order mutations stop before answering the first divergence. The 11,160 shortbow executions reproduce with the same 133 dialogues and 24 sets of actually used behaviors. This adds one completed three-consequence composition, with nested Ray and maximum attack depth two; it does not add independent non-attack execution. The existing one-item public Ray passes in the author run. No new MBT or public three-item coverage is claimed. The stale Trip label in the imported script was corrected against the established trial, separately from the Core repair.

**Series 2 result.** [Frozen diverse comparison, minimal failures and reproduction](experiments/composition-series-evidence/README.md) preserves the independent 512-input comparison and author 20,000-input runs. On identical inputs the Core repair removes ten and 471 old-limit failures respectively. In the independent run, 31 of 32 configured sets pass every checked variant; one has an observer failure. Verified sets of offers or consequences rise 44 to 45, with the same 19 nested attacks and maximum depth two. On both revisions the primitive series verifies the same four sets covering healing, cleanup and replacement, with Spark identity and Spike receipt still failing. Declined offers can belong to a verified set; these counts do not mean every effect applied. Do not add them to pressure's 24 sets. Increasing to 20,000 inputs adds only four verified sets over the smaller deck. This fixture does not cover movement admission or turn-based expiry. No new MBT or MCP evidence comes from this runner.

**Next real Runtime experiment.** The author-run local consequence trial at research `30e18c316e` can notify one observer for weapon, Rebuke and non-hit Spike damage, and keep renamed Spark at 18 HP. It grants identity in a fixture host, so it does not close Runtime admission. Astra's source review found that its `alreadyApplied` shortcut would lose a response still owed after a pause. Keep that prototype separate. Try the existing Runtime owner and interrupt continuation instead: a real Trip failure, selected shared-Core Ready Ray, then the original damage response and End Turn. Preserve the per-target result and remaining event sequence across refusal, correction and loading. Clear `sequence.events` at the failed-save window as a negative control; HP can match while the required Rebuke question disappears. Distinguish damage amount from ordinary HP loss when temporary HP absorbs damage. An independent reader derives SRD expectations without viewing the new implementation. Existing combined-checkout regeneration and MBT/MCP qualification continue in parallel; no family migration follows.

**Runtime series checkpoint.** [Trip, Core Ray and the original response](experiments/trip-ray-rebuke/README.md) adds one real Runtime reaction order, three fixed Quint Temporary-HP walks and two public MCP surfaces, not three new mechanic sets or an increased attack depth. Ray’s Speed reduction is also checked in the model. The first shared-Core witness actually used the old resolver; its claim was withdrawn. A later lawful setup repairs missing proficiency and the projected attack bonus. The independent model’s two first mismatches corrected model/driver projections, not production. Original fixture observer/Spark/Spike failures are not closed by these Runtime results. The public expanded run and first causal run timed out; isolated causal and independent qualification remain separate gates.

## Run the work

One coordinator owns the next action, worker assignments, integration and this page. After each completed #1349 commit batch, including agent results and before long checks, send the branch and SHA to supervisor thread `01a2be2c-7cb4-7422-bd18-560d9656ff78` through `codex_tui.send_message_to_thread` for backup push. Continue without waiting for its reply. Keep the user in one conversation. Never ask them to relay findings, open tabs, choose the next task or approve routine continuation. A fresh coordinator can resume from this file in the same checkout.

> Прочитай docs/design/battle-execution/ROADMAP.md и автономно веди работу по нему до результата или решения, которое могу принять только я.

1. Read the [architecture](../../../ARCHITECTURE.md), follow the [context map](../../../CONTEXT-MAP.md) and check the [agreed constraints](README.md#what-we-agreed-to-require). [ADR 0009](../../adr/0009-battle-continuation-checkpoints-and-frontiers.md) and [ADR 0010](../../adr/0010-battle-pending-procedures-derive-from-execution-requests.md) govern production. [ADR 0011](../../adr/0011-battle-procedures-and-recovery.md) is a proposal.
2. Pick the first unblocked item. State the prediction, smallest check that could disprove it and expected artifact. Use the linked evidence. Check historical claims against the current revision. Start independent expectations in item 6 before exposing candidate results.
3. When delegation is available and authorized, give workers bounded tasks with separate files. Ask for the result, strongest counterexample, evidence link and remaining uncertainty. Resolve disagreements against the rules or a discriminating test. The coordinator handles these duties directly when working alone.
4. Compare the result with the finish condition. [Record the handoff](#keep-the-next-action-current) and immediately take the next authorized step. If a check adds no evidence, change the test or close the alternative. Reopen a settled choice only for new evidence or a changed constraint. When blocked, continue independent work.

## Spend review time on decisions

When the environment supports model selection, use these starting assignments. Sol owns the outcome and can skip delegation when checking the result would take as much work as doing it.

| Model | Assign                                                                                                               | Check                                                                                                                            |
| ----- | -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Luna  | Run an exact command, extract specified lines or list matches for a supplied pattern.                                | Require reproducible output with paths or exit status. Keep rule interpretation, coverage judgments and edits with other models. |
| Terra | Trace a bounded call path, reproduce a specified failure or compare two traces against supplied criteria.            | Return file references, the first divergence and any gaps. Sol checks the decisive step against the source.                      |
| Sol   | Coordinate work, interpret rules, design experiments, implement changes and own Quint and MBT comparisons.           | Check independent expectations against production. Route independent review to someone who did not write the change.             |
| Astra | Review a consequential architecture choice, a conflict that survives focused tests or a proposed production cutover. | Give a verdict with reasons or name the specific test that would settle the issue.                                               |

If Terra encounters ambiguous rules, missing criteria or a change of scope, send the evidence directly to Sol. Skip intermediate models when the task already needs judgment. For Astra, send one short brief with the decision, competing outcomes, strongest evidence against the recommendation and links to reproductions. Request a verdict or a specific missing test. Reuse the verdict until new evidence changes it. Record unavailable review explicitly. This file cannot select a model or start background runs.

Escalate to the user only for a material product tradeoff that existing policy cannot settle, a genuinely ambiguous ruling requiring their judgment, or an action requiring authorization. Keep one proposal pending at a time. For a rules question follow the [project instructions](../../../AGENTS.md), including the exact local SRD quotation and line, readings, recommendation and current behavior.

> **Решение** — один конкретный вопрос.
>
> **Рекомендую** — вариант и главное основание.
>
> **Да** — что изменится и что делаем дальше.
>
> **Нет** — что сохраняем и какой следующий шаг остаётся.

Record the proposal and both next actions above before asking. Apply a yes or no only to that proposal. Treat a comment as a constraint, revise the plan and proceed within scope. Silence grants no approval. Clear the pending decision when resolved. Keep routine updates brief and send no intermediate deliberations.

| Work item                                                            | Start after | Status                                                                                         |
| -------------------------------------------------------------------- | ----------- | ---------------------------------------------------------------------------------------------- |
| [1. Order one hit](#1-what-survives-a-reaction)                      | Now         | [Paper traces and focused runtime evidence](attack-traces.md)                                  |
| [2. Check Surface](#2-can-an-author-publish-both-attacks)            | 1           | [Decoder and admission comparison](procedures.md#what-can-the-attack-author-publish-today)     |
| [3. Try the Core contract](#3-can-core-express-both-attacks)         | 1 and 2     | [Scripted comparison and misuse checks](experiments/ordered-hit/README.md)                     |
| [4. Track payment](#4-who-owes-the-slot)                             | 3           | [Five payment rows compared](migration.md#grease-payment-on-the-current-checkout)              |
| [5. Restore play](#5-can-the-table-continue-after-a-restart)         | 3 and 4     | [Restored saves and early-answer divergence](recovery.md#two-saves-in-the-current-orb-route)   |
| [6. Define independent checks](#6-what-would-catch-the-wrong-result) | Alongside 1 | [Independent expectations](verification.md). New Quint walks and MCP qualification open        |
| [7. Decide whether to migrate](#7-should-migration-resume)           | 1 through 6 | [Cold MCP after process termination](migration.md#action-publication-lost-replies-and-retries) |

These numbers identify work items. The [production phases](migration.md#phases) have their own numbering and exit conditions.

## 1. What survives a Reaction?

Start with the [two attacks](procedures.md#which-choices-belong-to-this-hit) and the published [Brutal Strike](../../../packages/surface/content/barbarian_brutal_strike.dhall), [Topple](../../../packages/surface/content/mastery_topple.dhall), [Sneak Attack](../../../packages/surface/content/rogue_sneak_attack.dhall) and [Cunning Strike](../../../packages/surface/content/rogue_cunning_strike.dhall) records. Apply [A88](../../assumptions/rolls-hits-and-reactions.md#L325), [A90](../../assumptions/rolls-hits-and-reactions.md#L370) and [A102](../../assumptions/rolls-hits-and-reactions.md#L406).

- Keep the roll when Shield raises AC to 20. A miss ends both hit effects. On a hit, include the extra d10 once. Resolve a Reaction to the first ordered step before the next step. Skip pending Topple if the target dies. A dying target at 0 HP can still be alive.
- Against a Medium target, decline Sneak Attack, then try it with Trip in a separate run. Pay one Sneak Attack die before rolling damage. Resolve Trip after damage. A Reaction to its failed save precedes a Reaction to the damage. Check the next hit for a leaked choice.
- Break Concentration on Holy Aura with a qualifying hit. Explain why the attacker still owes a save even though the aura ended.

Use the [SRD survey](procedures.md#what-did-the-srd-survey-add) for additional counterexamples if the traces leave competing interpretations.

**Finish with** two ordered traces and the Holy Aura counterexample. For each step record the actor, question, settled facts, open choices, consequences owed, facts to reread and world changes. Identify the scope of each choice. Explain how one attack procedure handles both traces or mark the first step where it fails.

## 2. Can an author publish both attacks?

Follow each choice from Dhall through [Surface](../../../packages/surface/README.md) to admission and Core. Check where the cost binds and when its consequence runs. Compare [Orb and Elementals](procedures.md#is-surface-already-a-dag). One damage type lasts for the cast and the other belongs to one attack.

**Finish with** a mapping from each relationship to its existing declaration, shared interpretation or missing construct. Try a second Unit and an ineligible caller. Check publication through the decoder. The [push distance experiment](procedures.md#can-the-trial-run-with-published-data) bypassed it. Defer a new graph or registry until a trace shows what it must express.

## 3. Can Core express both attacks?

Try [Query, Transition and Procedure](procedures.md#what-can-a-procedure-read-or-change) with synchronous TypeScript generators. Show how Core discovers eligible rules, orders decisions and applies combined damage once. Preserve each source's dice. Only Orb's dice can earn a leap.

Try stale AC, [healing from old HP](README.md#which-world-should-a-heal-use), repeated damage, a choice from another hit and [an effect replacing an identical one](procedures.md#which-effect-did-the-call-mean). For each error, identify what catches it and what remains possible.

**Finish with** a small executable comparison of the two traces, its limitations and the edits needed for [an independent extension](README.md#what-makes-a-good-design). Revisit the boundary if adding a rule requires teaching unrelated Units or the interpreter about it.

## 4. Who owes the slot?

Run [Grease and the readied Orb](migration.md#which-cast-owns-the-slot). A casts Grease with a slot. B fails the save and releases an Orb paid for on an earlier turn. Target A, then C. A can use only a free Shield if available. C can still spend a slot. Compare accepting and declining from separate copies. Grease must finish once.

**Finish with** the declaration, outstanding obligation, payment and effect for each cast. Include [Counterspell and free uses](README.md#who-can-still-cast-shield). Reconsider the design if every new trigger needs its own way to find the payer.

## 5. Can the table continue after a restart?

Apply the [restart law](README.md#what-a-restart-must-preserve) at every question. Distinguish the invocation, branch, request and game revision. Try [two independent saves](README.md#which-answers-can-travel-together) in either order. Reject a stale reply without losing the first answer. Two copies of one revision must never both advance the live game.

**Finish with** the saved inputs, acceptance rules and publication policy. Cover early answers, visibility reports, legal declines, cancellations, technical refusals and [failed delivery](README.md#when-can-the-table-see-an-event). Start by evaluating replay from the selected Battle Act. Keep the recovery choice separate from the Core interface.

## 6. What would catch the wrong result?

Derive expected questions, costs, HP and next legal acts from the SRD and recorded rulings before inspecting candidate results. Map each case to its Quint spec and production MBT driver. The [replay projection](../../../packages/battle-runtime/battle-runtime-replay-equivalence.qnt) accepts target HP as input. It cannot independently catch double damage.

For each consequential claim about the candidate, run the same check on the working version and on an isolated version with the suspected mistake. Before the run, name the first question or consequence that should differ. Count the check as evidence for that claim when the working version passes and the deliberately broken version fails at that point. If a later input would answer the wrong question, stop at the divergence. In the [Ready Ray control](experiments/core-ray-ready/README.md), substituting the old resolver produced a Ray damage question where the caller expected to return to Touch.

**Finish with** a verification plan naming missing checks and the first observable difference each would catch. Include a wrong answer followed by correction, repeated restoration and an actual End Turn. Plan [play on both MCP surfaces](../../../CONTRIBUTING.md#when-a-capability-is-ready) through `end_battle`. Keep [Quint and production MBT](../../../ARCHITECTURE.md#executable-owners) intact.

## 7. Should migration resume?

**First decision.** Review the traces, Core trial, payment and recovery contracts, and verification plan. Record whether to continue, adjust, reconsider or stop. If continuing, start with the [paid Vampiric Touch trial](migration.md#phases). Test both call directions, both Concentration outcomes, rejected answers and [whether the Wizard can end the turn](README.md#can-the-wizard-end-the-turn). Keep one transaction owner. Stop if the replacement needs equivalent spell-specific recovery data.

**Later decision.** Before expanding to whole families, require production evidence from the [migration phases](migration.md#phases). Restore [all three Counterspell branches](README.md#nested-counterspell) in fresh processes through both MCP surfaces. The first two rays must still account for exactly 14 damage. Check offers, retries, slots and Reactions against independent expectations. Compare extension effort and removed recovery code on current master. Set a latency budget before varying history length and call depth separately.

**Stop expansion** if unresolved differences remain, two paths can commit one outcome, permanent adapters multiply or latency exceeds the budget. Record the evidence and the next experiment in the [migration review](migration.md#review-after-every-step). A design discussion alone cannot authorize switching the live route.

**After the decision.** For an approved trial, track the next [migration phase](migration.md#phases) here and continue through implementation and verification within the authorized scope. Check [readiness](../../../CONTRIBUTING.md#when-a-capability-is-ready) before claiming production support. Record what actually runs, remaining unsupported paths and the obsolete recovery code removed. If the candidate fails, preserve the live route and identify the smallest viable alternative. Keep the production goal open until the agreed scope works or the owner changes it.

## Keep the next action current

Update the repository after each meaningful result and before pausing, even when a question remains open.

1. Record the result where it belongs. Use [procedures.md](procedures.md) for Core and Surface comparisons, the [README](README.md) for worked examples and rationale, and [migration.md](migration.md) for production trials. Link formal decisions from the [ADR index](../../adr/README.md). Keep proposals and disagreements visible.
2. Update the work item row with its status and a link to the result. Distinguish a paper trace, a prototype and verified production behavior. Include the revision and checks for executable evidence. State what remains untested.
3. Refresh the opening note with the last evidence, exact next check, blockers and any pending decision. Keep unfinished items open. Integrate parallel findings without losing the main next action.
4. Check that the next reader can recover the decision, rejected alternatives, reasons and next action from the linked files alone. If a later case contradicts a decision, reopen the affected row and link the counterexample.
