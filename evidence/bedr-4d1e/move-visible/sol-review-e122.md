# Independent Sol review — full e122

Same reviewer /root/sol_move_frozen, no authorship, read-only, no reruns. Full final response:

**ALLOW** for the full `e1225f2bc927d7bfa57b753e7436d99cf712b3bf` diff against `48b8a30be9c4c1a428d5c7785ecea1aff94f0559`. This supersedes the driver-only review of `ff4915f0d6`.

The new package command targets the Move driver under the existing MBT resource lock. The explicit inventory now recognizes Move. Its seven other missing entries remain, so the inventory still exits 1. Required PR MBT already discovers this file through the workspace Vitest glob, and Move has no known-red exemption. The package command adds a focused entry point. Package command packages/battle-runtime/package.json:27; PR workflow .github/workflows/mbt.yml; workspace test discovery vitest.mbt.config.ts:11.

Quint is byte-identical and still checks production TypeScript. The preserved control on exact `e122` changed the returned post-Move HP from 17 to 18. The new observer failed and the old private observer passed. The historical ten failures were not reproduced on the assigned base. Net HP cannot establish private invocation counts or detect writes canceled before return, and the control does not cover returned-only non-HP corruption on rejected steps.

I reviewed the sources and retained evidence without rerunning checks.

No merge performed. Exact-head independent-review requirement for Move now satisfied; this does not approve unrelated inventory entries or full integration.
