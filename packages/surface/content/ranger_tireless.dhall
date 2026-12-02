let rangerTireless =
      { kind = "class_feature"
      , id = "ranger_tireless"
      , name = "Tireless"
      , className = "ranger"
      , acquiredAtLevel = 10
      , provenance =
          { kind = "srd-5.2.1"
          , section = "classes.md#Level 10: Tireless"
          }
      }

let temporaryHitPoints =
          { family = "activation"
          , activationCost = { kind = "standard_action", action = "magic" }
          , resource =
              { kind = "use_count"
              , cap = { kind = "ability_modifier", ability = "wis", minimum = 1 }
              }
          , resetCadence = { kind = "long_rest" }
          , phases =
              [ { kind = "direct"
                , attachment = { kind = "self" }
                , effects =
                    [ { kind = "grant_temp_hp"
                      , amount =
                          { kind = "fixed"
                          , expr =
                              { dice = 1
                              , dieSize = 8
                              , abilityModifier = "wis"
                              }
                          }
                      }
                    ]
                }
              ]
          }

let decreaseExhaustion =
      { family = "rest_triggered_exhaustion_reduction"
      , trigger = { kind = "finish_rest", rest = "short" }
      , effect = { kind = "decrease_exhaustion", levels = 1 }
      }

in  rangerTireless // {
      mechanics =
        { family = "composite"
        , parts =
            let Part =
                  < Activation :
                      { family : Text
                      , activationCost : { kind : Text, action : Text }
                      , resource :
                          { kind : Text
                          , cap : { kind : Text, ability : Text, minimum : Natural }
                          }
                      , resetCadence : { kind : Text }
                      , phases :
                          List
                            { kind : Text
                            , attachment : { kind : Text }
                            , effects :
                                List
                                  { kind : Text
                                  , amount :
                                      { kind : Text
                                      , expr : { dice : Natural, dieSize : Natural, abilityModifier : Text }
                                      }
                                  }
                            }
                      }
                  | Rest :
                      { family : Text
                      , trigger : { kind : Text, rest : Text }
                      , effect : { kind : Text, levels : Natural }
                      }
                  >
            in  [ Part.Activation temporaryHitPoints, Part.Rest decreaseExhaustion ]
        }
    }
