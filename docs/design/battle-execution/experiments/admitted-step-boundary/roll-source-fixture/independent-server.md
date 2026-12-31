# Independent focused fixture run

PASS: both requested TypeScript fixtures executed on the 16-core Hetzner offload server under the broad resource lock. Offload exit status was 0. Server Node v24.22.3; pnpm 10.29.3. The command installed dependencies in the offload environment. Full stdout/stderr: /tmp/1349-roll-source-independent-server.log.

Source checkout /tmp/1349-roll-source-fixture-sol had HEAD 706259537e864fe219f9f43fb6a5b0ae9f93ed31 and empty git status both before and after. No local broad run or source edits were made.

roll-mode-probe executed five supplied scenes: no source, advantage, disadvantage, and both source orders. All five asked the expected first question and accepted the supplied dice. brutal-strike-roll-sources executed 13 strike calls: four for each of two source orders (accepted, declined, missed and follow-up with availability already supplied as spent), plus canceled advantage, Faerie Fire without Reckless, mixed grants, and two multiple-choice-provider cases. Its assertions passed for questions, damage and the checked speed reductions. The supplied facts and fixture world are not Runtime, Quint MBT, MCP, or Surface evidence; no other suites or typecheck were run.
