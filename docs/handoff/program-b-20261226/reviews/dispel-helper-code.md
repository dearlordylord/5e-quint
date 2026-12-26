# Independent CODE delta review

Verdict: ACCEPT for bounded preparation and future caller-driven SDK/InMemory play. No blocking defect found in this delta. This is not an execution, consequence, capability-readiness, or final-composition verdict.

Reviewed driver SHA-256: `87d106fbafa84f0258ea9bbf27236f48b58a057f0daada41d825259d48e9032a`.
Reviewed base: `9314173cad8799f782a6624f875261de0fde6e2dc966e210d34381a2ad2e1701`.
Patch SHA-256: `38dd2ce7775737252c0cc3bcbb26f135268cac3be1efe6c0b82957bb78570fe0`.
README SHA-256: `37e3b6ef4b9e018c49265a460efb2f3a59edf6d448a1bb046301a07f4c2069d5`.
Preparation SHA-256: `052580774eecf17704129836e74f0f2a822fcc6511e57de23bda607c73023179`.
Launcher and lifecycle hashes match reviewed-base.json: `47bbb12d699717e151b40a1696a25f6c92b0ec9f1046380840fae9a92eefec38`, `ff97c5517f581bd10567d1e3fabe9cff5c4209f6b5d2ace32f23a3bbb134be6b`.

I read CONTRIBUTING.md in the selected records/Wall checkout before review. Its HEAD was `6c9a58dc6493b0fe521c27464ad4e0b9e2aa20af`. I authored none of the helper changes and changed only this report.

## Behavior inspected

- The roster query is exactly Unicorn/Skeleton; executable statBlockId values come from current catalog rows and each served full record must equal the checkout's authored record. Skeleton's creature type is checked as undead. Current frozen authored records have Skeleton ammunition `arrow`, Unicorn none.
- Ammunition names come from served-record fields, not a fabricated attack subject or dice answer. The positive safe-integer table inventory choice is checked against advertised remaining bounds. Local schema references, unique statBlock branch, stock contract, ammunition enum/const, and unknown record ammunition shapes fail closed. Future schema compatibility is determined by the actual startup schema, not the saved schema used below.
- Duplicate label/summary pairs throw. Interactive refusal/error adds a permanent failure and nonzero process exit; subsequent recovery does not clear it. Boot failures also reach the outer failure/cleanup path.
- No changes to actual-question answering, target/geometry/dice selection, source/dependency provenance checks, session retention, credential redaction, end-once/read-none cleanup, or natural FIFO shutdown. Arbitrary advertised op:call remains caller-driven as in the reviewed base; it is not proof that the caller volunteered no facts. That requires the later transcript audit.
- Receipt explicitly sets automaticConsequenceQualification false. Neither successful setup, a protected projection, attack selection, an arbitrary d20, nor shutdown constitutes completed attack/Stealth qualification. Preparation correctly requires actual requested rolls and a fresh post-Pass action-ready menu; it permits Stealth only if actually offered.

## Focused checks performed

Independently hashed the six candidate files above. Read full driver and exact patch. Ran the exact extracted schema/stock functions in an isolated Node process against saved BOTH-surface advertised start_battle schemas from the reviewed base startup and current frozen authored Unicorn/Skeleton records: each surface produced Unicorn `[]`, Skeleton `[{"ammunition":"arrow","remaining":1}]`. An unsupported schema reference was rejected on both surfaces. This was a four-combination pure setup-function check plus two negative checks, not protocol execution or a claim that future schemas were served already.

## Limits

No install, build, heavy job, MCP call, VM, PR, source edit or product test was performed. The future composition SHA is intentionally unknown. Its own actual gates, exact source/dependency binding and two review carries remain prerequisites already stated by the caller. No protected attack has yet been played by this candidate, and no Pass Stealth modifier has yet been exercised. Later caller/root evidence must bind both complete protected attacks, actual responses/rolls/costs/aftermath, both fresh post-Pass menus, sticky failures, and both successful end-once/read-none sequences. This review adds no new gate beyond that assigned bar.
