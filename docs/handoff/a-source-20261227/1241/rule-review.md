# Independent RULE review: #1241 finite Concentration

Verdict: **ACCEPT SOURCE CHECKPOINT ONLY**. No rule/issue defect found in the reviewed delta. This verdict does not establish played behavior, passing checks, PR eligibility, or completion of #1241.

Reviewer: independent `/root/1241_final_rule_review`; wrote none of the product changes. Static read only. No tests, compiler, analyzer, installation, generation, remote job or Git mutation was performed. Only this review artifact was written.

## Exact source reviewed

- Worktree: `https://github.com/dearlordylord/5e-quint/tree/57c090b735fb0815ddb4790651167aa2f34872f6`.
- Parent: `0ef48bcbfd7a219d9a87cdf262ae46616f6ef37f`.
- Authorized candidate-final.patch SHA256: `1d6ecda418145a782d82798c53509a2bc6c17e85d17e8d0334e019f7dfc3306c`.
- Actual `git diff HEAD --binary` SHA256: `d1763fd14e5257c5dcd03a0d75031960d2da3e18db32997481da19503a321223`.
- source-manifest.json SHA256: `c4e1fbdcd05d61e6b169c8f8dfa6f1bee9c8b92cd0575b3924eeb63e7c329091`.
- All 82 manifest entries independently rehashed with zero mismatches. These count 21 production paths, 55 tests, six helpers. Actual changed paths: 79; three current Quint tests intentionally unchanged. Those are file counts, not executed scenarios.

Read current worktree CONTRIBUTING.md and ARCHITECTURE.md; exact source-only clearance 20261227-1557-integrator-to-a-1241-source-clearance.md; original GitHub #1241 title/body; finite-renewal-contract.md, manifest-final.json, candidate-final.patch, resolution-report.md and protected-incoming-witness.json. Reviewed the complete 79-path source/test delta and relevant current admission/resource-spend/concentration-break/round-tick/occurrence-allocation dependency bodies. The prior SOURCE-PREP review was context, not this verdict's substitute.

## Rule and behavior assessment

Original #1241 requires the listed spells and their caster's Concentration to end at their maximum, prohibits constructing maximum-duration Concentration without its duration, and calls for Bless one-minute and Shield of Faith ten-minute round tests. Local SRD 5.2.1 rules-glossary.md Concentration (451 onward) makes maximum duration binding. spells.md entries Bane (688), Bless (800), Calm Emotions (901), Faerie Fire (2213), Guidance (2973), Heroism (3151), Resistance (4623) state one minute; Protection from Evil and Good (4436) and Shield of Faith (4917) state ten minutes. The shared conversion continues using existing elapsed-time units. No spell-specific rule is newly invented in Core.

1. The shared Concentration expiration type and both corresponding codecs now require durationTicks. Bare failed-save `"concentration"` is removed from vocabulary/codecs/producers. This addresses the actual omission rather than supplying an arbitrary fallback lifetime. Unsupported/noncanonical Concentration duration facts return null/empty admission, rather than an indefinite effect. Roll/scalar profiles use their already-admitted canonical duration; timed effects retain their timed arm.
2. Bless/Bane/Guidance/Enhance Ability roll effects, scalar speed/AC effects, Calm Emotions immunity, Heroism immunity/turn-start Temporary HP, creature-type protection, Resistance and save-gated producers now retain the authored finite maximum. Current priced-material signature guard in roll-modifier and 1238 scalar slot-origin arithmetic are untouched by the finite hunks. No new targeting, material payment, geometry, slot scaling or spell coverage is asserted.
3. The existing duration cohort and tick machinery remains authoritative. Duration decrements preserve effectRef; expiry identifies the existing caster+procedure source and removes matching Concentration effects/Concentration through the current teardown. No second scheduler or reset-on-answer clock is introduced. sentAnswerIssue still returns invalidFill before missingInitialHoles. Current cast checkpoint, castOn and Reaction continuation bodies remain outside the changed finite hunks.
4. Object-only Faerie Fire now allocates one caster-owned spellConcentrationDuration occurrence even without creature effects. An outline stores that exact concentrationEffectRef plus caster/procedure. After duration ticks it copies only that occurrence's remaining expiry; absence of the matching occurrence removes it. It cannot acquire another caster's or a replacement cast's remaining lifetime merely by sharing the spell identity. The normal resource-spend path breaks prior Concentration before recasting; existing breakBattleConcentration also removes that caster's outlines. Existing snapshot-derived lighting follows remaining outlines. No duplicate object timer was added.
5. The extracted withSpellConcentrationDurationEffect preserves the preexisting failed-save allocator's replacement predicate and allocation semantics. Current source resource/admission paths remain responsible for starting Concentration and paying resources. The new Faerie Fire clock is allocated after validated save outcomes and successful resource spending, not while waiting for an answer.
6. Existing tests/helpers receive explicit synthetic or rule-derived finite maxima without weaker damage, target, visibility, payment or teardown assertions. The three newer real Quint lifecycle tests remain byte-identical; obsolete synthetic fixtures are not resurrected. New tests specify Bless 20 turns / Shield of Faith 200 in a two-creature battle, mandatory codec/type fields, object-only/mixed-target expiry, caster separation and recast occurrence separation. MCP tests describe both surfaces and end_battle, answering offered holes; source review of those tests is not evidence that these games actually ran.

