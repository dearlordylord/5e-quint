# Train73 canonical fixture CODE delta review

**ACCEPT** the dirty fixture-only delta on `c4808110f15e8c4b70b2e0cbc62b56c88828000d`.

The complete diff changes only three statements in the same canonical-object mutation test. Initial `dice.words` becomes four strings; the invalid mutation writes `Number.NaN` to index1 using `Object.assign`, and restoration writes string `"0"`. Inspected actual locked @drdice/prng0.4.0 declarations: GeneratorState owns StateWords, a four-Word32Text tuple whose elements are strings. The current generated descriptor likewise resolves GeneratorState.words to a four-required-element tuple, each element descriptor252=`string`. The old numeric fixture therefore failed initial validity before reaching the mutation being tested.

The corrected test keeps the same object identity and all assertions: valid baseline, invalid battle tag, restored battle tag, invalid dice word with exact `continuation.dice.words.1` error, restored valid object. Object.assign deliberately introduces a runtime-invalid number without falsely declaring the normal string array to hold numbers. No assertion is removed or weakened; the malformed mutation remains present. Production validator, generated descriptor and limits are untouched.

No test, compiler, generator or other heavy check was run by this reviewer. This accepts the source fixture correction, not a passing execution claim or whole train readiness. Other workers' files were preserved.
