# Which execution claims come from the rules?

This [decision guide](../../EXECUTION-DECISIONS.md) audit reads source and accepted evidence through Wave29 at `4e77a04af90f3a1b0059562d601961678f06a6b4`. It adds no game experiment or historical rerun. Scope is the active execution laws, Shield pilot, and distinct roadmap decisions. Repeated lifetime and payment campaigns are grouped. The saved-divergence corpus is not newly verified.

## Evidence classes

- **RAW exercised in production code** identifies a reported real-rule path. Prepared character, geometry, timer, and condition inputs remain limits. Named experimental execution routes are identified separately.
- **RAW model only** identifies a rule requirement with a scoped Lean theorem or reached native history. Synthetic grants can still limit its fixture.
- **Project ruling/extension** identifies a timing, continuation, or API choice supplied by a project assumption or contract.
- **Synthetic stress** identifies an invented trigger, ability, combination of grants, or private fault. Real component rules do not make the whole history RAW.

A theorem's premises and a history reaching those premises are separate evidence. A private fault shows detection, not an ordinary defect. Production does not run the Lean interpreter. [Executable owners](../../../../ARCHITECTURE.md#executable-owners) keep Lean, Quint proofs, production MBT, contract tests, and MCP play separate. None is a substitute for another.

## Final save and original hit

