let Step = < reactionPush | dexSave >
let after = λ(dealt : Bool) → λ(paid : Bool) → λ(available : Bool) →
      if dealt && paid
      then (if available then [ Step.reactionPush ] else [ Step.dexSave ])
      else [] : List Step
let branch = λ(f : Bool → List Step) → [ f False, f True ]
let two = λ(f : Bool → Bool → List Step) → [ branch (f False), branch (f True) ]
in  { facts = (../bedr-authoring-survey/tables.dhall).synthetic.facts
    , table = [ two (after False), two (after True) ]
    }
