# Does a Core caller wait for the Ray's response?

The first Runtime comparison diverged when the Fighter took the Ray's damage.
Quint expected the Core caller to be waiting. The caller had already read the
Fighter at 14 HP and Speed 30. The battle was at 14 HP and Speed 20 and asked the
Fighter whether to cast Hellish Rebuke. All other fields in that comparison
matched. The replay stopped at this transition. [ARM log](arm.log)

The [Quint scenario](https://github.com/dearlordylord/5e-quint/blob/29ae043f48fd662b993698863d993184e4a1c140/packages/battle-runtime/battle-runtime-core-caller-ray-response.mbt.qnt)
starts at the Ray's damage question. The
[Runtime replay](https://github.com/dearlordylord/5e-quint/blob/29ae043f48fd662b993698863d993184e4a1c140/packages/battle-runtime/src/tactical-shift-core-return.mbt.test.ts)
gets there by casting Spike Growth, holding Ray of Frost with Ready, choosing
movement before Tactical Shift's healing, walking five feet through the spikes
and using the Ready Reaction after the Fighter takes 4 damage. The Wizard hits
with a natural 15. The table supplies the requested facts that the Fighter sees
the Wizard within 60 feet. The Fighter has Hellish Rebuke available through
Warlock and can decline it. The caller delegates to the selected Core Ray and
reads after the child returns.

| Compared or planned step                           | Fighter HP and Speed | Core caller reads                                  | Runtime observations                                                                                                                                                         |
| -------------------------------------------------- | -------------------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Initialization compared                            | 18 HP, Speed 30      | Zero                                               | Wizard's Ray asks for Cold damage. Fighter has used their Bonus Action and has two Second Wind uses left.                                                                    |
| Ray damage reply diverged                          | 14 HP, Speed 20      | Expected zero. Observed one at 14 HP and Speed 30. | Fighter can cast Hellish Rebuke. One Ray damage application was evaluated.                                                                                                   |
| Restore and reject the stale Ray damage reply      | 14 HP, Speed 20      | Zero expected                                      | Same Rebuke decision. Restore evaluates one Ray damage application in the reconstructed world. The stale reply adds none.                                                    |
| Decline on the transaction returned by the refusal | 22 HP, Speed 20      | One expected at 14 HP and Speed 20                 | Second Wind restores 8 HP after the read. One movement outcome costs 10 feet, leaving all 20 feet of normal movement. The Bonus Action and Second Wind use are charged once. |
| Fighter End Turn                                   | 22 HP, Speed 20      | Still one expected                                 | Druid becomes active.                                                                                                                                                        |

The replay compared initialization and the first transition. Restoration,
refusal, decline and End Turn describe the Quint expectations. The
[reach file](reach.jsonl) is empty because the runner appends reach entries after a
successful replay. The three existing Tactical Shift walks were filtered out.

## Reproduce

The run used test revision `29ae043f48fd662b993698863d993184e4a1c140` with Runtime
from `183622a7d4b1aeb9323c8b3c830b9ddf913f3a94`. Rust used the compiled model
with seed 1349 (`0x545`), one requested trace and one allowed sample. The
state comparison at the first Ray damage answer establishes that Quint
compiled and supplied a trace to the TypeScript replay. One trace exercises
this fixed scene on the selected experimental route. MCP and production
qualification remain open.

```sh
/workspace/.bedr-offload/offload --pull --node 24 bash -c '
evidence=docs/design/battle-execution/experiments/tactical-shift-return/core-caller-baseline
mkdir -p "$evidence"
export MBT_REACH_FILE="$PWD/$evidence/reproduction-reach.jsonl"
: > "$MBT_REACH_FILE"
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-mbt-lock.sh env CI=1 NO_COLOR=1 \
  QUINT_SEED=1349 MBT_BACKEND=rust MBT_TRACES=1 MBT_MAX_SAMPLES=1 \
  pnpm --dir packages/battle-runtime exec vitest run src/tactical-shift-core-return.mbt.test.ts \
  -t "matches Quint when a Core caller" > "$evidence/reproduction.log" 2>&1
status=$?
cat "$evidence/reproduction.log"
exit "$status"
'
```

The first launch exited 125 before Quint ran. The logging pipeline left the
lock wrapper without its recorded shell owner. The replay above redirected
output from the owning shell and acquired the MBT lock. [First launch](lock-setup.log)
