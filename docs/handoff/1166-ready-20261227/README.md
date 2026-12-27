# Lore Bard spell-source selection and Ready evidence

Frozen source: [a990ae1ece5669b8dd787b2345d37a031cc39359](https://github.com/dearlordylord/5e-quint/tree/a990ae1ece5669b8dd787b2345d37a031cc39359), published on `igor/a-1166-source66-95bb`. This is an integration input for [#1166](https://github.com/dearlordylord/5e-quint/issues/1166), not a new PR or a claim that the whole capability is ready on current master.

## Behavior verified

The Lore Bard can select the Bard source of Sacred Flame beside its granted source. On both Regular and ChatGPT tools, one declared scenario prepared that cantrip for an attack hit, released it during the Ogre's Greatclub attack, reached Dexterity save DC 14, and dealt 4 radiant damage from two d8 showing 2 and 2. Ogre HP changed 68 → 64. The triggering Greatclub also resolved: Bard HP changed 39 → 31. The Bard spent its Reaction, ended Concentration, and retained no readied spell. Spell-slot counts and expenditure were unchanged: levels 1/2/3 had 4/3/3 slots and zero expended. Each battle completed End Turn, `end_battle`, and a fresh session read showing no active battle; the restored character sheet retained the same slots.

[Ready06 terminal](ready06/sdk-terminal-receipt.json), [actual process receipt](ready06/owning-receipt.json), and [public tool evidence](ready06/public-tool-evidence.tar.gz) record these observations. The archive contains 47 byte-identical public response/controller files, including all 35 controller result files and both final session reads. Verify its contents against [public-tool-evidence-hashes.json](ready06/public-tool-evidence-hashes.json). No agent transcripts, installed dependencies or source caches are included.

The run's host, controller and owning command exited 0. Four final source/dependency/shared-state checks returned 0, all owned process groups settled, and all 334 original exported files were independently rehashed. The compact archive retains decisive public evidence rather than all regenerable dependency maps.

## Other checks and causal limits

On the exact frozen source, the actual verification planner selected early lint, seven package typechecks, eight complete test files, and complexity. All passed: 29 runtime tests, 9 character tests and 10 MCP tests, **48 test cases total**, with no failed or skipped cases. The typechecked packages were app, battle-runtime, character-battle-runtime, character-creation-runtime, character-sheet-runtime, MCP and opaque-oracle. See [actual plan](owning/actual-plan.json), [actual commands and exits](owning/owning-receipt.json), and the three test-result JSON files in [owning](owning).

The narrow feature-off proof is historical on `cda08483e8de5c6766a70ebcbb4dec0d18ec605a`: two SDK cases passed; removing only the chosen-prepared-access predicate caused the selected-cantrip case to fail while malformed-grant refusal still passed; exact restoration returned both to passing. See [causal receipt](source-off/terminal-receipt.json), [clean](source-off/clean.json), [omission](source-off/omitted.json), and [restored](source-off/restored.json). The affected source and SDK-test blobs remain identical in a990, as [causal carry](source-off/current-source-carry.json) records. This is a carried two-case causal proof, not a new source-off run on a990 or proof that every new test catches every omission.

## Source and reviews

[Source files](source-files.json) gives exact Git blobs and SHA-256 values for the 16 authored paths, compared with `95bb32ebcdfbdb653939a1f1ccfad4a6581bb9b9`. The normal composition retains those authored changes and all other paths from that reviewed parent. Frozen source branches were not rewritten.

The original independent [CODE](source-reviews/code-review.md) and [RULE](source-reviews/rule-review.md) reports are included in full. Their missing-renderer finding is addressed by the separately reviewed [CODE renderer delta](source-reviews/code-renderer-delta-review.md) and [RULE renderer delta](source-reviews/rule-renderer-delta-review.md). Later [Records carry](carry/records63-b62/code-carry-review.md), [Records rule carry](carry/records63-b62/rule-carry-review.md), [source65 code carry](carry/source65-7e5/code-carry-review.md), [source65 rule carry](carry/source65-7e5/rule-carry-review.md), and [source66 composition](carry/source66-95bb/composition-manifest.json) preserve the exact ancestry and limits.

The latest SDK helper repair has independent [CODE](ready06/code-review.md) and [RULE](ready06/rule-review.md) acceptance. Exact helper bytes are in [helpers.tar.gz](ready06/helpers.tar.gz), with [hashes](ready06/helpers-hashes.json). Run the host from an isolated checkout of the named product source with its pinned project dependencies; the host's `--repo`, `--expected-head` and `--out` arguments choose that checkout and a fresh evidence directory. Existing process/resource guards remain required. This package grants no new execution.

## Remaining acceptance and next step

- Ready06 proves this one declared scene on both surfaces. It does not prove all menus unique, distinguish equal legacy grants, cover every wrong answer, or establish exhaustive recovery behavior.
- Earlier Ready04 and Ready05 attempts ended with `CLEANUP_FAILED_TERMINATED_EPHEMERAL`. Their last reads still showed an active battle; closing their in-memory processes did not prove `end_battle` or read-none. The later successful run does not change that history. See [historical failures](ready06/historical-failures.json).
- The offline response tapes prove request assembly/control flow only. Their later damage/settlement replies were source-derived, not gameplay. [Premise and remaining-assertion audit](ready06/premise-and-remaining-audit.md) documents the correction and [offline terminal](ready06/terminal-receipt.json) distinguishes executed bytes from the final refusal-only carry.
- No fresh canonical generation pair, API approval, source PR, current-master composition or CI qualification is claimed here. Existing passed checks should not be repeated solely to recreate this package.

Next: integrate the exact frozen source into the separately selected current composition by normal merge, preserve the spell-source labels and the parent's Light/cost/custody changes, inspect the resulting authored/derived differences, and follow the then-current CONTRIBUTING and actual verification plan. Any future generation/API/public/CI route needs its own explicit scope and current source binding.

[Artifact provenance](artifact-provenance.json) records original and published hashes for curated text files. Private checkout/evidence prefixes were replaced with portable labels; verdicts, failures and counts were retained. [Artifact hashes](artifact-hashes.json) bind the final published package.
