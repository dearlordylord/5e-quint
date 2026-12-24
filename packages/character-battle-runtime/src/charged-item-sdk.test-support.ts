import {
  battleActSpellPresentation,
  battleTablePositionId,
  combatantId,
  discoverBattleActs,
  type AvailableBattleAct,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeCommand,
  type BattleRuntimeSession,
  type CombatantId,
} from "@dnd/battle-runtime";
import type { CharacterSheet } from "@dnd/character-sheet-runtime";
import { unitId } from "@dnd/shared/game-facts";
import { OwnedItemInstanceIdSchema, resourceCount } from "@dnd/shared/types";
import { spellTargetListFill } from "../../battle-runtime/src/unit-profile-admission-spell-fill.test-support.ts";
import { settle } from "./potion-sdk.test-support.ts";
import {
  areaSavingThrowOutcomeFill,
  battleSessionFromSheets,
  characterSheet,
  damageRollFillWithGroups,
  levelFiveLegalFighterBuild,
  levelFiveWizardBuild,
  requireCharacterCombatant,
  requireHoleFromList,
  savingThrowOutcomeFill,
  type FixtureBuild,
} from "./sdk-integration.test-support.ts";

export const holderId = combatantId("wand-holder");
export const enemyId = combatantId("wand-enemy");
export const allyId = combatantId("wand-ally");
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

/**
 * The holder of a charged item, and an enemy whose turn comes next. An ally's
 * turn comes before both.
 */
export function chargedItemBattle(
  holder: FixtureBuild,
  held: Holding,
  {
    ally,
    enemy = nonCaster(),
    enemyHp,
    enemyConditions,
    ...holderSheet
  }: Partial<
    Pick<
      Parameters<typeof characterSheet>[0],
      "currentHp" | "druidWildShapeKnownFormStatBlockIds" | "unitLibrary"
    >
  > & {
    readonly ally?: FixtureBuild;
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
      ...(ally === undefined
        ? []
        : [
            characterSheet({
              characterIdText: "character:wand-ally",
              combatantId: allyId,
              build: ally,
              initiative: 30,
            }),
          ]),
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

type Answer = Parameters<typeof settle>[2][number];

export const outcome = (succeeded: boolean) => ({
  targetId: enemyId,
  succeeded,
  withoutRoll: true as const,
});

export const fails: Answer = (holes) =>
  savingThrowOutcomeFill(requireHoleFromList(holes, "savingThrowOutcome"), [
    outcome(false),
  ]);

export const failsInConeOf =
  (casterId: CombatantId): Answer =>
  (holes) =>
    areaSavingThrowOutcomeFill(
      requireHoleFromList(holes, "savingThrowOutcome"),
      casterId,
      [outcome(false)],
    );

/** Where one of the frightened Fighter's weapon and Shield lands. */
export const drops: Answer = (holes) => ({
  kind: "compelledDropPosition",
  holeId: requireHoleFromList(holes, "compelledDropPosition").holeId,
  value: { positionId: battleTablePositionId("wand:enemy-space") },
});

export const targetsEnemy =
  (spellId: string, casterId = holderId): Answer =>
  (holes) =>
    spellTargetListFill(
      requireHoleFromList(holes, "spellTargetList"),
      casterId,
      spellId,
      [enemyId],
    );

export function orders(
  value: Extract<
    BattleFill,
    { readonly kind: "compelledBehaviorOptionChoice" }
  >["value"],
): Answer {
  return (holes) => ({
    kind: "compelledBehaviorOptionChoice",
    holeId: requireHoleFromList(holes, "compelledBehaviorOptionChoice").holeId,
    value,
  });
}

export function endTurn(
  session: BattleRuntimeSession,
  ...answers: readonly Answer[]
): BattleRuntimeSession {
  const act = runtimeCommandAct(session, "endTurn");
  if (act === undefined) throw new Error("Expected the turn to end.");
  return settle(session, act.subject, answers);
}

export function runtimeCommandAct(
  session: BattleRuntimeSession,
  command: BattleRuntimeCommand,
) {
  return discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" && subject.command === command,
  );
}
