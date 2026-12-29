# Combined candidate checks

The [first full regeneration](first-regenerate.log) succeeds on research `ea29fa23bcd81d458bb2ac9eedd70aca5f4d467a` under Node 22.22.2 with native Dhall-to-JSON 1.7.12. It completes Surface publication, continuation descriptors, Oracle corpus and the remaining reports and source checks. This closes the previously failing generation run for this candidate, not production readiness.

The [generated diff](first-generated.patch) changes two files, committed at `048fedd50a`. The Unit matrix now names the authored trigger's selected damage rider and the real exact-pool Quint driver. The generic Reaction command certificate updates two rows to the same new enclosing-function fingerprint after the reviewed refactor. Independent AST review matches the new `fe826…` fingerprint, two declarations named `command` and one named `commandIssue`. No exemptions or thresholds were added. The independent reviewer also verified the matrix against its authored metadata and real Runtime driver.

The combined complexity check initially [reports only two improved baseline entries](complexity-before-prune.log): the continued procedure scores 12 against its recorded 14, and the Reaction decision scores below the threshold and no longer needs its former 13 allowance. The normal [prune](complexity-prune.log) succeeds. Commit `dff94402e894be33b82c76f61d992500535cf553` lowers 14 to 12 and removes the other allowance. The preceding `5ec2c1bc9b` also includes the mechanical clarification `configuredSetsWithAnyPassingRun`; it changes no game behavior.

Independent combined public execution has an [unresolved cold timeout](combined-ray-first.log). Eight selected-Ray cases pass, then regular cold Core times out at the SDK's 90-second deadline. The ChatGPT cold case is unrun because the command bails. No divergent game question was observed, and this is not counted as a cold pass. The precise cause remains unestablished. The separate cold-Core successes at `7bf028ed54` remain valid for that source, not a substitute for this combined result. The bounded [cold-only repeat](combined-cold-retry.log) passes both cases with the same SDK deadline and full resource budget. Regular retains revision 10 across producer PID 393405 killed by SIGKILL and consumer PID 403656; ChatGPT retains revision 11 across PIDs 412607 and 420339. Eight other cases are filtered out in this repeat, not counted as new passes. The first timeout remains an unresolved reliability observation; the successful repeat does not establish its cause.

The separate [combined Grease public run](combined-grease.log) passes all eight cases, four on each surface. The independent [combined Quint replay](combined-mbt.log) passes 34 traces with no skips: four exact-pool cases, six Grease cases and 24 Touch/Ray cases, one generated trace and production replay each. The [final combined quality checks](combined-quality.log) pass on `dff94402e8`: complexity, test-table facts and Runtime/MCP typechecks. A second full generation and its byte-stability comparison remain open. Cold restoration now passes on this combined source within the stated prepared-character, held-Action and pre-roll restart scope. Product Runtime/Core source is unchanged between `ea29fa23bc` and the later metadata/count-label commits. The new consequence experiment proceeds in a different worktree and is not part of this frozen check. No family migration or route switch follows.

Reproduce in a separate checkout under Node 22:

```sh
pnpm regenerate
```

The package command owns its resource lock. Review the diff before committing it. For the second run, require a clean tracked tree after generation, with no source changes between the committed starting tree and that run. Logs remove trailing blank lines only.
