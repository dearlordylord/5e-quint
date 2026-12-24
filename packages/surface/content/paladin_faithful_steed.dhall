-- Faithful Steed — SRD 5.2.1 Paladin level 5.
--
-- RAW (Classes / Paladin / Level 5: Faithful Steed):
--   "You can call on the aid of an otherworldly steed. You always have the
--    Find Steed spell prepared.
--
--    You can also cast the spell once without expending a spell slot, and
--    you regain the ability to do so when you finish a Long Rest."
--
-- Same shape as Paladin's Smite: retained prepared Spell Access plus a
-- separate one-use Long Rest free-cast grant for the same spell. The
-- summoned steed itself belongs to the find_steed spell record.

let FaithfulSteedGrant : Type =
      { kind : Text
      , spellId : Text
      , mode : Optional Text
      , count : Optional Natural
      , resetCadence : Optional Text
      , scaling :
          Optional
            { axis : Text
            , tiers : List { atLevel : Natural, count : Natural }
            }
      }

let faithfulSteed =
      { kind = "class_feature"
      , id = "paladin_faithful_steed"
      , name = "Faithful Steed"
      , className = "paladin"
      , acquiredAtLevel = 5
      , provenance =
          { kind = "srd-5.2.1"
          , section = "classes.md#Level 5: Faithful Steed"
          }

      , mechanics =
          { family = "passive"
          , grants =
              [ { kind = "grant_spell_access"
                , spellId = "find_steed"
                , mode = Some "prepared"
                , count = None Natural
                , resetCadence = None Text
                , scaling =
                    None
                      { axis : Text
                      , tiers : List { atLevel : Natural, count : Natural }
                      }
                }
              , { kind = "grant_spell_free_casts"
                , spellId = "find_steed"
                , mode = None Text
                , count = Some 1
                , resetCadence = Some "long_rest"
                , scaling =
                    None
                      { axis : Text
                      , tiers : List { atLevel : Natural, count : Natural }
                      }
                }
              ] : List FaithfulSteedGrant
          }
      }

in  faithfulSteed
