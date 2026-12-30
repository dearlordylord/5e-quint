# Horde Breaker generator experiment

One candidate pool change reached Horde Breaker but no Hellish Rebuke interrupt. The candidate is discarded; the tracked generator pool remains unchanged. [Machine-readable receipt](2026-12-29-generator-reach.json) records all fourteen history outcomes.

Production was frozen at `45e71b9e65b80655e34725479f20d581596dd6d5`, formal code at `1ab30732d78c7d6fa94b021a04e303957885d8f5`, and the TS bundle SHA256 at `37ae1468615ad2d584d2074dd4e5f5b5ce7eedfb0339804f33c184fe4a168be3`. Both arms used identical content, adapters, native Lean binary and classifiers. Only the candidate's exclusion tuple omitted `ranger-hunters-prey--horde`.

A roster census of ordinary seeds 1–10000 found 0→302 rosters containing Horde Breaker and 0→3 containing it opposite a Hellish Rebuke spell list. Spell-list membership proves neither a legal trigger nor an available Reaction. Seven seeds `[2,9,89,109,1109,3755,9873]` were selected from the roster inventory before playing. This targeted sample measures reach, not an unbiased discovery rate.

| Actual outcome | Before | Candidate |
| --- | ---: | ---: |
| Admitted histories | 7 | 7 |
| Command horizons reached | 7 | 7 |
| Native winner endings | 0 | 0 |
| Adopted command groups | 68 | 71 |
| Histories reaching a Horde offer | 0 | 2 |
| Histories accepting Horde damage | 0 | 1 |
| Histories reaching Hellish Rebuke | 0 | 0 |
| Recorded opening failures | 0 | 0 |
| Raw finding records | 5 | 14 |
| Raw NEW labels | 0 | 7 |
| Confirmed production defects | 0 | 0 |

All fourteen exact adopted histories replayed without a top-level TS or Lean error; only three histories per arm agreed throughout. Eleven fuzz processes exited zero; three candidate processes exited one for findings. Successful execution does not establish agreement. No history ended with a native winner, and discarded proposal transactions are excluded from interaction-reach counts.

Candidate seed 9 reaches Horde offers and declines them. Seed 89 accepts the second target, attack roll and damage: Warlock HP 108→91, the other Warlock 66→60, Ranger unchanged at 30. This establishes a completed follow-up attack, without an interrupt or downed-attacker branch.

The seven NEW labels are finding records across three histories, not seven bugs. Six concern generic Hunter's Prey versus Horde routing or rejected inputs. The remaining label comes from a discarded lethal Chill Touch proposal. A separate actual-engine probe confirms the existing [#507, item 7](https://github.com/dearlordylord/5e-quint/issues/507) / F12 behavior: the engine asks a superfluous Concentration save before committing lethal damage. Either answer then settles at zero HP, Unconscious/Incapacitated and no Concentration. The surviving control keeps Concentration after a successful save and ends it after a failed one. The public pending checkpoint still has the pre-damage HP; it is not an already-Unconscious creature keeping Concentration. No new production issue follows from this probe.

No independent false-alarm verdict was assigned to the seven labels. That is an unassessed denominator, not evidence of zero noise. The small reach gain and unresolved formal routing do not justify enabling the candidate. The audit below counts legal Rebuke opportunities in all three opposing-spell-list rosters. Repair and replay the Hunter routing witnesses before another generator change.

## Reproduction

Use a disposable linked checkout of the stated formal revision with identical generated content and frozen `DND_REPO` / `ORACLE_ENGINE`. Build `oracle-lean` normally. Generate each pool with `python3 oracle/fuzz/pool.py oracle/fuzz/.work/pool.json`; for the candidate, remove only the named exclusion in that disposable checkout. Merge `oracle/sheets.generated.json` and `oracle/sheets.json` into `.work/sheets.json`, as `oracle/fuzz/run.sh` does. Under the ordinary shared resource guard, run each seed separately with the selected pool:

```sh
export FUZZ_JOBS=1 FUZZ_SHRINK=0
export FUZZ_LEAN="$PWD/.lake/build/bin/oracle-lean"
for seed in 2 9 89 109 1109 3755 9873; do
  timeout --kill-after=5s 150s pnpm exec node oracle/fuzz/fuzz.mjs "$seed" "$seed"
  # Checkpoint .work/last.json before the next process replaces it.
done
```

Replay each adopted setup and steps through the real TS adapter and native Lean, recording accepted decisions rather than discarded proposals. The complete commands, frozen input hashes, raw histories, second-replay transaction traces and setup-error receipts are checkpointed in `/tmp/lean1229/wave6`. Initial pool-copy and orchestration errors started no battles and are excluded from all fourteen histories. The durable receipt records the bounded outcome; temporary raw paths are not additional coverage.

A subsequent read-only audit accounts for all three paired seeds (1109, 3755, 9873), each already replayed. Forty observed snapshots retain the level-1 Warlock's 10 HP, Reaction and one slot. No adopted attack targets or damages that Warlock; no Hunter weapon attack occurs. The sole damaging attack hits the Ranger. Range/sight facts in two histories concern attacks on another target and do not create a Rebuke trigger. All three use the old Warlock entry without a preparation mask; neither preparation nor above-slot auto-decline is reached. Zero offers therefore reflects zero legal damage triggers, not three failed eligible Reactions. Actual Hunter HP (44, 92, 60→53) also exceeds the maximum 20 damage of level-1 Rebuke. A directed trigger could qualify survival; the random downed branch needs a genuinely lower-HP witness. This audit adds no engine runs. Reproducible raw-state census is checkpointed in `/tmp/lean1229/wave6/legal-trigger-audit`.
