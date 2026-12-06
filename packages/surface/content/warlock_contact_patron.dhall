-- Contact Patron — SRD 5.2.1 Warlock level 9.
--
-- RAW (Classes / Warlock / Level 9: Contact Patron):
--   "In the past, you usually contacted your patron through
--    intermediaries. Now you can communicate directly; you always have
--    the Contact Other Plane spell prepared. With this feature, you can
--    cast the spell without expending a spell slot to contact your
--    patron, and you automatically succeed on the spell's saving throw.
--
--    Once you cast the spell with this feature, you can't do so in this
--    way again until you finish a Long Rest."
--
let ContactPatronGrant : Type =
      { kind : Text
      , spellId : Text
      , mode : Optional Text
      , count : Optional Natural
      , resetCadence : Optional Text
      , casterSavingThrow : Optional { scope : Text, outcome : Text }
      , scaling :
          Optional
            { axis : Text
            , tiers : List { atLevel : Natural, count : Natural }
            }
      }

let contactPatron =
      { kind = "class_feature"
      , id = "warlock_contact_patron"
      , name = "Contact Patron"
      , className = "warlock"
      , acquiredAtLevel = 9
      , provenance =
          { kind = "srd-5.2.1"
          , section = "classes.md#Level 9: Contact Patron"
          }

      , mechanics =
          { family = "passive"
          , grants =
              [ { kind = "grant_spell_access"
                , spellId = "contact_other_plane"
                , mode = Some "prepared"
                , count = None Natural
                , resetCadence = None Text
                , casterSavingThrow = None { scope : Text, outcome : Text }
                , scaling =
                    None
                      { axis : Text
                      , tiers : List { atLevel : Natural, count : Natural }
                      }
                }
              , { kind = "grant_spell_free_casts"
                , spellId = "contact_other_plane"
                , mode = None Text
                , count = Some 1
                , resetCadence = Some "long_rest"
                , casterSavingThrow = Some { scope = "patron_contact", outcome = "automatic_success" }
                , scaling =
                    None
                      { axis : Text
                      , tiers : List { atLevel : Natural, count : Natural }
                      }
                }
              ] : List ContactPatronGrant
          }
      }

in  contactPatron
