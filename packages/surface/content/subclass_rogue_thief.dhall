let thief =
      { className = "rogue"

      , featureGrants =
          [ { level = 3, unitId = "rogue_fast_hands" }
          , { level = 3, unitId = "rogue_second_story_work" }
          , { level = 9, unitId = "rogue_supreme_sneak" }
          ]
      , id = "subclass_rogue_thief"
      , kind = "subclass"
      , name = "Thief"
      , provenance =
          { kind = "srd-5.2.1", section = "classes.md#Level 3: Rogue Subclass; classes.md#Rogue Subclass: Thief" }
      }

in  thief
