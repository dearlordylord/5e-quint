// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH695-CONJURE-WOODLAND-BEINGS conjure_woodland_beings
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-conjure-woodland-beings-moving-emanation
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.MOVING_EMANATION_SAVE_DAMAGE
//
// RAW: .references/srd-5.2.1/spells.md, "Conjure Woodland Beings": "You
// conjure nature spirits that flit around you in a 10-foot Emanation for the
// duration. Whenever the Emanation enters the space of a creature you can see
// and whenever a creature you can see enters the Emanation or ends its turn
// there, you can force that creature to make a Wisdom saving throw. The
// creature takes 5d8 Force damage on a failed save or half as much damage on
// a successful one. A creature makes this save only once per turn. In
// addition, you can take the Disengage action as a Bonus Action for the
// spell's duration."
import { canSpendBonusAction } from "@dnd/shared-algebras/action-economy-algebra";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type { SpellRecord } from "@dnd/surface/surface/types";
import { describe, expect, test } from "vitest";
import conjureWoodlandBeingsInput from "../../surface/content/conjure_woodland_beings.json";
import type {
  BattleActiveEffect,
  BattleOriginAttachedPersistentAreaSaveDamageTrigger,
  BattleState,
} from "./battle-state-execution.ts";
import type { CombatantId } from "./identity.ts";
import { battleAreaId } from "./identity.ts";
import { snapshotBattle } from "./battle-reducer/battle-snapshot.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  damageTypeChoiceFill,
  singleTargetSavingThrowOutcomeFill,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  breakBattleConcentration,
  discoverBattleActCandidates,
  endTurn,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

const conjureWoodlandBeingsUnitId = "conjure_woodland_beings";
const emanationAreaId = battleAreaId("unit-profile-conjure-woodland-beings");
const TARGET_HP = 60;

type WoodlandEmanationEffect = Extract<
  BattleActiveEffect,
  {
    readonly kind: "persistentAreaSaveDamage";
    readonly lifecycle: "originAttached";
  }
>;

function woodlandBeingsSpellRecord(): SpellRecord {
  const unit = decodeUnitRecordSync(conjureWoodlandBeingsInput);
  expect(unit.kind).toBe("spell");
  return unit as SpellRecord;
}

let casterBlinded = false;
let targetInvisible = false;

function woodlandBeingsBattle() {
  return spellBattle({
    preparedSpells: [woodlandBeingsSpellRecord()],
    casterConditions: casterBlinded ? ["blinded"] : [],
    targetConditions: targetInvisible ? ["invisible"] : [],
    spellSlots: [
      { spellLevel: 4, count: 1 },
      { spellLevel: 5, count: 1 },
    ],
    targetHp: TARGET_HP,
    targetMaxHp: TARGET_HP,
  });
}

function castAct(slotLevel: 4 | 5 = 4) {
  const session = woodlandBeingsBattle();
  const act = spellAct({
    session,
    spellId: conjureWoodlandBeingsUnitId,
    slotLevel,
  });
  return {
    session,
    act,
    area: requireHole(act.initialHoles, "spellAreaChoice"),
  };
}

function castWoodlandBeings(slotLevel: 4 | 5 = 4): BattleState {
  const { session, act, area } = castAct(slotLevel);
  const cast = resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [
      {
        kind: "spellAreaChoice",
        holeId: area.holeId,
        value: { kind: "selfEmanationArea", areaId: emanationAreaId },
      },
    ],
  });
  if (cast.tag !== "resolved") {
    throw new Error(`Expected the spell to resolve: ${JSON.stringify(cast)}`);
  }
  return cast.state;
}

function endedTurn(state: BattleState): BattleState {
  const result = endTurn({ state, actorId: currentActorId(state) });
  if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
  return result.state;
}

function emanationEffect(state: BattleState): WoodlandEmanationEffect {
  const effect = requireCombatant(state, spellCasterId).activeEffects.find(
    (candidate): candidate is WoodlandEmanationEffect =>
      candidate.kind === "persistentAreaSaveDamage" &&
      candidate.lifecycle === "originAttached",
  );
  if (effect === undefined) throw new Error("Expected the Emanation.");
  return effect;
}

const MEMBERSHIP_TRIGGER_KINDS = {
  movesIntoSpace: "areaMovesIntoSpace",
  entersArea: "firstEntryOnTurn",
  endsTurnInArea: "turnEndInArea",
} as const;

function saveSubject(
  state: BattleState,
  saverId: CombatantId,
  trigger: BattleOriginAttachedPersistentAreaSaveDamageTrigger,
) {
  const effect = emanationEffect(state);
  return {
    tag: "runtimeCommand" as const,
    actorId: saverId,
    command: "persistentAreaSaveDamageSave" as const,
    areaMembershipTrigger: {
      kind: MEMBERSHIP_TRIGGER_KINDS[trigger],
      areaId: effect.areaId,
      effectRef: effect.effectRef,
    },
  };
}

