# Shield against the accepted Ready Ray roll

The [Quint model](https://github.com/dearlordylord/5e-quint/blob/8407077eb19e6856d90e2a101d53c087648b867a/packages/battle-runtime/battle-runtime-ready-ray-shield.mbt.qnt) compares two fixed traces through the selected Ready Ray. They share a published Shield decision for the same provisional hit. The driver consumes actual Runtime questions and offered procedures, reads effective AC from the battle snapshot, and compares the returned envelope to the retained frontier.

A Fighter with Second Wind pending has 18 HP, Speed 30 and AC 10 after Spike Growth. A level-1 Wizard releases a held Ray. The accepted natural 9 totals 14. The Fighter has Magic Initiate (Wizard) for free Shield and a separate Warlock Pact slot for Hellish Rebuke. Under SRD 5.2.1, Shield raises AC by 5 against this very attack. Shield and the Wizard's Ready use different creatures' Reactions. [SRD spell rules](../../../../../../.references/srd-5.2.1/spells.md)

| Trace          | Required outcome after restore and refusal                                                                                                                                                                     |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Accept Shield  | AC 15 and one free cast and Reaction spent. The same Ray misses. There is no damage or Slow. The Fighter heals once to 26 HP at Speed 30 and End Turn advances to the Druid.                                   |
| Decline Shield | AC 10 and Shield still available. The Ray deals 4 Cold and slows the Fighter to Speed 20. The native Hellish Rebuke offer is declined and healing brings the Fighter to 22 HP. End Turn advances to the Druid. |

## Baseline

Runtime `5c6fd34545862bf28ced7b3df436c3d7c4a4f89f` with model and driver `8407077eb19e6856d90e2a101d53c087648b867a`. In both traces, initialization matched the pending Ready attack with 18 HP, AC 10, Speed 30 and one Shield use. At the first step, `doAnswerAttack`, Runtime published a damage roll instead of the expected `attackHit` Shield decision. No Shield invocation or payment was offered. Runtime still showed 18 HP and AC 10. Restore, refusal and all later steps were unreached. The six earlier comparisons were filtered from this baseline run. [ARM log](baseline-arm.log)

The later bridge freeze `7cf82875f975b0b05c18bf09fb68e4747cf77054` keeps the same model and checks the public frontier returned by a refusal against its retained decision. That check is after the baseline divergence. Type-aware lint and the Battle Runtime package typecheck passed for the later bridge on the baseline Runtime. [ARM quality log](bridge-quality.log)

The reproducer uses ARM Node 24.22.3 and Rust with seed 1349, one trace and one sample per case.

```sh
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-mbt-lock.sh env CI=1 NO_COLOR=1 \
  QUINT_SEED=1349 MBT_BACKEND=rust MBT_TRACES=1 MBT_MAX_SAMPLES=1 \
  pnpm --dir packages/battle-runtime exec vitest run \
  src/tactical-shift-core-return.mbt.test.ts \
  -t 'Shield against the same selected Ready Ray' --maxWorkers=1
```

## Candidate 5a9

Runtime `5a9e4017eb59490611e0157c7b3c139d771e1a72` and unchanged bridge `7cf82875f975b0b05c18bf09fb68e4747cf77054` were combined in `ebc5029c3145f3e160163bc2e487daef7fe3fbab`. The two source blobs match the bridge freeze exactly. The model is `0200a34f2f199278017df3f41d73e8111fc5ad91` and the driver is `3f07dc70d23fb29deeec87432f0880c5d2e61e34`. Running the same locked ARM reproducer without the title filter passed all six earlier traces. [ARM log](candidate-5a9-arm.log) and [completed-trace receipt](candidate-5a9-reach.jsonl)

Both Shield traces matched initialization and submitted the accepted Ray roll of 14. The first returned decision diverged at `doAnswerAttack`. The Runtime published `attackHit` with two Fighter `castTriggeredReactionSpell` options. The model expected one. The driver reported Shield paid with `spellSlot` from the first matching invocation, where the model expected `spellAccessFreeCast`. The Fighter still had 18 HP, AC 10, one free Shield use, an unspent Pact slot and an available Reaction.

Magic Initiate allows the same prepared spell to be cast free or with any available spell slot. This fixture has both resources. The singleton expectation and first-match payment projection therefore do not test the full legal decision. Both traces stopped before restoration, refusal, correction or payment. Neither Shield trace reached a final hit decision, healing or End Turn. Candidate types were outside this run. [SRD Magic Initiate](../../../../../../.references/srd-5.2.1/feats.md#magic-initiate)

## Both Shield payments on the same candidate

The SRD-based correction `81a4a2eb6482f1893e72e8ff7cedce0826632b11` models both legal spell/payment pairs as an unordered set. The driver compares all offered invocations and uses the actual free-cast procedure reference for the accept trace. The only changes on top of Runtime `5a9e4017eb59490611e0157c7b3c139d771e1a72` in combined input `6ab38f21b93e2f4dccb4618e1d6c948d487c379f` were model blob `924deef431d948e4448f4a532a9444e2a12ebf3d` and driver blob `8b9e2f16b7e6d7ebc74949ce8f753a9fde1fd5af`.

ARM Node 24.22.3 with locked Rust, seed 1349, one trace and one sample per case passed all eight cases. Six earlier traces matched 70 total steps after initialization. The new accept and decline traces matched five and seven steps respectively after initialization. Both restored the actual decision for total 14 and refused an obsolete attack answer while preserving the public Shield decision and the world. Both then answered that same decision on the returned transaction. [ARM log](candidate-5a9-payments-arm.log) and [completed-trace receipt](candidate-5a9-payments-reach.jsonl)

- Accept consumed one free Shield use and the Fighter's Reaction, preserving the Pact slot. Effective AC rose from 10 to 15. The Ray produced no damage question or Slow. The pending Second Wind healed the Fighter once to 26 HP at Speed 30. End Turn advanced to the Druid.
- Decline preserved AC 10, the Reaction and both payment resources. The Ray dealt 4 Cold, leaving 14 HP and Speed 20, and Runtime offered Hellish Rebuke. Declining it allowed Second Wind to heal once to 22 HP. End Turn advanced to the Druid.

The two new traces exercised the free-cast and decline choices. They verified that the spell-slot choice was offered.

## Both Shield payments on the baseline

The corrected model and driver also ran unchanged on Runtime `5c6fd34545862bf28ced7b3df436c3d7c4a4f89f`. The detached run used exact tree `81a4a2eb6482f1893e72e8ff7cedce0826632b11`. Its two source blobs match the passing candidate input. Both new traces submitted the attack roll and failed at `doAnswerAttack`. The actual returned question requested damage (`rolledDice`) and offered no reaction. The model expected both legal Shield payments. The Fighter had 18 HP, AC 10, an available Reaction, one free use and an unspent Pact slot. Restore, refusal, correction and later effects were unreached. The six earlier traces were filtered. [Locked ARM log](baseline-5c6-payments-arm.log)

## Candidate quality

On combined input `6ab38f21b93e2f4dccb4618e1d6c948d487c379f`, focused type-aware lint and Prettier passed for the Quint driver. Battle Runtime package typecheck failed with TS2741 in `src/tactical-shift-core-return.test.ts:2238` and `:2324`. Both candidate fixture returns omit the required `wizardTurn`. The driver had no type diagnostics. [Locked ARM quality log](candidate-5a9-payments-quality.log)

## Final candidate e4ae

Exact Runtime and test fixtures at `e4ae26e1a4c9d60fe96786b15defc03eb4c00d90` were combined with the two unchanged `81a4a2eb6482f1893e72e8ff7cedce0826632b11` bridge files in `a9c275822d077d955978941b96d9a8a51bdd7610`. The only added or changed blobs are model `924deef431d948e4448f4a532a9444e2a12ebf3d` and driver `8b9e2f16b7e6d7ebc74949ce8f753a9fde1fd5af`.

All eight traces passed with aarch64 Node 24.22.3 and the locked Rust backend, seed 1349, one trace and one sample per case. The six earlier traces matched 70 steps after initialization and the two Shield traces matched 12. Both branches retained the actual decision for total 14 across restore and stale-answer refusal, then answered it on the returned transaction. Free Shield raised AC 10 to 15, spent one free cast and one Reaction, missed the Ray, left Speed 30 and finished healing to 26 HP. Declining Shield preserved AC 10 and both ways to pay, left 14 HP and Speed 20 after 4 Cold, and offered Hellish Rebuke. Declining Rebuke finished healing to 22 HP. Both executed End Turn and advanced to the Druid. [ARM log](candidate-e4ae-arm.log) and [completed-trace receipt](candidate-e4ae-reach.jsonl)

This run checks the selected Ready Ray inside Tactical Shift with actual Runtime operations. It exercises free-cast and decline, checks the spell-slot offer, and leaves spell-slot expenditure and other encounter paths outside these two traces.

Battle Runtime package typecheck passed on the same combined tree under the ARM workspace lock. The driver blob matches the one that passed focused lint and Prettier on the earlier candidate. [ARM typecheck log](candidate-e4ae-types.log)

## Unified candidate c915

All eight model traces passed directly on the clean merged tree `c9158d5670fce044e6c3f40aeaaaa260b817fff6`. The driver and model match the blobs recorded for the final Ready defense candidate. The six earlier tests reached 70 operations after initialization and the two Shield traces reached 12. All eight reached Fighter End Turn. The Shield traces cover restore, refused obsolete attack answer and then either free Shield or decline. Each transfers the turn to the Druid. [Locked ARM Rust log](unified-c915-arm.log) and [reach rows](unified-c915-reach.jsonl)

Battle Runtime package typecheck passed on that same tree. ARM used Node 24.22.3, and the Rust run used seed 1349 with one trace and one sample per test. [Locked ARM typecheck](unified-c915-types.log)

## Unified Tactical Shift and Touch Shield on 153

Exact tree `1535726f2a15a1ab1b374b4ce6aaa1bb84d79c82` passed nine Quint traces against Battle Runtime. The eight Tactical Shift traces retained their original model and driver blobs. The new Touch model blob is `78595c32487ec41c64d6c0c477b440851b1fc661` and its driver is `7ab6458d0e63715293a2a73ffbc6038dbf70725f`. The reach rows record 95 operations after initialization, comprising 70 across the six earlier Tactical Shift cases, 12 across the two Tactical Shield cases, and 13 on Vampiric Touch. All nine reached End Turn. [Locked ARM Rust log](unified-153-arm.log) and [reach rows](unified-153-reach.jsonl)

The Touch wizard had already spent a third-level slot on Vampiric Touch when the selected Ready Ray rolled 14. The Runtime offered free Shield alone. The trace restored that decision and rejected an obsolete Ray roll, then spent the free Shield and Reaction. At AC 15, the same Ray missed. The original Touch then dealt 6 to the Bandit, healed the wizard for 3, and End Turn advanced to the Bandit. The Tactical Shift fixture still tested both available payments and the free-cast and decline outcomes. Each fixed trace used one sample.

ARM Node 24.22.3 under the normal locks used Rust seed 1349 and one trace per test. Battle Runtime package types passed on the same exact source. The separate historical run passed 39 more model comparisons on that source. [ARM types](unified-153-types.log) and [historical comparisons](../../offload-qualification/1535726f2a-broader-mbt/README.md)

```sh
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-mbt-lock.sh env CI=1 NO_COLOR=1 \
  QUINT_SEED=1349 MBT_BACKEND=rust MBT_TRACES=1 MBT_MAX_SAMPLES=1 \
  pnpm --dir packages/battle-runtime exec vitest run \
  src/tactical-shift-core-return.mbt.test.ts src/touch-ready-ray-shield.mbt.test.ts \
  --maxWorkers=1 --bail=1
with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm --dir packages/battle-runtime typecheck
```
