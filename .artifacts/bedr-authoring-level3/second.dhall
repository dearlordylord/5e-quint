let c = ./library.dhall
let echo = c.pool "echo" 6
in  { parts = [ c.choose c.attack echo [ "fire", "cold" ] ]
    , before = [ c.pay echo 2
        [ { ability = c.str, onFailure = c.prone }
        , { ability = c.dex, onFailure = c.blinded }
        ] ]
    , repeatOn = c.repeatOnPair echo
    }
