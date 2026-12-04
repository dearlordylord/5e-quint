let lifeDomain =
      { className = "cleric"

      , featureGrants =
          [ { level = 3, unitId = "cleric_life_domain_spells" }
          , { level = 3, unitId = "cleric_disciple_of_life" }
          , { level = 3, unitId = "cleric_preserve_life" }
          , { level = 6, unitId = "cleric_blessed_healer" }
          ]
      , id = "subclass_cleric_life_domain"
      , kind = "subclass"
      , name = "Life Domain"
      , provenance =
          { kind = "srd-5.2.1", section = "classes.md#Level 3: Cleric Subclass; classes.md#Cleric Subclass: Life Domain" }
      }

in  lifeDomain
