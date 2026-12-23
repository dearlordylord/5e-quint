import {
  battleActSpellPresentation,
  combatantId,
  discoverBattleActs,
  type AvailableBattleAct,
  type BattleHole,
  type BattleRuntimeCommand,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
import type { CharacterSheet } from "@dnd/character-sheet-runtime";
import { unitId } from "@dnd/shared/game-facts";
import { OwnedItemInstanceIdSchema, resourceCount } from "@dnd/shared/types";
import {
  battleSessionFromSheets,
  characterSheet,
  damageRollFillWithGroups,
  levelFiveLegalFighterBuild,
  levelFiveWizardBuild,
  requireCharacterCombatant,
  requireHoleFromList,
  type FixtureBuild,
} from "./sdk-integration.test-support.ts";

export const holderId = combatantId("wand-holder");
export const enemyId = combatantId("wand-enemy");
const instanceId = OwnedItemInstanceIdSchema.make("wand:held");
export const heldItem = { kind: "itemInstance", instanceId } as const;

export const nonCaster = () => levelFiveLegalFighterBuild();
export const wizard = (...spells: readonly string[]) =>
  levelFiveWizardBuild({ preparedSpells: spells.map(unitId) });

export type Holding = {
  readonly item: string;
  readonly charges: number;
  readonly attuned?: boolean;
};

function holding(
  build: FixtureBuild,
  { item, charges, attuned = false }: Holding,
): FixtureBuild {
  return {
    ...build,
    equipment: {
      ...build.equipment,
      owned: [
        ...build.equipment.owned,
        {
          ...heldItem,
          definitionId: unitId(item),
          remaining: resourceCount(charges),
        },
      ],
      loadout: { heldItem: { instanceId, hand: "left" } },
      ...(attuned ? { attunements: [heldItem] } : {}),
    },
  };
}

/** The holder of a charged item, and an enemy whose turn comes next. */
export function chargedItemBattle(
  holder: FixtureBuild,
  held: Holding,
  {
    enemy = nonCaster(),
    enemyHp,
    enemyConditions,
    ...holderSheet
  }: Partial<
    Pick<
      Parameters<typeof characterSheet>[0],
      "currentHp" | "druidWildShapeKnownFormStatBlockIds"
    >
  > & {
    readonly enemy?: FixtureBuild;
    readonly enemyHp?: number;
    readonly enemyConditions?: CharacterSheet["conditions"];
  } = {},
) {
  const opening = characterSheet({
    characterIdText: "character:wand-holder",
    combatantId: holderId,
    build: holding(holder, held),
    initiative: 20,
    ...holderSheet,
  });
  const other = characterSheet({
    characterIdText: "character:wand-enemy",
    combatantId: enemyId,
    build: enemy,
    initiative: 10,
    ...(enemyHp === undefined ? {} : { currentHp: enemyHp }),
  });
  const session = battleSessionFromSheets({
    battleIdText: "battle:charged-wand",
    characters: [
      opening,
      enemyConditions === undefined
        ? other
        : { ...other, sheet: { ...other.sheet, conditions: enemyConditions } },
    ],
    monsters: [],
  });
  return { sheet: opening.sheet, session };
}

/** A spell cast at once, rather than Readied. */
export function isCasting({ subject }: AvailableBattleAct): boolean {
  return (
    (subject.tag === "actionSpell" || subject.tag === "bonusActionSpell") &&
    subject.mode.tag === "cast"
  );
}

export function itemCasts(session: BattleRuntimeSession) {
  return discoverBattleActs(session).flatMap((act) => {
    const invocation = battleActSpellPresentation(act)?.invocation;
    return invocation?.tag === "heldItemCharges" && isCasting(act)
      ? [{ act, invocation }]
      : [];
  });
}

/** A casting of the acting creature's own, from a Spell Slot. */
export function ownCasting(session: BattleRuntimeSession): AvailableBattleAct {
  const cast = discoverBattleActs(session).find(
    (act) =>
      isCasting(act) &&
      battleActSpellPresentation(act)?.invocation.tag === "spellSlot",
  );
  if (cast === undefined) throw new Error("Expected a casting from a slot.");
  return cast;
}

export function chargePool(session: BattleRuntimeSession) {
  return requireCharacterCombatant(session.state, holderId).origin
    .heldItemChargePool?.disposition;
}

export const roll =
  (...groups: readonly (readonly number[])[]) =>
  (holes: readonly BattleHole[]) =>
    damageRollFillWithGroups(requireHoleFromList(holes, "rolledDice"), groups);

export function runtimeCommandAct(
  session: BattleRuntimeSession,
  command: BattleRuntimeCommand,
) {
  return discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" && subject.command === command,
  );
}
