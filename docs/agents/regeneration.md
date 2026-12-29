# Regenerating tracked artifacts

Run `pnpm regenerate` at the repository root after merging master or changing
generator inputs. Install workspace dependencies and the pinned
[`dhall-to-json` toolchain](../../packages/surface/dhall-json-toolchain.json)
first. The command takes the existing broad resource lock once and runs each
writer in a fresh child process, in the order below. It names the first failed
generator and stops with that child's exit status or signal. Earlier successful
writes remain available for inspection. Correct the reported input or toolchain
problem and rerun the command.

Review and commit the resulting diff. Repeating the command with the same inputs
must leave identical tracked bytes. It does not run the full Quality gate or
replace the checks required by [CONTRIBUTING](../../CONTRIBUTING.md).

## Writers and dependencies

The ordered table in [regenerate.mjs](../../scripts/regenerate.mjs) owns the
sequence. Existing commands still own their output formats and validation.

| Step                                | Inputs and tracked outputs                                                                                                                                                                                                                                                  | Owning check                                                                  |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Surface Dhall JSON peers            | Canonical non-helper `packages/surface/content/*.dhall` and pinned compiler → their JSON peers. Does not delete orphaned JSON.                                                                                                                                              | `pnpm check:surface-content-publication`                                      |
| Surface aggregates and publications | JSON peers and publication membership → `src/surface/generated/srd-*-aggregate.ts`, Surface publication/schema, and Mushroom publication from its own Dhall sources. The existing umbrella command generates each aggregate once.                                           | `pnpm check:surface-content-publication`, `pnpm check:srd-stat-block-catalog` |
| Surface portable cases              | Current publication/schema, dependency contract and independently authored expectations → `portable-cases/srd-surface-cases.json`. Mismatched independent pins fail.                                                                                                        | `pnpm check:surface-content-publication`                                      |
| MCP continuation descriptor         | Canonical continuation types and their type graph → `packages/mcp/src/play-session-continuation-descriptor.gen.ts`.                                                                                                                                                         | `pnpm --filter @dnd/mcp check:continuation-codec`                             |
| Opaque Oracle schemas               | Canonical Document schemas → `packages/opaque-oracle/publication/*.schema.json`.                                                                                                                                                                                            | `pnpm check:opaque-oracle-schema-sync`                                        |
| Opaque Oracle corpus                | Current schemas and live runtime/catalog inputs → `packages/opaque-oracle/corpus/oracle-evaluation-corpus.json`, using `write:opaque-oracle-corpus`. `generate:opaque-oracle-corpus` only prints and cannot update this file.                                               | `pnpm check:opaque-oracle-corpus`                                             |
| Stat-block procedure pressure       | Current catalog and RAW denominator → `plans/stat-block-procedure-pressure/inventory.json` and report digest.                                                                                                                                                               | `pnpm check:stat-block-procedure-pressure`                                    |
| Stat-block execution reconciliation | Pressure inventory and authored claim/profile/obligation tables → reconciliation inventory and report digest.                                                                                                                                                               | `pnpm check:stat-block-execution-reconciliation`                              |
| RAW coverage reports                | Authored SRD classifications, requirements and evidence claims plus source owners → RAW matrix and rendered-report hash. Does not classify new spans.                                                                                                                       | `pnpm exec node scripts/raw-coverage-check.cjs`                               |
| Rules-kernel coverage reports       | Authored obligations, owner roles, profile joins and source claims → rules-kernel matrix and rendered-report hash. Invalid evidence still fails.                                                                                                                            | `pnpm rules-kernel-coverage:check`                                            |
| Unit-profile coverage reports       | Authored claims/evidence and current source, including the rules-kernel computation → unit matrix, level reports, mining audits and rendered-report hashes. Does not create play or proof evidence.                                                                         | `pnpm unit-profile-coverage:check`                                            |
| SDK/RAW integration inventory       | Unit-profile level reports and mining audit plus authored SDK evidence → integration inventory and rendered-report hash.                                                                                                                                                    | `pnpm sdk-raw-integration-inventory:check`                                    |
| Spell lifecycle owner manifest      | Authored obligations/roles and current owner source hashes → stable spell lifecycle manifest.                                                                                                                                                                               | `pnpm spell-lifecycle-owner-manifest:check`                                   |
| Authored-id site certificate        | Final production source closure/catalog → site certificate, after the existing semantic guards pass. No exemptions are added. The check without `--write` asks for a review of added, removed or copied sites; the command writes them unasked, so review this file's diff. | `pnpm check:authored-id-dispatch`                                             |