## Findings and remaining limits

No new blocking rule finding in this source checkpoint. No old-save compatibility is required or requested.

All runtime/owning types, focused suites, source-off controls, Quint/MBT, generation/derived schemas, API review and actual both-surface play remain **NOT RUN** for this successor. In particular, written assertions do not prove Bless round11 / Shield round101 consequences or Faerie Fire object cleanup has executed. Existing known menu/profile limits are not waived. The source-only permission excludes PR/READY, registry/approval/pins/schema/API/known edits; this review adds no such permission and does not close the original issue.

## Rehashed source inventory

Each hash below binds actual reviewed file bytes; the manifest defines category and byte size.

- `packages/battle-runtime/src/active-effect/expiration-codecs.ts` — `b43c608593b89416da935080516b380065678d8d249950427a7136314eab0d5f`
- `packages/battle-runtime/src/active-effect/expiration.ts` — `c4ac4897066ad2fcc4f131db356b6c87034371ad44c7fc7c1e67456835eaeebc`
- `packages/battle-runtime/src/active-effect/template-codec.test.ts` — `a113b179afc45713d376ea6894334da26a4626ba11a24f23c211042a2a9d9e70`
- `packages/battle-runtime/src/attack-roll-attacker-sight.test.ts` — `0b55fccc9cddd1cd4dccea74edcd6400a1400504045119adbd3c484240c07ac0`
- `packages/battle-runtime/src/battle-complexity-route-boundaries.test.ts` — `0dd026d0f9b89599e24cb332c0a31729ebca8cc9b03796c6e74e3169c4d1ca34`
- `packages/battle-runtime/src/battle-departure-listing.test.ts` — `a549a5848d2112caf77fd28f4c596fa4bd8e3d15555264ef93e365deea5e5b4a`
- `packages/battle-runtime/src/battle-departure.test.ts` — `825c61bcd5f635d7384ac37cdfb364fd0614772f794f6ad903c974ad522b2888`
- `packages/battle-runtime/src/battle-departure.ts` — `86bae7c7c1fed3c43e0bbb04c12ef8d0b2f1c7250050a3884216373af8a5fa34`
- `packages/battle-runtime/src/battle-reducer/codec-building-blocks.ts` — `e1933f2f9077ea28ee5cce15b35afaeccfead12819404b1274bd9aec58c1df9e`
- `packages/battle-runtime/src/battle-reducer/damage-helpers.test.ts` — `3a6c9f4a4ab05f293eacc588e1d68dda5a0b322e7a08096c284a7491643f99da`
- `packages/battle-runtime/src/battle-reducer/spell-concentration-duration.ts` — `658cab00ef69b3c8dae909e34e550ecca174e284ba9ee5539fd1f44529e0fe69`
- `packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/_save-gate-helpers.ts` — `a706c9e90a2bf9935e09a9b6ecd7f6725bdffb0780c0892a35200c251269adc2`
- `packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/after-hit-save-gated-condition.ts` — `1eefd21b70d8e7068de56c37f3a132395a573175bcfb24712823bdb691b0e485`
- `packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/condition-immunity-turn-start-temporary-hit-points.ts` — `de884360453e8c9d7043bd242704e95e80aed110ce34a8506013183d65ffceb9`
- `packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/creature-type-protection.ts` — `395766f9a0d98317a97cc4b8878bf412ea08e2247b454b8df0e6773ff5907806`
- `packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/damage-reduction.ts` — `8bfa59062306cee03f27a2d7c0338d444b843897ab16b5ae20320b6b966d0a10`
- `packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/roll-modifier.ts` — `accf6bc74abaff7f54ff53050b16ed05a3caf178b837cf2568602eef7d139f74`
- `packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/save-gated-attack-roll-advantage.ts` — `2b7bdfa6fbc49473d49d219990f7c1712fa7095597f3f4df79f4dfd0b0665543`
- `packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/save-gated-condition.ts` — `3eecaf7081769929c999e850cd6724994bde0108a2cae5f76581434972d94948`
- `packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/scalar-buff.ts` — `8265867816a9351924d14163774d059a9cc2de3aac6a0ecf9c46bc27af0fbc64`
- `packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/spell-mechanics-admission.ts` — `3bb6b131fee4fed374ef169a29e17cc5da31fe42c3fe68b121377f9c60f32145`
- `packages/battle-runtime/src/battle-reducer/spells-active-effects.ts` — `1cfd66e6da6512b89300ccfb1d75ebbc5b475eac178783c875c6a7d643071fc5`
- `packages/battle-runtime/src/battle-reducer/spells-damage-fills.test.ts` — `1e152086675174f857a6fed4e4bc965675c7fd43074df9064e315273fabad3d4`
- `packages/battle-runtime/src/battle-reducer/spells-resolve-save-gates.ts` — `bff44f01841fcc46a8b48becb8dbe2a974a6e78b9f9de414c9702ee4811eb83a`
- `packages/battle-runtime/src/battle-reducer/turn-boundary-lifecycle.test.ts` — `212eacb642e05f7367ce7387068687c97b9fceddb56d0071dd7f088975f9603a`
- `packages/battle-runtime/src/battle-reducer/turn-boundary-lifecycle.ts` — `dc3f695c3eb38f426ec16e5dec4563de0b3d3a2ac9179d8a7b4b2c36bfc1350a`
- `packages/battle-runtime/src/battle-runtime-armor-class-collector.test.ts` — `edf00cb8e307a3538ef4f1a8d8516180db0d559aba9dcb867407bc465ea91954`
- `packages/battle-runtime/src/battle-runtime-attack-roll-mode-collector.test.ts` — `cd54e3ec66a85e4dddaba86bacb54f316c0d73d372d2baa7e6c24ffb52b23cf2`
- `packages/battle-runtime/src/battle-runtime-attack-rolls-and-damage.test.ts` — `c6f3ea402c76ed5178758c0ca28e0390b0cd4266cb97c5c23183e241e31dcdae`
- `packages/battle-runtime/src/battle-runtime-deflect-attacks.test.ts` — `0eb07c9fdae5b3d72e2cb51588836e6f13b394c7ec45499f925902660a98810a`
- `packages/battle-runtime/src/battle-runtime-eldritch-blast.test.ts` — `2902198c712f56e0f3f87ee811e7673be119aaca41a2487ea9de85d4441ffd7b`
- `packages/battle-runtime/src/battle-runtime-ice-knife.test.ts` — `101d508e5a0dd74d1d34e292b8b2a31a598217cc484496d820a16b0b9adcd8ea`
- `packages/battle-runtime/src/battle-runtime-mbt-driver-kit.test-support.ts` — `ba8ea7669c92ad6d2a89594fd83cf91e95363391012803eb8cc12ba27f151ae1`
- `packages/battle-runtime/src/battle-runtime-opportunity-and-light-attacks.test.ts` — `8cdafa1eaee3a2d1790ad279a1c7a26352766d0e2f6488d2a5b0d5301b3c898c`
- `packages/battle-runtime/src/battle-runtime-saving-throw-modifier-collector.test.ts` — `a334c6409a50edcf6f251803fa0d9935d77154e383b7ca801e4e29b975276309`
- `packages/battle-runtime/src/battle-runtime-stat-block-multiple-heads.test.ts` — `2749c9d2c7eaaeb659f20e07ff2865d583fd3d2ab33600ec3973d8314b907db0`
- `packages/battle-runtime/src/battle-state-execution.ts` — `5c43ea9681f8f7ef130546f0eb6d4a6fbd38fa425f1ff88d94207b4ddf83d2c5`
- `packages/battle-runtime/src/beacon-of-hope.test-support.ts` — `b278077ae46cf6215f6747ec6ee674009bfb1276af22f57fff5a6f869d857e03`
- `packages/battle-runtime/src/cloudkill-turn-boundary-movement.test.ts` — `3fcb9b653135278b9ff49991d64f8099fbae6c684f63eecd7193ec1d94e8b650`
- `packages/battle-runtime/src/concentration-break-teardown.mbt.test.ts` — `afee85a2fe1eaffbb503a31b8034d610dc7a4bcaa7f8a0f4c21f57e4b1a02e13`
- `packages/battle-runtime/src/dragonborn-breath-weapon-runtime.test.ts` — `de9cffc2680f1eebb610cc2ce19de0b9ee81dea930ba1e0e4196e0b8ead86339`
- `packages/battle-runtime/src/druid-lands-aid-area-save-damage-healing.test.ts` — `31bfdc6592a142ef79fe9d3f8dd98f167400eb16e586152938c86155ec3585b4`
- `packages/battle-runtime/src/finite-concentration.test-support.ts` — `b76c0f696fa0d16315196f2ec45a66b029424917e39d03b501fda2582e5f79a8`
- `packages/battle-runtime/src/finite-spell-concentration-duration.test.ts` — `2683e02b8fc6cc9bec0907cbbec93fb9f72a4e475c72de20eddf4abc78a8d965`
- `packages/battle-runtime/src/generic-illumination-binding.test.ts` — `aa51b168312ffc889e809a63937b5d2b98fad542b923546c6e36c208c8a68455`
- `packages/battle-runtime/src/haste-lethargy-lifecycle.test.ts` — `211dcb8b857161b197bf91d0f3c7aef5116c4e75b0f85dd0c28d9b54823f4459`
- `packages/battle-runtime/src/hellish-rebuke-reaction-spell.test.ts` — `21f16cbbfd353901b9011111f08f41bf55ea00de5c9aebc945a6e1015e50e6cb`
- `packages/battle-runtime/src/later-damage-resistance-die.test.ts` — `32ed3e04f4ab779018685b04c0fba376e64e67658ecaebc6c26b5ec065c57546`
- `packages/battle-runtime/src/moonbeam-movable-zone.mbt.test.ts` — `42cddaa451afb7ccbe9e78e1bfb068d950c40e536ce82cdd43ce25263cdb37b2`
- `packages/battle-runtime/src/procedure-execution/spell-execution-vocabulary.ts` — `7915c57753f8bccb4be9e4e9c68f5bd39756f16a6647d3b25a805943e67df8d0`
- `packages/battle-runtime/src/procedure-execution/spell-procedure-execution.ts` — `4a1b50aa918ab1da5f352f795e3c6cb309d8240401e820567972563951463e4f`
- `packages/battle-runtime/src/shape-shifting.test.ts` — `2a87930d98c186b57db8fd784796360aa487d23393cbdc3f707a2c291fd25b51`
- `packages/battle-runtime/src/sleet-storm-area-hazard.mbt.test.ts` — `9601c1bd12fa8cefe55486b67d6c7f8898d3375dee0a49f5161d55a13fb2ca5f`
- `packages/battle-runtime/src/spell-complexity-route-boundaries.test.ts` — `91870df6c475d5bbf84aa9a9b0e22910a9b749664d133360fcade0fd20e94d63`
- `packages/battle-runtime/src/spell-save-condition-procedures.test.ts` — `a3ccd19138c6e2191fa46f6baffeb32fb98f3eed913a4d8742f03851334a7d8e`
- `packages/battle-runtime/src/sr04g-spells-resolve-active-effects.test.ts` — `c905b3e5bb2088ff4a7b241dd1ad29aadac3aef5dbfdf65abbdb01c117303e01`
- `packages/battle-runtime/src/unit-profile-admission-beacon-of-hope.test.ts` — `f15b87efdeede06c140a11edb3b50df0115038bd9c5618202004b44cba5a5437`
- `packages/battle-runtime/src/unit-profile-admission-calm-emotions.test.ts` — `83e4ae02fd74a55069048bcd3cf69ec826a0f0c6552a69b19891cb7fa6d4426e`
- `packages/battle-runtime/src/unit-profile-admission-candidate-narrowing-spells.test.ts` — `5a40c5e4a6dd76f5ce7456fdbfddadc4db1d4e2776d23073b7eecabfea321f48`
- `packages/battle-runtime/src/unit-profile-admission-cleric-divine-spark.test.ts` — `5cfab2cd3ca3bfc4ecf66b4fba78932b2816fff1aac02359c845cf33bec08a32`
- `packages/battle-runtime/src/unit-profile-admission-cleric-turn-undead.test.ts` — `2f3245a4bdb651d785945b9282c1c633b1395d16526d007231de0d4441d15502`
- `packages/battle-runtime/src/unit-profile-admission-dispel-evil-and-good.test.ts` — `36fccc1a95db9e7c637a7085b126115a14a0854e73f0c2e6bb0e4e7e5b3a49b5`
- `packages/battle-runtime/src/unit-profile-admission-faerie-fire.test.ts` — `a821bfb8feda6537a1deda56422fd4969dd3d90bb4a042d195bbdf10e8049001`
- `packages/battle-runtime/src/unit-profile-admission-haste-positive.test.ts` — `3b5d67f1abcf4def5a8555a697115cccbacb4b01c86485426d0b2080a225c455`
- `packages/battle-runtime/src/unit-profile-admission-hideous-laughter-effects.test.ts` — `29e2dc7dad5770f5f5d6ef12aaaf2f32bfc3ef1f1da6903d224e3806ca4265c6`
- `packages/battle-runtime/src/unit-profile-admission-hideous-laughter-repeat-saves.test.ts` — `075519049813e8f913d31a53f12b860eb4833deb0683469861fcb4e442861145`
- `packages/battle-runtime/src/unit-profile-admission-hypnotic-pattern.test.ts` — `db46184678995d9c4146158c97a047c0e5445b0ef4ebe319bfb2d62e1df055da`
- `packages/battle-runtime/src/unit-profile-admission-insect-plague-area-hazard.test.ts` — `42b3bc9a03be57b254b0b12be66f350f3a56576e5bbd7b68378fe40586239b0f`
- `packages/battle-runtime/src/unit-profile-admission-protection-from-evil-and-good.test.ts` — `ef3a35cb82b22b7a7eb9445b5b1b417c7477f5c0219c034d54d20c1d95143298`
- `packages/battle-runtime/src/unit-profile-admission-revivify.test.ts` — `c6abf9a5bbeeb625e22220f06adccb65471546603719b87f0c3760bea7a165a0`
- `packages/battle-runtime/src/unit-profile-admission-roll-modifier-and-resistance-spells.test.ts` — `3523e10d8b5575d3e7bfa86de9c69c4c7f561ce0b6f4af16dcad607f7989582d`
- `packages/battle-runtime/src/unit-profile-admission-save-condition-spells.test.ts` — `8add89455ab7f898af5ea0bce3e898f1fcb9622ef8bf4756b75abab90d483819`
- `packages/battle-runtime/src/unit-profile-admission-scalar-buff-and-heroism-spells.test.ts` — `6ce8eb1797aad7f58502c5576f9500afbdfd8c311fde1b5c34e3eea3c737d6d1`
- `packages/battle-runtime/src/unit-profile-admission-sleet-storm-area-hazard.test.ts` — `d0d1c69936aa7d9df3f0724594e73aa62070f42dd59aee8c9c2c1af27021b6f2`
- `packages/battle-runtime/src/unit-profile-admission-spell-fill.test-support.ts` — `05fabaae548870aaddf39c95804b0da4f0237e4e7362502559a9d352682c3017`
- `packages/battle-runtime/src/weapon-attack-routes.test-support.ts` — `f9d37f62a57fd6f1f416cb0db0a6c1392c36e4a7966cc5e16172c70e4b4eae69`
- `packages/battle-runtime/src/weapon-hosted-reducer-route.test.ts` — `2dfa0d5b9e137973e71fd6a99c14f8bc58dbc384bf24613dd4e26c0e56ba0cf8`
- `packages/battle-runtime/src/zero-hit-point-mid-resolution.test-support.ts` — `9efb2208495dbdad72308f16d7069b3a44b368ad230a2533330a150b187a524f`
- `packages/character-battle-runtime/src/level1-sdk-raw-integration.test.ts` — `97945007fd599b93640eb71cc9825a9b75d7ce2fdf8e9960a59cb4c75cf319f0`
- `packages/character-battle-runtime/src/level5-sdk-tracer-bullets.test.ts` — `93975429ffd253bef0a3ddbdd6e9fba4c8af2afbe38521575d37c6288a47c5bf`
- `packages/mcp/src/finite-concentration-duration-play.test.ts` — `30268811737de6ee2ced716f39e7cd114d44bfa14e912a29720e533b29b292ab`
- `packages/mcp/src/monster-lasting-spells-play.test.ts` — `a5bad2a37073e5b9a127adc78a50cbb1df7d429acbbbf3a63f289d53a38c9eb9`
