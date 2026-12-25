let darkvision =
      {  id = "species_gnome_darkvision"
      , kind = "species_trait"
      , mechanics =
        { family = "passive"
        , grants =
          [ { kind = "grant_sense"
            , sense = "darkvision"
            , rangeFeet = 60
            }
          ]
        }
      , name = "Darkvision (Gnome)"
      , provenance =
        { kind = "srd-5.2.1"
        , section = "character-origins.md:243"
        }
      , species = "gnome"
      }

in  darkvision
