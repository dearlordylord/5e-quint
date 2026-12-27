# #1238 independent RULE/ISSUE review

Goal: give spell-slot `startingAtLevel` one meaning, the spell's own level, while preserving legal-slot damage and Temporary Hit Points. **REVISE** this bounded source checkpoint. One concrete Heat Metal admission defect remains. I authored none of the candidate source or tests and changed only this report.

Reviewed base `a24ef0cfcc1796a006724f841e969d446401cf65`, frozen staged tree `1f535224582460c64f3e9834f8e9315369b9e3db`. All 16 working files match the manifest SHA256 and their staged bytes; cached diff against that tree and unstaged diff are empty. Current available `origin/master` instructions read at `c9f612d2a5d53582e35af255821b20a1603aa986` (AGENTS/CLAUDE, CONTRIBUTING, ARCHITECTURE authored-content). Also read the live original issue https://github.com/dearlordylord/5e-quint/issues/1238, settled contract, V5 architecture answer, author report, all candidate hunks, six affected reader modules, callers and relevant existing tests.

## Required correction

**R1, high: Heat Metal's canonical origin cannot survive its own damage projection.** In `packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/object-contact-damage.ts:853–855`, `objectContactDamageDamageProjection` still calls `objectContactDamagePositiveIntegerAt(amount.startingAtLevel, 3)`. The candidate correctly requires origin 2 in its header and literal/projection types, and the normalized Dhall writes 2. The remaining parser therefore returns `undefined` for every now-supported canonical amount. Its projection cannot supply admitted Heat Metal damage facts, so the legal 2d8 base / higher-slot casts are lost before the changed arithmetic runs. This is a new inconsistency, not a request for compatibility. Change only this expected literal to 2 and bind the final review to the new file/tree hashes. This finding was first communicated by the independent CODE reviewer and independently confirmed here through the full projection path; it is the same defect, not a second independent discovery.

I inspected every `startingAtLevel` occurrence and arithmetic use in the six affected production modules and the two direct callers of `slotLinearDamageAmountExpr`. No other remaining old `+1` or first-increased-slot interpretation was found. Stationary-area admission already requires its level 5 origin; wall damage already binds its origin to its own level. No other source correction is requested by this RULE review.

## Rule and issue assessment

The intended normalization agrees with the repository owner's decision recorded in #1238. It fixes the trace's existing “per level above” meaning by correcting authored inputs, with no tracer algorithm change.

- False Life, local SRD 5.2.1 `spells.md:2243–2254`, especially 2252 and 2254: level 1, base `2d4+4`, +5 temporary HP per slot above 1. The candidate origin 1 and `slot-origin` delta give `2d4 + 4 + 5*(slot-1)` for slots 1–9; slot 5 remains `2d4+24`.
- Heat Metal, `spells.md:3111–3123`, especially 3119 and 3123: level 2, base `2d8`, +`1d8` per slot above 2. Intended origin 2 gives `(2+slot-2)d8` for slots 2–9. The arithmetic change is correct, but R1 currently prevents real-profile admission.
- Conjure Woodland Beings, `spells.md:1276–1290`, especially 1286 and 1290: level 4, base `5d8`, +`1d8` per slot above 4. Origin 4 gives `(5+slot-4)d8` for slots 4–9. Save/half damage, visibility, once-per-turn, concentration and Disengage mechanics are unchanged.

These are static comparisons to the actual local SRD passages, not executed damage or HP proof. Initial/leap chained amounts both must match the spell level; the existing level-1 Orb base 3d8 still gives 7d8 at slot 5 after removing the obsolete compensation. Existing fixed Sunbeam remains fixed 6d8 and is untouched.

The source preserves the Surface/Core boundary: Surface supplies the three spells' bases and increments; common readers enforce the shared origin and evaluate it. Runtime parent equality is the actual admission rule. The schema aliases are transparent role names, not a dependent type or parent-aware decoder. `Schema.Finite`, existing scalar codecs, threshold tier `atLevel`, non-slot axes and nonspell resource origins are unchanged. No new brand, recursive decoder, compatibility path, payment or spell lifecycle rule is added. This follows **Boundary Discipline**: enforce the parent relationship at spell admission rather than inventing contextual shared decoding.

## Tests and practical limits

