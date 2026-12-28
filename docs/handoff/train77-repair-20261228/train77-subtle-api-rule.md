# Train77 Subtle repair measured API — RULE review

Verdict: **ACCEPT_EXACT_MEASURED_LEDGER_UPDATE_ONLY**. Actual source `7925a9bcd7d06f3b68cc7c18388c52c4ec0efed7`. Read CONTRIBUTING. This finite declaration review reuses the accepted final two-file source correction; no execution or readiness is inferred from declarations.

Independently read and hashed every physical BASE/HEAD declaration: 488 paths on each side, 487 bodies byte-identical, no added or removed path. The only changed complete body is `packages/battle-runtime/src/battle-reducer/spell-execution-facts.d.ts`. Its entire old body is reproduced by removing precisely the 99-byte creatureSummoning resolution property from the new body. Existing `executionClass: "actionCast"` and every other procedure/type/member remain exact.

The new property is `resolution: { acceptsMetamagicApplications: true }`. It faithfully exposes the accepted upstream opt-in required to retain validated Subtle applications for the existing dispatch, reaction commitment and resource-spending path. It adds no Quickened action rewrite, action-cost override, new payment operation or broader reaction rule. Inferred accepting-procedure unions can now include creatureSummoning through their existing definitions; that correlation is intended and no other emitted body changes.

Approve only current `measure.bytes` 11,193,311 → 11,193,410 and current `contentLedgerSha256` `b8fc75e15c49759110cc12089a57e27b2d8f6074a9c9f826214ae2bbb155c692`. Keep files 488, current path ledger `ad9479804ded3524cf7761660c10adf669c67cff40b7026c5137fe74a10d9c29`, and the complete historical comparisonBaseline unchanged. That historical baseline is descriptive history, not this physical comparison's BASE, and must not be refreshed.

Actual native7.0.2 fresh cache MISS emission completed in ordinary child exit 1 (90.041 seconds), solely the retained reviewed-ledger mismatch; wrapper collection exit 0 is not strict API PASS. No ledger was edited by this reviewer, no emission was rerun, and no compiler/runtime/gameplay/CI result is approved here. A strict confirmation after deliberate update remains separate.

Changed body old SHA-256 `fee82fa65e1678bfdd7151d5c07fdc716790a35889063cf39dccf7438f9c2fa7`; new `cf8da951508e519b32263642bb854a487ad519cc9eb68284ffa12de6f62ac84e`. The binding records all 976 physical hashes and raw receipts.
