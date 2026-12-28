# Train71 snapshot metadata RULE/contract review

**ACCEPT** for the four dirty first-line corrections on `5d55c8a9c868da27ac11bb7e749557b09ca9d8f6`. This is deliberate merged-contract golden metadata reconciliation, not a new behavior, schema or capability approval.

Independently read all four snapshot row sets and compared them with HEAD. Every byte after the first line remains identical: tool names, input/output/description byte counts, definition counts and per-tool SHA-256 rows are retained. No test source, schema expectation or budget was removed or relaxed.

Reconstructed each first line from the retained rows: toolCount = number of rows; definitionCount = sum of row definitionCount; totalBytes = sum of row totalBytes + (N−1 commas) + 12 bytes for the empty tools object. Wire responseBytes adds the existing 34-byte JSON-RPC envelope overhead. The reconstruction exactly matches all four captured actual totals and the supplied measurement manifest. These numbers count advertised tools/serialized bytes/definitions, not implemented rules or gameplay checks.

| Snapshot                  | Tools | Definitions | Result bytes | Wire bytes |
| ------------------------- | ----: | ----------: | -----------: | ---------: |
| hosted-regular.snap       |    28 |          38 |       107933 |     107967 |
| hosted-chatgpt.snap       |   154 |         168 |       277036 |     277070 |
| localProcess-regular.snap |    26 |          38 |       105515 |     105549 |
| localProcess-chatgpt.snap |   152 |         168 |       274888 |     274922 |

Both ChatGPT row sets already contain exactly one `report_suggested_activity_done`, as required by the new named event exposure. Regular row sets contain no such named tool and retain their generic operation route. The changed first lines therefore repair inconsistent aggregate metadata over unchanged approved row-level contracts; they do not hide a changed individual schema or tool hash.

Existing actual Vitest JSON records 22 cases, 18 passed and four failed. All four failures are the expected snapshot comparisons in hosted regular/ChatGPT, local regular parity and local ChatGPT tool surface. Stage receipt records exit 1, 53.146 seconds, the exact three complete-file argv and `<QUALIFICATION-CHECKOUT>` cwd. Original failures remain evidence; this review does not relabel that run green or claim a restored run. Full-guard status is the parent-provided result, not a new independent execution here.

Reviewed existing artifacts and arithmetic only: no test/compiler/remote/product edit. This accepts only the four pinned metadata deltas. No current-master, whole-Suggestion or whole-capability qualification follows.
