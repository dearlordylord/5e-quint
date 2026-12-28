# Batch 70 independent CODE source review

Verdict: **SOURCE ACCEPT** at `78981605b5ad9458829fc2408e5a7c6fd9a866fd`, tree `d35f7ae79b31765627193ddd2e805fd14fa708f0`, compared with landed `8d9a4a1f0699683180502cabfd43627b4623b70c`.

No confirmed new player-facing code defect found. This is source acceptance before qualification, not a capability-ready, generation, test, API or CI verdict. No product files changed and no tests/builds/install/generation/remote jobs ran in this review. CONTRIBUTING.md was read in full, together with the relevant Architecture boundary and executable-owner instructions.

## What the source establishes

- `gainedSelectionForHole` demands one matching unit choice, legal cardinality and offered option membership. `gainedSelections` returns unmet holes; extra unit entries refuse. Feat entries separately pass exact count, newly earned origin, membership, repeatability and acquisition-time prerequisites in `applyClassLevelFeatChoiceGains`. The MCP operation commits only after the complete sheet rebuild succeeds. Malformed choice requests therefore do not commit a partially advanced character.
- Held-class acquisition now includes the acquired feature's ordinary and dependent choice holes. `withGainedChoices` folds languages, proficiency subjects and acquisition ability bonuses; `withGainedCantrips` updates only the matching class's spellcasting source. The Paladin/Ranger comparison fixtures compare advancement with independent direct creation and retention/restoration. Existing tagged Wizard/Metamagic/Weapon Mastery/Prepared Spell Access processing stays separately owned rather than taking the same choice twice.
- `featureAcquisitionProgression` finds the earliest actual progression prefix at the owning class's grant level. In particular, a later-added class's first level no longer uses the starting character's level-one prefix. Creation's offer categories and finalization prerequisite checks use that prefix; a level gain supplies the newly earned progression. This supports the level-18/19 Epic Boon distinction without treating current total level as historical qualification.
- Nonrepeatable feats taken through another class-feature origin disappear from the open choice. Repeatable ASI remains available. A malformed creation draft containing a once-only feat twice reopens the conflicting choices; finalization still independently rejects it. `openFeatChoices` filters prerequisites and score-cap choices rather than blindly returning every catalog feat.
- The shared character-combatant schema, decoder and roster adapter carry `armorClassBaseChoices` to the existing SDK. Both regular start/lifecycle and ChatGPT start/add surfaces share these paths. Current-equipment and by-shield-use cases retain the SDK's existing validation. The change to sheet Armor Class only enriches refusal wording; default/one-formula selection is equivalent.
- **Defense is not missing from the current sheet implementation.** `character-sheet-runtime/src/armor-class.ts:362` (`selectedFeatBonuses`) resolves every feature through `passiveArmorClassBonusProfileForUnit`; the returned armor-conditioned bonus is included in the sheet state at lines 133–138. The new MCP test additionally describes chain mail 16 + Defense 1 and Shield's intervening +5. A stale prose claim is not a code finding.
- The new MBT's implementation side calls production `discoverCreationHoles` through `openFeats` and `advanceCharacterBuildClassLevel`, while expected sets come from semantic-core `offersFeat`. Its 16 distinct questions are 8 ASI cases (two ways × two character levels × two held feats) plus 8 styles (two ways × four held styles), removed once in arbitrary order. This is a finite offers projection, not an assertion that all advancement, malformed responses or battle execution is model-covered. The reusable rule is in `feat-grant-occurrences.qnt`; the new question module is correctly classified as an MBT fixture.

## Before expensive generation: concrete consumers

Run owning fixture-inclusive types first for character-creation-runtime, character-sheet-runtime, character-battle-runtime and MCP, using the root's selected owning route. Source inspection is not evidence that these fixture types compile.

Use complete files for the changed contract and immediate old consumers:

- Creation: `held-class-level-gain.test.ts`, `new-class-level-gain.test.ts`, `feat-choice-advancement.test.ts`, `mixed-class-feats.test.ts`; old `index.test.ts`, `character-development.test.ts`, `multiclass-spell-slots.test.ts`, `ranger-level-path-comparison.test.ts`, `repeated-feat-grants.test.ts`. In particular `class-level-gain-required-choices.test-support.ts` intentionally does not synthesize Fighting Style or new languages, so old callers must supply them when relevant. Check the existing feat-grant MBT alongside the new `feat-offers.mbt.test.ts` by the normal MBT route.
- Character battle: `index.test.ts`, `mixed-class-battle.test.ts`, existing `repeated-feat-sdk-handoff.test.ts`; Sheet's existing armor-class consumers exercise the unchanged formula-selection contract with the changed messages.
- MCP: `level-gain-choices.acceptance.test.ts`, `mixed-class-play.acceptance.test.ts`, `armor-class-choice-battle.acceptance.test.ts`, and the existing tool-context snapshot owner for all four changed snapshots. These include actual Paladin→Bard first-new-class requests on both surfaces; Ranger→Wizard is not separately played by these files.

This is a consumer list for existing checks, not an added sign-off round. Execute fixture/consumer checks before GEN/API so a stale expectation or missing required level choice is found cheaply.

## Scope and limits

Reviewed the complete changed TypeScript/test/helper/QNT hunks, entire new files, relevant caller and finalization/Armor Class context, all four snapshot deltas, changelog, and model/coverage mapping changes. The large unit matrix diff repeats additions to runtime/verification owner lists for the same feat-grant profile; the spell lifecycle manifest changes provenance hashes only. Coverage status and snapshot hashes are generated/recorded classifications, not independent play or test proof. No independent expectation pin has been silently approved by regeneration here. The retained approved master API ledger is not a fresh batch-70 declaration comparison.

The explicit existing limit remains: open ASI fallback adds Epic Boon at level 19 but still does not offer Origin or Fighting Style feats there. This is disclosed in the changelog; it is not a new regression created by this batch. Public readiness still needs the root's actual qualification and both-surface consequences. Authored test assertions and source-off expectations were read, not executed. No historical source claim was promoted to current-head execution.

## Exact changed-byte binding

53 paths below identify the reviewed candidate, not 53 passing checks. SHA-256 is over each candidate working-tree file, checked against the frozen head's clean worktree.