**RAW exercised in production code.** Topple says, "On a failed save, the creature has the Prone condition" ([equipment.md:110](../../../../.references/srd-5.2.1/equipment.md#mastery-properties)). Balor may succeed instead of failing ([monsters-A-Z.md:922](../../../../.references/srd-5.2.1/monsters-A-Z.md#balor)). Quarterstaff supplies Topple at equipment.md:191. A88/A90/A141 supply project hit-order and save-response timing in [rolls, hits, and reactions](../../../../docs/assumptions/rolls-hits-and-reactions.md).

[Wave29](2026-12-31-wave29-final-save-consequence.md#actual-production-analogue) and [its runtime probe](../final-save-consequence.ts) use catalog Balor and a directly initialized Fighter17 with explicit weapon proficiency and attack bonus9. CON face12 plus12 succeeds against DC17. Face2 plus12 fails. Immediate success, accepted LR, and decline finish the original hit for5 damage, HP100 to95. Prone is false/false/true and LR3/2/3. Both Reactions remain available. Exact failed and outcome-choice fills remain accepted. Pending durable snapshots show the preceding checkpoint. The first committed condition/use observation follows hit completion. This is not character creation or MCP play.

**RAW model only, with synthetic grants.** [FinalSaveConsequence](../FinalSaveConsequence.lean), `resistance_skips_failed_effect`, skips one automatic `notSaved` installer after actual public LR return. It assumes the exact offered stack, failed register, open paid outcome, and a next frame still needing input. `final_condition_and_costs` and `original_halved_hit_completes` instantiate a separate humanoid roster with Topple, LR, and paid Dodge. Damage takes40 HP to37. Success neither clears preexisting Prone nor refunds costs. No production paid-Dodge claim follows.

**Synthetic stress.** [FinalSaveControls](../FinalSaveControls.lean) reaches saved=true, then deliberately restores stale false. Wrong Prone appears with unchanged roster, costs, and original damage question. Decline changes zero frames and remains exact State equality. The product trio passes. The failed-save-success registry obligation is boundary-protocol with contract witnesses. Existing Topple route MBT does not establish this composed Prone/LR/original-hit result. No new MBT lane ran.

## Source and lasting effects

**RAW model only for the lifetime requirement.** Bane applies minus-d4 only "before the spell ends" ([spells.md:695–697](../../../../.references/srd-5.2.1/spells.md#bane)). "If the effect's creator loses Concentration, the effect ends" ([rules-glossary.md:453](../../../../.references/srd-5.2.1/rules-glossary.md#concentration)). Neither grants another creature an interrupt ending the caster's Concentration during a save.

**Project ruling/extension.** [A190](../../../../docs/assumptions/rolls-hits-and-reactions.md#a190-what-has-begun-goes-on-after-its-creature-drops-to-0-hit-points), lines525–531, preserves begun immediate work while lasting effects end. [A230](../../../../docs/assumptions/rolls-hits-and-reactions.md#a230-concentration-lost-while-a-readied-spell-is-released-doesnt-start-again), lines915–920, distinguishes genuine loss from an own-turn save before Concentration is established. These are project interpretations, not Bane's quoted text.

[Waves20–22](2026-12-31-wave22-source-install.md) distinguish once-per-cast source setup from per-target work. The two-target Moonbeam source-recreation counterexample was an ordinary model failure, not a plant or product bug. Wave22 repairs bounded Lean setup. Current Moonbeam uses `sourceEffect := some beam`. [BegunWorkLaw](../BegunWorkLaw.lean) stops at retained immediate payload under its premises. The synthetic interruption does not qualify a RAW between-recipient history. Once-per-cast setup does not repair Bane's separate target-lifetime issue.

**RAW exercised in production code, narrower contrast.** [Wave23](2026-12-31-wave23-target-lifetime.md#production-and-quint-boundaries) records postcast Bane keep/break cleanup. Its temporary runtime file lacked separate typechecking and reused dependencies without independent qualification. Production and its roll-modifier owner take a complete failed-target set atomically. That does not expose the model's between-recipient interruption.

**Project ruling/extension exercised in production code.** [Wave20's Cloudkill pair](2026-12-31-wave20-begun-work.md#production-overlap-and-separate-cloudkill-lead) uses a readied Ray, real damage, and Concentration loss after a failed Cloudkill save. It reproduces the known #1333 failure against A190 and enriched the existing issue. It is separate from synthetic Moonbeam. The perceivable trigger and direct profile remain premises. No current-head or issue-status claim is made. Authority is spells.md:1030–1036 and rules-glossary.md:453,457.

## Fresh work and old casting

**Synthetic stress under A190/A230.** [Wave24](2026-12-31-wave24-lifetime-distinction.md#checked-boundary-and-alternatives) makes Bane target1 fail or succeed, target2 fail in both, then accepts an invented paid response ending the caster's Concentration. [LifetimeDistinction](../LifetimeDistinction.lean) proves equal full raw States and separately synchronized States at the same automatic boundary. Every current Guard agrees for this pair. The event-local oracle rewrite preserves empty-lapse and intact controls. It proves neither universal information loss nor an epoch requirement. Native recasting is lawful once pending work drains.

[Waves25–26](2026-12-31-wave26-response-ownership.md#one-reached-pair-and-a-lost-boundary-control) refine the same lifetime decision. In [ResponseOwnershipExamples](../ResponseOwnershipExamples.lean):24–39, `pauseStep` asks DC10 Wisdom and `freshStep` installs minus-d6 unconditionally. Both response saves **succeed**, using `successfulSave` at61–62 and137–139. Original Bane recipients fail their separate Charisma saves. This fresh effect is invented. It is neither Bane nor a failed-save consequence.

[ResponseOwnership](../ResponseOwnership.lean) retains the whole response through volley expansion and both pauses under its one-older-caller and append-boundary premises. Nested offers, casts, cancellation, turn windows, unrelated generations, and leavers remain unsupported. A reached forgotten-boundary plant later loses a fresh sibling penalty while initially preserving State and question. The Cursor/rewrite is oracle-only, not a shared-interpreter or production repair. Waves24–26 ran no runtime or MBT. Removing the invented response removes these demonstrated histories.

## Matching descriptions

**RAW model only for component constraints.** A Reaction cannot be taken again before the next turn ([rules-glossary.md:1197](../../../../.references/srd-5.2.1/rules-glossary.md#reaction)). Uncanny Dodge halves its triggering attack ([classes.md:7087](../../../../.references/srd-5.2.1/classes.md#level-5-uncanny-dodge)).

**Synthetic stress for the paid pair.** [Wave28](2026-12-31-wave28-paid-hit-ownership.md#native-history-and-scope) and [PaidHitOwnership](../PaidHitOwnership.lean):43–72 invent a resource-only extra-d4 rider and a Reaction-funded same-target repeat. Parent Dodge is declined before rider and repeat. Child Dodge spends the defender's Reaction. The two riders spend resources, not two Reactions. Child dice4/2 leave HP36, then parent dice4/2 leave HP28. Source Reaction0 bars another repeat but permits the resource-only child rider.

[PaidHitControls](../PaidHitControls.lean) deliberately deletes the parent by matching descriptions. After child damage, HP and prices match but parent damage is missing and its dice are refused. A single-hit control remains exact. Ordered nearest matching works in the lawful model. No independently addressed identical-occurrence reply, universal conservation, or global-ID requirement is proved.

The Giant Ancestry production proposal stops at static audit: actual debit occurs during damage application. An accepted earlier choice does not prove an already-paid parent. A later convenient pause cannot move a Ready trigger ([rules-glossary.md:1206](../../../../.references/srd-5.2.1/rules-glossary.md#ready-action)). No new runtime or MBT ran. Hit-order suspension MBT has no two-pending-paid-use dimension. The retired BEDR adapter holds one payment. Removing the invented rider/repeat removes this paired history.

## Defense and hit

**RAW model only** for [ShieldBoundary](../ShieldBoundary.lean), `ordinary_hit`, and **RAW exercised in named experimental runtime code** for the [BEDR threshold comparison](../../ROADMAP.md#current-decision--independent-checks-for-bedr). Total is compared to AC, and Shield adds5 against its trigger ([playing-the-game.md:340,391,393](../../../../.references/srd-5.2.1/playing-the-game.md#attack-rolls), [spells.md:4909–4915](../../../../.references/srd-5.2.1/spells.md#shield)). Natural1/20 are outside the theorem. Its variable bonus is the **attack bonus**. BEDR's offered +3 is also the attacker bonus. Shield remains +5. E1 `6b376c872a` and D2 `772939e719` used two ACs after the check changed roll inputs. That is documented project use, not architecture adoption. Bonus derivation, dispatch, and exactly-once payment remain separate.

**Synthetic stress.** [Wave17](2026-12-31-wave17-reactive-armor.md) uses an invented +3 defensive spell without Shield. Total12 misses AC13, total13 retains damage. The weaker +1 same-spell effect is suppressed. [ReactiveArmorLaw](../ReactiveArmorLaw.lean) assumes a retained rolled caller and computes fresh effects from the paid creature. This is Lean authoring evidence, not TypeScript portability. General Reaction rules do not make every new defense retroactive.

**Project ruling/extension exercised in production code.** A70 allows Bardic Inspiration after Shield converts a hit to a miss. [BEDR's width example](../../../../docs/design/battle-execution/procedures.md#shield-and-bardic-inspiration) retains the roll and die opportunity. SRD classes.md:856–858 and Shield supply components. A70, rolls-hits-and-reactions.md:51, chooses their relative timing. [Cutting Words controls](../fuzz/cutting-words-timing.test.mjs) separately record hit-only defenses after a converted miss, including historical #1453 discrepancies and distinct plants. Neither establishes revalidation after every pause.

## Ready payment

**RAW exercised in production code.** Ready spends the spell slot when cast, holds the spell with Concentration, and uses a Reaction to release ([rules-glossary.md:1197,1201–1208](../../../../.references/srd-5.2.1/rules-glossary.md#ready-action), spells.md:87,167). The [Ready ledger](../fuzz/ready-ledger.md) checks actual owners and selected slot levels in the narrow Wizard3 profile. Wrong-actor and wrong-level planted debits fail despite equal totals. Its observer is registered in `test:formal-engine-controls`. Other pools, classes, free casts, and incapacitating cancellation remain uncovered. It is not native or MCP qualification.

The [readied-slot report](../fuzz/readied-slot-resumption-report.md) separately records historical #1716: a readied Orb interrupts slotted Grease and another slotted Shield is wrongly offered, even where a later answer refuses. The cantrip-root control can use its slot. An incorrect offer is distinct from two completed expenditures or irrecoverability. Spells.md:167 supplies the one-slot restriction. No current fix/status or required reservation representation follows.

## Movement and owed attacks

**RAW exercised in production code.** [Actual Animate Dead and Plant Growth casts](2026-12-29-movement-orders.md) distinguish ten feet costing forty from five costing twenty. Animate Dead creates an Undead from bones. It does not revive a Stable creature. Authority is spells.md:386,4135. The caller supplies geometry and commands.

**Project ruling/extension exercised in production code.** [Two reactors](2026-12-29-two-reactor.md) retain a second provoked attack when the first prevents movement, but remove it after Unconscious. A160/A157 decide queued attacks and route cancellation; A194 supplies geometry. The [OA timing sentence](../../../../.references/srd-5.2.1/playing-the-game.md#opportunity-attacks), playing-the-game.md:1100, alone does not decide this conjunction. Wrong-responder refusal/retry and lost-attack/wrong-payer plants are reached. Simpler movement MBT remains distinct.

[Wave10](2026-12-30-wave10-mounted-interruption.md) separately casts and mounts Find Steed and Phantom Steed before lethal mount-targeted OA. The former disappears; the latter remains dead and fading until its deadline. Canceled travel is not charged. A160/A213/A223 add route/rider detail to spells.md:2316,4076 and playing-the-game.md:1108. Native cannot express the full case. Polymorph on a mount remains optional stress, not another qualified result. No product defect was found by that pair.

## Caller and payment

**Synthetic stress in model and runtime.** [Wave13](2026-12-30-wave13-nearest-caller.md) gives a Goblin Balor's LR trait. Scimitar, Hellish Rebuke, and LR nesting retains Rebuke's half-damage question and outer tail. [NearestCaller](../NearestCaller.lean), `resistance_returns_to_burn`, is scoped to that actual return. Wrong outer subject is refused before retry. A reached premature-return plant loses the caller at equal HP/prices. Component authority is spells.md:3129–3134 and monsters-A-Z.md:922.

The canonical Dragon stops at unsupported Cold Breath admission, with no runtime history. The fixture uses `spellcasting`, not Pact Magic. Identical occurrence tokens are not exposed. [Wave14](2026-12-30-wave14-cost-audit.md) groups duplicate cost assertions: exact first-level Rebuke payer/debit was already observed. All-owner conservation and higher-level Rebuke after LR remain unqualified. Removing the invented grant removes the demonstrated deep history.

## Refusal and retry

**Project ruling/extension, historical runtime defect.** [Wave16](2026-12-30-wave16-continuation-retry.md) sends `[order, invalid]` after paid Shield. At `fc97aeaefa`, the returned question repeats an order already retained. Split requests ask the next choice. [#1805](https://github.com/dearlordylord/5e-quint/issues/1805) is now closed/completed in metadata checked for this audit. No fix or current-head behavior was rerun.

Atomic last-request rejection and accepted-prefix recovery are different authorized policies. Both preserve earlier Shield and an order accepted by an earlier successful request. SRD defines neither batch rejection nor tokens. E1 direct preceding-owner retry returns `foreignTransaction`; replay accepts it. That candidate evidence is separate from #1805. Trace grouping does not decide partial acceptance. [ContinuationRetry](../ContinuationRetry.lean) proves native paid-prefix reconstruction, not Brutal, batches, or tokens. [ADR0010](../../../../docs/adr/0010-battle-pending-procedures-derive-from-execution-requests.md) cites this mismatch. Wave16 established neither full Oracle transport nor MCP reach.

## Fresh eligibility

**RAW exercised in production code for the condition gate; project ruling for timing and begun work.** Incapacitated bars actions, Bonus Actions, and Reactions ([rules-glossary.md:927](../../../../.references/srd-5.2.1/rules-glossary.md#incapacitated-condition)); Stunned includes it at1423. Divine Smite's Bonus Action follows a hit, spells.md:1877. A88/A190 distinguish new use from a begun hit.

[Wave19](2026-12-31-wave19-later-eligibility.md) cites real low/high-HP readied-Ray production tests: Smite stays displayed but starting its casting is refused when incapacitated. The **synthetic stress** Lean response causes Stunned and instead omits the offer. Its public histories retain payments and original damage. A reached admission-bypass plant adds Smite wrongly. The rejected native Stunning Strike/Dodge candidate is no evidence. Smite Quint already has the condition gate; suspension MBT has no such dimension.

## Automatic progress

**RAW exercised in production code and repaired model.** Stable means no Death Save while Unconscious remains ([playing-the-game.md:1235–1247](../../../../.references/srd-5.2.1/playing-the-game.md#stabilizing-a-character), [rules-glossary.md:1335](../../../../.references/srd-5.2.1/rules-glossary.md#stable)). Heroism grants Temporary HP at turn start, spells.md:3160. [Wave9](2026-12-30-wave9-stable-public.md) closes the public Stable path and Heroism comparison. [StableFiniteTraversal](../StableFiniteTraversal.lean) and [StablePhaseRelation](../StablePhaseRelation.lean) bound finite supported phase traversal. Waves2–8 staging is superseded. Arbitrary recursive Reactions remain unproved.

**Project ruling/extension exercised in production code.** [Undead expiry/default Dodge](2026-12-29-movement-orders.md) uses A216, turns-conditions-and-life.md:69–79. SRD spells.md:388 gives default Dodge/commands, but A216 places Dodge after Heroism's start work and decides expiry. Reaction remains available. [Two Hounds](../start-turn-reaction.md) uses A219, space-sight-movement-and-areas.md:239, for multiple-Hound order/targets. Faithful Hound's bite is spells.md:2239. A readied Ray interrupts the bites. The real parent/repair comparison supports existing PR1770, not a new or released-master regression. Source-turn MBT omits this Reaction composition.

## Independent applications

**Synthetic stress.** [Wave18](2026-12-31-wave18-effect-order.md) and [EffectOrderLaw](../EffectOrderLaw.lean) require explicit separation, fixed eligibility, and observation after both applications. Their shared-name +3/minus3 tie uses synthetic ranking. Production A81 compares signed AC changes, so these are not an equal-potency production tie. Full question/provenance equality and arbitrary reordering remain unproved.

**Project ruling/extension exercised in production code.** Separate Guidance tests directly insert overlapping effects with skill choices and duration600. A79 selects before skill matching, so an older Stealth bonus can be suppressed on Hide. This is not a public legal two-caster history. Authority is spells.md:254,2980–2982 and A79/A81, spells-items-weapons-and-classes.md:93–99. Existing combining/AC witnesses do not establish paired-composition MBT.

## Departure and deadlines

**Project ruling/extension.** [Wave27](2026-12-31-wave27-departure-deadlines.md) separates A33 permanent removal from A73 retained-dead clock passage. Native effect-installing actions are synthetic. Its omitted-end plant changes the survivor's next attack from damage to miss. Production separately inserts low-level timers and casts real Heroism. The survivor's deadline and unrelated Concentration remain. Shield duration is RAW, spells.md:4915. This is not end-to-end authored RAW timer admission or proof that removal equals retained death. Existing departure/dead-turn owners do not compose this deadline conjunction. No new Quint bridge follows.

## Other useful boundaries and actual use

- **RAW exercised in production code.** [Concentration replacement](../fuzz/concentration-replacement.test.mjs) checks the old effect ends when replacement casting starts, even if Counterspell cancels the new spell. Authority is rules-glossary.md:455. Historical #1454 reproductions and retained-effect plants differ from clean preservation controls. This is separate from damage cleanup and target lifetime.
- **RAW exercised in production code.** [Damage and Concentration](2026-12-29-concentration-reaction.md) distinguishes positive damage absorbed by Temporary HP from genuinely zero damage. Rules-glossary.md:457 requires the former save; Unconscious cleanup follows453,459,1507. Historical redundant-save #507 paths are not full agreements or fresh defects. Rebuke MBT omits Concentration.
- **RAW exercised in production code for rejection; model-only fault.** [Bardic awareness](../bardic-awareness.test.mjs) and roadmap F80 reject an Unconscious ally and preserve the conscious control. Authority is classes.md:856 and rules-glossary.md:1517. The gate-removal fault is native. Necessary awareness does not establish all range, sight, or hearing admission.
- **Project ruling/extension in a runtime research comparison.** [BEDR's Ready opportunity](../../../../docs/design/battle-execution/README.md) survives Whispers and a missed OA at equal HP and spent Reactions. A private event-discard fault loses the question. The intact path declines Ray, so release is not checked there. Spells.md:1836–1850 and rules-glossary.md:1203–1208 supply components. ADR0009/0010 use this observation without proving a required stack or event log.
- **Project recovery contract.** [Cold public recovery](../../../../docs/design/battle-execution/recovery.md) retains two-Ray caller choices and costs, declined Rebuke, and one Second Wind, through both tool surfaces. Accepted Rebuke, power loss, races, and input-log-only recovery remain outside that record. ADR0009 cites it. This is historical MCP evidence, not a new run.
- **RAW healing with project begun-work semantics.** [BEDR's current-world comparison](../../../../docs/design/battle-execution/README.md) retains real Vampiric Touch and readied Ray, leaving caster17 rather than stale21. Spells.md:5744–5760 supplies half-Necrotic healing; A190 preserves the begun hit. Duplicate healing or a foreign amount in a private adapter are candidate/interface faults, not ordinary product bugs. Invented ward/link examples add no RAW support.

Documented use is narrow: BEDR's corrected Shield inputs and second AC; ADR0009/0010's cited observations; the Ready ledger observer; the Stable scheduler repair; and Wave22's narrow Lean source-install hook. Later response-ownership proofs remain authoring evidence. Production imports none of these Lean proofs. Known historical defect/status labels are pinned to their reports. Only #1805 metadata was freshly read for this synthesis, without repair qualification.

## Remaining decision

Useful checks survive without invented abilities where real rules or project contracts still apply: recheck a hit, read the final save, retain the exact owed question/payer, separate a turn from permission to act, and end Concentration effects. Stronger synthetic histories and conditional ownership theorems do not become universal guarantees.

No new experiment is justified merely by this inventory. A future real-rule lifetime or deferred-payment question first needs a canonical admitted source, a lawful interruption, and an uncovered consequence. A convenient pause or another invented trigger supplies neither. This synthesis finds no new product defect and selects no architecture. It performs no MBT, readiness qualification, research-volume measurement, or strategic scoring.

Wave30 checks are documentation formatting, local targets/anchors, exact source citations, fresh-reader recovery of a real case and a synthetic limitation, and independent nonauthor review. The raw audit outputs, commands, source pins, review, and publication are recorded in receipts/30.md. The historical reports and their raw commands remain unchanged. Prove It Works selects direct evidence and reader retrieval. Separate Before Serializing Shared State gives auditors separate output directories and leaves one source writer.
