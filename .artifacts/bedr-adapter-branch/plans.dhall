let Step = < dexSave | reactionPush | response >
let paid = λ(steps : List Step) →
      { facts = [ "damageDealt", "paidForHit", "reactionAvailable" ]
      , table =
          let empty = [] : List Step
          let skip = [ empty, empty ]
          in  [ [ skip, skip ], [ skip, [ empty, steps ] ] ]
      }
let push =
      { kind = "push", who = "target", awayFrom = "me", upTo = 5, by = "target" }
let effects = List { kind : Text, who : Text, awayFrom : Text, upTo : Natural, by : Text }
let none = [] : effects
let save = λ(fail : effects) → λ(pass : effects) →
      { kind = "save", who = "target", ability = "dex"
      , dc = { kind = "spell_save_dc", of = "me" }
      , onFail = fail, onSuccess = pass }
in  { flat = paid [ Step.dexSave, Step.reactionPush ]
    , stop = paid [ Step.dexSave ]
    , delegated = paid [ Step.response ]
    , regardless =
        { facts = [ "damageDealt", "paidForHit" ]
        , table = [ [ [] : List Step, [] : List Step ], [ [] : List Step, [ Step.response ] ] ] }
    , free = { pushCost = < free | targetReaction >.free }
    , charged = { pushCost = < free | targetReaction >.targetReaction }
    , onFailure = save [ push ] none
    , onSuccess = save none [ push ]
    }
