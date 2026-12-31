# #1349. Full tracked-artifact regeneration

Input `1060c7d88c958a893cdf0d9f97eb68177c01c4d5` from a clean isolated checkout at `/workspace/typescript/dnd-1349-regenerate-1060` on `exp/1349-regenerate-1060`.

```bash
/workspace/.bedr-offload/offload --pull --node 24 bash -c 'git rev-parse HEAD && node --version && pnpm --version && uname -m && pnpm regenerate'
```

The dedicated ARM host reports aarch64, Node v24.22.3 and pnpm 10.29.3. The public regeneration command takes the existing broad lock internally and runs the tracked writers in dependency order. The first failed writer stops the full command and leaves earlier outputs available. There was no wrapper lock, budget change, manual expectation-pin refresh, or manual certificate edit. Full output is `/tmp/1349-regenerate-1060c7d88c-arm.log`.

## Result

The full run exited 1 after 541 seconds. The first 13 generators completed. The final writer, Authored-id site certificate, exited 1 from `node scripts/check-authored-id-dispatch-boundary.cjs --write`.

```text
authored-identity dispatch boundary violation(s) found:
  - packages/mcp/src/srd-authored-sneak-source-experiment.ts:153 dispatches on authored identity "trip" (id-comparison: optionId === "trip")
```

The comparison is in a Vitest experiment under a plain TypeScript filename. Git blame traces it to `4b3826f4354` (`test(battle): qualify SRD-authored Sneak Attack alias`), an ancestor of the tested revision. The run stopped at this guard. It produced no certificate or pin update.

ARM `--pull` completed and the local worktree stayed clean. The offload output tree and the input commit tree both resolve to `3bb0117f3d03a1f96c07ea6b00bf7a78d8142840`. No regenerated output was committed and no second regeneration was run.
