# Publication handoff

The [package builder](prepare-package.mjs) owns package inputs and validation.
Its preparation decoder and the final
[`PublicationAttestationSchema`](../../../packages/mcp/src/submission-live-attestation-schemas.ts)
represent different stages. The [live gate](../../../packages/mcp/src/submission-live-gate.ts)
owns release, package and observation binding. Their
[package tests](../../../packages/mcp/src/plugin-publication-package.test.ts) and
[live-gate tests](../../../packages/mcp/src/submission-live-gate.test.ts) check these contracts.

1. Review current [submission requirements](https://developers.openai.com/plugins/deploy/submission)
   and [packaging requirements](https://developers.openai.com/plugins/build/plugins).
   Confirm the actual publisher identity, domain, reviewer access, availability
   and data-handling facts. Record truthful external attestations outside Git;
   keep credentials and user content out of them.
2. From the reviewed release, use the configured production facts from the
   [operations runbook](../../../operations/public-mcp/README.md):

   ```sh
   pnpm check:plugin-submission-candidate
   mkdir -p .artifacts/dnd-srd-oracle
   pnpm evidence:plugin-submission-candidate -- \
     --output .artifacts/dnd-srd-oracle/submission-candidate.json
   ```

   The historical checked-in installed-chatgpt evidence does not certify this release.

3. Deploy that candidate and follow the [deployment-attestation invocation](../../../operations/public-mcp/README.md#current-dokku-host).
   Prepare the upload directory using
   [`prepare-package.mjs`](prepare-package.mjs) and the pre-upload publication
   attestation. Keep the generated directory unchanged.
4. Install that directory in the portal draft. Configure OAuth using the generated
   `portal-submission.json`. In the MCP tab's advanced OAuth settings, set
   **Default scope override** to `play-sessions`, **Always requested scopes** to
   `openid email`, and **OIDC enabled** to on. The generated metadata records the
   combined scopes; it does not configure these separate portal fields.
   Reconnect after saving, confirm the authorization request includes
   `openid`, `email`, and `play-sessions`, scan tools again, and exercise the
   installed review cases. The received request can include additional scopes.
   Keep installed observations distinct from static evaluation and deployment
   authorization evidence. Confirm authenticated reviewer access and the review
   recording through the [operations runbook](../../../operations/public-mcp/README.md#review-connection-check).
5. Complete the external post-install attestation and run
   `pnpm check:plugin-submission-live` against the same candidate, deployment,
   publication attestation and package. The [CLI](../../../packages/mcp/scripts/submission-live-cli.ts)
   owns its arguments. Preserve the resulting evidence packet.

Portal actions and live observations require external access. Local tests validate
contracts and synthetic evidence; they do not establish those external facts.
