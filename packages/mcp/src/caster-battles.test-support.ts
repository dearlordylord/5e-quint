// Battles of several casters who can react to each other.
import {
  casterSheet,
  SECOND_CASTER,
  THIRD_CASTER,
} from "./cancelled-battle-action.test-support.ts";
import { battleOf, ogre } from "./damage-reaction-battle.test-support.ts";
import {
  type Battle,
  CASTER,
  OGRE,
} from "./damage-reaction-table.test-support.ts";

const MORE_SPELLS = [
  "chromatic_orb",
  "scorching_ray",
  "magic_missile",
  "shield",
  "fireball",
  "misty_step",
];

/** Three Sorcerers of level 5, each with Counterspell, Feather Fall and Blur. */
export const threeSorcerers = (): Battle => {
  const prepared = ["counterspell", "feather_fall", "blur", ...MORE_SPELLS];
  return battleOf({
    battleIdText: "battle:two-responders",
    characters: [
      casterSheet("class_sorcerer", CASTER, 20, prepared),
      casterSheet("class_sorcerer", SECOND_CASTER, 15, prepared),
      casterSheet("class_sorcerer", THIRD_CASTER, 10, prepared),
    ],
    monsters: [],
  });
};

/** A Warlock of level 5 with Fly, a Sorcerer with Feather Fall, and an Ogre. */
export const flyingWarlockSorcererAndOgre = (): Battle =>
  battleOf({
    battleIdText: "battle:fly-ends",
    characters: [
      casterSheet("class_warlock", CASTER, 20, [
        "fly",
        "hex",
        "charm_person",
        "hellish_rebuke",
        "misty_step",
        "hold_person",
      ]),
      casterSheet("class_sorcerer", SECOND_CASTER, 15, [
        "feather_fall",
        "blur",
        "levitate",
        ...MORE_SPELLS,
      ]),
    ],
    monsters: [ogre(OGRE, 5)],
  });
