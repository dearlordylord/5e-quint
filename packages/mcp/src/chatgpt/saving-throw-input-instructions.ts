// Instructions for the facts a saving throw fill reports: its roll, the cover
// on its outcomes, the targets that fail without rolling, an elf the effect
// spares, whether a failure was by 5 or more, who still decides about a roll, a
// failed save its creature can choose to succeed on or another creature's
// Reaction can have rerolled, a Grapple or Shove target's choice of save, and
// what a failed save against a Shove or a ward does.
import { savingThrowCoverRuling, type BattleHole } from "@dnd/battle-runtime";
import { coverBonus } from "@dnd/shared-algebras/cover-algebra";
import { Match } from "effect";

/** The instructions for a saving throw hole's roll, cover, automatic failures and choices. */
export function savingThrowInputInstructions(
  hole: BattleHole,
): readonly string[] {
  return [
    ...savingThrowRollInstructions(hole),
    ...savingThrowCoverInstructions(hole),
    ...savingThrowAutomaticFailureInstructions(hole),
    ...savingThrowAutomaticSuccessInstructions(hole),
    ...wardSaveRollInstructions(hole),
    ...unaffectedElfInstructions(hole),
    ...failureByFiveOrMoreInstructions(hole),
    ...undecidedRollerInstructions(hole),
    ...failedSavingThrowSuccessInstructions(hole),
    ...failedSavingThrowReactionRerollInstructions(hole),
    ...strengthOrDexteritySaveInstructions(hole),
    ...savingThrowFailureInstructions(hole),
  ];
}

function savingThrowRollInstructions(hole: BattleHole): readonly string[] {
  return hole.kind === "savingThrowOutcome" ||
    hole.kind === "shoveOutcome" ||
    hole.kind === "targetingSaveInterdictionOutcome" ||
    (hole.kind === "grappleOutcome" && hole.mode === "grappleSave")
    ? [
        "For every rolled Saving Throw, include d20TestRoll with the actual natural d20 result and succeeded after the target's modifiers. withoutRoll: true is only for a rules-supported outcome that required no roll; it is not a replacement for missing roll data.",
      ]
    : [];
}

function undecidedRollerInstructions(hole: BattleHole): readonly string[] {
  return hole.kind !== "savingThrowOutcome" ||
    hole.undecidedRollerIds === undefined
    ? []
    : [
        "The creatures in undecidedRollerIds still have something to decide about their roll, and no other creature has. What this question offers is for the first of them. Give the same fill again with that creature's decision added to its outcome, and keep the other outcomes as they were accepted. The next creature is asked after that.",
      ];
}

// SRD 5.2.1 Legendary Resistance: "If the [monster] fails a saving throw, it
// can choose to succeed instead."
function failedSavingThrowSuccessInstructions(
  hole: BattleHole,
): readonly string[] {
  if (
    !("failedSavingThrowSuccesses" in hole) ||
    hole.failedSavingThrowSuccesses === undefined
  ) {
    return [];
  }
  return [
    "The creature with the rollerId in failedSavingThrowSuccesses failed this saving throw and can choose to succeed instead, which spends one of its uses. Ask whoever plays it, then give the same fill again with failedSavingThrowSuccess on that creature's outcome: kind succeed or kind decline. Keep the rest of that outcome as it was accepted, succeeded included.",
  ];
}

// SRD 5.2.1 Countercharm: "If you or a creature within 30 feet of you fails a
// saving throw ..., you can take a Reaction to cause the save to be rerolled".
function failedSavingThrowReactionRerollInstructions(
  hole: BattleHole,
): readonly string[] {
  if (
    !("failedSavingThrowReactionRerolls" in hole) ||
    hole.failedSavingThrowReactionRerolls === undefined
  ) {
    return [];
  }
  return [
    "The creature with the rollerId in failedSavingThrowReactionRerolls failed this saving throw, and a creature named there as reactorId can take its Reaction to have the save rerolled. Ask whoever plays the reactor, then give the same fill again with d20TestRerolls on that roller's outcome, which keeps its first roll and succeeded as they were accepted. To take it, add kind reroll with the option's effectKind and reactorId, and the new roll as replacement: two d20s with Advantage when newRollMode is advantage, one d20 when it is normal. When reactorWithinRangeFact is required, the table must confirm that the roller is within rangeFeet of the reactor; then add reactorWithinRange true. If it isn't, or nobody takes the Reaction, add kind decline with the effectKind. The new roll stands, and one Reaction rerolls one creature's save.",
  ];
}

function savingThrowAutomaticSuccessInstructions(
  hole: BattleHole,
): readonly string[] {
  if (
    hole.kind !== "savingThrowOutcome" ||
    !("targetAutomaticSuccesses" in hole)
  ) {
    return [];
  }
  return [
    "areaInput" in hole &&
    hole.areaInput?.kind === "stagedConditionAreaMembership"
      ? "Each selected creature listed in targetAutomaticSuccesses succeeds without rolling. Keep it in affectedTargetIds. If it does not sleep or has Immunity to the Exhaustion condition, omit it from outcomes. Otherwise give its outcome succeeded true and withoutRoll true, with no d20TestRoll."
      : "Each target in targetAutomaticSuccesses succeeds on this saving throw without rolling. Give its outcome succeeded true and withoutRoll true, with no d20TestRoll.",
  ];
}

