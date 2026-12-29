import { battleActSpellPresentation } from "./battle-act-composition.ts";
import {
  answered,
  begun,
  commandAct,
  openedPlay,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { wizardSpellcasting } from "./battle-runtime.test-support.ts";
import { attackCurse, bestowCurseUnitId } from "./bestow-curse.test-support.ts";
import {
  combatantId,
  discoverBattleActs,
  type AvailableBattleAct,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import { hexUnitId } from "./level1-buff-mark-smite.test-support.ts";
import { spellTargetId } from "./unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  abilityChoiceFill,
  bonusSpellAct,
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

export const removeCurseUnitId = "remove_curse";
export const bystanderId = combatantId("curse-removal-bystander");

export const CURSE_SPELL_SLOTS = [
  { spellLevel: 1, count: 4 },
  { spellLevel: 3, count: 4 },
  { spellLevel: 5, count: 4 },
] as const;

/**
 * The spells here that stay on a creature, and what lifts them. Hunter's Mark
 * marks a creature the way Hex does, but it isn't a curse. Bestow Curse needs
 * no Concentration with a level 5 slot.
 */
export const LASTING_CASTS = {
  hex: { spellId: hexUnitId, slotLevel: 1, takes: bonusSpellAct },
  huntersMark: {
    spellId: "hunters_mark",
    slotLevel: 1,
    takes: bonusSpellAct,
  },
  bestowCurse: { spellId: bestowCurseUnitId, slotLevel: 3, takes: spellAct },
  longBestowCurse: {
    spellId: bestowCurseUnitId,
    slotLevel: 5,
    takes: spellAct,
  },
} as const;
export type LastingCast = keyof typeof LASTING_CASTS;

/** Two casters who both know the spells above and Remove Curse. */
export function curseRemovalBattle(
  input: Partial<Parameters<typeof spellBattle>[0]> = {},
): BattleRuntimeSession {
  const preparedSpells = [
    hexUnitId,
    "hunters_mark",
    bestowCurseUnitId,
    removeCurseUnitId,
  ].map((id) => spellRecord(id));
  return spellBattle({
    preparedSpells,
    spellSlots: CURSE_SPELL_SLOTS,
    targetSpellcasting: wizardSpellcasting({
      preparedSpells,
      spellSlots: CURSE_SPELL_SLOTS,
    }),
    extraTargetIds: [bystanderId],
    casterHp: 40,
    casterMaxHp: 40,
    targetHp: 40,
    targetMaxHp: 40,
    ...input,
  });
}

/** Any creature that is asked to save fails, and each choice takes one option. */
function answer(
  hole: BattleHole,
  spellId: string,
  casterId: CombatantId,
  targetId: CombatantId,
): BattleFill {
  if (hole.kind === "targetChoice")
    return spellTargetFill(hole, spellId, casterId, targetId);
  if (hole.kind === "abilityChoice") return abilityChoiceFill(hole, "wis");
  if (hole.kind === "savingThrowOutcome")
    return savingThrowOutcomeFill(hole, [
      { targetId, succeeded: false, withoutRoll: true },
    ]);
  if (hole.kind === "spellCurseChoice")
    return { kind: hole.kind, holeId: hole.holeId, value: attackCurse };
  throw new Error(`Unexpected question: ${hole.kind}.`);
}

/** The acting creature casts the act's spell at the target. */
export function castAt(
  play: BattlePlay,
  act: AvailableBattleAct,
  spellId: string,
  targetId: CombatantId,
): BattlePlay {
  const casterId = currentActorId(play.session.state);
  let current = begun(play, act);
  while (current.pending !== null) {
    const [hole] = current.pending.holes;
    if (hole === undefined) throw new Error("Expected a question.");
    current = answered(current, answer(hole, spellId, casterId, targetId));
  }
  return current;
}

export function lays(
  play: BattlePlay,
  cast: LastingCast,
  targetId: CombatantId,
): BattlePlay {
  const { spellId, slotLevel, takes } = LASTING_CASTS[cast];
  const act = takes({ session: play.session, spellId, slotLevel });
  return castAt(play, act, spellId, targetId);
}

/** The Hex that is waiting to move curses a new creature. */
export function movesHex(play: BattlePlay, targetId: CombatantId): BattlePlay {
  const act = discoverBattleActs(play.session).find(
    (candidate) =>
      battleActSpellPresentation(candidate)?.invocation.procedure ===
      "markedDamageRiderTransfer",
  );
  if (act === undefined) throw new Error("Expected a Hex that can move.");
  return castAt(play, act, hexUnitId, targetId);
}

export const removeCurseAct = ({ session }: BattlePlay, slotLevel = 3) =>
  spellAct({ session, spellId: removeCurseUnitId, slotLevel });

export const removesCurses = (
  play: BattlePlay,
  targetId: CombatantId,
): BattlePlay =>
  castAt(play, removeCurseAct(play), removeCurseUnitId, targetId);

export function turnEnded(play: BattlePlay): BattlePlay {
  const act = commandAct(play, "endTurn");
  if (act === undefined) throw new Error("Expected to end the turn.");
  return begun(play, act);
}

/** Every creature takes a turn, up to the acting creature's next. */
export function roundEnded(play: BattlePlay): BattlePlay {
  return [...play.session.state.combatants.keys()].reduce(turnEnded, play);
}

/** The battle in which the caster laid each spell on the target in turn. */
export function battleWithLaid(
  casts: readonly LastingCast[],
  input: Parameters<typeof curseRemovalBattle>[0] = {},
): BattlePlay {
  let play = openedPlay(curseRemovalBattle(input));
  for (const cast of casts) {
    play = lays(play, cast, spellTargetId);
    if (cast !== casts.at(-1)) play = roundEnded(play);
  }
  return play;
}

export type LaidSpell = {
  readonly casterId: CombatantId;
  readonly targetId: CombatantId;
  readonly isCurse: boolean;
  readonly concentration: boolean;
};

/** The spells of `LASTING_CASTS` that are on a creature. */
export function laidSpells(state: BattleState): readonly LaidSpell[] {
  return [...state.combatants].flatMap(([bearerId, { activeEffects }]) =>
    activeEffects.flatMap((effect): readonly LaidSpell[] => {
      if (
        effect.kind !== "spellCurse" &&
        effect.kind !== "spellMarkedDamageRider"
      )
        return [];
      const isMark = effect.kind === "spellMarkedDamageRider";
      return [
        {
          casterId: effect.sourceCombatantId,
          targetId: isMark ? effect.targetCombatantId : bearerId,
          isCurse: isMark ? effect.isCurse === true : true,
          concentration: effect.expiresAt.kind === "concentration",
        },
      ];
    }),
  );
}
