-- The strings name columns compared by check.mjs.
let strike = (../../packages/surface/content/rogue_cunning_strike.dhall).mechanics

let source = ../../packages/surface/content/rogue_sneak_attack.dhall

in  { keys = [ "hit", "source", "role", "dieSize" ]
    , trigger = strike.trigger
    , options = strike.options
    , producer = source.id
    , dice = source.mechanics.effect.dice
    }
