# #1238 final independent RULE/ISSUE review

Goal: spell-slot `startingAtLevel` uniformly means the spell's own level, preserving the damage and Temporary Hit Points of every legal slot. **ACCEPT for the bounded source checkpoint**, after the exact R1 correction. This is the same independent RULE reviewer, not an additional review seat. Original `rule-review.md` remains unchanged and records the rejected prior tree and complete rule/issue inspection.

Base `a24ef0cfcc1796a006724f841e969d446401cf65`; final staged tree `0ea96d821e26b2a5488b634f416a7ea992d9bd44`. Independently checked all 16 manifest hashes against working and staged bytes, no cached difference from that exact tree and no unstaged source difference. Manifest `source-manifest-v2.json` SHA256 `b84f3cdef7ad1f9304d65e0fb0d021f285a5a6d5b1cefc92c11e3fc0d46e800a`; exact tree-to-tree `revision1.patch` SHA256 `a0fe414df7cd7951405219c09d539d62ab203a9ae4e9bfd917f35b284dfd2d50`.

Only two files differ from the original review: `object-contact-damage.ts` changes the projection's expected origin 3 to 2, and `slot-scaling-origin.test.ts` removes one redundant comment. The other 14 files are byte-identical. The actual tree-to-tree diff is byte-identical to the supplied revision patch. No assertion or fixture value changed in this revision.

R1 is resolved. Heat Metal's mechanics level is constrained to 2; its slot-linear amount header also requires origin 2. The checked projection now expects that same value 2, so a supported canonical amount no longer becomes `undefined` merely because of its origin. Its existing base2/d8/perSlot1 checks still apply. Legal-slot arithmetic is now consistently `2 + (slot - 2)` dice. Origin3 remains refused at admission instead of being silently reinterpreted. This is static path verification, not an executed profile result or typecheck.

The prior rule assessment carries to these exact bytes. Local SRD 5.2.1 `spells.md:2245,2252,2254` sets False Life's level1, base2d4+4 and +5 per higher slot; `3113,3119,3123` sets Heat Metal's level2, base2d8 and +1d8 per higher slot; `1278,1286,1290` sets Woodland's level4, base5d8 and +1d8 per higher slot. The normalized formulas preserve all legal-slot expressions, with False Life slot5 still2d4+24 and the existing level1 chained Orb slot5 still7d8. No new spell mechanic, action/payment rule or lifecycle behavior is introduced.

The previous schema/architecture boundaries remain intact. Transparent role names document the spell-origin meaning without claiming parent-dependent type proof; runtime spell admission owns parent equality. Shared finite/scalar numeric codecs, threshold `atLevel`, fixed values, non-slot axes and nonspell meanings remain unchanged. Surface owns the three spell data corrections; common runtime readers own the shared interpretation. **Boundary Discipline** supports keeping contextual equality at admission. **Test Behavior, Not Implementation** supports the literal reader returns, refusal outcomes and offered damage facts retained in the authored tests; none is credited as executed evidence.

All previous execution/readiness limits remain. The 35 new cases (29 in the new file and six additions in four existing files) are authored and unexecuted. Generated JSON still contains origins2/3/5 pending normal regeneration; tests do not normalize those fixtures. Existing level/payment/HP/concentration/lifecycle assertions remain unchanged. No tests, TSC, analyzer, native build, install, generation, API/public execution, CI, source edit or commit was performed by this reviewer. This ACCEPT permits the authorized source checkpoint only; it does not assert #1238 completion, executable generated agreement, PR eligibility, capability readiness or any CI result. No new gate is added.

## Exact final 16-file binding

| Path                                                                                                 | SHA256                                                             |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/chained-spell-attack-damage.ts` | `2afe5a0a9135a23c3fb546a12d4e8251c237988cc8a06ee23d96630429db17d0` |
| `packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/object-contact-damage.ts`       | `a060748de61e7b39e24922e4d3c8183a2ab22320e3e3ab727e574fba84ea41d1` |
| `packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/scalar-buff-sr04.test.ts`       | `345cd9be6770463f083c3076e7c888007f812a6f8e6b9c38e927b16fe200d22d` |
| `packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/scalar-buff.ts`                 | `534564fa96345c261c0ce411df0eb650aa160116e9f8ff6f9390778e06b13d5a` |
| `packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/slot-scaled-whole-dice.ts`      | `7abeaac6c5c9fb6336fe235987410bb3285e602ecdbba51caf65077a20101e52` |
| `packages/battle-runtime/src/battle-reducer/spells-execution-facts.ts`                               | `b9431224cc4b6adfd75fe38d8bb807867226a3f1df377f00d19be442814cf4c7` |
| `packages/battle-runtime/src/battle-reducer/spells-profiles-support.ts`                              | `a3480e85d804505cb41212042958888282caba8b37bf3a9ee377730765663a73` |
| `packages/battle-runtime/src/procedure-admission/spell-slot-damage-facts.test.ts`                    | `275900cb23905fb11cd06eee26320c6f9d3e71004286ecdfaed3baf355810c9a` |
| `packages/battle-runtime/src/slot-scaling-origin.test.ts`                                            | `54dc831e4f277edfadb8ddd7ef2ee962a4abebf4ba3586d88d78a92fafdde8c1` |
| `packages/battle-runtime/src/spell-profiles-attack-damage-boundaries.test.ts`                        | `9f8b39caa958f00d9ff25fb0021c7e9ff20489819b86d7d6c0c398521c74efa0` |
| `packages/battle-runtime/src/unit-profile-admission-heat-metal.test.ts`                              | `7c9e9a7c898ef722f98aa658917b6a7a9bae7f60c988f569b2005eb4f0deb598` |
| `packages/surface/content/conjure_woodland_beings.dhall`                                             | `ca837d47252e16f524257ad2c5e337dc848638d1c0f3921440e6c8aa663d7caf` |
| `packages/surface/content/false_life.dhall`                                                          | `11d009c68e46df47a397e63d2f4cf43f101e00e23d956c1e6e00811576ff0b12` |
| `packages/surface/content/heat_metal.dhall`                                                          | `69f871d7ffb11a14715f77e6a31831775e6194300bbb9ac707daf5b8dfe2aa42` |
| `packages/surface/src/surface/schema-base.ts`                                                        | `9b2adedf0448760cf7eff022adef880bbb99a3533f06aec7e7ffe7644f77680a` |
| `packages/surface/src/surface/schema-spell.ts`                                                       | `f00c68de10a2388666f151562474ab79ab917aa0e354cfd9b528da582eacb1ce` |
