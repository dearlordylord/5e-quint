let collegeOfLore =
      { className = "bard"

      , featureGrants = [ { level = 3, unitId = "bard_bonus_proficiencies" }
        , { level = 3, unitId = "bard_cutting_words" }
        , { level = 6, unitId = "bard_magical_discoveries" }
        ]
      , id = "subclass_bard_college_of_lore"
      , kind = "subclass"
      , name = "College of Lore"
      , provenance =
          { kind = "srd-5.2.1", section = "classes.md#Level 3: Bard Subclass; classes.md#Bard Subclass: College of Lore" }
      }

in  collegeOfLore
