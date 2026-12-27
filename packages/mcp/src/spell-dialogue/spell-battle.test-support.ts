// A battle for each spell, and what can be done with the spell in it.
import { combatantId, type BattleRuntimeSession } from "@dnd/battle-runtime";
import { statBlockId } from "@dnd/shared/game-facts";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { SpellRecord } from "@dnd/surface/surface/types";
import { zeroAbilityWeaponAttack } from "../../../battle-runtime/src/unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "../../../battle-runtime/src/unit-profile-admission-spell-battle.test-support.ts";
import { srdStatBlock } from "../../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { createMcpApplicationServices } from "../composition-root.ts";
import {
  actsAt,
  openBattle,
  type Act,
  type Position,
} from "./position.test-support.ts";

const OGRE = combatantId("ogre");
const SPELL_SLOTS = ([1, 2, 3, 4, 5, 6, 7, 8, 9] as const).map(
  (spellLevel) => ({ spellLevel, count: 3 }),
);
/** Enough that no spell here fells anybody. */
const HIT_POINTS = 150;

/** The one spell here that touches a held weapon. */
const HELD_WEAPON_SPELL = "magic_weapon";

/** A Wizard 17 who knows this one spell, two bystanders, an Ogre and a Wolf. */
const battleWith = (spell: SpellRecord): BattleRuntimeSession =>
  spellBattle({
    casterId: combatantId("caster"),
    casterClassLevels: [{ className: "wizard", level: 17 }],
    ...(spell.mechanics.level === 0
      ? { cantrips: [spell] }
      : { preparedSpells: [spell] }),
    ...(spell.id === HELD_WEAPON_SPELL
      ? { attack: zeroAbilityWeaponAttack("weapon_longsword") }
      : {}),
    spellSlots: SPELL_SLOTS,
    casterHp: HIT_POINTS,
    casterMaxHp: HIT_POINTS,
    targetHp: HIT_POINTS,
    targetMaxHp: HIT_POINTS,
    extraTargetIds: [combatantId("bystander")],
    extraTargetHp: HIT_POINTS,
    extraTargetMaxHp: HIT_POINTS,
    statBlockTargets: [
      {
        combatantId: OGRE,
        statBlock: srdStatBlock(statBlockId("stat_block_ogre")),
        initiative: 15,
      },
      {
        combatantId: combatantId("wolf"),
        statBlock: srdStatBlock(statBlockId("stat_block_wolf")),
        initiative: 5,
      },
    ],
  });

const isAboutASpell = ({ presentation }: Act): boolean =>
  presentation.kind === "spell";

const readyTriggerOf = ({ subject }: Act): string | undefined =>
  "mode" in subject &&
  typeof subject.mode === "object" &&
  subject.mode.tag === "ready"
    ? subject.mode.trigger
    : undefined;

export type SpellInBattle = {
  readonly id: string;
  readonly start: Position;
  /** The spell as it is cast: with the lowest slot and with the highest. */
  readonly casts: ReadonlyNonEmptyArray<Act>;
  /** The spell readied for a hit, if it can be. */
  readonly readied: Act | undefined;
};

/** Its battle can't be set up: the engine refuses its attached targets. */
const WITHOUT_BATTLE = "chain_lightning";

/**
 * The spells that this battle offers, with what it offers of them. That isn't
 * the whole library: a Reaction, a smite or a spell that the engine doesn't
 * support yet is not on offer when the caster's turn begins.
 */
export const SPELLS_IN_BATTLE: readonly SpellInBattle[] =
  createMcpApplicationServices()
    .unitLibrary.listUnits()
    .filter((unit) => unit.kind === "spell")
    .filter(({ id }) => id !== WITHOUT_BATTLE)
    .flatMap((spell) => {
      const start = openBattle(battleWith(spell));
      const acts = actsAt(start).filter(isAboutASpell);
      const casts = acts.filter((act) => readyTriggerOf(act) === undefined);
      const [lowest] = casts;
      const highest = casts.at(-1);
      if (lowest === undefined || highest === undefined) return [];
      return [
        {
          id: spell.id,
          start,
          casts: lowest === highest ? [lowest] : [lowest, highest],
          readied: acts.find((act) => readyTriggerOf(act) === "attackHit"),
        },
      ];
    });
