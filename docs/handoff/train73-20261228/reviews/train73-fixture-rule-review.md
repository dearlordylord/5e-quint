# Train73 continuation fixture RULE/contract delta

**ACCEPT exact fixture-only delta** on HEAD `c4808110f15e8c4b70b2e0cbc62b56c88828000d`.

Read the full changed test and current canonical descriptor's root dice contract. PlaySessionContinuation declares dice as the imported GeneratorState and retains it through diceSampling.retainContinuation. In the actual descriptor, GeneratorState has its literal kind and an exact four-required-element tuple of string words. Thus ["0","0","0","1"] is the valid serialized fixture; numeric words were not a valid initial saved object.

The only changes are those four initial strings, Object.assign inserting Number.NaN at index1, and restoring that index to string"0". Object.assign does not coerce NaN: the same words array becomes invalid at the same index. The exact failure assertion `Saved canonical state is invalid at continuation.dice.words.1.` remains. The missing battle tag mutation and exact battle-path rejection remain, as do both restorations and subsequent acceptance assertions. This still checks that a previously accepted object is revalidated after mutation; no cache/regression assertion is removed or weakened.

Independently confirmed only continuation-validation.test.ts is dirty and its entire body equals HEAD with precisely those three replacements. Production decoder, canonical descriptor, schemas, limits and refusal behavior are unchanged. The historical38-test run's37PASS/1FAIL initially invalid fixture is retained as history; no passing run is claimed by this review. No tests, compiler, generation or other heavy work was executed.
