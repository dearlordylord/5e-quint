import { classLevel } from "@dnd/shared/types";
import type { SpellRecord } from "@dnd/surface/surface/types";

import { battleActSpellPresentation } from "./battle-act-composition.ts";
import {
  battleId,
  characterSeed,
  discoverBattleActs,
  startBattle,
  startBattleSessionRight,
  statBlockCreatureInit,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import type { CharacterBattleClassSpellcastingInit } from "./character-battle-resources.ts";

type Seed = Parameters<typeof characterSeed>[0];
type ClassName = CharacterBattleClassSpellcastingInit["className"];

export const casterClass = (
  className: ClassName,
  abilityModifier: number,
  spells: {
    readonly cantrips?: readonly SpellRecord[];
    readonly preparedSpells?: readonly SpellRecord[];
  } = {},
): CharacterBattleClassSpellcastingInit => ({
  className,
  abilityModifier,
  cantrips: spells.cantrips ?? [],
  preparedSpells: spells.preparedSpells ?? [],
});

/** A caster with Proficiency Bonus 2, two level 1 slots, and these classes. */
export function twoClassCaster(
  first: CharacterBattleClassSpellcastingInit,
  second: CharacterBattleClassSpellcastingInit,
  seed: Partial<Seed> = {},
  spellcasting: Partial<NonNullable<Seed["spellcasting"]>> = {},
) {
  const { className, abilityModifier, cantrips, preparedSpells } = first;
  return {
    battleId: battleId("two-class-spellcasting"),
    combatants: [
      characterSeed({
        initiative: 20,
        attack: null,
        classLevels: [
          { className, level: classLevel(1) },
          { className: second.className, level: classLevel(1) },
        ],
        spellcasting: {
          ...wizardSpellcasting({ cantrips, preparedSpells }),
          spellcastingSource: {
            tag: "classSpellcasting",
            className,
            abilityModifier,
            otherClasses: [second],
          },
          ...spellcasting,
        },
        ...seed,
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  } satisfies Parameters<typeof startBattle>[0];
}

export type Session = ReturnType<typeof startBattleSessionRight>;

/** Each act that casts the spell with a slot or as a cantrip. */
export function castsOf(session: Session, spellId: string) {
  return discoverBattleActs(session).flatMap((act) => {
    const presentation = battleActSpellPresentation(act);
    return presentation?.invocation.spellId === spellId ? [presentation] : [];
  });
}
