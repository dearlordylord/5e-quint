# Phantasmal Killer on an unstable dying turn

The focused A2 qualification passed: six actual TypeScript SDK/native histories agree from complete combat-profile openings through the checked end-of-turn outcomes. The repaired formal scheduler reaches Phantasmal Killer's Wisdom save after a dying creature's Death Save instead of requesting a voluntary command. These are bounded histories, not six finished battles or an MBT/readiness claim. No production code changed.

The tested source is `f39ac1ba5225213c5f757ea10939be6ef5ff9821`; the three permanent test files are committed in `82a001d2e26812792f1ae488f308225f16ae6d09`. The companion JSON retains all 836 frozen input hashes, nine source-blob associations, commands, artifact hashes and compact observations. All before/after input hashes matched. Independent test review passed at that exact test commit: `/tmp/lean1229/independent-review/a2-tests-review.md`.

## Rule and admitted setup

SRD `.references/srd-5.2.1/spells.md:4061` says: “For the duration, the target makes a Wisdom saving throw at the end of each of its turns.” Its following sentences require repeat Psychic damage on failure and end the spell on success. Unconscious automatically fails Strength and Dexterity saves, not Wisdom (`rules-glossary.md:1513`). Death Saves happen at turn start (`playing-the-game.md:1233`); a natural 20 restores 1 HP (`:1239`), and damage at 0 HP adds a Death Save failure (`:1241`). The scheduler change preserves that order and the existing one-shot end guard.

All six openings use a Bard 7 College of Lore profile with legal ability scores, all four class features, 11 prepared spells, slots 4/3/3/1, and five cantrips including two Lore Magical Discoveries selections. The level table and additional selections are at `classes.md:584–597` and `:1737–1742`. Combat-profile matching is checked; character creation and MCP admission are outside this test.

The caster first spends its Reaction and Bardic Inspiration through a real opportunity attack and offered Cutting Words **attack-roll** response. Both engines agree on HP 52→48, movement 30→25, Reaction spent and Inspiration 3→2. Phantasmal Killer then deals actual initial damage to down the target. A living ally and opponent prevent a false battle winner. This prelude deliberately bounds every PK history to an already-spent caster Reaction; Cutting Words damage support and Reaction-available PK are unqualified.

## Actual outcomes

| History | Checked result after the legal prelude and cast |
| --- | --- |
| Dying, failed end save | Death 15 → Wisdom 1 → four actual d10 damage; target stays HP 0/dying, spell and Concentration remain. SDK ledger is one success/one failure. |
| Dying, successful end save | Death 15 → Wisdom 20; spell and Concentration end without repeat damage. |
| Natural-20 revival | Death 20 restores HP 1 and opens a voluntary command; Dodge and explicit end precede the later Wisdom save. |
| Living target | Voluntary Dodge and explicit end precede failed Wisdom/repeat damage; HP 8→4. |
| Real Concentration loss | An actual attack and failed caster Constitution save end the spell before target Death 15; no later Wisdom save or repeat damage. |
| Repeat damage reaches death | Death 1 then failed Wisdom and repeat damage reach dead; next actor is reached once. |

The 28 deliberately invalid answers cover cross-frontier dice/D20 tokens, wrong D20 arity and wrong damage-dice cardinality. Each refusal preserves the full SDK state and pending identity, performs zero recorded SDK transactions, preserves complete native **public** state, and permits a valid retry. This proves adapter refusal and recovery; it does not claim that the production reducer rejected a transaction. Native projection does not expose exact Death Save counters: the SDK ledger assertions are direct, while native evidence consists of matching frontier, life, effects and the death-reaching control.

The immutable A1 native supplies three positive agreements (living, natural-20 revival and actual Concentration loss) and three actual old wrong-frontier counterexamples (the unstable dying outcomes). One additional real Duel trial reproduces the old rejected end continuation after an adopted agreeing prefix; that divergent trial is discarded by Duel and receives no additional agreement credit. Its actual signature does not match the general saved F85 end-save predicate. Therefore **zero classifier predicates are qualified for retirement**.

The unchanged saved `oracle/fuzz/found/F85-phantasmal-killer.json` also agrees with the candidate. That is one separate legacy regression with an incomplete one-spell Bard profile, not another complete-profile qualification. The test accepts removal of that case's saved `known` metadata while still replaying its actual commands. General F85 classification and Stable-turn behavior remain outside the qualified repair.

## Reproduction and checks

Run from `/tmp/lean1229/dying-end-tests-worktree`:

```bash
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-broad-workspace-lock.sh \
  bash /tmp/lean1229/dying-end-tests/qualify-1.sh \
  > /tmp/lean1229/dying-end-tests/qualify-1.log 2>&1
```

That retained script sets `DND_REPO`, `ORACLE_ENGINE`, `PHANTASMAL_OLD_LEAN`, `PHANTASMAL_MODEL_ROOT`, `ORACLE_LEAN` and `PHANTASMAL_EVIDENCE`, then runs `node formal/lean-battle-core/oracle/fuzz/phantasmal-dying.test.mjs`. Exact environment values are in the companion JSON and script. Final raw evidence is `/tmp/lean1229/dying-end-tests/run-1/{receipt,sdk,paired,pilot,sheets}.json`; the receipt SHA-256 is `8feaf4d3a055dbafa436b2af80277cc599f5a082d709ac294b3686b73a6ef889`. Earlier old admission is retained separately in `admission-1/`.

Frozen production revision: `45e71b9e65b80655e34725479f20d581596dd6d5`. Engine SHA-256: `37ae1468615ad2d584d2074dd4e5f5b5ce7eedfb0339804f33c184fe4a168be3`. Candidate native: `cfc406afc4e60ac249a70579d0fb5a3e1a9d126ef330bf3630ca24d52d64e061`. Old A1 native: `4cea36c0af4329154017b62882e82e6405d98282b98a23cd657fc906ef7aa661`.

The normal source gate passed: `check.sh` 2456 jobs, native/primitives build 2460 jobs, and port `--check` zero stale outputs on Node 24.22.3. All 751 generated Content modules were unchanged. The owned cache copied completed A1 `lib`/`ir` only, never its binaries; all output directories were real owned directories. Exact gate command/log are `/tmp/lean1229/dying-end-model/finish-gate.sh` and `gate-10.log`; the frozen receipt is `/tmp/lean1229/dying-end-tests/model-gate-frozen.json`. Existing proof names and fuel/turn/stack/end bound conclusions remain; necessary well-formedness and quiet-end premises reflect the new scheduling. This report does not claim a combined root replay, a Stable scheduler correction, general F85 retirement, or terminal battle coverage.
