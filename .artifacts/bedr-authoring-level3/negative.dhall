let c = ./library.dhall
in c.choose "turn" (c.pool "echo" 6) [ "cold" ]
