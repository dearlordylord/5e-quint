# Ordinary Move through Spike Growth with a restored Core Ray

Full Battle Runtime type checking and both strict Quint-to-Runtime
traces passed on Runtime source
`5917906941d71d24d51e5d3d4b51bb1e36375b77` with the independent model and
driver in combined commit `e2cfbf9c1eeda355ebf7b27dd806df585fdc492f`.
The dedicated ARM server used Node 24.22.3. Each scene replayed one Rust
trace from one sample at seed 1349. The primary matched all 17
post-initialization operations and the child matched all 24. Both reached
`endMover`. The 41 operations count steps across two scenes.
[ARM log](e2cf-strict-arm.log) · [Reached operations](e2cf-reach.jsonl)

## What the Runtime did

- The Wizard in the [primary scene][primary] and Fighter in the
  [child scene][child] each walked 5 feet through Spike Growth at a
  cost of 10 movement. The first Spike roll left 18 HP and offered the
  original Move's Ready Ray.
- In the child scene, B's reported Ready opened a 5-foot movement
  outside Spike Growth before A's Ray was selected. C declined the
  Opportunity Attack and retained its Reaction. B spent one Reaction
  and the original Ready Ray offer returned.
- Both scenes restored the chosen Core Ray on its attack-roll question,
  refused the unavailable Seeking Spell choice, and accepted a lawful
  roll on the transaction and question returned by the refusal. The
  selected resolver processed the correction. Three Cold damage left
  15 HP, Speed 20 and 10 feet spent. A spent its Reaction, the held Ray
  and its Concentration ended, and the Druid retained Spike Growth
  Concentration with one slot spent.
- The first completed Move reported a single movement in the primary
  and two movements in order in the child. The Fighter cost 10 and
  spent turn movement. B cost 5 using its Ready movement. The second
  offered Move traversed another 5 feet of thorns at a cost of 10,
  reported just the new movement, and left 11 HP and 20 feet spent.
  The offered End Turn passed initiative to the Druid while the Ray's
  Speed reduction remained.

The run covers these two scenes on `5917906941`. The earlier [Runtime
controls][runtime-controls] ran on separately recorded revisions. The
known [missing afterDamage result][earlier] was kept as prior evidence.
MCP, additional scenes, and later Runtime revisions are outside this run.

## Source identity

| Item                                                                                  | Object                                                                                    |
| ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Requirements for the primary and child scenes                                         | `f699a4b3493331b5db8065db9cb41facc5e54847` and `2202e25bc1689ca6d0068cc56516d1e4dd8f3649` |
| Base used to write the independent model and driver                                   | `eb1351d274afedc19a1f1ca5ab51f0fc1248a0fe`                                                |
| Model freeze                                                                          | `efb1931b8cefa6c58cb40f871d3f9b03b3f1d290`                                                |
| Driver freeze before candidate assignment                                             | `40dc8fdfd38958a9c1bbf058e6965f6b29f3c039`                                                |
| Runtime source                                                                        | `5917906941d71d24d51e5d3d4b51bb1e36375b77`                                                |
| Local combined commit and observed remote HEAD                                        | `e2cfbf9c1eeda355ebf7b27dd806df585fdc492f`                                                |
| Local combined tree and observed remote tree                                          | `4540d1b9b58f21edee3615bde58acaa388454dcc`                                                |
| Fetched remote result commit                                                          | `2d4f83139de54cdc1df87a6455b266a42caf23f3`                                                |
| [Quint model][model] blob in the local freeze and fetched tree                        | `ad856bae74cac97cc9d40c5d52fd77f0f8c4dcda`                                                |
| [Runtime driver][driver] blob in the pre-assignment freeze                            | `c43c9d24c4d8bc7755510b8c885871224f1ed4ac`                                                |
| Runtime driver blob after fixture corrections in the local combined and fetched trees | `f3ab8015e1fece1ed2b1f7333a04121d9e863cea`                                                |

The first three Git lines in the positive log give the remote HEAD,
candidate ancestor, and checked-out tree, in that order. The tree printed
after the run is the same. The fetched result has that tree as well, and
both blob hashes were read from it and checked against local Git. The
clean status in the log precedes the second tree hash. The tested combined
tree adds only the model and driver to the candidate.

## Earlier runs

