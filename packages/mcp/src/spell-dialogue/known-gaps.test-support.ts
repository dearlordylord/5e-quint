// Questions that the table can't answer yet. An entry goes when its cause does:
// spell-round.test.ts fails for a gap that isn't there any more. Except for Fire
// Bolt, the act ends at its gap, so nothing after it is walked.
import type { Finding } from "./walk.test-support.ts";

type Gap = Pick<Finding, "question"> & {
  readonly why: string;
  /** Other problems than that no answer is taken. */
  readonly also?: Finding["problem"];
};

const KNOWN_GAPS: Readonly<Record<string, readonly Gap[]>> = {
  fire_bolt: [
    {
      question: "objectTargetChoice: Spell object target",
      why: "The engine wants to know whether the object burns and doesn't ask.",
      also: "refuses an answer that can be true",
    },
  ],
  hypnotic_pattern: [
    {
      question: "targetChoice: Area-control condition target to shake awake",
      why: "The engine wants to know that the creature is in reach and doesn't ask.",
    },
  ],
  jump: [
    {
      question: "movement: Movement",
      why: "The engine wants to know how the jump lands and doesn't ask.",
    },
  ],
  levitate: [
    {
      question:
        "controlledVerticalSuspensionAltitudeChange: ControlledVerticalSuspension altitude change",
      why: "The engine wants a fact with the spell's range, which the question leaves out.",
    },
  ],
  magic_weapon: [
    {
      question: "weaponAttackDamageEnhancementTargetItem: Spell target item",
      why: "Nobody holds a weapon in this battle.",
    },
  ],
  pass_without_trace: [
    {
      question: "spellTargetList: Spell targets",
      why: "The spell always covers its caster, and the question doesn't say so.",
      also: "refuses an answer that can be true",
    },
  ],
  sleep: [
    {
      question:
        "targetChoice: Hit-point-budget condition target to shake awake",
      why: "The engine wants to know that the creature is in reach and doesn't ask.",
    },
  ],
  warding_bond: [
    {
      question: "targetChoice: Spell target",
      why: "The engine wants to know about the rings and the distance and doesn't ask.",
    },
  ],
};

const isKnown = (spellId: string, { problem, question }: Finding): boolean =>
  gapsOf(spellId).some(
    (gap) =>
      gap.question === question &&
      (problem === "takes no answer" || problem === gap.also),
  );

const gapsOf = (spellId: string): readonly Gap[] => KNOWN_GAPS[spellId] ?? [];

/** What is wrong with the spell's questions besides its known gaps. */
export const unknownFindings = (
  spellId: string,
  findings: readonly Finding[],
): readonly Finding[] =>
  findings.filter((finding) => !isKnown(spellId, finding));

/** The known gaps that the sweep didn't come upon: their entries can go. */
export const closedGaps = (
  spellId: string,
  findings: readonly Finding[],
): readonly Gap[] =>
  gapsOf(spellId).filter(
    ({ question }) =>
      !findings.some((finding) => finding.question === question),
  );
