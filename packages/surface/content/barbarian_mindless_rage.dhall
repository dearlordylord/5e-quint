-- Mindless Rage - SRD 5.2.1 Barbarian level 6 (Path of the Berserker).
--
-- RAW: "You have Immunity to the Charmed and Frightened conditions while your
-- Rage is active. If you're Charmed or Frightened when you enter your Rage,
-- the condition ends on you."
--
-- An augment of Rage: immunity while Rage is active, and the same conditions
-- end when Rage is activated.

let Addition = { kind : Text, conditions : List Text }

in  { acquiredAtLevel = 6
    , className = "barbarian"
    , id = "barbarian_mindless_rage"
    , kind = "class_feature"
    , mechanics =
      { family = "feature_augment"
      , featureUnitId = "barbarian_rage"
      , additions =
        [ { kind = "condition_immunity_while_active"
          , conditions = [ "charmed", "frightened" ]
          }
        , { kind = "conditions_end_on_activation"
          , conditions = [ "charmed", "frightened" ]
          }
        ] : List Addition
      }
    , name = "Mindless Rage"
    , provenance =
      { kind = "srd-5.2.1"
      , section = "classes.md#Level 6: Mindless Rage; classes.md#Level 1: Rage"
      }
    }
