let divineSense =
      { kind = "class_feature"
      , id = "paladin_divine_sense"
      , name = "Divine Sense"
      , className = "paladin"
      , acquiredAtLevel = 3
      , provenance = { kind = "srd-5.2.1", section = "classes.md:5676" }
      , mechanics =
          { family = "divine_sense"
          , activationCost.kind = "bonus_action"
          , spends = { resourceUnitId = "paladin_channel_divinity", amount = 1 }
          , duration =
              { unit = "minute", amount = 10, endsOn = [ "incapacitated" ] }
          , sense =
              { creatureTypes = [ "celestial", "fiend", "undead" ]
              , radiusFeet = 60
              , places = "consecrated_or_desecrated"
              }
          }
      }

in  divineSense
