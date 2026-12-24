let evoker =
      { className = "wizard"

      , featureGrants =
        [ { level = 3, unitId = "wizard_evocation_savant" }
        , { level = 3, unitId = "wizard_potent_cantrip" }
        , { level = 6, unitId = "wizard_sculpt_spells" }
        , { level = 10, unitId = "wizard_empowered_evocation" }
        ]
          : List { level : Natural, unitId : Text }
      , id = "subclass_wizard_evoker"
      , kind = "subclass"
      , name = "Evoker"
      , provenance =
          { kind = "srd-5.2.1", section = "classes.md#Level 3: Wizard Subclass; classes.md#Wizard Subclass: Evoker" }
      }

in  evoker
