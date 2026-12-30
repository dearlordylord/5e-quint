# Explicit teams for stat-block oracle rosters

The standalone qualification passes for candidate `debb4b583e0a5e864b63865a46b9fa4a7be8f751`. A legacy Skeleton declared `team:"party"` now remains on that team. Previously the loader silently forced every legacy monster to foes, which could declare a foes winner while an explicitly allied Skeleton was still alive. The shared `readTeam(entry, default)` now serves both roster loaders: explicit party/foes overrides the existing default, omitted teams remain monster→foes/character→party, and other explicit labels or types refuse setup.

The [case contract](../README.md) documents those caller values. Production TypeScript has no team or winner subsystem; the adapter uses caller teams for requested relationships. Party/foes and the [native winner convention](../../Dnd/Turn.lean) are existing oracle choices, not an SRD team rule. This repairs input loading without changing Core, Turn, Step or their proofs. The generator’s existing restriction on hostile legacy party kits remains unchanged; no default-pool expansion is claimed.

[The machine-readable receipt](2026-12-29-party-statblock.json) distinguishes the checks:

| Checks | What they establish |
| --- | --- |
| Nine valid loader/profile controls | Legacy skeleton, generated srd-skeleton and character fighter5 each use omitted/party/foes. Every complete Creature profile with only team normalized is byte-equal to its corresponding old-loader profile, and each same-sheet explicit/default pair differs only by team. Legacy and generated profiles are not equated to one another. |
| Twelve invalid loader setups | Each of those three sheets rejects unknown/empty labels and null/number. These are loader reads, with no admitted battle. |
| Two invalid native documents | Unknown-label and null-team rosters return the expected setup error and zero rows. They exercise the document boundary with repeated invalid values; they add no battles. |
| One paired nonterminal Rebuke prefix | Old native b501 falsely declares foes while the declared party ally Skeleton remains alive at13HP. New native loads that ally as party and stays at caster command, agreeing with ordinary TypeScript observations. |
| One paired Skeleton attack history | A real attack leaves the allied Skeleton alive at13HP and the foe dead at0. New native declares party; TypeScript confirms roll/damage/death consequences and remains at command because it has no winner concept. |

Both ordinary paired comparisons are `ok`. That is **two paired histories and one native terminal history/winner**, with zero production winner claims. Setup controls are excluded from battle counts. The complete saved case was published only after the scratch version actually reached the native winner, then tested again through its permanent path. Exactly one file is added to saved cases: **347 oracle/cases +36 oracle/fuzz/found =383**. No existing case or expectation is rewritten, and this receipt makes no full383 replay claim.

The retained Rebuke prefix is the exact earlier Cleave setup: Fighter HP1 hits Warlock10→2. Warlock uses its actual offered Hellish Rebuke; Fighter fails the Dexterity save and falls to0/dying. The declared party Skeleton stays alive at13; the secondary Skeleton remains13. The actual Reaction offer/spend and exhausted slot are preserved. With the repaired team, normal turn advancement reaches the caster and can refresh its Reaction on that turn; that refresh is not an unspent-Reaction claim. The test-only inspector exposes actual loaded teams and the absence of a candidate winner. Old and new ordinary native logs are retained separately, so the old false winner is not counted as correct battle evidence.

The new [party-skeleton-victory case](../cases/party-skeleton-victory.json) uses an explicit party legacy Skeleton against an explicit foe legacy Skeleton at1HP. Actual d2015 and a shortsword damage die1 complete the attack; the foe dies and the ally survives. The admitted damage profile is1d6+3, but the foe’s initial1HP means this case checks real death and winner behavior, not the exact overkill amount. Production’s corresponding damage/death is not a second finished engine or a winner service claim.

Candidate debb4b changes exactly six formal files, pinned in the JSON: OracleRun, the case-format README paragraph, a new native profile inspector and runner, the exact retained Rebuke fixture, and the complete saved case. Source base is `487857ae5db30ef22ae8cc80d678a7049c6b6e66`. Final run2 recorded that parent while candidate files were uncommitted; all six committed blobs exactly match the tested before/after hashes. All fifteen receipt inputs remain byte-identical. Independent review passed exact debb4b and independently recomputed both ordinary comparisons: `/tmp/lean1229/independent-review/party-statblock-review.md` and `party-statblock-reviewed.json`.

Production is frozen at `45e71b9e65b80655e34725479f20d581596dd6d5`, engine SHA-256 `37ae1468615ad2d584d2074dd4e5f5b5ce7eedfb0339804f33c184fe4a168be3`, old read-only native `b5014f5c3668566eb15786969ea154ccae32a29641ad3b8b4c22ee6c5d27b9f9`, own candidate native `3bb644ce4718e574ca8649a85a315acca083beafd292f9fad83105c7eee66bf0`. Node is24.22.3. No production, Quint, workflow, generator, pool, known-pattern or roadmap change is part of this qualification.

The build used a real owned cache at `/tmp/lean1229/party-statblock-worktree/formal/lean-battle-core/.lake`, with no symlink or borrowed bin. Under the normal resource guard, run1 copied immutable lib/ir artifacts and byte-pinned generated inputs from the qualified selected-response worktree. `lake --no-build build Dnd` exited0. This validates the unchanged Dnd cache; it is not a fresh rebuild of all proofs.

Before recompilation, `lake env lean oracle/PartyStatblockProbe.lean` inspected the copied old loader. Its OracleRun source is SHA-256 `330b28efa1a80968b7e8617ac9560ce7494f2dc58f45efac39239b5407287646`; old OracleRun.olean `8e6f7998f0ee2140ac2621154f7416904b835d3425fd121357b357df41e1c349` exactly matches the immutable source cache module. The baseline inspection records the old incorrect ally team and winner. Its JSON hash is `28e95d173420dee271dd0ceef29813dc08084f84dbb08d1121fd090011cbbb33`; it is not a baseline reconstructed from repaired code.

Ordinary `lake build oracle-lean` then compiled OracleRun, its C object and the executable successfully. New OracleRun source hash is `652f967fb6530366cf06599e62ad74fead37ef91c8f640cc188157ce9548945a`; new module is `63da0b6561ac1fe8e24389eb8d7e5e91b06fb8a30a035dd4077a8edbd485b16c`. The old native and shared caches were not overwritten. Exact input hashes, owned-cache checks and source/module identities are retained in the JSON and `/tmp/lean1229/party-statblock/cache-provenance.json`. No build-speed claim is made.

Exact successful commands from `/tmp/lean1229/party-statblock-worktree`:

```sh
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad bash /tmp/lean1229/party-statblock/run-1.sh > /tmp/lean1229/party-statblock/run-1.log 2>&1
with_resource_lock_owner scripts/with-resource-lock.sh broad bash /tmp/lean1229/party-statblock/run-2.sh > /tmp/lean1229/party-statblock/run-2.log 2>&1
```

Both exit0. The retained scripts fix their own formal CWD, PATH, frozen source/engine, old native, own candidate native and evidence paths, and invoke `pnpm exec node oracle/party-statblock.test.mjs`. Run1 prepares cached-old inspection, builds normally and tests the scratch terminal fixture. Run2 tests the byte-identical published saved case. `/tmp/lean1229/party-statblock/run-2` retains full old/new/TS rows, actual native team/profile inspection, terminal consequences and invalid documents. The JSON includes exact script text, fixtures, receipts and artifact hashes. Syntax, JSON and staged whitespace checks passed; source integration and a canonical full383 replay remain the parent’s work.

This is focused loader and winner-convention evidence. It makes no Quint MBT, MCP readiness, suppression-retirement or production winner claim.
