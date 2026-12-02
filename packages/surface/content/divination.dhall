-- Divination - SRD 5.2.1 Spell, level 4.
--
-- The Spell Definition describes the question, reply, and repeated-casting
-- chance. The GM answers from table knowledge.

{ kind = "spell"
, id = "divination"
, name = "Divination"
, provenance =
    { kind = "srd-5.2.1"
    , section = "spells.md#Divination"
    }
, mechanics =
    { family = "activation"
    , level = 4
    , school = "divination"
    , castingTime = { kind = "action", ritual = True }
    , range = { kind = "self" }
    , components =
        { v = True
        , s = True
        , m = "incense worth 25+ GP"
        , materialCostGp = 25
        , materialConsumed = True
        }
    , duration = { kind = "instantaneous" }
    , phases =
        [ { kind = "direct"
          , attachment = { kind = "self" }
          , effects =
              [ { kind = "divination_question_answer"
                , source = "god_or_gods_servants"
                , questionCount = 1
                , subject =
                    { kind = "specific_goal_event_or_activity"
                    , occursWithinDays = 7
                    }
                , answer =
                    { kind = "gm_truthful_reply"
                    , exampleForms = [ "short_phrase", "cryptic_rhyme" ]
                    }
                , changedCircumstances = "not_accounted_for"
                , repeatCasting =
                    { resetBy = "long_rest"
                    , noAnswerChance =
                        { kind = "cumulative_percent_per_cast_after_first"
                        , percent = 25
                        , result = "no_answer"
                        }
                    }
                }
              ]
          }
        ]
    }
}
