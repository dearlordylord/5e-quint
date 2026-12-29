# Does a readied Core Ray return after Hellish Rebuke?

The regular and ChatGPT MCP surfaces each played the experiment from character creation through End Battle. They recreated the MCP host and reopened SQLite in the same Node process at the Fighter's Hellish Rebuke offer. The selected Core Ray was still waiting for the Reaction. Accepting Rebuke finished the Ray and then Second Wind. [Scenario][test]

## What the table played

The Druid casts Spike Growth. The Wizard uses Ready to hold Ray of Frost until the thorns deal damage. The tools create the level 5 Fighter as an Infernal Tiefling, whose sheet shows an unspent free Hellish Rebuke. The Fighter uses Second Wind and chooses to move first with Tactical Shift. One 5-foot path through the thorns costs 10 feet of Tactical Shift's movement. The Fighter takes 4 Piercing damage and healing waits.

1. The Wizard releases the readied Ray with a Reaction. It deals 3 Cold damage and reduces the Fighter's Speed from 30 to 20. The Fighter is at 37 of 44 HP when the Ray opens the Rebuke offer. The pre-Ray saved checkpoint carries the original 10-foot movement cost and the pending Second Wind die.
2. After the host and SQLite connection reopen, the public state shows the same offer. The tools reject a repeated Ray damage answer because the pending input is a Reaction. The test reads the SQLite record again and compares the continuation and accepted operations with the saved record. `read_battle_state` returns the unchanged offer for the next reply. This refusal happens during public input admission. A Runtime retry token is outside this check.
3. The Fighter casts the free Rebuke. The Wizard fails the Dexterity save and takes 2 Fire damage from `[1, 1]`. The Ray returns and the Fighter heals 6 HP, ending at 43 of 44 with Speed 20 and normal movement unspent. The Fighter spent their Bonus Action, one Second Wind use, their Reaction and the one free Rebuke. The Wizard spent their Reaction and ended Concentration. The Druid kept Concentration on Spike Growth. End Turn passed to the Druid. After End Battle, the tools reported 43 HP on the Fighter's sheet and 6 HP on the Wizard's sheet.

The test checks one submitted Tactical Shift path and its cost in the saved checkpoint. A count of final movement events is outside the public assertions. These plays cover a host reopen in the same process and leave cold-process recovery open.

## Run record

All runs used `bedr-offload-1`, Node 24.22.3, pnpm 10.29.3 and one Vitest worker. The snapshot IDs below come from the dedicated host's `git rev-parse HEAD` output.

| Exact source and runner snapshot           | Observed result                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `b2c76aee2421b959bbc56f593f0df4a31d99c883` | Four public games passed. Two Human Fighter games reopened at the Ray roll and two Infernal Fighter games reopened at Rebuke, one of each per surface. The table-fact check and full MCP typecheck, including the continuation descriptor check, passed. [Raw log](raw/b2c76aee24-arm.log)                                    |
| `829998a2ecc95499e8e5458827472a19d53ac3e1` | The regular Infernal game reached the Rebuke Dexterity save. A test assertion expected `targetIds`, which the public single-target question omits. The assertion stopped the run before the damage reply. [Raw log](raw/829998a2ec-arm.log)                                                                                   |
| `fd9a9015c7045caba41b5ff6a811b584fd4a9eda` | Both Infernal games and the table-fact check passed. The games checked the Dexterity prompt, the accepted Wizard save and the Wizard's HP. The Human cases were filtered out, and the full MCP typecheck still refers to `b2c76aee24`. The regular causal control followed in the same log. [Raw log](raw/fd9a9015c7-arm.log) |

## Where a forced Core return failure stopped play

On `fd9a9015c7`, a temporary mutation threw immediately after `yield awaitNativeWindow` returned in the Core Ray. The regular MCP game still reached the Rebuke offer, reopened SQLite, rejected the stale Ray dice, selected Rebuke and accepted the Wizard's failed save. The first divergence was the `[1, 1]` Fire damage reply. `fill_battle_hole` returned `BATTLE_TRANSACTION_DEFECT` and presented the same Rebuke damage question (`2d10-fire`). In that error reply, the Fighter still had 37 of 44 HP and Speed 20, and the Wizard still had 8 of 8 HP. The error reply itself is the evidence for that state. The control performed no post-error SQLite read.

