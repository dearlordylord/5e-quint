import type { StatBlockId } from "@dnd/shared/game-facts";
import type { StatBlockRecord } from "@dnd/surface/surface/types";
import {
  askedHole,
  answered,
  begun,
  openedPlay,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import { optionalProperty } from "./optional-property.ts";
import { statBlockCatalog } from "./battle-runtime.test-support.ts";
import { turnEnded } from "./gaseous-form.test-support.ts";
import {
  combatantId,
  discoverBattleActs,
  type BattleFill,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
  requireCombatant,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

export const POLYMORPH = "polymorph";
export const polymorphBystanderId = combatantId("polymorph-bystander");

/** Every Stat Block of the catalog, as a character's battle entry passes them. */
export const catalogStatBlocks: readonly StatBlockRecord[] =
  statBlockCatalog.listStatBlocks();

/** A level 7 wizard who can cast Polymorph, and a fighter of the same level. */
export function polymorphBattle(
  input: Partial<Parameters<typeof spellBattle>[0]> = {},
): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: [spellRecord(POLYMORPH)],
    spellSlots: [{ spellLevel: 4, count: 3 }],
    casterShapeShiftStatBlocks: catalogStatBlocks,
    casterClassLevels: [{ className: "wizard", level: 7 }],
    casterHp: 40,
    casterMaxHp: 40,
    targetHp: 40,
    targetMaxHp: 40,
    targetClassLevels: [{ className: "fighter", level: 5 }],
    ...input,
  });
}

/** The casting, once its target is chosen. */
export function polymorphCast(
  session: BattleRuntimeSession,
  targetId: CombatantId = spellTargetId,
  casterId: CombatantId = spellCasterId,
): BattlePlay {
  const asked = begun(
    openedPlay(session),
    spellAct({ session, spellId: POLYMORPH }),
  );
  return answered(
    asked,
    spellTargetFill(
      askedHole(asked, "targetChoice"),
      POLYMORPH,
      casterId,
      targetId,
    ),
  );
}

export function polymorphSave(
  cast: BattlePlay,
  succeeded: boolean,
  targetId: CombatantId = spellTargetId,
): BattleFill {
  return savingThrowOutcomeFill(askedHole(cast, "savingThrowOutcome"), [
    { targetId, succeeded, withoutRoll: true },
  ]);
}

export function formChoice(
  asked: BattlePlay,
  statBlockId: string,
): Extract<BattleFill, { readonly kind: "spellShapeShiftFormChoice" }> {
  const { kind, holeId } = askedHole(asked, "spellShapeShiftFormChoice");
  return { kind, holeId, value: statBlockId as StatBlockId };
}

/** The battle once the spell turned the creature into the Beast. */
export function polymorphed(
  session: BattleRuntimeSession,
  statBlockId: string,
  targetId: CombatantId = spellTargetId,
  casterId: CombatantId = spellCasterId,
): BattleRuntimeSession {
  const cast = polymorphCast(session, targetId, casterId);
  const failed = answered(cast, polymorphSave(cast, false, targetId));
  return settled(answered(failed, formChoice(failed, statBlockId)));
}

export function settled({ session, pending }: BattlePlay) {
  if (pending !== null) throw new Error("Expected no open question.");
  return session;
}

export const creatureOf = (
  { state }: { readonly state: BattleState },
  id: CombatantId = spellTargetId,
) => requireCombatant(state, id);

/** Ends turns until it is this creature's turn again. */
export function untilTurnOf(
  session: BattleRuntimeSession,
  actorId: CombatantId,
): BattleRuntimeSession {
  let current = turnEnded(session);
  while (currentActorId(current.state) !== actorId)
    current = turnEnded(current);
  return current;
}

/**
 * The acting creature hits with the attack: each group's dice, then what is
 * added. An attack without dice deals its damage at once.
 */
export function hitWith(
  session: BattleRuntimeSession,
  targetId: CombatantId,
  dice: readonly (readonly number[])[],
): BattlePlay {
  const actorId = currentActorId(session.state);
  const act = discoverBattleActs(session).find(
    ({ subject }) => subject.tag === "action" && subject.action === "attack",
  );
  if (act === undefined) throw new Error("Expected an attack.");
  const aimed = begun(openedPlay(session), act);
  const targeted = answered(
    aimed,
    attackTargetFill(askedHole(aimed, "targetChoice"), actorId, targetId),
  );
  const roll = askedHole(targeted, "attackRoll");
  const hit = answered(
    targeted,
    attackRollFill(roll, {
      total: 25,
      naturalD20: 15,
      ...optionalProperty("rollMode", roll.rollMode),
    }),
  );
  return dice.length === 0
    ? hit
    : answered(
        hit,
        damageRollFillWithGroups(askedHole(hit, "rolledDice"), dice),
      );
}

export const formOf = (
  session: { readonly state: BattleState },
  id = spellTargetId,
) => {
  const { origin } = creatureOf(session, id);
  return origin.kind === "statBlock" ? origin.statBlockId : null;
};
