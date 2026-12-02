let hunter =
      { className = "ranger"

      , featureGrants =
          [ { level = 3, unitId = "ranger_hunters_prey" }
          , { level = 3, unitId = "ranger_hunters_lore" }
          , { level = 7, unitId = "ranger_defensive_tactics" }
          , { level = 11, unitId = "ranger_superior_hunters_prey" }
          ]
      , id = "subclass_ranger_hunter"
      , kind = "subclass"
      , name = "Hunter"
      , provenance =
          { kind = "srd-5.2.1", section = "classes.md#Level 3: Ranger Subclass; classes.md#Ranger Subclass: Hunter" }
      }

in  hunter
