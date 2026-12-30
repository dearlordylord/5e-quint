// A Sorcerer and two Warlocks who can answer its damage with Hellish Rebuke.
import {
  casterSheet,
  SECOND_CASTER,
  THIRD_CASTER,
} from "./cancelled-battle-action.test-support.ts";
import { battleOf } from "./damage-reaction-battle.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import { type Battle, CASTER } from "./damage-reaction-table.test-support.ts";

export const REBUKE = "castTriggeredReactionSpell";

const SORCERER_SPELLS = [
  "burning_hands",
  "scorching_ray",
  "shield",
  "chromatic_orb",
  "magic_missile",
  "sleep",
  "shatter",
  "fireball",
  "misty_step",
];

export const sorcererAndTwoWarlocks = (): Battle =>
  battleOf({
    battleIdText: "battle:sorcerer-and-two-warlocks",
    characters: [
      casterSheet("class_sorcerer", CASTER, 20, SORCERER_SPELLS),
      casterSheet("class_warlock", SECOND_CASTER, 15),
      casterSheet("class_warlock", THIRD_CASTER, 10),
    ],
    monsters: [],
  });

/** Who may answer the open Reaction window. */
export const responders = (played: Played) =>
  played.operation.result.envelope.frontier.decisionHole?.eligibleResponders;