The original wrapper exited 1 because its validator grepped for `Selected Core return failed: Forced failure after the native Core wait.`, which the public MCP error did not expose. The [corrected validator](validate-causal.py) passed offline against the original raw log. It checks the public error, the retained damage question and the pre-completion HP. This validation used the retrieved log without running the SDK again.

The historical wrapper's exit trap restored the source. The pulled output `af9739b4cf151262544bb59a2a91cc740975b3d5` and `fd9a9015c7` have identical Git trees. `candidate-ray.ts` had the same SHA-256 before the mutation and in the pulled output, `16631aa3ad8b19236e39978b27dace90ee657ea395f0e71bf74913def15f0519`.

## Does the earlier resolver control still distinguish the Core Ray?

The [existing single-regular control](../controls.sh) also ran on `fd9a9015c7045caba41b5ff6a811b584fd4a9eda`. Forcing a miss inside shared Core returned directly to the pending heal with no Cold damage question. With the older resolver substituted under the same deployment ID, the first divergence was the restored attack asking `Spell damage (1d8-cold)`. The test stopped at that question. The control wrapper exited 0 after confirming both observations. The pulled output `20814add2bb2be8f95c5f6d4959ccfff8af8645f` has the same Git tree as `fd9a9015c7`. [Raw log](raw/fd9a9015c7-existing-controls-arm.log)

## Unified qualification

The dedicated ARM runner tested exact integrated revision `750f71ee264447397924e49d8f9c42153ba34dd1` with Node 24.22.3 and pnpm 10.29.3. The table-fact check, full MCP package typecheck and continuation descriptor check passed. One regular and one ChatGPT game each reopened at the readied Ray attack roll with a Human Fighter. One regular and one ChatGPT game each reopened at the Hellish Rebuke offer with an Infernal Fighter. All four reached End Battle. The output tree `bf61ae30c8e0fb3685af8adec759683c7d59a7f5` matches the tested source tree. [Raw log](raw/750f71ee26-unified-arm.log)

The public games reopen SQLite under a new MCP host in the same process. The stale Ray damage reply is refused by public input admission and leaves the accepted SQLite history intact. The separate causal controls above retain their `fd9a9015c7` source and results.

## Reproduce

Keep the [runner](run.sh) and [validator](validate-causal.py) accessible outside the isolated test checkout so they can be loaded while that checkout is on a source revision predating this receipt. On either exact `b2c76aee24` or `750f71ee26` checkout, run the `baseline` mode. On `fd9a9015c7`, run `native` and `causal`.

```sh
runner=/path/to/frozen-evidence/run.sh
validator=/path/to/frozen-evidence/validate-causal.py

OFFLOAD_TIMEOUT=900 /workspace/.bedr-offload/offload --pull --node 24 \
  bash -c "$(cat "$runner")" bash baseline
OFFLOAD_TIMEOUT=600 /workspace/.bedr-offload/offload --pull --node 24 \
  bash -c "$(cat "$runner")" bash native
OFFLOAD_TIMEOUT=600 /workspace/.bedr-offload/offload --pull --node 24 \
  bash -c "$(cat "$runner")" bash causal "$(cat "$validator")"
```

On `fd9a9015c7`, reproduce the earlier resolver control with the same toolchain.

```sh
OFFLOAD_TIMEOUT=600 /workspace/.bedr-offload/offload --pull --node 24 bash -c '
  set -eu
  export DND_VERIFICATION_BUDGET_GIB=22 DND_VERIFICATION_COMMANDS=2
  bash docs/design/battle-execution/experiments/tactical-shift-return/public-mcp/controls.sh
'
```

From this receipt's directory, validate the historical negative result and the evidence files offline.

```sh
python3 validate-causal.py raw/fd9a9015c7-arm.log
sha256sum -c SHA256SUMS
```

[test]: https://github.com/dearlordylord/5e-quint/blob/750f71ee264447397924e49d8f9c42153ba34dd1/packages/mcp/src/tactical-shift-return-public.test.ts