- `distribution/CHANGELOG.md`: `5d110bd7421b629fb3077c1affbf7f3863e85f4630c65df469fac78eaae9d1a1`
- `packages/character-battle-runtime/src/index.test.ts`: `6aea62a4826aa031187fd835e70569b35c924cd8ca8c7437a10a85ec6550b321`
- `packages/character-battle-runtime/src/mixed-class-battle.test.ts`: `2ca06848e7169650178fc13818554b081d595204f949f6ab1094e3a51df98ccf`
- `packages/character-creation-runtime/character-creation-feat-offers.mbt.qnt`: `97e6cb53681fabdd02d34a2154ca365830ac5376255d072f2c52919cd68bfabc`
- `packages/character-creation-runtime/package.json`: `4e9cc2d6b7195d69a2a97cea796ddf4d72344ac73f2bc8a829f01a81bd3ed34a`
- `packages/character-creation-runtime/src/character-build-advancement.ts`: `74ee46e5d805f5b7ca6582f6b4af01d60490cd173e0cf4b3f79c7a323bf56028`
- `packages/character-creation-runtime/src/character-development.test.ts`: `fa74bbc7a42615efd3195b5690a13c2472b1387e142d6e21e51f6162519cab00`
- `packages/character-creation-runtime/src/class-level-gain-required-choices.test-support.ts`: `b67a219c63ab2249b5246879cacb11e0302fc2aa3193fc6028463a31d560c57b`
- `packages/character-creation-runtime/src/discovery.ts`: `a183c114c5ab5e9826246bf6b0ff582b2b862df1a93f02dbf017e8338e3819e8`
- `packages/character-creation-runtime/src/feat-choice-advancement.test.ts`: `b9f38e301ddf36760f53b9b22e2890e82217fe1add3cf5a9f324b3cf0f4d9519`
- `packages/character-creation-runtime/src/feat-offers.mbt.test.ts`: `c049faae37edb2d0ad65bca08812535981c7787d500559413f0c9b0ef1290ace`
- `packages/character-creation-runtime/src/feat-selection-score-sequence.ts`: `eab6736b616cef192a26d7b54cda1b8e9d247b7510d12c1391623262174d6a38`
- `packages/character-creation-runtime/src/feature-acquisition-progression.ts`: `096370fbc747db6c0d7d21494eb26f80c035dc8be5121f0e25dfd5aad1f3da75`
- `packages/character-creation-runtime/src/finalization.ts`: `fba2d385a008f30d2eb70513f6f85ea45f14f0d6c5450ed57650655ffdc4081c`
- `packages/character-creation-runtime/src/held-class-level-gain.test.ts`: `c85aa4ba67185ef4651b7193d19ccadc13ac4ed4cfb82731e7ed4b16d0fcf6a8`
- `packages/character-creation-runtime/src/index.ts`: `b0ed74949e01f6aa5624f5a0058ce68159bc3573bb049fece933c87d40e249ed`
- `packages/character-creation-runtime/src/mixed-class-feats.test-support.ts`: `2b431e49665e52cd61080bd976d9571d1af973a36ba4b59c7127dd950be61d6a`
- `packages/character-creation-runtime/src/mixed-class-feats.test.ts`: `9a0d3483fc6ea596d354294f086f97a0e1799a380188579a4e9b9d92033e47ef`
- `packages/character-creation-runtime/src/multiclass-spell-slots.test.ts`: `da6868e72378c3d3ed76d78d0ba23cae6e75363b32cf0a6674a1a778dbcb3dd1`
- `packages/character-creation-runtime/src/new-class-level-gain.test-support.ts`: `4abcbc01842ac71a5190460bbdb4b9443a53482f8be0e38f846f948fc9ae9986`
- `packages/character-creation-runtime/src/new-class-level-gain.test.ts`: `d42aaa483a0f912d6e286fa86b2f86966efe2afaa1ac5e8cfb973fe6fb04538a`
- `packages/character-creation-runtime/src/new-class-level-gain.ts`: `fbc505438f041e7b1b331f186b048d1b76b224ed12fc88c0f6a18bd6d1799322`
- `packages/character-creation-runtime/src/open-feat-choices.ts`: `9057af143c7ed6512c40ea928c32707820e1d9c1d45b3d5729d7338618de5dc9`
- `packages/character-creation-runtime/src/ranger-level-path-comparison.test.ts`: `5b91eb5e734a3093b94bcda0981e0052e230de33cb9731b238ac9398527cf182`
- `packages/character-sheet-runtime/src/armor-class.ts`: `b908acb2bbed870b8211c965d1a5df868386ab8fda9e28f01db84f76ef08e05e`
- `packages/mcp/src/armor-class-choice-battle.acceptance.test.ts`: `642f821be4c07994e9b647f35c134eefaa256c34842b0178dab681a29b137a82`
- `packages/mcp/src/character-play.test-support.ts`: `6efef62b79215f9f361027b229d1ee8b38556f628cef8e9367be566688a055f4`
- `packages/mcp/src/character-session-class-level-gain.ts`: `b51868ba7a107896207c6ae10d4f71cf397abf7540a5a06420c303f8f02e220f`
- `packages/mcp/src/character-session-operation-tool-input.ts`: `d04447b8d70820257b4bd1c344302694bc44060e7cfed41911aecfb5bd998232`
- `packages/mcp/src/character-session-operation-tool.ts`: `b592f35c99557b784f725829431a9fbb11d3120a846e392771f89f3fa8582d11`
- `packages/mcp/src/character-session-query-tool-input.ts`: `bc92a5fd2487a79bf7096fbd80e4a6491ec8f553e8e3f3840bdf80bd1ea242bd`
- `packages/mcp/src/character-session-sheet-rebuild.ts`: `a01cb6b70f70d7bada6eec9ebd170d19b4f68fd27275dbd0fb796f3ff7edb34c`
- `packages/mcp/src/chatgpt/tool-surface.ts`: `0a965c79561827d30a18bf1196f171b1f391fa8b94c4a6643f0a6712a3d4d1cb`
- `packages/mcp/src/level-gain-choices.acceptance.test.ts`: `32d5d06c59d8dae30eae1b988d27df1b2baff8ee4034e56cddfce1e3fae6bb51`
- `packages/mcp/src/mixed-class-play.acceptance.test.ts`: `a5712dbf5767b4bc40244e2e27c8f7d3d5e3133366d3451ab7027870d5f9c36b`
- `packages/mcp/src/start-battle-roster-entry.ts`: `a3d54d489ba02f14c3303b49f4bec6ad872b116f1b316b586d65f37bf85b8c1b`
- `packages/mcp/src/start-battle-tool-input.ts`: `5b75e82c0511bb0c20a3c494565a84a6cd8d0c69cfa726763320def9f2e4cce7`
- `packages/mcp/src/workflow-guide.ts`: `735516c7da9ce17b0f8e628c48b2626f25d05e2ef03b464bd44696c9979b9600`
- `packages/mcp/test-support/tool-context/hosted-chatgpt.snap`: `85a067beb72740ac7356c150bedcb489aa3fc7e177a1a68f39a06195ea9a6df9`
- `packages/mcp/test-support/tool-context/hosted-regular.snap`: `2f9301f1326b57d4f3c0f9fc34660bd0ce8f0dfff2ad6f5d081fc22085695a4c`
- `packages/mcp/test-support/tool-context/localProcess-chatgpt.snap`: `2c4cdf0a2b279695f72a75596702cb3f0e6455c0fb764cee5c00be1cf13db3e8`
- `packages/mcp/test-support/tool-context/localProcess-regular.snap`: `587e5e8dc069d32df7d71a6980c269f34e7010203a380eb3e3f0d329837ba731`
- `packages/shared-algebras/proofs/rule-core/feat-grant-occurrences-examples.qnt`: `f681a941f84ca4df920783bd7f661a7cac881eaffcc6cdf18c1b0f1a750af646`
- `packages/shared-algebras/proofs/rule-core/feat-grant-occurrences.qnt`: `1671058aef5b0366f5178aa9e33a87e7f65f6b353ec3bcad324476c26fc42ec5`
- `plans/rules-kernel-coverage/generated-reports.sha256`: `0301a69a4e6ca863d9b14f119a793594f54a959ddefa2c5baa09f04f519f3e9b`
- `plans/rules-kernel-coverage/generator-readiness.jsonl`: `aa2e063f4daf7a308588c07b7ece57fb98353f25b2139197eb34b226c684ee0c`
- `plans/rules-kernel-coverage/matrix.json`: `c91ad97276cc11ab507b4a9cb7acf58cb86cfeebed337419d73c1e5280ebbaf8`
- `plans/rules-kernel-coverage/obligations.jsonl`: `a6161e753fd8f64e54099a73cb7f977f481062ed4dc921c5081afc2c09544eda`
- `plans/rules-kernel-coverage/qnt-owner-roles.jsonl`: `bc07cf502215a060ca3920e4edb8d3cc4e157b5c0e6fc938a9ad0ee7353898a3`
- `plans/rules-kernel-coverage/spell-lifecycle-owner-manifest.json`: `76d191b1591bbd9c87fe05f79454ff9de6111dc7ca26b87dacf314b8c73f1b2a`
- `plans/unit-profile-coverage/profiles.jsonl`: `6b32f3523b1d4c0aa4794691502bbb245b7e283f483aecee2335b03ff5b9afd9`
- `plans/unit-profile-coverage/ultra-golden-gate.json`: `91130de7eec9f3cb5f67bc2b6cc971b9a6b02551e80fa5d07780b5be04709160`
- `plans/unit-profile-coverage/unit-matrix.json`: `af128f73b0eb87cf0d7e39838159dcb1daab115f328dd39bc80df8e0b24a6784`