// SRD 5.2.1 Sanctuary is a spell, so Magic Resistance and Greater Magic
// Resistance reach the save it asks an attacker for.
function wardSaveRollInstructions(hole: BattleHole): readonly string[] {
  if (hole.kind !== "targetingSaveInterdictionOutcome") return [];
  if (hole.automaticSuccess === true) {
    return [
      "The creature in triggeringCombatantId succeeds on this saving throw without rolling. Give succeeded true and withoutRoll true, with no d20TestRoll.",
    ];
  }
  return hole.rollMode === undefined
    ? []
    : [
        `The creature in triggeringCombatantId makes this saving throw with the ${hole.rollMode} roll mode.`,
      ];
}

function savingThrowCoverInstructions(hole: BattleHole): readonly string[] {
  if (hole.kind !== "savingThrowOutcome") return [];
  return Match.value(savingThrowCoverRuling(hole)).pipe(
    Match.when("coverBenefit", () => [
      `Cover adds to this Dexterity saving throw. A rolling target listed in saveCover.targetIds keeps the cover ruled on its spellTarget fact, and a ruled degree shows with its bonus in targetBonuses; omit cover on its outcome. For any other rolling target the table rules has Half Cover or Three-Quarters Cover against this effect, from where the effect originates, set cover to half or threeQuarters on its rolled outcome. Count the +${coverBonus("half")} or +${coverBonus("threeQuarters")} bonus in succeeded. Omit cover for no cover.`,
    ]),
    Match.when("noCoverBenefit", () => [
      "Cover adds nothing to this saving throw. Omit cover on the outcomes.",
    ]),
    Match.exhaustive,
  );
}

function savingThrowAutomaticFailureInstructions(
  hole: BattleHole,
): readonly string[] {
  if (hole.kind !== "savingThrowOutcome") return [];
  return hole.targetAutomaticFailures.length === 0
    ? []
    : [
        "Each target in targetAutomaticFailures fails this saving throw without rolling, because of the conditions or the creature type listed with it. Give its outcome succeeded false and withoutRoll true, with no d20TestRoll.",
      ];
}

// SRD 5.2.1 Ghoul, Claw: "If the target is a creature that isn't an Undead or
// elf, it is subjected to the following effect."
function unaffectedElfInstructions(hole: BattleHole): readonly string[] {
  return hole.kind === "savingThrowOutcome" &&
    "statBlockAttackHitSave" in hole &&
    hole.statBlockAttackHitSave.elvesAreUnaffected === true
    ? [
        "This effect doesn't affect an elf. If the table rules the target is an elf, make no saving throw and submit an empty outcomes list.",
      ]
    : [];
}

// SRD 5.2.1 Homunculus, Bite: "Failure by 5 or More: The target has the
// Poisoned condition for 1 minute."
function failureByFiveOrMoreInstructions(hole: BattleHole): readonly string[] {
  return hole.kind === "savingThrowOutcome" &&
    "statBlockAttackHitSave" in hole &&
    hole.statBlockAttackHitSave.failureByFiveOrMoreIsWorse === true
    ? [
        "This effect is worse on a failure by 5 or more. When the roll that stands fails, after any rerolls and added dice, set failedByFiveOrMore on its outcome: true if its total is at least 5 below the DC, and false otherwise. Omit it on a success and on a failure without a roll.",
      ]
    : [];
}

// SRD 5.2.1 Unarmed Strike: the target "must succeed on a Strength or
// Dexterity saving throw (it chooses which)".
function strengthOrDexteritySaveInstructions(
  hole: BattleHole,
): readonly string[] {
  if (
    hole.kind !== "shoveOutcome" &&
    !(hole.kind === "grappleOutcome" && hole.mode === "grappleSave")
  ) {
    return [];
  }
  const failsEveryChoice = hole.targetSavingThrowChoices.every((choice) =>
    choice.targetAutomaticFailures.some(
      ({ targetId }) => targetId === hole.targetId,
    ),
  );
  return [
    failsEveryChoice
      ? "The target automatically fails both the Strength and the Dexterity saving throw, because of the conditions in targetSavingThrowChoices. Give succeeded false and withoutRoll true, with no d20TestRoll."
      : "The target chooses a Strength or a Dexterity saving throw. Roll the save it chooses with that choice's roll mode and bonuses from targetSavingThrowChoices; a choice whose targetAutomaticFailures lists the target fails without rolling.",
  ];
}

function savingThrowFailureInstructions(hole: BattleHole): readonly string[] {
  if (hole.kind === "shoveOutcome") {
    return [
      "When the target fails, add failedEffect with what the shoving creature chooses: kind prone, or kind pushAway with the push's disposition. Omit it when the target succeeds.",
    ];
  }
  if (hole.kind === "targetingSaveInterdictionOutcome") {
    return [
      "When the creature fails, add failedOutcome with what its player chooses: kind newTarget with the new target's facts, or kind loseAttackOrSpell. Omit it when the creature succeeds.",
    ];
  }
  return [];
}
