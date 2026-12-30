# Readied Orb interrupting a spell

Wave 4 distinguishes lawful Shield during Acid Splash from #1716. When Shield prevents the Orb hit, the Grease path refuses Shield immediately and preserves its resources. Declining that refused attempt then finishes Grease. Acid Splash permits Shield and completes its own damage. The Wave 3 tests below remain historical evidence.

## Wave 3: paid Shield blocks Grease resumption

The existing #1716 Shield admission defect also blocks settlement. After A pays for Shield while A's Grease is interrupted, a lawful answer to B's readied Chromatic Orb damage is rejected: `staleSubject: This turn has already expended a Spell Slot.` A retains the paid Shield, but Orb damage and Grease do not commit. This proves a blocked continuation, not two completed slot expenditures or an irrecoverable session.

Three matched controls complete. No production behavior was changed.

| Supplied history | Observed result |
| --- | --- |
| Orb hits Grease caster A; A accepts Shield | A slots 2→1, Reaction spent, AC12→17. Attack20 still hits. Damage [1,2,3] refuses at Grease resumption; A stays HP20, Action unspent, Orb damage still pending. |
| Same hit; A declines Shield | Orb deals6; Grease completes. A HP14, slots1, Action spent, Reaction available. |
| Orb hits other defender C; C accepts Shield | Orb deals6 despite AC17; Grease completes. A and C each spend their own single slot. |
| B declines release | Grease completes. B retains its previously paid held spell, Concentration and Reaction. |

B actually Readies the offered first-level Chromatic Orb on B's earlier turn. That spends B's Action and one of two slots, and begins Concentration. Release spends B's Reaction, never another slot; a completed release clears the held spell and its Concentration. Characters use the existing SDK-supported Wizard3 sheet profile with catalog spells, two first-level slots, HP20 and AC12. No state, spell records, resources or pending continuations are fabricated. This is a supported test profile, not a complete character-creation workflow claim.

## Rules and source

SRD `spells.md:167` permits only one slot expenditure to cast per turn. `rules-glossary.md:1208` pays Ready resources when cast, then releases with a Reaction. `spells.md:968–983` supplies Orb's attack, damage and leap rule; distinct dice1,2,3 avoid a leap. `spells.md:4909–4915` supplies Shield's hit trigger and +5 AC, including this attack. The actual asked attack bonus is5: natural15 gives20, exceeding both AC12 and17. `spells.md:2891–2905` supplies Grease's failed Dexterity save and Prone effect. The actual failed save uses natural2.

The failed-save window in `packages/battle-runtime/src/battle-reducer/spells-resolve-save-gates.ts:849` opens before its resource payment. `spells-resolve-resources.ts:255` then refuses the original Grease after Shield has marked A's slot expenditure. The public transaction API runs through `Battle.transact`; the adapter's `bad-dice` classification is not the owning rule reason. The exact runtime reason above is retained.

Every supplied input, requested fact, accepted runtime operation, detached state and pending frontier is saved. The refused lawful damage and wrong-dice control preserve the full state, session identity, pending identity/payload and accepted fold. Thirty scripted inputs include those two refusals; 34 accepted runtime callbacks include automatic table facts and are not 34 player commands. The four histories are four unique scenarios; a final provenance-only rerun adds no unique coverage.

## Observer scope

The native oracle grammar has neither Ready nor Chromatic Orb. There are zero native executions and zero paired native/SDK histories here. No replacement translation was added.

The existing adapter also attributes nested readied-release target facts to the interrupted actor. This probe supplies the actual requested caster B, target, source procedure, exact30-foot distance, no cover and checked empty nearby-enemy list directly through the returned hole. Raw requests and answers retain that lineage.

The reaction fold previously falsely rejected this returned Ready choice because it projected only `responderId`/`reactorId`, while Ready returns `readiedSpellCasterId`. The narrow formal-only repair reads that field only for `releaseReadiedSpell`. Valid admission remains explicitly `payment:releaseReadiedSpell` uncovered. Forged responders and unrelated commands carrying that field still fail. Generic resource/cast profiles are also uncovered for these Wizards; explicit slot, Reaction, Action, HP, Concentration and held-spell assertions provide the scoped evidence. No new generic Ready payment law is claimed.

## Verification and reuse

`readied-slot-resumption.test.mjs` passes the four-history matrix. Three ephemeral source faults each reached its owning branch once and triggered its intended assertion: free Ready payment, free Grease payment, and retained held spell after release. Clean source is never edited by fault builds. Focused `reaction-ledger.test.mjs` and `accepted-ledgers.test.mjs` pass, including the valid Ready shape and two admission negatives.

Checkout: `0478df51542fe2840ab621ca83c945c704ea0a89`. Reused production engine was built at `8158f86cc8788d4a13c3598961eedd832304cf08` (stamp `8158f86cc`), SHA256 `65a8e9eb93ebbea8f88319033e0ee3a96b636596620844ae055465c422f26c26`. A 9,574-file production/SRD/build-input manifest and empty commit/working-tree deltas establish unchanged inputs. This is reuse, not a new build. Fresh GitHub reads leave #1716 open with no comments; this is further evidence for that issue, not a newly deduplicated issue. Local production changes since the engine build are empty. No seeds, full collection, Lean gate or native scenarios were rerun.

Evidence: `/tmp/lean-day29/wave3/regression/provenance.json`, `production-inputs.json`, `final-clean/`, and `run-5/` (three reached faults). The final clean source SHA256 is `a70844bcd68002992dd1afe86560632eac12680707bc1f6fbf4ca65f0ade91ce`. Faults ran source `3ac7c1591a204faaa055b06088403f46dd1d86c795983b7902c5ae0d7ba14d01`; only shared-dependency fingerprint paths were subsequently added. The final clean four histories are byte-identical to run5 in full, with no excluded fields. All final clean before/after fingerprints match.

