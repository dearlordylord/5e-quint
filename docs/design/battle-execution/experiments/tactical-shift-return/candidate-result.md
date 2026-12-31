# Runtime movement damage and return to Second Wind

Candidate `39e33e1acb9202879c825dc6f3fc763d957fa0f9` on `work/1349-tactical-shift-core-return`, preserving the [first mismatch at the test-only revision](result.md). Node 22.22.2, pnpm 10.29.3, Vitest 4.1.11. The checks used the single-worker broad verification lock and the worktree's local workspace package links.

The first nominal check hit Vitest's 5-second test timeout with a reported duration of 5.94 seconds for the case. The log contains no reported semantic assertion and does not establish the cause of the timeout. [Nominal run](candidate-39e33e1acb-nominal5s.log)

The diagnostic rerun kept the candidate bytes and worker/resource settings and used a 15-second test timeout. The one Runtime case passed in 2.97 seconds, 62.29 seconds including loading. It exercised the following observable actions.

- After Spike Growth [2,2], the table received a damage-triggered reaction choice. The Fighter was at 18 HP, with Speed 30 and no ordinary movement spent. The result identified the Druid and Fighter with damage 4, HP loss 4 and no Hit. Second Wind's Bonus Action and its single use were already spent before the response, leaving two of three uses.
- The offered Wizard Ray was released through the actual Core route. Restore at its attack question retained the selected route. The wrong total 15.5 was refused, and the corrected roll using the returned session and transaction reached the same Ray's damage question.
- The legal Ray damage [3] returned to the Fighter's original action. The settled result had 23 HP, Speed 20 and one movement outcome costing 10 feet out of Tactical Shift's allowance. The regular Move with the 20-foot budget was still available. The Wizard's Reaction and held Ray were spent, and the Druid was still Concentrating on Spike Growth.
- End Turn advanced initiative from the Fighter to the Druid. The Fighter remained at 23 HP and Speed 20 with two Second Wind uses.

[Diagnostic run](candidate-39e33e1acb-diagnostic15s.log) · [Replay command](replay-candidate.sh)

This experiment is limited to one directly recorded movement-damage application. The order of damage and responses for multiple recipients remains open. The current MCP continuation descriptor has no field for the new completion. The descriptor validator rejects unknown fields, so MCP save/reopen remains blocked until regeneration and its own play. The structured clone and restore above were in Runtime. No Quint or MCP check ran on this revision in this experiment.

## Causal control

A second diagnostic invocation forced the miss branch inside the shared `resolveOrderedHit`, after the defense step. The Runtime Ray adapter and everything outside that line were unchanged. It reached the restored attack question and the corrected answer as before, but that answer returned `settled` and the available acts with 26 HP and Speed 30. The ordinary movement spend was still zero. The passing route had asked for Ray damage at 18 HP and Speed 30, so this changed the first result of the same legal reply. The check stopped at that assertion without supplying a damage answer. The nonzero exit was expected. [Forced miss log](core-miss-39e33e1acb-diagnostic15s.log)

The shell wrapper held the normal broad lock for editing, running and restoring the file. Its reservation was 6 GiB because the lock classified the wrapper as a Bash command. The actual Node and Go limits and one Vitest worker remained the same. After the run, the shared procedure's Git blob and working file both hashed to `e47a79aa56acfaa17b4496073c14df6e1908df31`, and the checkout was clean.

## Nominal confirmation

After byte restoration, the exact candidate passed the ordinary test command again with its unchanged 5-second timeout. Vitest ran one case, taking 736 ms within the case and 111.97 seconds total. The clean checkout and matching source blob were verified, and `git diff --check` passed. This is evidence for this isolated Runtime case with the ordinary timeout. The earlier 5.94-second timeout remains in the record. [Nominal confirmation](candidate-39e33e1acb-nominal5s.log)
