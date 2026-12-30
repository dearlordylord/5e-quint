# What happens between damage and its consequences?

A Wizard with 3 Hit Points and 7 Temporary Hit Points takes 11 damage. The rules
leave them dying. The [shared Core](../ordered-hit/core.ts) kills them, because
nothing can happen before it subtracts Hit Points. [Fifteen of seventeen
sets](../composition-series/healing-and-duration/README.md) and [three movement
gaps](../composition-series/movement-and-control/README.md) trace back to that
and to two relatives: other rules see only damage, and nobody decides the order
of things that happen together.

## Two shapes

Both are types only. Each file has Relentless Endurance, Chill Touch and Hold
Person, then mistakes that compile.

**[Stages](sketch-stages.ts).** Core runs every change through named stages. A
rule is a record of functions, one per stage. The caller installs a list.

**[Lifetimes](sketch-lifetimes.ts).** A rule is something a creature has, such
as a trait, a spell on it or a readied action. The world holds it until it is
over. Its author says what it `gives`, what `ends` it, what happens `instead` of
a drop to 0 and what happens `after` something.

| Question                               | Stages                                                                                                              | Lifetimes                                                                                                 |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| What must a rule author know?          | 11 stages and which one is right, the installed list, how to find their own effect, when to look again              | 4 questions about their own rule, and the SRD's names for what can happen                                 |
| Where does Hold Person end?            | In the author's `settle`, in every way a caster can be incapacitated                                                | Nowhere. The spell says it needs Concentration                                                            |
| Who clears Chill Touch?                | The author, from a flag that cannot say which caster's turn counts                                                  | Core, when the lifetime it began with is over                                                             |
| What does a grapple's author edit?     | Core gets a `moved` stage, every procedure that moves a creature announces it, and the author fills two stages      | One `ends`. Core asks after every change, whatever caused it                                              |
| Can registration decide a result?      | Yes, wherever two rules fill one stage                                                                              | There is no registration. The world's contents have no order that Core reads                              |
| Which mistakes still compile?          | Wrong stage, stage that never sees the case, misspelled effect, obsolete work, ending someone else's second casting | An ending written as an ordinary consequence, a cost never paid, a replacement that is no Hit Point total |
| Which of the 17 sets could it express? | All 17, by reading. Five of them (4, 10, 12 to 15) only if Core also collects and orders what a stage would return  | All 17, by reading. [Run below](#results)                                                                 |

Stages are closer to today's `Rules` and need less change. They answer "when does
my function run?", and every question the failures raised was of that kind.

## Decision

**Lifetimes**, as a candidate for the shared Core. Written before the prototype
ran. It is this author's choice and nobody has reviewed it.

The failures were about which function ran first, and lifetimes remove that
question for a rule author. "While you have the condition", "the spell ends if"
and "at the end of each of its turns" are already how the SRD states a rule.

Any of these would overturn it.

- A rule needs to act between two steps that Core treats as one, and the need is
  not another "instead" or "after". Stages would then be the honest shape.
- Consequences that outlive their source turn out to be common. Core drops an
  effect's pending work when the effect is over. [Fire
  Shield](../../../../assumptions/rolls-hits-and-reactions.md#a112-fire-shields-damage-comes-once-the-attack-is-over-whatever-the-hit-did)
  needs the opposite.
- Two effects each end because the other does not. Asking `ends` after every
  change assumes that endings only cause more endings.
- An independent author given only the rule text and these types writes a rule
  that depends on another author's.