/** The caster forces the target's save on a trigger, and the table rolls it. */
function forcedSave(input: {
  readonly state: BattleState;
  readonly trigger: BattleOriginAttachedPersistentAreaSaveDamageTrigger;
  readonly succeeded: boolean;
  readonly dice: readonly number[];
}) {
  const subject = saveSubject(input.state, spellTargetId, input.trigger);
  const saveHole = requireResultHole(
    resolveBattleSubject({ state: input.state, subject, fills: [] }),
    "savingThrowOutcome",
  );
  expect(saveHole).toMatchObject({ ability: "wis" });
  const saveFill = singleTargetSavingThrowOutcomeFill(
    saveHole,
    spellTargetId,
    input.succeeded,
  );
  const damageHole = requireResultHole(
    resolveBattleSubject({ state: input.state, subject, fills: [saveFill] }),
    "rolledDice",
  );
  const result = resolveBattleSubject({
    state: input.state,
    subject,
    fills: [saveFill, damageRollFillWithGroups(damageHole, [[...input.dice]])],
  });
  if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
  return { damageHole, state: result.state };
}

function targetHp(state: BattleState): number {
  return Number(requireCombatant(state, spellTargetId).hp);
}

function casterDisengageActs(state: BattleState) {
  return discoverBattleActCandidates(state).filter(
    (act) =>
      act.subject.tag === "bonusActionStandardAction" &&
      act.subject.actorId === spellCasterId,
  );
}

function requireDisengageAct(state: BattleState) {
  const [act, ...others] = casterDisengageActs(state);
  if (act === undefined) throw new Error("Expected Bonus Action Disengage.");
  expect(others).toEqual([]);
  return act;
}

