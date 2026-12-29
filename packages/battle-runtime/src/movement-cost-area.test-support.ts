import {
  answered,
  askedHole,
  begun,
  commandAct,
  openedPlay,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  testMovementPath,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import type { BattleMovementCostAreaMovementFact } from "./battle-state-execution.ts";
import { battleAreaId } from "./identity.ts";
import type { BattleFill, BattleHole } from "./index.ts";
import {
  movementFeet,
  requireCombatant,
} from "./unit-profile-admission.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellAct } from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

export const plantGrowthUnitId = "plant_growth";
export const thicketId = battleAreaId("thicket");
export const brambleId = battleAreaId("brambles");

export const PLANT_GROWTH_SLOTS = [
  { spellLevel: 3, count: 3 },
  { spellLevel: 4, count: 3 },
] as const;

/** Two casters who both know Plant Growth and these other spells. */
export function plantGrowthBattle(
  otherSpellIds: readonly string[] = [],
  input: Partial<Parameters<typeof spellBattle>[0]> = {},
): BattlePlay {
  const preparedSpells = [plantGrowthUnitId, ...otherSpellIds].map((id) =>
    spellRecord(id),
  );
  return openedPlay(
    spellBattle({
      preparedSpells,
      spellSlots: PLANT_GROWTH_SLOTS,
      targetSpellcasting: wizardSpellcasting({
        preparedSpells,
        spellSlots: PLANT_GROWTH_SLOTS,
      }),
      ...input,
    }),
  );
}

export const plantGrowthAct = ({ session }: BattlePlay, slotLevel = 3) =>
  spellAct({ session, spellId: plantGrowthUnitId, slotLevel });

export const overgrownArea = (
  hole: BattleHole,
  areaId = thicketId,
): Extract<BattleFill, { readonly kind: "spellAreaChoice" }> => ({
  kind: "spellAreaChoice",
  holeId: hole.holeId,
  value: { kind: "movementCostArea", areaId },
});

/** The acting creature overgrows an area. */
export function overgrows(
  play: BattlePlay,
  areaId = thicketId,
  slotLevel = 3,
): BattlePlay {
  const asking = begun(play, plantGrowthAct(play, slotLevel));
  return answered(
    asking,
    overgrownArea(askedHole(asking, "spellAreaChoice"), areaId),
  );
}

export type Walk = {
  readonly path: Parameters<typeof testMovementPath>;
  /** The feet of the path inside each overgrown area. */
  readonly inside?: readonly (readonly [
    areaId: typeof thicketId,
    feet: number,
  ])[];
};

/** The acting creature's movement question, still open. */
export function asksToMove(play: BattlePlay): BattlePlay {
  const act = commandAct(play, "move");
  if (act === undefined) throw new Error("Expected to move.");
  return begun(play, act);
}

/** States the feet inside each area by the question's own request for them. */
export function walkFill(
  hole: Extract<BattleHole, { readonly kind: "movement" }>,
  { path, inside = [] }: Walk,
): Extract<BattleFill, { readonly kind: "movement" }> {
  const [first, ...others] = inside.map(([areaId, feet]) => ({
    areaId,
    distanceFeet: movementFeet(feet),
  }));
  const asked =
    first === undefined ? undefined : askedCrossings(hole, [first, ...others]);
  return {
    kind: "movement",
    holeId: hole.holeId,
    value: {
      speedKind: "walk",
      path: testMovementPath(...path),
      provokedOpportunityAttacks: [],
      ...(asked === undefined ? {} : { movementCostArea: asked }),
    },
  };
}

function askedCrossings(
  { factRequests }: Extract<BattleHole, { readonly kind: "movement" }>,
  crossings: BattleMovementCostAreaMovementFact["crossings"],
): BattleMovementCostAreaMovementFact {
  for (const request of factRequests)
    if (request.kind === "movementCostArea")
      return { kind: request.kind, crossings };
  throw new Error("The question asks for no overgrown area.");
}

/** The acting creature walks. */
export function walks(play: BattlePlay, walk: Walk): BattlePlay {
  const asking = asksToMove(play);
  return answered(asking, walkFill(askedHole(asking, "movement"), walk));
}

export function turnEnded(play: BattlePlay): BattlePlay {
  const act = commandAct(play, "endTurn");
  if (act === undefined) throw new Error("Expected to end the turn.");
  return begun(play, act);
}

/** The feet the acting creature has spent of its movement this turn. */
export const feetSpent = ({ session }: BattlePlay): number =>
  Number(
    requireCombatant(session.state, currentActorId(session.state))
      .movementSpentFeet,
  );
