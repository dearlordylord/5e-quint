import { battleAreaId } from "./identity.ts";
import type {
  BattleActiveEffect,
  BattleFill,
  BattleRuntimeSession,
  BattleState,
  CombatantId,
} from "./index.ts";
import {
  requireCombatant,
  requireHole,
  resolveBattleSubject,
  spellAct,
} from "./unit-profile-admission.test-support.ts";

export const windWallUnitId = "wind_wall";
export const windWallAreaId = battleAreaId("wind-wall-area");

type AreaFillValue = Extract<
  BattleFill,
  { readonly kind: "spellAreaChoice" }
>["value"];

export const WIND_WALL: AreaFillValue = {
  kind: "anchoredPointOriginWallArea",
  areaId: windWallAreaId,
  originAnchor: { kind: "tableSelectedPoint" },
};

/** The current actor casts Wind Wall, or another spell that takes a wall. */
export function windWallCast(
  session: BattleRuntimeSession,
  {
    spellId = windWallUnitId,
    value = WIND_WALL,
    slotLevel = 3,
  }: {
    readonly spellId?: string;
    readonly value?: AreaFillValue;
    readonly slotLevel?: number;
  } = {},
) {
  const act = spellAct({ session, spellId, slotLevel });
  const { holeId } = requireHole(act.initialHoles, "spellAreaChoice");
  return resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [{ kind: "spellAreaChoice", holeId, value }],
  });
}

export function windWallEffect(state: BattleState, casterId: CombatantId) {
  const effect = requireCombatant(state, casterId).activeEffects.find(
    (
      candidate,
    ): candidate is Extract<
      BattleActiveEffect,
      { readonly kind: "persistentAreaSaveDamage" }
    > => candidate.kind === "persistentAreaSaveDamage",
  );
  if (effect === undefined) throw new Error("Expected an active wall of wind.");
  return effect;
}