The hard ordering edges are Dhall peers → aggregates/publication → portable
cases, live corpus and pressure; Oracle schemas → corpus; pressure →
reconciliation; rules-kernel inputs → unit-profile computation; unit-profile
outputs → SDK/RAW inventory; and generated production source → authored-id
certificate. Separate processes prevent generators from reusing an imported
catalog from before an earlier write.

Builds emit ignored `dist/` artifacts and are not tracked-file generators. Run
the existing owning build when a check needs those artifacts. Do not call the
lock-taking `pnpm build` inside `regenerate:body`. Optional ignored Markdown
reports are projections of the tracked hashes; regeneration uses each owner's
existing write behavior and does not request optional report rendering.

## What a merge can still need by hand

**Portable independent expectations.** The portable-cases step stops the command
when the schema, the dependency contract or a case's input differs from the pins
in `packages/surface/portable-cases/srd-surface-independent-expectations.json`.
The writers after it have not run. Review what changed first. Names and expected
outcomes are authored: never copy them from production output. No command
refreshes all the pins. This one refreshes `schemaSha256` and
`dependencyContractSha256`:

```sh
node -e 'const fs=require("node:fs"),h=(x)=>require("node:crypto").createHash("sha256").update(JSON.stringify(x)).digest("hex"),r=(f)=>JSON.parse(fs.readFileSync(f)),d="packages/surface/portable-cases/",p=d+"srd-surface-independent-expectations.json",e=r(p);e.schemaSha256=h(r("packages/surface/publication/srd-surface.schema.json"));e.dependencyContractSha256=h(r(d+"srd-surface-dependency-contract.json").roles);fs.writeFileSync(p,JSON.stringify(e,null,2)+"\n")'
```

For a changed case input, `pnpm generate:surface-portable-cases` names one case
and its `received` hash at a time. Put that hash in the case's `inputSha256`,
repeat until it passes, then rerun `pnpm regenerate`.

**MCP snapshots.** The command does not run tests, so it leaves snapshots as they
are. After reviewing a change of the tool list, update the tool-context snapshots:

```sh
pnpm --filter @dnd/mcp exec vitest run src/hosted-protocol-host-factory.test.ts src/http-stdio-parity.test.ts src/chatgpt/tool-surface.test.ts -u
```

A stale record in `plans/unit-profile-coverage/plays/` is updated by its own test
file, run whole with `-u`:
`pnpm --filter @dnd/mcp exec vitest run src/<name>.test.ts -u`.

**Reports without a check.** The two `plans/srd-corpus-audit/*.json` reports are
not refreshed and no gate compares them.

## Inputs that require review

This inventory was audited against
[quality-milestone-plan.cjs](../../scripts/quality-milestone-plan.cjs), package
typechecks and the separately scheduled Raw Swarm lane. A green regeneration
means that writers completed, not that a rule was proved or played.

| Check family                                                                                       | Why regeneration does not approve or rewrite it                                                                                                                                                                                                                    |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Independent portable-case expectations and dependency contracts                                    | These provide an independent oracle. Review changed cases and pins before regenerating the derived cases.                                                                                                                                                          |
| Raw Swarm `public-declaration-manifest.json`                                                       | This is a reviewed public API ledger. `pnpm declarations:diagnose --out .audit/<fresh-directory>` reports the actual declaration bundle and review mismatch; independent review precedes any ledger change. Raw Swarm deterministic verification remains separate. |
| Cleanroom provenance, SRD source conversion/provenance and stat-block restricted-invocation deltas | Authored trust/classification evidence and pinned denominators require source review. The cleanroom, stat-block catalog and restricted-delta checks still enforce them.                                                                                            |
| Rules/profile owner evidence, semantic witness receipts and model/play records                     | Report writers consume these facts. They do not execute a missing witness or turn a stale execution receipt into a pass. Run the owning proof, model or play lane.                                                                                                 |
| Test snapshots, Lean content snapshots and rule expectations                                       | They express expected behavior. Review changed behavior and run the owning tests; there is no blanket snapshot update.                                                                                                                                             |
| Complexity baselines and duplication thresholds                                                    | These are reviewed limits. Regeneration never prunes a baseline or raises a threshold. `pnpm check:complexity` and `pnpm duplication` remain gates.                                                                                                                |

The remaining Quality plan entries check source/configuration contracts rather
than regenerate tracked artifacts: workspace inventory, Markdown/search policy,
script/instruction contracts, MBT driver and script closure, Quint inventory,
proof closure/timing/run-block separation, test-lane hygiene, runtime import and
test-support boundaries, table facts, ESLint rules, resource-lock self-tests,
proof-harness tests, Raw Swarm lane hygiene, circular imports, lint and
typechecks. The distribution and deployment checks build or exercise ignored
artifacts; coverage exercises tests. Keep these checks and their requirements.
