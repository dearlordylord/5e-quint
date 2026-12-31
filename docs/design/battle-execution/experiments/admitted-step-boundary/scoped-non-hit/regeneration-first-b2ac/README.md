# First full regeneration on b2ac

This receipt preserves the first complete `pnpm regenerate` on source `b2ac5224ec68b40fb3a533e9c25f866924b34486`, tree `d0bbd83729638b76448e4bf5f929199096a9204b`. It ran on the existing Node 24 offload host, with `pnpm regenerate` owning its normal lock. All 14 writers completed and the remote runner exited 0. This is one regeneration, not a byte-stability result from repeated runs.

## Generated changes

The before manifest records a clean source checkout. The after status contains exactly these two generated files:

- `packages/mcp/src/play-session-continuation-descriptor.gen.ts` — SHA-256 `b5ce2de14f53278c174bdddceafb5f4f669e8dd3c05ae71c6d4f244a1b199d4a`.
- `scripts/authored-id-collision-sites.jsonl` — SHA-256 `456fb9a4ccb9a6a7b9ded06dc9b59c5ea598c1fde93037f9e846ec216461bbdf`.

The [completed-run archive](completed-first-run/archive.tar.gz) retains the full log, before/after source manifests, statuses and working patch. The descriptor patch is a very large one-line diff, so it remains inside the compressed archive. The [short diff summary](completed-first-run/diff-stat.txt) lists the two files. The [run command](completed-first-run/command.txt), [runner exit](completed-first-run/runner.exit), [archive exit](completed-first-run/archive.exit), [offload client exit](completed-first-run/offload-client.exit) and [dispatch log](completed-first-run/offload-dispatch.log) are also preserved.

After independent review, the generated files were committed as `0dc332dc9cc616141c3f2af77b1e4b5c9e6ca852` on `research/1349-b2ac-generated-regeneration`, directly after b2ac. That commit contains only the two files above. The post-hook hashes match the review. No second regeneration was run.

## Separate recorder precheck

An earlier recorder attempt exited 123 before it invoked `pnpm regenerate`: the manifest collector passed the `.claude/skills/integrate-pr` directory to `sha256sum`. The [precheck archive](precheck-123/archive.tar.gz) keeps that attempt and its note separate from the successful first regeneration. Its exit 123 is not a regeneration failure.

## Independent review and limits

The copied [independent generated-artifact review](independent-generated-review.md) allows committing these two artifacts and proceeding to planned checks. It is a semantic review of the generated output, not MCP execution or production qualification. It ran no regeneration or tests. The one successful regeneration therefore does not establish repeatability, and the review does not establish broader runtime behavior.

The local `SHA256SUMS` covers every file in this folder except itself. The compressed archives retain the complete run artifacts, including the source manifests and patch; those large members are not duplicated as expanded files here.