Five initial harness invocations are retained: three setup/observer failures; one clean matrix followed by an invalid fault plant (zero hits, not credited); then the passing matrix and three reached faults. The sixth invocation runs only the final clean matrix for the fingerprint-path edit. These attempts are separate from behavior counts and from exploratory discovery.

To rerun from the repository root with the retained engine:

```bash
source scripts/resource-lock-owner.sh
export DND_REPO="$PWD"
export ORACLE_ENGINE="$PWD/formal/lean-battle-core/oracle/.engine/engine.mjs"
export READIED_SLOT_EVIDENCE=/tmp/readied-slot-evidence
with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm exec node formal/lean-battle-core/oracle/fuzz/readied-slot-resumption.test.mjs
```

## Wave 4: slot-free root and the earlier refusal boundary

The goal was to separate the root caster's current-turn slot obligation from the readied caster's earlier payment. `--neighbor` adds three completed Acid Splash controls and a Grease refusal/recovery case. The high-hit Grease history repeats #1716 and receives no new coverage credit.

| Root and Orb hit | Shield outcome | Remaining work |
| --- | --- | --- |
| Acid Splash, 20 | A pays first slot; Orb still hits AC 17 | Orb 6 then Acid 4 commit; A HP 14, B HP 16. |
| Acid Splash, 20; decline | No Shield payment | Both damage steps commit; A retains 2 slots. |
| Acid Splash, 14 | Shield stops Orb at AC 17 | No Orb damage roll; Acid 4 commits; A HP 20. |
| Grease, 14 | Shield attempt refuses; A retains 2 slots, Reaction, AC 12 and exact pending decision | B's accepted release remains Reaction-spent/slot 1. Declining Shield then permits Orb 6 and Grease to complete. |
| Grease, 20 | Known paid Shield; later Orb-damage answer refuses | Original blocked anchor; no completed second slot expenditure. |

Both rolls use the actual asked bonus 5: natural 15→20 and natural 9→14. SRD `spells.md:95` casts cantrips without slots. Acid Splash at 275–286 is a Wizard Action cantrip with a failed Dexterity save and 1d6 Acid damage at Wizard 3. Ready and Shield rules cited above apply unchanged. Toll the Dead was excluded during discovery because it is absent from local SRD.

The first changed declaration is the expected root spell identity. At the failed-save interruption, production has no pending slot marker for either root. Grease's missing reservation explains the path, but a particular reservation representation is not an SRD rule. The first player-facing eligibility error is offering Shield to the slotted Grease caster; Acid Splash legitimately permits that first slot. A later refusal does not erase the invalid offer.

B's Ready commits B's slot marker on B's turn in round 1. Starting A's turn clears that marker while the round remains1; Shield commits only A's marker. A refused Shield attempt adds no marker or debit. The low-hit pair locates an earlier transaction boundary: preventing Orb damage resumes Grease inside the Shield decision, so the whole Shield attempt rolls back. The high-hit path commits Shield first and refuses at the subsequent damage answer. Only the low-hit branch demonstrates recovery through an actual decline and completed Grease.

Five histories contain four completed roots and one repeated blocked anchor. Their 43 scripted attempts include 2 refusals, leaving 41 accepted external calls; 51 accepted runtime callbacks include automatic facts. Full detached state, pending identity/payload and accepted-fold identity remain unchanged on both refusals. Native Ready/Orb grammar remains unsupported; no paired agreement is claimed.

One new ephemeral fault wrongly applies the per-turn slot gate to a slot-free root. All 4 internal hits identify A, Acid Splash's actual procedure and resource `none`; the final Acid answer refuses instead of completing. This is one intervention, not 4 player failures. `/tmp/lean-day29/wave4/resumption/` retains discovery, raw failures, lineage and input reuse. A 9,574-file hash recheck has no changed production inputs; engine `65a8…` remains the `8158…` build, distinct from checkout `d1b8601`.

Use the guarded command above with `--neighbor`. No full collection, seeds, production edits or native build was needed. The useful result is the refusal/recovery boundary and lawful cantrip contrast, not a new production defect.

The neighbor and legacy modes also pass through the independent Ready observer from commits `b24a7a0` and `3864598`. A, B and C must remain covered. B has exactly one Ready payment; release and completion counts follow each accepted history. The legacy reaction fold's uncovered Ready payment is not treated as agreement: the separate Ready law supplies this scoped coverage.

Legacy qualification exposed an observer false positive: declining B's offered release can settle A's original Grease in the same decision. The narrow correction verifies that actual declined offer and its mechanical root continuation. The failed run remains at `integrated-default/`; corrected four-history qualification and all three old source faults pass at `qualified-default/`. Missing Ready payment, missing Grease payment and retained held spell now produce the exact independent `ready-resource` findings for B, A and B respectively.

The final neighbor results are at `qualified-neighbor/`. The same gate-fault engine completes the reused Acid-decline control with zero hits, separating A's current-turn slot payment from B's earlier payment. Full mechanical blocks from all five histories match the earlier successful neighbor run, including steps, accepted callbacks, requested facts, root offer and eligibility. Observer profiles are compared separately because the observer changed. `final-provenance.json` records exact source and dependency hashes, engine reuse and counts. No runtime or observer failure was suppressed.

Independent final execution passed both modes. All 14 raw case files across 7 execution modes were byte-identical to the qualified runs, including source-fault cases. The audit is `independent-evidence-audit.json` in the evidence directory.