describe("Conjure Woodland Beings moving Emanation", () => {
  test("is cast as a 10-foot self Emanation with Force damage and no designated creatures", () => {
    const { area } = castAct();
    expect(area).toMatchObject({
      area: { kind: "selfOriginEmanation", radiusFeet: 10 },
    });
    const state = castWoodlandBeings();
    expect(emanationEffect(state)).toMatchObject({
      areaId: emanationAreaId,
      damageType: "force",
      unaffectedCreatureIds: [],
      expiresAt: { kind: "concentration", combatantId: spellCasterId },
    });
  });

  test("asks for no damage type and refuses one", () => {
    const { session, act, area } = castAct();
    const areaFill = {
      kind: "spellAreaChoice" as const,
      holeId: area.holeId,
      value: { kind: "selfEmanationArea" as const, areaId: emanationAreaId },
    };
    expect(act.initialHoles.map((hole) => hole.kind)).not.toContain(
      "damageTypeChoice",
    );
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          areaFill,
          damageTypeChoiceFill(
            {
              kind: "damageTypeChoice",
              holeId: area.holeId,
              holeInstanceKey: area.holeInstanceKey,
              label: "Spell damage type",
              sourceProcedureRef: act.subject.procedureRef,
              choices: ["force"],
            },
            "force",
          ),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "Spell damage type choice does not match this spell act.",
    });
  });

  test("refuses designated unaffected creatures: the spell has none", () => {
    const { session, act, area } = castAct();
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          {
            kind: "spellAreaChoice",
            holeId: area.holeId,
            value: {
              kind: "casterDesignatedSelfEmanationArea",
              areaId: emanationAreaId,
              unaffectedCreatureIds: [],
            },
          },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "A moving Emanation uses one self-Emanation area fill.",
    });
  });

  test.each(["movesIntoSpace", "entersArea", "endsTurnInArea"] as const)(
    "a forced save on %s deals 5d8 Force on a failure",
    (trigger) => {
      const cast = castWoodlandBeings();
      const state = trigger === "endsTurnInArea" ? endedTurn(cast) : cast;
      const { damageHole, state: after } = forcedSave({
        state,
        trigger,
        succeeded: false,
        dice: [4, 4, 4, 4, 4],
      });
      expect(damageHole).toMatchObject({
        persistentAreaSaveDamage: {
          damage: {
            damageType: "force",
            expr: expect.objectContaining({ dice: 5, dieSize: 8 }),
          },
        },
      });
      expect(targetHp(after)).toBe(TARGET_HP - 20);
    },
  );

  test("a successful save takes half", () => {
    const { state } = forcedSave({
      state: castWoodlandBeings(),
      trigger: "entersArea",
      succeeded: true,
      dice: [5, 5, 5, 5, 5],
    });
    expect(targetHp(state)).toBe(TARGET_HP - 12);
  });

  test("a creature makes the save only once per turn", () => {
    const { state } = forcedSave({
      state: castWoodlandBeings(),
      trigger: "movesIntoSpace",
      succeeded: true,
      dice: [1, 1, 1, 1, 1],
    });
    expect(
      resolveBattleSubject({
        state,
        subject: saveSubject(state, spellTargetId, "entersArea"),
        fills: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: expect.stringContaining(
        "already resolved for this target this turn",
      ),
    });
  });

  test("a trigger the caster doesn't force spends nothing: it can force a later one that turn", () => {
    // The caster Disengages and moves the Emanation into the target's space,
    // and doesn't force that save: the table runs no command for it. The
    // target then enters the Emanation the same turn, and the caster forces
    // that save, which spends the target's one save this turn.
    const cast = castWoodlandBeings();
    const disengaged = resolveBattleSubject({
      state: cast,
      subject: requireDisengageAct(cast).subject,
      fills: [],
    });
    if (disengaged.tag !== "resolved") {
      throw new Error(JSON.stringify(disengaged));
    }
    expect(emanationEffect(disengaged.state).savedThisTurn).toEqual([]);
    const { state: after } = forcedSave({
      state: disengaged.state,
      trigger: "entersArea",
      succeeded: false,
      dice: [2, 2, 2, 2, 2],
    });
    expect(targetHp(after)).toBe(TARGET_HP - 10);
    expect(
      resolveBattleSubject({
        state: after,
        subject: saveSubject(after, spellTargetId, "endsTurnInArea"),
        fills: [],
      }),
    ).toMatchObject({ tag: "invalid" });
  });

  test("the caster makes no save", () => {
    const state = castWoodlandBeings();
    expect(
      resolveBattleSubject({
        state,
        subject: saveSubject(state, spellCasterId, "entersArea"),
        fills: [],
      }),
    ).toMatchObject({ tag: "invalid" });
  });

  test("a higher slot adds 1d8 per level above 4", () => {
    const { damageHole, state } = forcedSave({
      state: castWoodlandBeings(5),
      trigger: "entersArea",
      succeeded: false,
      dice: [1, 1, 1, 1, 1, 1],
    });
    expect(damageHole).toMatchObject({
      persistentAreaSaveDamage: {
        damage: { expr: expect.objectContaining({ dice: 6, dieSize: 8 }) },
      },
    });
    expect(targetHp(state)).toBe(TARGET_HP - 6);
  });

  test("doesn't slow the creatures in it: it has no member report", () => {
    const state = castWoodlandBeings();
    expect(
      snapshotBattle(state).emanationAuras.filter(
        (aura) => aura.originId === spellCasterId,
      ),
    ).toEqual([]);
  });

  test("the save ends with the spell", () => {
    const state = castWoodlandBeings();
    expect(
      resolveBattleSubject({
        state: breakBattleConcentration(state, spellCasterId),
        subject: saveSubject(state, spellTargetId, "entersArea"),
        fills: [],
      }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
  });
});

describe("Conjure Woodland Beings lets its caster Disengage as a Bonus Action", () => {
  test("is offered on the casting turn and spends the Bonus Action to Disengage", () => {
    const state = castWoodlandBeings();
    const act = requireDisengageAct(state);
    expect(act.subject).toMatchObject({
      tag: "bonusActionStandardAction",
      action: "disengage",
      sourceEffectRef: expect.any(String),
    });
    const result = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [],
    });
    if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
    expect(result.state.currentTurnResources.disengaged).toBe(true);
    expect(canSpendBonusAction(state.currentTurnResources)).toBe(true);
    expect(canSpendBonusAction(result.state.currentTurnResources)).toBe(false);
    expect(casterDisengageActs(result.state)).toEqual([]);
  });

  test("is offered on the caster's later turns while the spell lasts", () => {
    let state = endedTurn(castWoodlandBeings());
    while (currentActorId(state) !== spellCasterId) state = endedTurn(state);
    expect(requireDisengageAct(state).subject).toMatchObject({
      action: "disengage",
    });
  });

  test("ends with the spell", () => {
    const state = castWoodlandBeings();
    const act = requireDisengageAct(state);
    const ended = breakBattleConcentration(state, spellCasterId);
    expect(casterDisengageActs(ended)).toEqual([]);
    expect(
      resolveBattleSubject({ state: ended, subject: act.subject, fills: [] }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
  });

  test("grants Disengage only, not Dash", () => {
    const state = castWoodlandBeings();
    const act = requireDisengageAct(state);
    if (act.subject.tag !== "bonusActionStandardAction") {
      throw new Error("Expected a Bonus Action standard action.");
    }
    expect(
      resolveBattleSubject({
        state,
        subject: { ...act.subject, action: "dash", speedKind: "walk" },
        fills: [],
      }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
  });
});

describe("Conjure Woodland Beings requires sight at the trigger", () => {
  test.each(["blinded", "invisible"])(
    "refuses %s without consuming the save",
    (mode) => {
      casterBlinded = mode === "blinded";
      targetInvisible = mode === "invisible";
      const state = castWoodlandBeings();
      casterBlinded = false;
      targetInvisible = false;
      const result = resolveBattleSubject({
        state,
        subject: saveSubject(state, spellTargetId, "entersArea"),
        fills: [],
      });
      expect(result.tag).toBe("invalid");
      expect(targetHp(result.state)).toBe(TARGET_HP);
      expect(emanationEffect(result.state).savedThisTurn).toEqual([]);
    },
  );
});
