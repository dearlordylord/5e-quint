// A Sorcerer who changes a cast with Metamagic, and a Wizard who can counter it.
import { combatantId } from "@dnd/battle-runtime";
import { unitId } from "@dnd/shared/game-facts";
import {
  characterSheet,
  levelFiveWizardBuild,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { battleOf, ogre } from "./damage-reaction-battle.test-support.ts";
import {
  type Battle,
  CASTER,
  OGRE,
} from "./damage-reaction-table.test-support.ts";
import { WIZARD, sorcerer } from "./impossible-spell-battle.test-support.ts";

export { WIZARD };

/** A Wizard with Counterspell and a Sorcerer with this Metamagic, in this order. */
export const wizardAndSorcerer = (
  metamagic: string,
  wizardInitiative: number,
): Battle =>
  battleOf({
    battleIdText: "battle:saved-casts",
    characters: [
      {
        id: CASTER,
        initiative: 20,
        build: sorcerer(
          [metamagic, "sorcerer_careful_spell"],
          ["enlarge_reduce", "fly"],
        ),
      },
      {
        id: WIZARD,
        initiative: wizardInitiative,
        build: levelFiveWizardBuild({
          preparedSpells: ["shield", "counterspell", "mage_armor"].map(unitId),
        }),
      },
    ].map(({ id, ...character }) =>
      characterSheet({
        characterIdText: `character:${id}`,
        combatantId: combatantId(id),
        unitLibrary,
        ...character,
      }),
    ),
    monsters: [ogre(OGRE, 10)],
  });
