let c = ./library.dhall
in  { parts = [ c.choose c.attack (c.pool "echo" 6) [ "water" ] ]
    , before = c.free
    , repeatOn = c.once
    }
