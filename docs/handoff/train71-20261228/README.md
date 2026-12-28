# Train71 — Suggestion and selected charm dispelling

[123 exact source paths](source.json) bind frozen source f974381466bae492c4732f765ba78122e7829c0b, tree ff40f47004a3af2d70ca73d9154be41e18809dca, on landed master abb0b82fd92e83410539a5c20b6911bfd1464fa3. This documentation branch adds evidence only; its commit is not the product qualification head.

Suggestion now asks the table whether its target can hear and understand the caster, applies Charmed after a failed Wisdom save, and offers a no-cost report that the suggested activity is done. Damage from the caster or an ally, a completed activity, loss of Concentration and Dispel Magic end the appropriate effect. Dispel Magic also reaches Charm Person and Charm Monster while preserving other targets of the same casting.

Integrates #1715 and the documentation-only #1673; author heads remain unchanged. This is `profile-subset-supported`. A211 and A212 record the table judgments and target-specific dispelling interpretation. The Core procedure migration remains proposed; the documentation records historical paid-hit experiments, not a production migration or a new performance result.

Qualification on the composed source:

- Early root lint, one workspace typecheck and complexity pass. **18 complete files / 610 passing test cases** include runtime253, Surface313, MCP contracts22 and public-play files22. The latter contain **20 played scenarios and two recorder checks**, on both regular and ChatGPT SDK/InMemory tool surfaces: completion, a successful save, Shield in the middle, caster/ally/other damage, target/effect dispelling and wrong-answer cancellation; Charm Person target preservation and Charm Monster DC14 are also played. These counts are test cases, not complete spell capabilities.
- Source-off: removing completion offers causes six played failures plus a downstream recorder failure while ten neighboring cases pass; exact restore17PASS. Removing charm recognition causes four played failures plus a downstream recorder failure; exact restore5PASS. Ordinary Dispel replay passes both while the charm branch is disabled and after restoration. Full source/Git/index/dependency/shared guards pass after restoration.
- Canonical focused Rust MBT passes one test with seed0x7171,32 traces and at most14 steps each. It compares offered actions, saves, damage and effect ending with the model; this is bounded sampling, not an exhaustive or eight-hour public play.
- Public `pnpm regenerate` twice: all14 stages child0/0,356.732s and348.440s. FIRST controller78 deliberately required candidate review; only two lifecycle-manifest input provenance hashes changed, both independently accepted and committed normally. SECOND controller0 left all source/report bodies equal,32 report digests unchanged. All45,444 source-body copies were independently rehashed; this is four snapshots of11,361 files, not45,444 distinct source files.
- Ordinary native7.0.2 API:480 BASE+480 candidate physical declarations,417 same/63 changed/no added or removed paths. Both independent actual CODE/RULE reviews accept the common inferred-type fanout and only measured bytes/content ledger fields. Original candidate child1/cacheMISS is retained. **Fresh strict finalf974 confirmation: child0/controller0/cacheMISS/matchesReviewtrue, all480 bodies equal the reviewed candidate**, empty diff and full physical guards unchanged. The normal join with landed master70 changes no source body, so generation/tests were not repeated for Git metadata.

Independent source CODE and RULE reviews accept the bounded source. Independent API CODE and RULE reviews accept all63 actual declaration changes; they count emitted files, not63 capabilities. Separately measured aggregate MCP snapshot headers and one Rules report digest were reviewed before normal commits. The first generation candidate changes only two input provenance hashes in the lifecycle-owner manifest; independent CODE and RULE reviews accept this attribution correction, which adds no new proved-rule or runtime claim.

Limits: the table judges the suggested words, their 25-word limit, achievability, harmlessness and pursuit. Turns are not otherwise forced beyond Charmed. Ready and Extended Spell are unsupported. The engine consumes asked sight/range facts without comparing them to a Blinded caster or a numeric distance. Other spell conditions such as Hold Person and Dominate Beast remain outside Dispel Magic coverage. Stored Glyph behavior is runtime-tested, not established by these public plays. This does not claim every menu combination, every spell, whole #1349 or a general Core procedure implementation. Exact final source is `f974381466bae492c4732f765ba78122e7829c0b` on landed master `abb0b82fd92e83410539a5c20b6911bfd1464fa3`. Canonical exact-head CI and landing remain pending in [integration PR1725](https://github.com/dearlordylord/5e-quint/pull/1725).

Independent full [source CODE](reviews/source1715-690-code.md), [source RULE](reviews/source1715-690-rule.md), [API CODE](reviews/train71-api-code-review.md), [API RULE](reviews/train71-api-rule-review.md) and [shipping verdict](reviews/train71-shipping-verdict.md) retain limitations and exact input bindings. Documentation-only source1673 reviews are beside them. [Original early failure](early-original/) and [resumed owning checks](owning/) retain raw argv/cwd/exits and complete-file Vitest JSON. [Source-off](sourceoff/) includes exact omission patches and every failure/control result. [Focused MBT raw output](mbt/public.stdout), [generation pair](generation/pair-verification.json), [complete declaration diff](api/complete-declarations.diff) and [strict final confirmation](api-confirm/root-verification.json) retain actual results. Report/snapshot/provenance reviews remain separate from execution claims.

The first materialization attempt returned controller1 because the Rules report digest was stale, while the unit-profile producer succeeded; that failure preceded generation, was retained and resolved by a reviewed digest-only commit. Original early MCP contracts had four aggregate snapshot-header failures and eighteen passes. Only failed/remaining stages were resumed after the reviewed four-header correction; lint/typecheck were not rerun for unchanged inputs. The API candidate's child1 is not the strict final success.

Public reproduction uses the frozen source and project toolchains:

```sh
pnpm --silent plan:verification --base abb0b82fd92e83410539a5c20b6911bfd1464fa3 --typechecks workspace
pnpm lint:oxlint
pnpm typecheck
pnpm check:complexity
QUINT_SEED=0x7171 MBT_BACKEND=rust MBT_TRACES=32 pnpm mbt packages/battle-runtime/src/suggested-activity.mbt.test.ts --maxWorkers=1 --no-cache
pnpm regenerate
pnpm regenerate
pnpm declarations:diagnose --out /tmp/fresh-train71-declarations
```

Actual full-file argv appear in owning child receipts. Typecheck execution used the unchanged workspace under-broad command inside its existing owned lease. Stage durations count one execution, not a measured speedup. [Provenance](provenance.json) gives original and published SHA256 for each artifact. Private absolute paths are replaced with explicit non-runnable placeholders; those substitutions do not create portable runnable wrappers. Helpers, dependency/source archives and full declaration bodies are omitted. The physical declaration manifest and independently reviewed complete diff remain available. Historical setup/helper failures are retained, not relabeled as product failures or success.
