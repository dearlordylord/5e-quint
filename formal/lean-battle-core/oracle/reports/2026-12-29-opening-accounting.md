# Failed openings and admitted battles

Producer commit `ffb2884df3c0b79e01e707110024e4acb9dd028f` gives each attempted roster its own indexed setup, outcome, empty-input replay and raw diagnostic receipt. Only an admitted roster owns the history's findings, failures and accepted steps. A deterministic run of the unchanged `82b2e736a3` producer reproduces four failed opening probes attached to a later winning roster and incorrect `newBattles=1`. This is a formal reporting defect, without a new production game-rule issue.

The repair separates requested seeds, returned seed results, opening probes, admitted histories, command horizons and native versus engine-only winners. The 95% threshold uses requested seeds. Opening findings count affected probes separately from affected admitted histories and deduplicated signatures. Typed Unsupported/Rejected setup refusals may retry. Infrastructure remains fatal even if a later roster admits; a crash is not called an elapsed timeout. Genuine opening laws and well-formed differences retain executable reproductions.

Thirteen controlled CLI scenarios exercise actual Duel, comparator, checkpoint and supervisor boundaries around synthetic adapter/native records. Four malformed openings then a winning protocol history produce five probes, one admission, zero new histories and one infrastructure-affected seed. Four typed refusals then admission produce no invented law finding. Four genuine opening differences then admission retain four affected probes and one deduplicated case, with zero affected admitted histories. Missing output and native timeout/crash/internal-error shapes remain infrastructure; a lost Lean command remains a difference. Zero requested seeds cannot pass 0/0. A law before the first command commits remains an admitted-history finding.

Independent review initially found that comparator `SKIP` with native `{log:[], error:...}` still became a fabricated START difference. The corrected candidate handles that structured status explicitly; the reviewer's exact error-shape probes pass. Genuine differences remain visible without signature-text heuristics.

Eight final check entries pass: checkpoint, supervisor, unarmed-start, opening-law reporting, opening accounting, deadline, repeated-question, and real native/TS progression. The real check uses production `45e71b9e65b80655e34725479f20d581596dd6d5`, bundle SHA-256 `37ae1468615ad2d584d2074dd4e5f5b5ce7eedfb0339804f33c184fe4a168be3` and immutable native SHA-256 `578fa46174dca7e5f728c450461eb7a3cdba0dc429216cfffd53cad29688f265`. Actual opening, attack HP reduction and turn end agree; the worker admits once and adopts two command groups, with no finding or failure. It reaches no native winner. Synthetic protocol winners are not live battle counts.

Timing consumer `d026a8adc1391ee7b9337b6fe406e088eeb78f9c` requires first-probe admission for a clean timing job. Rejected setups disqualify that engineering sample without becoming law findings. Duration distributions include all their original samples unchanged. Its focused test and independent consumption of seven retained producer records pass; only the clean record qualifies. No fresh timing batch or performance improvement is claimed.

Exact guarded scripts, exits, raw controlled probes, baseline counterfactual and runtime/source hashes are under `/tmp/lean1229/fuzz-accounting`: `checks-final-all.sh`, `qualified-check-exits.tsv`, `raw/protocol`, `live-compat.json` and `baseline-red.json`. Timing checks and independent read-only probes are under `/tmp/lean1229/timing-consumer` and `/tmp/lean1229/independent-review/timing-consumer-*`. From the owned producer worktree:

```sh
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad bash /tmp/lean1229/fuzz-accounting/checks-final-all.sh
```

An earlier deadline random-main subcheck used a fixture-only pool and failed setup; the corrected full-pool run passes. That attempt receives no random-battle credit. These checks establish reporting/recovery behavior and one supported real progression, without a random-search, general rule, MCP-readiness or Quint MBT claim. Production, model rules, suppressions and the executable MBT bridge remain unchanged by these reporting units.
