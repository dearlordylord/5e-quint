// Plays Faithful Hound the way a host does, for its tests and its MBT driver.
import {
  answered,
  askedHole,
  begun,
  commandAct,
  openedPlay,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { sourceTurnStrikers } from "./battle-reducer/source-turn-strike.ts";
import type { ObserverSightSpatialFacts } from "./battle-reducer/observer-sight.ts";
import { POINT_IN_PLAIN_VIEW } from "./call-lightning.test-support.ts";
import { battleAreaId } from "./identity.ts";
import type {
  BattleFill,
  BattleHole,
  BattleState,
  CombatantId,
} from "./index.ts";
import { damageRollFillWithGroups } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  singleTargetSavingThrowOutcomeFill,
  spellAct,
  spellBattle,
  spellCasterId,
  spellRecord,
} from "./unit-profile-admission.test-support.ts";

export const houndUnitId = "faithful_hound";
export const houndAreaId = battleAreaId("faithful-hound");
export const TARGET_HP = 100;

type HoundBattleInput = Partial<Parameters<typeof spellBattle>[0]>;

export const HOUND_BATTLE = {
  preparedSpells: [spellRecord(houndUnitId)],
  spellSlots: [
    { spellLevel: 4, count: 2 },
    { spellLevel: 5, count: 1 },
  ],
  targetHp: TARGET_HP,
  targetMaxHp: TARGET_HP,
} satisfies HoundBattleInput;

export const houndBattle = (input: HoundBattleInput = {}): BattlePlay =>
  openedPlay(spellBattle({ ...HOUND_BATTLE, ...input }));

export function houndSpaceFill(
  { holeId }: Pick<BattleHole, "holeId">,
  areaId = houndAreaId,
  casterSightFacts: ObserverSightSpatialFacts = POINT_IN_PLAIN_VIEW,
): BattleFill {
  return {
    kind: "spellAreaChoice",
    holeId,
    value: {
      kind: "unoccupiedSpaceOriginEmanationArea",
      areaId,
      casterSightFacts,
    },
  };
}

/** The cast is open and asks for the hound's space. */
export const castingHound = (
  play: BattlePlay,
  slotLevel: 4 | 5 = 4,
): BattlePlay =>
  begun(
    play,
    spellAct({ session: play.session, spellId: houndUnitId, slotLevel }),
  );

/** The hound is there and it is still its caster's turn. */
export function withHound(
  play: BattlePlay = houndBattle(),
  {
    areaId = houndAreaId,
    slotLevel = 4,
  }: {
    readonly areaId?: typeof houndAreaId;
    readonly slotLevel?: 4 | 5;
  } = {},
): BattlePlay {
  const asked = castingHound(play, slotLevel);
  return answered(
    asked,
    houndSpaceFill(askedHole(asked, "spellAreaChoice"), areaId),
  );
}

export const hounds = (
  { session: { state } }: BattlePlay,
  casterId: CombatantId = spellCasterId,
) => sourceTurnStrikers(state, casterId).map(({ effect }) => effect);

/** The current creature's turn ends, and what the next turn asks for is open. */
export function endedTurn(play: BattlePlay): BattlePlay {
  const act = commandAct(play, "endTurn");
  if (act === undefined) throw new Error("Expected the act End Turn.");
  return begun(play, act);
}

type StrikeValue = Extract<
  BattleFill,
  { readonly kind: "persistentAreaSourceTurnStrike" }
>["value"];

export const strikeFill = (
  { holeId }: Pick<BattleHole, "holeId">,
  value: StrikeValue,
): BattleFill => ({ kind: "persistentAreaSourceTurnStrike", holeId, value });

/** The table's answer to the open question of what the hound bites. */
export const afterStrikeAnswer = (
  play: BattlePlay,
  value: StrikeValue,
): BattlePlay =>
  answered(
    play,
    strikeFill(askedHole(play, "persistentAreaSourceTurnStrike"), value),
  );

export const afterBiteSave = (
  play: BattlePlay,
  targetId: CombatantId,
  succeeded: boolean,
): BattlePlay =>
  answered(
    play,
    singleTargetSavingThrowOutcomeFill(
      askedHole(play, "savingThrowOutcome"),
      targetId,
      succeeded,
    ),
  );

export const afterBiteDamage = (
  play: BattlePlay,
  dice: readonly number[],
): BattlePlay =>
  answered(
    play,
    damageRollFillWithGroups(askedHole(play, "rolledDice"), [dice]),
  );

/** The bite's dice each show this. */
export const biteDice = (face: number): readonly number[] => [
  face,
  face,
  face,
  face,
];

export function hitPoints(state: BattleState, id: CombatantId): number {
  const creature = state.combatants.get(id);
  if (creature === undefined) throw new Error(`Expected ${id}.`);
  return Number(creature.hp);
}
