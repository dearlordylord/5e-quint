# Heroism on a dying bearer: F85 A1 qualification

The focused qualification passed for model `d3394181eb8d895302a554a2fb08be789df58222` and tests `549d6fbd82a23106001e782c97007511e0d6ca08`. Six primary histories and all six complete opening profiles agree between the actual SDK and the normally built native model. The exact minimal saved case also agrees through the ordinary SDK command-line adapter and the native model. This is the automatic start-effect repair, A1. It does not repair Phantasmal Killer's end-turn scheduler or stable-creature turns, and it does not claim suppression retirement, canonical integration, finished battles, MCP play or Quint MBT readiness.

SRD `.references/srd-5.2.1/spells.md:3160` grants Heroism Temporary HP equal to the caster's spellcasting ability modifier at the start of each target turn, with no living-only qualifier. The Death Save rule is `playing-the-game.md:1233`; natural20 healing and death failures are at1235–1241. Line1269 says: “If you have 0 Hit Points, receiving Temporary Hit Points doesn't restore you to consciousness. Only true healing can save you.” Incapacitated forbids actions and Reactions (`rules-glossary.md:927`); the spell's forced consequence is not a voluntary Reaction taken by its bearer. The shared model policy admits ordinary living responders, preserves explicit posthumous restrictions, and allows non-posthumous forced consequences for living or dying bearers, excluding dead bearers. No feature-name dispatch or scheduler change is involved.

Admission was established before qualification. The caster is a complete level1 Bard: CHA16/CON14, maxHP10, AC12, two Bard cantrips, four prepared level1 spells, two slots and three Bardic Inspiration uses. Heroism, Cure Wounds, Healing Word and Thunderwave are prepared; Dancing Lights and Vicious Mockery are known. A Fighter1 starts at3/12 HP. Bard25 casts real Heroism, hostile Fighter5 at22 actually hits for4 damage, then the target at20 starts with0HP. A living Friend at10 and the living hostile prevent a terminal winner. Actual effect bindings identify the Bard as source with amount3; the target's CHA10 would supply0. The actual Death Save15 is requested while the target has0 Temporary HP, then Heroism grants3. The target remains0HP/dying/unconscious with one success and zero failures; play advances to Friend.

| Primary actual history | Target's final HP / Temporary HP / life | Checked consequence |
| --- | --- | --- |
| Heroism, downed, Death Save15 | 0 / 3 / dying | Grant occurs without healing or resetting the success |
| Heroism, hostile misses | 3 / 3 / alive | Living bearer retains the ordinary grant |
| No Heroism, downed, Death Save15 | 0 / 0 / dying | No grant without the effect |
| Heroism, actual caster hit and failed Concentration save | 0 / 0 / dying | Real effect removal prevents the grant |
| Heroism, downed, natural20 | 1 / 3 / alive | Death counters reset; ordinary Dodge is then accepted |
| Heroism, two natural1 Death Saves | 0 / 3 / dead | First two failures survive Temporary HP; later failure reaches death |

The death history already carries3 Temporary HP. Its unchanged amount cannot distinguish an attempted same-amount regrant. It is a death/counter/non-revival control, not an independent observational proof of dead-effect exclusion; the model's life-policy proof establishes that exclusion separately. Simultaneous start ordering is recorded as actually offered, not claimed as the only SRD ordering.

Five primary Death Save frontiers deliberately receive two d20s instead of one. All five refuse, preserve the complete SDK state/session/pending identity and native public state, and accept a valid retry. These SDK refusals occur in the adapter before a runtime transaction; native preservation covers public state, not unpublished internal state. Four selected histories—living, no effect, genuinely ended Concentration and natural20 revival—also agree with the immutable old model. No claim is made that every sibling was an old-model positive control.

Two additional fresh histories submit an unsolicited Action or Reaction while the Death Save is pending. Both engines refuse and preserve state/payment; valid recovery reaches the exact primary final state. These test pending-frontier discipline, not life-only exclusion. They receive zero whole-history agreement credit. The Action deliberately retains comparator `DIFF`, with “the case is stuck” versus “both wait for an answer”; the Reaction comparison is `ok`. The comparator and its guard were not changed.

A separate fresh canonical SDK replay against immutable old native `d3d4` agrees through the full opening, Heroism cast and hostile downing prefix, then reaches the actual fault: SDK Temporary HP3 versus old native0 at0HP/dying. Real `Duel.judge`, `Duel.context`, facts and `findingOf` produce `end: TS [X.tempHp: N -> N] Lean []` in a dying/Heroism context, classified F85. No observations or signatures are fabricated. The permanent test retains the exact historical Heroism predicate as test data; the live registry must have that exact entry or none. After retirement, the actual old signature must match no live suppression. The independent F85 end-save predicate is outside this qualification.

Counts are six primary SDK histories, two frontier-control histories, one canonical old-witness SDK replay and one ordinary SDK CLI replay: ten SDK executions, not ten distinct battles or agreements. Candidate agreement credit is six primary histories plus one separately counted canonical ordinary-adapter history. There are four old positive comparisons, five primary refusal/retry checks and one old Heroism fault witness. There are zero terminal battles, MCP calls and MBT campaigns.

Frozen production is `45e71b9e65b80655e34725479f20d581596dd6d5`; SDK SHA256 is `37ae1468615ad2d584d2074dd4e5f5b5ce7eedfb0339804f33c184fe4a168be3`. Candidate SHA256 is `4cea36c0af4329154017b62882e82e6405d98282b98a23cd657fc906ef7aa661`; old native SHA256 is `d3d4e1340299d107d00fae7a02467ff73eb2c2532e3cc344ed8f0b0795060443`. All835 input hashes agree before and after the final run, including the complete model source tree, six committed authored model blobs, driver/test/adapter/comparator/classifier files, profiles/vocabulary, canonical case and executable inputs. The model HEAD was already `d339418` during the final run.

The model owner's normal gate separately passed `bash check.sh` (2456 jobs), `lake build oracle-lean oracle-primitives` (2460 jobs), and port `--check` (zero stale files). All751 generated modules remained identical. The normal private cache was seeded from completed library/IR files, never an existing native binary or writable symlink. Its initial proof-preparation failure and later successful gate are retained as build evidence, with no battle credit.

Exact final commands and raw evidence are under `/tmp/lean1229/dying-effects-tests`: `qualify-3.sh`, `qualify-3.log`, `run-3/receipt.json`, `sdk.json`, `paired.json`, `frontier-negatives.json` and `final-manifest.json`. The JSON files named after `receipt.json` are in `run-3/`. The adjacent durable report JSON records all835 input hashes, commands, artifact hashes, complete inputs, source bindings, actual final states/counters, refusal owners and old signatures. Model build evidence is in `/tmp/lean1229/dying-effects-model`. Recorded execution:

```sh
cd /tmp/lean1229/dying-effects-tests-worktree
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-broad-workspace-lock.sh \
  bash /tmp/lean1229/dying-effects-tests/qualify-3.sh \
  > /tmp/lean1229/dying-effects-tests/qualify-3.log 2>&1
```

Development evidence remains separate: `admission-1` proves the first legal old fault; `run-1` reached the battle but was unqualified because the deliberate invalid Action triggered the comparator diagnostic, not a setup or infrastructure failure; `run-2` passed the preliminary six histories; `run-3` is the final exact-byte qualification. No production change or new production defect is claimed. Canonical inventory, metadata changes and any retirement belong to the integration owner after independent review.
