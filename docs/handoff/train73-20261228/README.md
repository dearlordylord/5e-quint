# Train 73: bounded Phantasmal Force and continuation validation

Product source: `84d7d7940fcc9fb3b760eb2e4f78063fa7c81e85`, over landed master `f0b60162f34bb9c4e73f2e358e2ea1a69a19849b`. This is qualification evidence for the composed source, not a terminal CI or merge verdict.

The tools offer Phantasmal Force, its target's Study action and the caster's later damage. The admitted spell uses a visible target within 60 feet, an Intelligence save and Concentration. The supported damage is 2d8 Psychic, at most once on each caster turn, after the table supplies the asked dangerousness and distance facts. Successful Study, lost Concentration and target-scoped Dispel remove the occurrence. The accepted source also preserves shared spell-damage/reaction composition and occurrence ownership.

Both regular and ChatGPT tools played seven scenarios each: repeated caster-turn damage and Study; successful initial save; broken Concentration; Dispel on the effect; Dispel on the perceiving creature; Hellish Rebuke during damage; and wrong answers/cancellation. Shield occurs during an attack. The complete file passed 14 surface scenarios plus its play recorder, with battles ended through the tools. Runtime neighbors cover the shared admission, save, source identity, Fire Shield, Death Ward and existing Daylight/Suggestion/Dispel boundaries.

Continuation validation now prepares value-independent metadata once for the canonical saved-game descriptor. Each parse still owns fresh value traversal, identity maps, paths and refinement results; mutable custom shapes are not cached. The complete validator file passed 38 tests, including four new regressions. No measured performance improvement is claimed.

## Actual checks

| Check                | What was executed and what it establishes                                                                                                                                                                                                                                                                                                          |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime neighbors    | 17 complete files, 482 test cases passed.                                                                                                                                                                                                                                                                                                          |
| MCP owning/play      | 7 complete files, 123 test cases passed, including the 15-case phantasm file.                                                                                                                                                                                                                                                                      |
| Protocol contracts   | 3 complete files, 22 cases passed without updating snapshots after deliberate review of four measured snapshot bodies.                                                                                                                                                                                                                             |
| Feature-off contrast | The same phantasm file: 15 passed → 15 failed with only its profile admission omitted → 15 passed after exact restoration. Fourteen failures are missing offered casts; one is the recorder. This proves admission dependence, not isolated damage-rule sensitivity. The ordinary Dispel identity control passed in both mutant and restored runs. |
| Focused model replay | Phantasm and sunlight: 2 cases passed, 32 sampled traces each, Rust backend, seed `0x7373`, maxSamples200. Sampling is not an exhaustive proof.                                                                                                                                                                                                    |
| Types and complexity | One workspace typecheck execution passed; canonical complexity passed. After generated schema adoption, workspace types passed again and the complete Oracle publication file passed 4 cases.                                                                                                                                                      |
| Canonical generation | Public `pnpm regenerate` executed all 14 steps twice. FIRST child0/241.552s stopped at the intentional controller78 artifact-review gate. Four output bodies received two independent reviews and a normal commit. SECOND child/controller0/236.833s left all 11,384 source bodies and 34 report bodies byte-identical.                            |
| Public declarations  | Native7.0.2 fresh cache-miss candidate: 482→483 declaration files; 471 equal, 11 changed, one new, zero removed; +16,654 bytes. Two independent full artifact reviews approved the four measured ledger values. Strict confirmation is recorded in the accompanying actual receipt. These file counts are not capability counts.                   |

The final source differs from the stable-generation/typechecked source only in the reviewed declaration ledger. Strict API confirmation owns that last change; exact-head CI is still required. Owner/coverage report counts register source ownership; they do not stand for executed proofs or gameplay.

## Review and retained failures

Independent CODE and RULE reviews cover the original source, composition, generated descriptor, source-only repairs, authored registries, four snapshots, 31 report/certificate artifacts, four final generation outputs and public declarations. The artifact manifest links the full reports and raw results and records original versus published hashes.

Original failures are retained: the first fixture used an invalid PRNG representation before its intended mutation; four old protocol snapshots changed; the initial report pass lacked the phantasm authored registry entries; and a SECOND predispatch binding omitted the existing Git `type:blob` field. The binding refusal ran no generator. None is relabeled as a successful original run. The initial ordinary API child1 remains the expected mismatch against the old ledger, separate from deliberate approval and strict confirmation.

## Boundaries

This remains `profile-subset-supported`. The table decides the illusion's content, dangerousness, distance, belief and tactics. There is no general geometry solver. Ready-casting/Extended and unrepresented combinations remain outside the admitted profile; typed unions do not prove every metamagic/rider combination was played. Class inventory rows still say `sdk-scenario-needed` where the actual Sorcerer play does not establish another class route. No whole issue1473 closure, native Lean oracle agreement, old-save compatibility, or terminal CI success is claimed here.

Text path prefixes in published evidence are normalized to workspace labels; game values are retained. Compressed artifacts decode to that normalized text. Original private-artifact hashes and published-byte hashes are distinct. No dependency caches or private executable runners are published.

## Strict confirmation and evidence

The actual final-head native7.0.2 confirmation was cache-miss, public child0/controller0 in 73.527 seconds. All 483 physical declaration bodies equal the deliberately approved bundle, with an empty diff and unchanged source/dependency guards. The paid server, both IPs and SSH key were deleted before CI waiting; no invoice total is claimed.

- [Artifact inventory and hashes](artifact-manifest.json)
- [reviews/train73-source-code-carry.md](reviews/train73-source-code-carry.md)
- [reviews/train73-source-rule-carry.md](reviews/train73-source-rule-carry.md)
- [reviews/codec/artifact-code-review.md](reviews/codec/artifact-code-review.md)
- [reviews/snapshot-candidate/artifact-code-review.md](reviews/snapshot-candidate/artifact-code-review.md)
- [reviews/report-candidates-v2/artifact-code-review.md](reviews/report-candidates-v2/artifact-code-review.md)
- [reviews/api-PREP/artifact-code-review.md](reviews/api-PREP/artifact-code-review.md)
- [reviews/codec/artifact-rule-review.md](reviews/codec/artifact-rule-review.md)
- [reviews/snapshot-candidate/artifact-rule-review.md](reviews/snapshot-candidate/artifact-rule-review.md)
- [reviews/report-candidates-v2/artifact-rule-review.md](reviews/report-candidates-v2/artifact-rule-review.md)
- [reviews/api-PREP/artifact-rule-review.md](reviews/api-PREP/artifact-rule-review.md)
- [generation/root-pair-verification.json](generation/root-pair-verification.json)
- [api-confirm/root-confirm-verification.json](api-confirm/root-confirm-verification.json)
