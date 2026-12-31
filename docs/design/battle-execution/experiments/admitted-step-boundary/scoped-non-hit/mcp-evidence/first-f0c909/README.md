# First focused MCP attempt on f0c909

This folder records only clean source `f0c909c542e485dfa33bcd229e9d66e4ab344cd3`, tree `a4edffb307526d7ef7654e14ef0bf13b497a0541`. It does not include or describe the separate e982 run.

## Setup stopped before checks

The initial wrapper used Bash login mode, which reset `PATH`; the remote shell reported `node: command not found` and setup exit 127 before codec, typecheck or SQLite checks ran. The [setup archive](setup-failure/archive.tar.gz), [remote command](setup-failure/remote.sh), [dispatch log](setup-failure/dispatch.log) and [client exit](setup-failure/client.exit) are retained. The archive's remote exit is 127; its separate offload client exit is 1 after cleanup encountered a missing exit file.

## Corrected shell reached MCP typecheck

The next wrapper used non-login `bash -c`. The continuation-codec check passed with 13,780 descriptors, 65 refinements and 2,391,007 bytes. Full MCP TypeScript checking then exited 2 with two diagnostics in `src/scoped-nonhit-move-public.test.ts`:

- TS2345 at line 127: the `CharacterSheet<BattleSheetHistory>` value was not narrowed to the required `CharacterSession`.
- TS2532 at line 362: the wizard spell-slot projection may be undefined.

The runner stopped there; the regular public SQLite scenario was unrun. [Checks archive](checks/archive.tar.gz), [expanded raw typecheck log](checks/inner/mcp-typecheck.log), [metadata](checks/inner/metadata.txt), [typecheck and overall exits](checks/inner/), [remote command](checks/remote.sh), [dispatch log](checks/dispatch.log), and [offload client exit](checks/client.exit) retain this result. The original [receipt](original-receipt.md) is also preserved.

These receipts show a setup failure followed by codec success and two test-source type errors. They do not show a successful full MCP typecheck or any SQLite play result. `SHA256SUMS` covers all other files in this folder.
