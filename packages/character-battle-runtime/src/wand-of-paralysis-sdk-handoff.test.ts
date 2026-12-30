// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.HELD_CHARGE_SAVING_THROW BATTLE.ITEM.HELD_LAST_CHARGE_DESTRUCTION
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.held-charge-saving-throw magic-item.held-last-charge-destruction
import type { BattleRuntimeSession } from "@dnd/battle-runtime";
import { srdStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import { expect, test } from "vitest";
import {
  chargedItemActs,
  chargedItemSaveFill,
  isTargetedSave,
} from "../../battle-runtime/src/held-charged-item.test-support.ts";
import {
  chargePool,
  chargedItemBattle,
  enemyId,
  holderId,
  heldItem,
  roll,
  runtimeCommandAct,
  wizard,
} from "./charged-item-sdk.test-support.ts";
import { settleCharacterSheetFromBattle } from "./index.ts";
import { settle } from "./potion-sdk.test-support.ts";
import {
  requireCombatant,
  requireHoleFromList,
  requireSuccess,
  savingThrowOutcomeFill,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

type Answer = Parameters<typeof settle>[2][number];

const paralysisWand = (charges: number, attuned = true) => ({
  item: "magic_item_wand_of_paralysis",
  charges,
  attuned,
});

const saves =
  (succeeded: boolean): Answer =>
  (holes) => {
    const hole = requireHoleFromList(holes, "savingThrowOutcome");
    if (!isTargetedSave(hole)) throw new Error("Expected the ray's save.");
    return chargedItemSaveFill(hole, enemyId, { succeeded });
  };

function useWand(
  session: BattleRuntimeSession,
  ...answers: readonly Answer[]
): BattleRuntimeSession {
  const [act] = chargedItemActs(session);
  if (act === undefined) throw new Error("Expected the wand's ray.");
  return settle(session, act.subject, answers);
}

function endTurn(
  session: BattleRuntimeSession,
  ...answers: readonly Answer[]
): BattleRuntimeSession {
  const act = runtimeCommandAct(session, "endTurn");
  if (act === undefined) throw new Error("Expected the turn to end.");
  return settle(session, act.subject, answers);
}

const conditionsOf = ({ state }: BattleRuntimeSession) =>
  requireCombatant(state, enemyId).activeEffects.flatMap((effect) =>
    effect.kind === "condition" ? effect.conditions : [],
  );

/** The wands the holder's sheet keeps after the battle, by their charges. */
function chargesOnSheet(
  { sheet }: Pick<ReturnType<typeof chargedItemBattle>, "sheet">,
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
  ).build.equipment.owned.flatMap((item) =>
    item.kind === "itemInstance" && item.instanceId === heldItem.instanceId
      ? [Number(item.remaining)]
      : [],
  );
}

test("a Wand of Paralysis paralyzes until a save at the end of a turn, and its charges stay on the sheet", () => {
  const battle = chargedItemBattle(wizard(), paralysisWand(7));
  const paralyzed = useWand(battle.session, saves(false));
  expect(conditionsOf(paralyzed)).toEqual(["paralyzed"]);
  expect(chargePool(paralyzed)).toEqual({ kind: "live", remaining: 6 });

  const freed = endTurn(endTurn(paralyzed), (holes) => {
    const save = requireHoleFromList(holes, "savingThrowOutcome");
    expect(save).toMatchObject({
      ability: "con",
      dc: { kind: "fixed", dc: 15 },
    });
    return savingThrowOutcomeFill(save, [
      { targetId: enemyId, succeeded: true, withoutRoll: true },
    ]);
  });
  expect(conditionsOf(freed)).toEqual([]);
  expect(chargesOnSheet(battle, freed)).toEqual([6]);
});

test("a holder who isn't attuned to the wand can't use it", () => {
  const { session } = chargedItemBattle(wizard(), paralysisWand(7, false));
  expect(chargedItemActs(session)).toEqual([]);
  expect(chargePool(session)).toEqual({ kind: "live", remaining: 7 });
});

test.each([
  { face: 1, charges: [] },
  { face: 2, charges: [0] },
])(
  "after a $face on the last charge's d20, the sheet keeps $charges",
  ({ face, charges }) => {
    const battle = chargedItemBattle(wizard(), paralysisWand(1));
    const spent = useWand(battle.session, saves(true), roll([face]));
    expect(conditionsOf(spent)).toEqual([]);
    expect(chargesOnSheet(battle, spent)).toEqual(charges);
  },
);
