-- Illusory Script — SRD 5.2.1, Level 1 Illusion.

{ kind = "spell"
, id = "illusory_script"
, name = "Illusory Script"
, provenance =
    { kind = "srd-5.2.1"
    , section = "spells.md#Illusory Script"
    }
, mechanics =
    { family = "written_illusion"
    , level = 1
    , school = "illusion"
    , castingTime = { kind = "minutes", amount = 1, ritual = True }
    , range = { kind = "touch" }
    , components =
        { v = False
        , s = True
        , m = Some "ink worth 10+ GP, which the spell consumes"
        , materialCostGp = Some 10
        , materialConsumed = Some True
        }
    , duration = { kind = "timed", value = { unit = "day", amount = 10 } }
    , substrate = "suitable_writing_material"
    , normalWriting =
        { readers =
            { caster = True
            , designatedCreatures = "chosen_at_cast"
            }
        , appearance = "normal"
        , handwriting = "caster_handwriting"
        , meaning = "intended_by_caster"
        }
    , truesight = "read_hidden_message"
    , otherReaders =
        { unintelligibleScript = "unknown_or_magical"
        , substituteWriting =
            { meaning = "altered"
            , handwriting = "altered"
            , language = "known_to_caster"
            }
        }
    , onDispel = "erase_original_and_illusion"
    }
}
