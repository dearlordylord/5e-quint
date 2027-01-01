let c = ./library.dhall
let a = c.Step
in  { trip = λ(dealt : Bool) → λ(eligibleSize : Bool) → λ(sameHit : Bool) →
        c.when (dealt && eligibleSize && sameHit) [ a.dexSave ]
    , turn = λ(damaged : Bool) → λ(exemptSource : Bool) → λ(sameUse : Bool) →
        c.when (damaged && (exemptSource && sameUse) == False) [ a.endEffect ]
    , whispers = λ(failed : Bool) → λ(available : Bool) →
        c.when (failed && available) [ a.useReactionToMove ]
    }
