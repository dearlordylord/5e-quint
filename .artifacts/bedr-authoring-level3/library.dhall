let Scope = < cast | attack >
let Pool = { source : Text, faces : Natural }
let Save = { ability : < dex | str >, onFailure : < prone | blinded > }
let Offer = { from : Pool, cost : Natural, after : List Save }
let Part = { pool : Pool, scope : Scope, options : List Text }
in  { cast = Scope.cast
    , attack = Scope.attack
    , dex = < dex | str >.dex
    , str = < dex | str >.str
    , prone = < prone | blinded >.prone
    , blinded = < prone | blinded >.blinded
    , pool = λ(id : Text) → λ(n : Natural) → { source = id, faces = n }
    , choose = λ(s : Scope) → λ(p : Pool) → λ(xs : List Text) →
        { pool = p, scope = s, options = xs }
    , pay = λ(p : Pool) → λ(n : Natural) → λ(thenDo : List Save) →
        { from = p, cost = n, after = thenDo }
    , repeatOnPair = λ(p : Pool) → Some p
    , once = None Pool
    , noParts = [] : List Part
    , free = [] : List Offer
    }
