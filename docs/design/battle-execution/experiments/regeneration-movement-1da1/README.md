# First full regeneration of the combined movement candidate

All fourteen official writers passed on dedicated ARM input `1da1bd2f48e6e0b4a22712748785ac4ec14171fa`, tree `b1f4ba97610e6e54e912e5a66ea9e878265db8b1`. Node 24.22.3 and pnpm 10.29.3 ran on aarch64. Offload returned exit 0 after 556 seconds. [Complete output](arm.log).

This first run changed one generated file, `scripts/authored-id-collision-sites.jsonl`: three fingerprints in the existing Ready Movement command rows. It was not byte-stable. [Official patch](official-certificate.patch). The before/after HEAD and committed tree stayed unchanged while the working-tree status reported this generated difference; that does not mean the working tree was unchanged.

[Independent review](independent-source-review.md) reproduced all thirteen Ready release rows from the production AST scanner. Keys, roles, counts, policies, dependency pins, exemptions and allowlists remain unchanged. The review permits the three new fingerprints for the completed-movement publication. The mechanical generated-only commit is `a5953f25d823a254088474da66d26121a69daaf6`; it is imported into the candidate as `8ede1e9b40`.

Reproduce from a clean input checkout with the normal server budget:

```sh
/workspace/.bedr-offload/offload --pull --node 24 bash -c 'set -u; git rev-parse HEAD HEAD^{tree}; git status --porcelain; node --version; pnpm --version; uname -m; regen_status=0; pnpm regenerate || regen_status=$?; git rev-parse HEAD HEAD^{tree}; git status --porcelain; git diff --stat; exit "$regen_status"'
```

`pnpm regenerate` owns its server lock. No outer lock or manual generated edit is used. Two clean complete repeats on the final source remain required. The later fifth model, public profile assertions and retained-shape assertions are outside this first input revision. This receipt does not authorize production switching.
