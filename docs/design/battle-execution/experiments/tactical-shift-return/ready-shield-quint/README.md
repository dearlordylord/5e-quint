# Shield against the accepted Ready Ray roll

The [Quint model](../../../../../../packages/battle-runtime/battle-runtime-ready-ray-shield.mbt.qnt) compares two fixed traces through the selected Ready Ray. They share a published Shield decision for the same provisional hit. The driver consumes actual Runtime questions and offered procedures, reads effective AC from the battle snapshot, and compares the returned envelope to the retained frontier.

A Fighter with Second Wind pending has 18 HP, Speed 30 and AC 10 after Spike Growth. A level-1 Wizard releases a held Ray. The accepted natural 9 totals 14. The Fighter has Magic Initiate (Wizard) for free Shield and a separate Warlock Pact slot for Hellish Rebuke. Under SRD 5.2.1, Shield raises AC by 5 against this very attack. Shield and the Wizard's Ready use different creatures' Reactions. [SRD spell rules](../../../../../../.references/srd-5.2.1/spells.md)

| Trace | Required outcome after restore and refusal |
| --- | --- |
| Accept Shield | AC 15 and one free cast and Reaction spent. The same Ray misses. There is no damage or Slow. The Fighter heals once to 26 HP at Speed 30 and End Turn advances to the Druid. |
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
