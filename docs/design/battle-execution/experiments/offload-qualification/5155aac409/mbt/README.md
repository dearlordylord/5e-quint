# Core MBT qualification on 5155

This is the completed strict Core MBT run at `5155aac409cfbcef955189422829d5b5f22e28ce`, tree `bde12040ebe221c30839cc9e28a5b439d5cc711a`. The fixed runner used Rust, seed 1349, one sample and one trace per case. All five phase processes exited 0 and their reach files total 54 rows:

| Phase                | Passed trace/replay rows |
| -------------------- | -----------------------: |
| Historical movement  |                        1 |
| Historical remainder |                       38 |
| Current              |                        9 |
| Movement             |                        5 |
| Scoped non-hit Move  |                        1 |
| **Total**            |                   **54** |

The 54 are executed trace/replay cases, not 54 distinct mechanic sets. The scoped non-hit case reaches initialization and all 16 semantic actions in order. It is checked against the actual Runtime path and reaches End Turn.

## Source and final guard

The runner records the same exact commit and tree before and after, with empty status and working/staged diffs. Its selected source inventories match byte-for-byte: 6,739 files with `.ts`, `.tsx`, `.qnt`, `.dhall` or `.sh` suffixes. This is a selected-file inventory, not a hash of every tracked file. The final identity and hash checks ran inside the MBT lock.

The original server archive is [preserved here](raw/qualification54.tar.gz); its internal SHA256SUMS check passed. The archive hash is recorded in [archive.sha256](raw/archive.sha256). The remote dispatch exit was 0. The local client transport exited 255 with a broken pipe after the server had saved the durable result. The [fixed runner](raw/fixed-runner.sh), [client log and exit](raw/client-transport.log), and [independent bounded review](raw/independent-review.md) are retained. No second dispatch or pull occurred.

The phase command files, raw logs, exits and reach JSONL are expanded under `phases/`. The original archive retains the Vitest and trace JSON; those JSON files are not expanded here. Source identity, clean status and selected hash receipts are expanded at the top level.

This qualifies the bounded 54-case Core MBT checkpoint on this source. It does not qualify MCP, full Runtime coverage, regeneration or the whole product. `SHA256SUMS` covers every other file in this folder.
