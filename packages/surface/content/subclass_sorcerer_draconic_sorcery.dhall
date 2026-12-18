let draconicSorcery =
      { className = "sorcerer"

      , featureGrants =
          [ { level = 3, unitId = "sorcerer_draconic_resilience" }
          , { level = 3, unitId = "sorcerer_draconic_spells" }
          , { level = 6, unitId = "sorcerer_elemental_affinity" }
          ]
      , id = "subclass_sorcerer_draconic_sorcery"
      , kind = "subclass"
      , name = "Draconic Sorcery"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "classes.md#Level 3: Sorcerer Subclass; classes.md#Sorcerer Subclass: Draconic Sorcery"
          }
      }

in  draconicSorcery
