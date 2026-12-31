# #1349. Selected Ready Ray returns to its Core caller

Source `abe281c7556394458eb9edcc34e2feef9e291a48` on `exp/1349-core-caller-return-red`, based on the integrated `d6830ffdc0abca92b7ca3b8bd877a4935499d2d1`. The Runtime owns the invocation in Tactical Shift → Spike Growth → selected Ready Ray → native response → Core caller → Tactical Shift healing. The test caller uses `yield*` and the existing Core read capability. It sees the completed child as an opaque value.

## Executable differences

| Source                                     | Scope                                         | First observable result                                                                                                                                                                                               |
| ------------------------------------------ | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `183622a7d4b1aeb9323c8b3c830b9ddf913f3a94` | Strict response wait                          | The caller had already read at the damage stage while the pending Runtime state showed Fighter 14 HP and Speed 20. Three existing tests passed, the strict test failed. `/tmp/1349-core-caller-return-183622a7d4.log` |
| `d055a687ef58b2ecb9be434252003cdfc68a790e` | Early-return mutation on the actual wait path | The native world was 14 HP and Speed 20. Deliberately returning it early still failed the zero-steps-before-response assertion. Five other tests were filtered. `/tmp/1349-core-caller-return-d055a687ef-causal.log`  |
| `16386b7b043f46ae428b2d42c4b2adcc4bdcba57` | Final acts discovery fails after Core returns | Runtime exposed the 22 HP healed session in its `emptyActsAtSettledPoint` defect. Expected the input session at 14 HP. `/tmp/1349-core-caller-return-16386b7b04-red.log`                                              |
| `e470664391232d458c12b6c6b4196538d1ec20bd` | Accepted miss                                 | The caller read retained Ready and Concentration even though Runtime had released them. Its Reaction read already showed spent. `/tmp/1349-core-caller-return-e470664391-miss-red.log`                                |
| `abe281c7556394458eb9edcc34e2feef9e291a48` | Focused Runtime                               | 9/9 tests, exit 0. `/tmp/1349-core-caller-return-abe281c755-focused.log`                                                                                                                                              |

## Focused green

- Accepted Ray damage takes Fighter 18 → 14 and lowers Speed 30 → 20. The Core caller runs zero times before the native response, including restore and a refused stale Ray damage answer. After a legal decline, it reads 14/20 once, then Tactical Shift heals 8, records one move and spends Second Wind once. End Turn moves to Druid.
- A second selected route attempt during the first wait returns its original session and never calls the second resolver. A legal native Hellish Rebuke advances to a new token. The older token is rejected, and the new token accepts a save bundled with invalid damage as a partial answer. Restoring shows only the damage question. Corrected dice remove 5 HP from Wizard. The resumed Core caller reads that changed world exactly once, after which the heal, movement, Reaction and Pact Magic expenditure settle and End Turn advances.
- A technical error in a post-response read and failure of final acts discovery each return the input session at 14 HP. The already advanced in-process activation cannot run twice. Restoring the prior accepted data creates a fresh activation that can complete.
- A miss follows the native released state with Ready and Concentration cleared and the Wizard's Reaction spent. A mixed miss plus unasked damage keeps the exact attack session, token and retained data. The direct invalid evaluation runs no caller step. Each observed valid prefix uses a separate disposable generator and sees the released state. The corrected miss on the returned pair completes once, leaves Fighter at 26 HP and Speed 30, records one movement, preserves Fighter's Reaction, and permits End Turn.

All checks used the dedicated offload host, `bash -c`, aarch64, Node v24.22.3 and the ordinary broad lock. Focused command within the host:

```bash
. scripts/resource-lock-owner.sh && with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --dir packages/battle-runtime exec vitest run src/tactical-shift-core-return.test.ts --maxWorkers=1
```

The tested scope is one experimental selected procedure waiting on an existing native `resolved` checkpoint, with native descendants and the synchronous Ray miss. It excludes a second selected Core descendant by a guard. The experiment does not establish accepting a new Core pause through an invalid batch prefix, preservation of shared subject-phase object outcomes or aura-suppression processing through deferred returns, cross-process publication uniqueness, production migration, MCP or Quint coverage for this exact SHA. The phase/aura bypass is a source observation. The focused fixture does not create the relevant object or aura effects.

## Wider Runtime checks

On the same SHA, guarded `pnpm --dir packages/battle-runtime run typecheck` passed. The guarded Vitest run (`--maxWorkers=1`) passed 202 tests in 13 files, exit 0 in 211 seconds for both commands including offload. These are 196 existing tests (47 in the baseline Cunning Strike and Tactical Shift suites, 149 in the other eleven files) and six new test cases in Tactical Shift (nine total in that file). The previous 199 on `5cb133654a` counted the same 196 existing tests and the first three new cases. The experiment changes twelve files relative to `d6830ffdc0`, which is a source count. Full per-file counts and command output are in `/tmp/1349-core-caller-return-abe281c755-runtime.log`.
