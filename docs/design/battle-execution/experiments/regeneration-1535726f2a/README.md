# ARM regeneration: first output differs

The first full regeneration completed all 14 writers and exited 0, but changed `scripts/authored-id-collision-sites.jsonl` (7 insertions, 5 deletions). Therefore byte stability is not established and the second run was not started under the stop condition. The [patch](first-output.patch) preserves the complete output difference; the [raw log](first-arm.log) preserves the run and pull.

The intended source was commit `1535726f2a15a1ab1b374b4ce6aaa1bb84d79c82`, tree `872d8c651f678f6965fb0b40bdd69a7e2c674ce7`. The first job was accidentally launched from a shared checkout while another documentation commit was made. Its actual offload snapshot was `a87453aa1a0e1510f820d37560d3ace0a341fc9c`, tree `5129b9249c87efbc47b1bc63b57c225d62954c9e`; compared with the intended source it adds only `docs/design/battle-execution/experiments/admitted-step-boundary/ready-shield/SHA256SUMS`. Thus this is not a full-tree regeneration of the intended commit. The input had no uncommitted changes at snapshot time. The returned output commit was `bf758ce27ec14ed1afcc133c2c820f2aec55f555`, tree `b565b35b1f89ae79563a6d8dc2f24b9fd10ac3ef`. Pull applied the generated change to the shared checkout; it was left untouched for the owner.

Command, from that checkout:

```sh
/workspace/.bedr-offload/offload --pull --node 24 bash -c 'git rev-parse HEAD; git rev-parse HEAD^{tree}; git status --short; node --version; pnpm --version; uname -m; pnpm regenerate'
```

The ARM host reported aarch64, Node v24.22.3 and pnpm 10.29.3. The existing `pnpm regenerate` owns the broad lock; the command waited in its normal queue and the remote runner reported exit 0 after 605 seconds. No writers, checks or baselines were changed. The output is not a production switch or evidence of MCP play or MBT.
