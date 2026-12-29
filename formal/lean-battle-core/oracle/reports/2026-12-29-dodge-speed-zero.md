# Dodge at Speed 0: actual F88 qualification

The focused qualification passed for model source `f75c0824789ffb9d5cf1d09c0bc55a1eac9db2c1` and tests `87fe9b5c72420dd7647fa4332633fdd3f43cac83`. Nine complete command histories agree between the actual SDK and the normally built native model: eight new contexts and the unchanged saved `F88-attack-again.json`. All nine full opening profiles agree before their battle commands. These are partial battles with resolved commands, not nine finished battles. This report does not claim canonical integration, suppression retirement, MCP coverage or Quint MBT readiness.

The SRD decides the Speed boundary. `.references/srd-5.2.1/rules-glossary.md:756` says: “You lose these benefits if you have the Incapacitated condition or if your Speed is 0.” Line754 gives Dodge's incoming attack Disadvantage and Dexterity-save Advantage. Grappled sets Speed0 at line828. Restrained independently sets Speed0, grants incoming attack Advantage and imposes Dexterity-save Disadvantage at lines1218–1222. Spending movement is distinct from setting Speed0.

| Actual legal setup | Incoming attack | Dexterity save | Candidate histories |
| --- | --- | --- | ---: |
| Dodge, ordinary movement available | Disadvantage | Advantage | 2 |
| Six legal moves spend all movement, then Dodge; profile Speed30 | Disadvantage | Advantage | 2 |
| Dodge, then fail the actual Grapple save | Normal | Normal | 2 |
| Dodge, then suffer an actual Crocodile Bite that Grapples and Restrains | Advantage | Disadvantage | 2 |

The new histories use admitted Fighter2, Fighter1/Crocodile and Cleric3 profiles with explicit teams. Dodge precedes the binding action. The Crocodile first answers a legitimate Disadvantage attack roll, hits, deals actual damage, and establishes both conditions; the third actor supplies the later attack or Sacred Flame save. The probe attack misses or the save succeeds. All eight preserve the actual dodger and binder combatants exactly across that probe, including Dodge flags, sourced effects, grappling links, HP and resources. No condition, question, observation or outcome is fabricated.

At each of eight actual requested D20 questions, the test submits the wrong number of dice, checks refusal and then submits a valid retry. Full SDK runtime, session/pending identity and observation remain unchanged. These SDK refusals occur in the adapter before a runtime transaction; they do not prove that the production reducer independently rejects such an input. Each corresponding native refusal preserves its complete public state, including the pending question and resources. Unpublished native internal state is outside that check. All four ordinary/spent-movement positive histories also agree with the old native, preserving useful Dodge behavior.

Three additional fresh SDK histories supply canonical command blocks without the deliberately malformed roll. The actual `Duel.judge`, `Duel.context` and `findingOf` results against immutable old native `d4fa` independently reach all three exact historical F88 predicates:

| Actual old-model witness | SDK outcome | Old native's retained question |
| --- | --- | --- |
| Grappled, incoming attack | Normal miss accepted | Disadvantage; rejects the one-die answer |
| Grappled, Sacred Flame | Normal successful save accepted | Dexterity Advantage; rejects the one-die answer |
| Restrained, incoming attack | Advantage miss accepted | Normal; rejects the two-die answer |

The resulting signatures and condition contexts match one historical predicate each and classify as F88 in the unchanged live registry. The runner retains those historical definitions as audited test data; the live registry must contain those exact three entries or none. Following retirement, the same actual old witnesses must be unclassified by the live registry, while still matching the historical data. No predicate was inserted, broadened or removed by this unit. The three witness replays plus eight primary histories and the saved history mean 12 actual SDK histories executed, with nine candidate comparisons and three separate old-fault comparisons.

Frozen production is `45e71b9e65b80655e34725479f20d581596dd6d5`; SDK bundle SHA256 is `37ae1468615ad2d584d2074dd4e5f5b5ce7eedfb0339804f33c184fe4a168be3`. Candidate native SHA256 is `d3d4e1340299d107d00fae7a02467ff73eb2c2532e3cc344ed8f0b0795060443`; old native SHA256 is `d4fa4ea538b801ed7ec519746cb5920de86db3e087e54d45f813a239bd8540c1`. All 836 input hashes agree before and after execution, covering the full model source tree, driver, test/adapter/comparator/classifier files, sheets/vocabulary and three executable inputs.

The original raw receipt records model HEAD `c10a499960` because the frozen source was committed during execution. That historical identity is unchanged. A separate association manifest proves all 12 authored model files in final commit `f75c082` have exactly the executed pre/post hashes and match the model owner's source manifest. Committing changed metadata, not source bytes or the native binary.

The model owner's separate normal gate passed `bash check.sh` (2456 jobs), `lake build oracle-lean oracle-primitives` (2460 jobs), and `python3 tools/port/port.py --check` (zero stale files). Its generated-content comparison found no changes among 751 modules. Cache provenance records a private normal cache seeded from library/IR artifacts, with no copied native binary and no writes through symlinks. Those are model-build checks, separate from this runner's actual battle histories.

Exact execution and retained raw evidence are in `/tmp/lean1229/dodge-tests`: `qualify-1.sh`, `qualify-1.log`, `run-1/receipt.json`, `run-1/sdk.json`, `run-1/paired.json`, `run-1/witness-attempts.json`, `run-1/old-witnesses.json`, `model-commit-association.json` and `final-manifest.json`. The adjacent durable JSON records exact commands, every frozen input hash, artifact hashes, complete inputs, actual final public states and all three real signatures/contexts. Reproduction uses the recorded actual binaries and generated sheets:

```sh
cd /tmp/lean1229/dodge-tests-worktree
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-broad-workspace-lock.sh \
  bash /tmp/lean1229/dodge-tests/qualify-1.sh \
  > /tmp/lean1229/dodge-tests/qualify-1.log 2>&1
```

There are zero setup failures, production changes, new production defects, observation mutations, MCP calls, MBT campaigns or terminal winners in this run. Scope remains effect-based Grappled/Restrained and walk Speed. Innate-condition admission, fly-only interpretation, Escape/regained-benefit timing and F100 sight/geometry are unqualified. Existing caller spatial facts remain unchanged. Canonical replay and any retirement belong to the integration owner after independent review.
