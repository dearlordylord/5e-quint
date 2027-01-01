let d = ./decisions.dhall
let Step = (./library.dhall).Step
let branch = λ(f : Bool → List Step) → [ f False, f True ]
let two = λ(f : Bool → Bool → List Step) → [ branch (f False), branch (f True) ]
let three = λ(f : Bool → Bool → Bool → List Step) → [ two (f False), two (f True) ]
let f = < damageDealt | largeOrSmaller | paidForHit | tookDamage
        | exemptSource | sameUse | failedSave | reactionAvailable >
let privateRule = λ(dealt : Bool) → λ(paid : Bool) → λ(available : Bool) →
      (./library.dhall).when (dealt && paid)
        (if available then [ Step.useReactionToMove ] else [ Step.dexSave ])
in  { trip =
        { facts = [ f.damageDealt, f.largeOrSmaller, f.paidForHit ], table = three d.trip }
    , turn =
        { facts = [ f.tookDamage, f.exemptSource, f.sameUse ], table = three d.turn }
    , whispers =
        { facts = [ f.failedSave, f.reactionAvailable ], table = two d.whispers }
    , synthetic =
        { facts = [ f.damageDealt, f.paidForHit, f.reactionAvailable ], table = three privateRule }
    }