| Revision                                   | First observed result                                                                                                                                                                                                                                                                                        |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `5d2adde84d1126c4f8890a1a2e85b21642b1f5c2` | The login shell reset the offloaded Node path and exited 127 before type checking. [Launch log](5d2-launch-arm.log)                                                                                                                                                                                          |
| `5d2adde84d1126c4f8890a1a2e85b21642b1f5c2` | The non-login shell reached full package types, which rejected reading a Spike-specific property directly from the general rolled-dice union. The driver now narrows by the property. [Types log](5d2-types-arm.log)                                                                                         |
| `40dc8fdfd38958a9c1bbf058e6965f6b29f3c039` | Full package types passed on the pre-assignment freeze. The fixture had already supplied the Fighter's planned leather armor. [Types log](40dc-types-arm.log)                                                                                                                                                |
| `db24f2780097ba5b5395219a921bda0be39a1e00` | Combined types passed. Primary stopped during initialization with AC 10 instead of 13 because the fixture had supplied Dexterity to d20 statistics but omitted the armor class ability modifiers. No gameplay operation or reach row was recorded. Bail skipped the child. [Replay log](db24-strict-arm.log) |
| `1e2d6e04fca161c81903f948387777660f9c4442` | The fixture supplied Dexterity to the armor class record for both profiles. Package types rejected the general AbilityModifier constructor, which lacks the armor algebra's Integer brand. The replay did not start. [Types log](1e2d-types-arm.log)                                                         |
| `e2cfbf9c1eeda355ebf7b27dd806df585fdc492f` | The fixture used the armor algebra's existing modifier constructor. Types and both replays passed with the same Quint model and Runtime source. [ARM log](e2cf-strict-arm.log)                                                                                                                               |

## Reproduce

Before candidate assignment, standalone Quint type checking and the
model-only TypeScript simulations passed on the local analysis host.
From the repository root at the model freeze, the simulations observed
the terminal witness once per initializer.

```sh
model=packages/battle-runtime/battle-runtime-ordinary-move-spike-ray.mbt.qnt
quint typecheck "$model"
quint run "$model" --backend=typescript --init=initPrimary --max-samples=1 --max-steps=17 --seed=1349 --observation=terminalWitness
quint run "$model" --backend=typescript --init=initChild --max-samples=1 --max-steps=24 --seed=1349 --observation=terminalWitness
```

From a clean checkout of the combined commit, use the dedicated ARM
server for package types and replay. The cases request all steps in
their respective traces. The environment sets one sample and trace per
case, and the command prints the two reached-operation rows.

```sh
OFFLOAD_TIMEOUT=720 /workspace/.bedr-offload/offload --pull --node 24 bash -c '
  set -eu
  uname -m
  node --version
  git rev-parse HEAD HEAD^^^ HEAD^{tree}
  . scripts/resource-lock-owner.sh
  with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm --filter @dnd/battle-runtime typecheck
  reach_file=$(mktemp /tmp/ordinary-move-quint-reach.XXXXXX)
  trap "rm -f \"$reach_file\"" EXIT
  rc=0
  QUINT_SEED=1349 MBT_BACKEND=rust MBT_TRACES=1 MBT_MAX_SAMPLES=1 MBT_REACH_FILE="$reach_file" with_resource_lock_owner scripts/with-mbt-lock.sh pnpm --dir packages/battle-runtime exec vitest run src/ordinary-move-spike-ray.mbt.test.ts --bail=1 || rc=$?
  cat "$reach_file"
  git status --short
  git rev-parse HEAD^{tree}
  exit "$rc"
'
```

[primary]: ../ordinary-move-spike-ray-expectations.md
[child]: ../ordinary-move-ready-child-expectations.md
[runtime-controls]: ../ordinary-move-runtime/README.md
[earlier]: ../same-source-existing-counterexample-7580.md
[model]: https://github.com/dearlordylord/5e-quint/blob/e2cfbf9c1eeda355ebf7b27dd806df585fdc492f/packages/battle-runtime/battle-runtime-ordinary-move-spike-ray.mbt.qnt
[driver]: https://github.com/dearlordylord/5e-quint/blob/e2cfbf9c1eeda355ebf7b27dd806df585fdc492f/packages/battle-runtime/src/ordinary-move-spike-ray.mbt.test.ts
