let c = ./library.dhall
let orb = c.pool "ray" 8
let extra = c.pool "aura" 8
let rider = c.pool "rider" 6
in  { spells =
        { parts =
            [ c.choose c.cast orb [ "acid", "cold", "fire", "lightning", "poison", "thunder" ]
            , c.choose c.attack extra [ "acid", "cold", "fire", "lightning" ]
            ]
        , before = c.free
        , repeatOn = c.repeatOnPair orb
        }
    , strike =
        { parts = c.noParts
        , before = [ c.pay rider 1 [ { ability = c.dex, onFailure = c.prone } ] ]
        , repeatOn = c.once
        }
    }
