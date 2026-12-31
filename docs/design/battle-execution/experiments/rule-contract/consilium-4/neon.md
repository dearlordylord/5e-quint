### 1. Option and strongest reason

**Option B** (`inferred`): stop rules-from-data, keep native rules, and extract named moment-owning procedures for laws of order (`inferred`).

**Strongest reason:** Four experiments falsify rules-from-data's payoff while locating Runtime's real bugs (`inferred`). `kernel-shield` edited 333 Runtime lines (+245 new) to run 56 matching lines with zero ordering laws, zero conditions, broken Magic Missile negation (`negatesRepeatedDamageAllocation: false`, [rule-reactions.ts]), and a required native profile (`read in code`, [kernel-shield/README.md]). `from-surface` (576 pieces, 443 for one Unit; native: 135 readers, 120 for one), `third-author` (1/12 whole, 31 words), and `opaque-host` (92/231 Units, 51 host words vs 27 native readers) show the SRD tail moves rather than shrinks (`read in code`). Meanwhile, `frozen-fights`, `areas`, and `concentration` show Runtime fails where one moment splits across ad-hoc paths or reads stale pre-step state (`read in code`).

**Would change my choice:** Choosing **A/C** would require `opaque-host` reaching ≥70% on real Runtime without per-feature save identity, and `kernel-shield` replacing native profiles while exercising real tie-ordering (`inferred`).

### 2. Strongest argument against Option B

Option B does not automate cross-rule discovery: new Units still need native wiring into moment collectors (`inferred`). Without a central rule registry, future rules can still bypass shared owners—as Chromatic Orb bypassed `spell-emanation-target-damage.ts` ([README.md]) and Breath Weapon bypassed `damage-apply.ts` ([areas/README.md]) (`read in code`; risk `inferred`).

### 3. Weak or misread evidence

- **Unreviewed:** All six experiments were written and judged by one author (`read in code`).
- **`kernel` count and host:** 13 vs 25 operations hides 5 conditions and 5 prices in `holds`/`canPay`/`pay` ([host.ts]); its 1,318-line fake host knew positions and `rulesInForce`, neither in Runtime (`read in code`).
- **`kernel-shield` digest:** `implementationId` hashes `rule-kernel.ts`, `rule-words.ts`, and JSON ([rule-ray.ts]), omitting `rule-reactions.ts` and `candidate-ray.ts` (`read in code`).
- **Unplayed counts:** `opaque-host` played 10 Units (2 of 6 drawn read whole; Tiny Hut failed); 81 verdicts are hand-judged ([opaque-host/README.md], `read in code`).
- **Native ordering misread:** `frozen-fights` skips Quint MBT, MCP play, and process restarts, counts 3 open SRD readings (#23–25) as failures (`read in code`), and overlooks Runtime's sequential ordered turn engines in `resolveOrderedStartTurnOccurrences` ([turn-boundary-lifecycle.ts]) and `resolveSeededSelfRestorationEndTurn` ([turn-boundary-lifecycle.ts])—the gap is gating end-turn ordering to one feature (`inferred`).
- **Unseen branches:** Tonight's 12 branches are absent here (`inferred`), though `frozen-fights` shows `fix-area-damage-order` and `fix-turn-end-areas` still omit simultaneous ordering ([frozen-fights/README.md], `read in code`).

### 4. First slice

- **Moment:** **Damage of one event on 1..N creatures** (HP loss, shared damage, zero-HP dispositions, ordered Concentration saves on live state) (`inferred`), prioritized at level 1 (`Burning Hands`, `Breath Weapon`, `Magic Missile`) without spatial-command changes (`inferred`).
- **Files:** New shared procedure (`damage-event-moment.ts` + pure `comesFirst` helper) called by [spells-resolve-save-gates.ts] (replacing pre-computed `concentrationSaves`/`damageDispositionHoles`), [damage-apply.ts] (no Concentration save at 0 HP), [damage-relationship-decisions.ts], and `unit-features.ts` (`resolveAttackActionAreaSaveDamageReplacementUnitFeature`, [areas/README.md]) (`read in code`; extraction `inferred`).
- **Judges:** Frozen fights #5, #27, #28 ([frozen-fights/README.md]), areas #4, #6, #7, concentration #6, an independent Quint MBT slice for `Simultaneous Effects` (`rules-glossary.md:1297`) with mutants, and public MCP play across restarts (`inferred`).
- **Failure:** Asking order for one due consequence; target-list order silently deciding Bless/Concentration (#28); Breath Weapon or Magic Missile needing a separate damage loop (`inferred`).
- **Do not touch:** `turn-boundary-lifecycle.ts`, `persistent-spatial-spell-procedures.ts`, `attack-main.ts`, `battle-runtime-transaction.ts`, Surface Dhall, or rule-data kernel (`inferred`).

### 5. Existing kernel, contract, and prototypes

- **Keep as record:** `docs/design/battle-execution/experiments/rule-contract/` (`inferred`).
- **Reuse:** `comesFirst`/`firstOf` tie-ordering ([kernel.ts], [kernel.ts], `read in code`) as a pure helper over native work; `frozen-fights`, `areas`, `concentration` as judges; `from-surface` ambiguities (sight, `modify_roll_advantage`, `damage`, `"1 round"`) for Surface cleanup (`inferred`).
- **Delete from plan:** Do not merge `claude/1349-kernel-shield` (`rule-kernel.ts`, `rule-words.ts`, `rule-reactions.ts`, `rule-ray.ts`); drop Uncanny-Dodge-from-data, JSON rule vocabulary, Surface-to-contract compiler, and opaque-host (`inferred`).

### 6. The one-question-id fault

**Separate, immediate Runtime protocol repair**, orthogonal to A/B/C/D (`inferred`). `interruptDecisionHole` emits constant `battle:interrupt:decision` ([battle-snapshot.ts], [battle-runtime-protocol.ts], `read in code`) and `concentrationSavingThrowHole` emits `battle:concentration:saving-throw:<id>` with `untrackedDamage` ([damage-apply.ts], `read in code`), so two attacks in one turn collide (`read in code`). Since Runtime owns transactions, holes, and replay under every option ([ADR 0009], `read in code`), scope hole IDs per transaction/checkpoint now and audit MCP duplicate-submission guards separately (`inferred`).
