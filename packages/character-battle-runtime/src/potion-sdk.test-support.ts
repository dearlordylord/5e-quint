import {
  combatantId,
  discoverBattleActs,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
  type BattleSubject,
} from "@dnd/battle-runtime";
import type { CharacterSheet } from "@dnd/character-sheet-runtime";
import { ELAPSED_TIME_TICKS_PER_HOUR } from "@dnd/shared-algebras/elapsed-time-algebra";
import { unitId } from "@dnd/shared/game-facts";
import {
  OwnedItemInstanceIdSchema,
  movementFeet,
  resourceCount,
  type DamageType,
} from "@dnd/shared/types";
import { srdStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import { tickDurationEffects } from "../../battle-runtime/src/battle-reducer/turn-boundary-lifecycle.ts";
import { battleRuntimeSessionWithState } from "../../battle-runtime/src/battle-runtime-context.ts";
import { settleCharacterSheetFromBattle } from "./index.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  levelFiveClericBuild,
  levelFiveLegalFighterBuild,
  requireHoleFromList,
  requireSuccess,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

export const holderId = combatantId("potion-holder");
export const allyId = combatantId("potion-ally");
const instanceId = OwnedItemInstanceIdSchema.make("potion:held");

export function holderBuild(definitionId: string, damageType?: DamageType) {
  const build = levelFiveClericBuild({ preparedSpells: [unitId("bless")] });
  return {
    ...build,
    equipment: {
      ...build.equipment,
      owned: [
        ...build.equipment.owned,
        {
          kind: "itemInstance" as const,
          instanceId,
          definitionId: unitId(definitionId),
          remaining: resourceCount(1),
          ...(damageType === undefined ? {} : { damageType }),
        },
      ],
      loadout: { heldItem: { instanceId, hand: "left" as const } },
    },
  };
}

/** A Cleric with the potion in hand, and an ally whose turn comes next. */
export function potionBattle(
  definitionId: string,
  damageType?: DamageType,
  {
    currentHp,
    ...opening
  }: Partial<Pick<CharacterSheet, "exhaustionLevel" | "conditions">> & {
    readonly currentHp?: number;
  } = {},
) {
  const rested = characterSheet({
    characterIdText: "character:potion-holder",
    combatantId: holderId,
    build: holderBuild(definitionId, damageType),
    initiative: 20,
    ...(currentHp === undefined ? {} : { currentHp }),
  });
  const holder = { ...rested, sheet: { ...rested.sheet, ...opening } };
  const ally = characterSheet({
    characterIdText: "character:potion-ally",
    combatantId: allyId,
    build: levelFiveLegalFighterBuild(),
    initiative: 10,
  });
  const session = battleSessionFromSheets({
    battleIdText: "battle:potion-effects",
    characters: [holder, ally],
    monsters: [],
  });
  return { sheet: holder.sheet, session };
}

/** Answers the subject's holes in turn, saving and restoring between them. */
export function settle(
  opening: BattleRuntimeSession,
  subject: BattleSubject,
  answers: readonly ((holes: readonly BattleHole[]) => BattleFill)[],
  /** Answers to questions that come after those, and only sometimes. */
  ifAsked: typeof answers = [],
): BattleRuntimeSession {
  let result = settleBattleRuntimeTransaction({
    session: opening,
    transaction: null,
    operation: { kind: "ordinarySubject", subject, fills: [] },
  });
  for (const [index, answer] of [...answers, ...ifAsked].entries()) {
    if (index >= answers.length && result.tag === "settled") break;
    if (
      result.tag !== "needsHoles" ||
      result.resolution.envelope.frontier.kind !== "holes"
    )
      throw new Error("Expected an unanswered hole.");
    const fill = answer(result.resolution.envelope.frontier.holes);
    const restored = requireSuccess(
      restoreBattleRuntimeContinuation(
        requireSuccess(
          retainBattleRuntimeContinuation(
            result.resolution.session,
            result.transaction,
          ),
        ),
      ),
    );
    result = settleBattleRuntimeTransaction({
      session: restored.session,
      transaction: restored.transaction,
      operation: { kind: "ordinarySubject", subject, fills: [fill] },
    });
  }
  if (result.tag !== "settled")
    throw new Error(`Expected a settled subject, got ${result.tag}.`);
  return result.session;
}

export function usePotion(
  session: BattleRuntimeSession,
  method: "drink" | "administer",
  answers: Parameters<typeof settle>[2] = [],
): BattleRuntimeSession {
  const act = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "consumeHeldPotion",
  );
  if (act === undefined) throw new Error("Expected a held potion offer.");
  return settle(session, act.subject, [
    (holes) => ({
      kind: "consumableRecipient",
      holeId: requireHoleFromList(holes, "consumableRecipient").holeId,
      value: {
        recipient:
          method === "drink"
            ? { kind: "drink" }
            : {
                kind: "administer",
                targetId: allyId,
                distanceFeet: movementFeet(5),
              },
        swallowed: true,
      },
    }),
    ...answers,
  ]);
}

/** The battle once an hour has passed, when every one of these potions is over. */
export function anHourLater(
  session: BattleRuntimeSession,
): BattleRuntimeSession {
  let { combatants } = session.state;
  for (let tick = 0; tick < ELAPSED_TIME_TICKS_PER_HOUR; tick += 1)
    combatants = tickDurationEffects(combatants).value;
  return battleRuntimeSessionWithState(session, {
    ...session.state,
    combatants,
  });
}

/** The holder's sheet once the battle is over. */
export function settledHolderSheet(
  { sheet }: Pick<ReturnType<typeof potionBattle>, "sheet">,
  battleSession: BattleRuntimeSession,
) {
  return requireSuccess(
    settleCharacterSheetFromBattle({
      sheet,
      battleSession,
      combatantId: holderId,
      statBlockCatalog: srdStatBlockCatalog,
      unitLibrary,
    }),
  );
}
