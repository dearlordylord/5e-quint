# PR 1673 independent RULE / architecture review

Verdict: **SOURCE ACCEPT** for the five documentation files at `c2db18bde965c26327f6aa9d4312dd5568dba273`. No blocking rule or architecture finding in the new tail relative to incorporated checkpoint `9714857`. This accepts a planning and research record, not an execution-engine switch or closure of #1349.

## Scope and method

Read CONTRIBUTING.md and ARCHITECTURE.md, the scoped documentation and checkpoint delta, relevant local SRD passages and project rulings, selected pinned research sources, and current master `8d9a4a1f0699683180502cabfd43627b4623b70c` production sources. The delta names exactly the five files below. I made no product edits and ran no tests, compiler, generators, installation, remote jobs, external calls or GitHub actions. Other contributors' work and root 70 were untouched.

The requested pstack 1.0.2 worker path is absent. Read the available 1.0.3 worker, no-comments, Codex mapping and architect instructions instead. The explicit read-only/no-spawn assignment governs: no nested review or application-code changes were introduced. There are no comment deletion requests, lint suppressions or constraint-encoding changes in this review.

## Rule and responsibility checks

- `CLAUDE.md:5–8` puts a named shared calculation with its shared rule, while preserving exceptions with their granting rule. SRD `playing-the-game.md:105–113` establishes specific-over-general and Round Down; the example `roundDown(damage / 2)` expresses that default. It does not erase round-up exceptions, such as `classes.md:4540`. This is a project-local authoring instruction, not an assertion that every current calculation already uses such a helper.
- ADR 0011:33–49 and BEDR README:878–890 separate Unit-specific authored rules from shared attack/damage/reaction timing and the execution mechanism. The runtime does not acquire authority to choose a target, payment, save or reaction outcome. `procedures.md:11–23` correctly distinguishes authoring a Unit, extending Surface and interpreting a new construct. Possessing separate Advantage/save/Prone constructs does not prove support for their correlated sequence.
- `procedures.md:39–49` attributes Topple/damage ordering to A88/A90 rather than claiming it is wholly explicit SRD text. Local rulings at `rolls-hits-and-reactions.md:325–395` agree, including skipping dead owners/targets and resolving the reaction before the next ordered item. README:1001–1017 likewise labels release continuation after Concentration loss as A190, not an unconditional new SRD sentence.
- SRD `classes.md:7085–7087` supports the visible-attacker/hit/Reaction/halved-damage Uncanny Dodge example. The combined 13+5 damage halved to 9, instead of separately flooring to 8, is consistent with halving this attack's damage. SRD `spells.md:1261–1273` places Elementals' element choice when making the attack. README:123 explicitly says the probe's `attack_hit` timing does not settle that exact timing. Thus the prototype does not become rule authority.
- SRD `spells.md:165–167` limits each caster to expending one slot to cast spells on a turn, not one spell of every payment kind. `feats.md:31–43` supports a Magic Initiate free cast and an alternative slotted cast. README:570–590 and migration:229–269 preserve those payment distinctions. `spells.md:1488–1498` supports Counterspell wasting the action/bonus action/reaction while sparing a slot; consuming a feat use is explicitly identified as the engine's interpretation. The Grease/readied-Orb A-versus-C comparison tests the suspended payer rather than equating attacker and payer. The document carefully does not claim that one illegal offer proves two completed expenditures.

## Current production versus proposed design

ADR front matter remains `proposed`; migration:5–21 explicitly keeps the existing transaction in charge and identifies isolated prototypes. ADR:190–246 and migration phases specify future exits, rather than treating those exits as completed work. The actual current-master attack still contains `replayingChosenBrutalStrikeRoll` and `attackRollModeWasEstablishedBeforeReplay` (`attack-main.ts`, around 2265–2376). Current-master `spells-resolve.ts:708–724,2481,4676` still consults the paid Siphoning checkpoint. These examples substantiate the stated existing recovery burden; the docs do not claim a generic migrated Core kernel is already shipped.

Current-master spell resource code still dispatches payment kinds and tracks pending/committed use. The pinned #1702 alternatives describe historical branches, not proof that current master contains the proposed declaration model. The Grease extension is expressly described as a working-copy experiment needing its own Quint and MCP evidence. Root 70's unlanded implementation is not borrowed as current behavior.

The proposal allows rewriting procedures as execution changes while preserving observable play, one owner and domain responsibilities. It does not impose byte-identical rule syntax across technology changes. The old/new procedure adapters are a bounded implementation migration plan, not old-save compatibility. No compatibility shim or save migration implementation is requested.

## Evidence claims and practical limits

The docs consistently distinguish synthetic fixtures, direct Core calls, production Runtime comparisons, MBT walks, tool games and fresh-process restoration. Examples include 65 question positions versus five completed runs (README:168–172), one-process 298 observations versus actual restart limits (README:227–239), and the separate 20/72–79 ms historical figures whose conditions cannot be reconstructed (README:1184). They do not turn counts into supported-rule totals or speedup claims.

Pinned research objects are locally present. The `251eb22...` slot-use README and four parameterized Magic Initiate fixtures corroborate the described progression and the recorded 137 examples in 37 files. The `79da675...` MBT source contains the two named self/other-defender walks, distinct from the failed-save scenario. These are source/record consistency checks, not fresh execution results. I did not independently replay every historical experiment or attest every raw count. No such new campaign is needed to approve this documentation tail.

The explicit warnings about lost turns despite correct HP, premature replies, independent publication rights, stale HP, slot reservation and failed retry branches are useful removal/stop conditions. They do not assert unperformed MCP recovery or whole-SRD coverage. Phase 3's independent criterion calibration remains future work. The full live #1349/#1661 issue bodies were not supplied and were not fetched under this read-only task; acceptance therefore does not certify their entire acceptance lists or authorize issue closure.

No new blocker found. Historical known defects are reported as historical/baseline or unresolved experiments, not introduced product regressions by this docs-only tail.

## Exact file binding (SHA-256)

- `CLAUDE.md`: `7730a334baa693da4170d5a854b3867f46c8f1a993332704f60535a358dcc413`
- `docs/adr/0011-battle-procedures-and-recovery.md`: `c142313c8b29574163f09ccd4039d79b4426b7dcec9a57f7fa170a14ebcc2cae`
- `docs/design/battle-execution/README.md`: `831ed230661f0e7ee330e770f53851090d481475a9c39780bb30891b3fd10f14`
- `docs/design/battle-execution/migration.md`: `0a7f746a6f970c181c93c6807a22be382001703f4eaa7e14f33d82d07e6e84be`
- `docs/design/battle-execution/procedures.md`: `384c5409ea5a00454c00a3fea7c362727ece7af2252b3e28757ac112fbe5d150`