The authored 35 additions comprise 29 cases in the new file plus six in four existing files. Of the 29, 23 use literal legal-slot expectations through real readers, three reject old +1 origins, one preserves canonical/fixed/character controls, and two reach Heat Metal's actual object-contact damage request at slots 2 and 9. Other additions cover matching initial/leap legacy rejection, Orb's actual slot-5 evaluator, False Life's scalar invocation/refusal, Heat Metal real-profile refusal, and payment-preserving damage admission refusal. Expected values come from the rule, not the implementation's formula. This follows **Test Behavior, Not Implementation** for the reader returns and offered damage facts; these are still narrower than complete battle consequences.

The Orb legacy test changes both initial and leap origins together, so it does not pass merely by tripping their existing mismatch check. Existing low-slot/payment filters, Heat Metal full contact/save/drop/repeat/concentration assertions, Woodland HP/save/once-per-turn/Disengage/end-of-spell assertions, and nonspell class-axis resource expectations are retained rather than weakened.

No tests, typechecks, analyzer, install, regeneration, native build, API emit, public play or CI ran in this review. The generated JSON still carries False Life 2 / Heat Metal 3 / Woodland 5. The new canonical-origin prerequisites intentionally expose that stale generated state; no fixture rewrite hides it. Consequently this source-only review does not qualify the current tree as executable, PR-ready, #1238 complete, or a capability ready under CONTRIBUTING. After R1, only the already-authorized source checkpoint/hook/publication path may proceed; later owning regeneration and behavioral evidence remain pending under their existing permissions. No extra gate is imposed here.

## Exact reviewed 16-file binding

| Path                                                                                                 | SHA256                                                             |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/chained-spell-attack-damage.ts` | `2afe5a0a9135a23c3fb546a12d4e8251c237988cc8a06ee23d96630429db17d0` |
| `packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/object-contact-damage.ts`       | `532b89e975174d9b912d3c7008dbc8ffe89e69c18b0223289ce9c2fe25b8ffe2` |
| `packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/scalar-buff-sr04.test.ts`       | `345cd9be6770463f083c3076e7c888007f812a6f8e6b9c38e927b16fe200d22d` |
| `packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/scalar-buff.ts`                 | `534564fa96345c261c0ce411df0eb650aa160116e9f8ff6f9390778e06b13d5a` |
| `packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/slot-scaled-whole-dice.ts`      | `7abeaac6c5c9fb6336fe235987410bb3285e602ecdbba51caf65077a20101e52` |
| `packages/battle-runtime/src/battle-reducer/spells-execution-facts.ts`                               | `b9431224cc4b6adfd75fe38d8bb807867226a3f1df377f00d19be442814cf4c7` |
| `packages/battle-runtime/src/battle-reducer/spells-profiles-support.ts`                              | `a3480e85d804505cb41212042958888282caba8b37bf3a9ee377730765663a73` |
| `packages/battle-runtime/src/procedure-admission/spell-slot-damage-facts.test.ts`                    | `275900cb23905fb11cd06eee26320c6f9d3e71004286ecdfaed3baf355810c9a` |
| `packages/battle-runtime/src/slot-scaling-origin.test.ts`                                            | `b84b0c7b2cd81554b48c4d8452089f12ed5dec96b75527113ee3455ff20d9831` |
| `packages/battle-runtime/src/spell-profiles-attack-damage-boundaries.test.ts`                        | `9f8b39caa958f00d9ff25fb0021c7e9ff20489819b86d7d6c0c398521c74efa0` |
| `packages/battle-runtime/src/unit-profile-admission-heat-metal.test.ts`                              | `7c9e9a7c898ef722f98aa658917b6a7a9bae7f60c988f569b2005eb4f0deb598` |
| `packages/surface/content/conjure_woodland_beings.dhall`                                             | `ca837d47252e16f524257ad2c5e337dc848638d1c0f3921440e6c8aa663d7caf` |
| `packages/surface/content/false_life.dhall`                                                          | `11d009c68e46df47a397e63d2f4cf43f101e00e23d956c1e6e00811576ff0b12` |
| `packages/surface/content/heat_metal.dhall`                                                          | `69f871d7ffb11a14715f77e6a31831775e6194300bbb9ac707daf5b8dfe2aa42` |
| `packages/surface/src/surface/schema-base.ts`                                                        | `9b2adedf0448760cf7eff022adef880bbb99a3533f06aec7e7ffe7644f77680a` |
| `packages/surface/src/surface/schema-spell.ts`                                                       | `f00c68de10a2388666f151562474ab79ab917aa0e354cfd9b528da582eacb1ce` |
