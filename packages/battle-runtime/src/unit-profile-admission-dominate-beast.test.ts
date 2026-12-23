import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { optionalCombatantConditions } from "./condition-ledger.test-support.ts";
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L4-DOMINATE-BEAST dominate_beast
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-domination
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.DOMINATION
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { HEIGHTENED_METAMAGIC_EFFECT_KIND } from "./battle-reducer/metamagic.ts";
import type {
  BattleFill,
  BattleHole,
  BattleResolutionResult,
  BattleRuntimeSession,
  BattleState,
} from "./index.ts";
import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import { resourceCount } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import {
  dominateBeastUnitId,
  spellCasterId,
  spellTargetId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
  statBlockWithCreatureType,
  weaponAttackSubject,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  combatantId,
  discoverBattleActs,
  elapsedTimeTicks,
  endTurn,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

type SpellCastAct = ReturnType<typeof spellAct>;
type SavingThrowHole = Extract<
  BattleHole,
  { readonly kind: "savingThrowOutcome" }
>;

const humanoidId = combatantId("unit-profile-dominate-beast-humanoid");

function beastBattle(
  input: Partial<Parameters<typeof spellBattle>[0]> = {},
): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: [spellRecord(dominateBeastUnitId)],
    spellSlots: [{ spellLevel: 4, count: 1 }],
    attack: zeroAbilityWeaponAttack("weapon_longsword"),
    targetStatBlock: statBlockWithCreatureType("beast"),
    ...input,
  });
}

function requireResolved(result: BattleResolutionResult): BattleState {
  if (result.tag !== "resolved") {
    throw new Error(
      `Expected a resolved result: ${result.tag === "invalid" ? result.message : result.tag}`,
    );
  }
  return result.state;
}

function saveFill(hole: SavingThrowHole, succeeded: boolean) {
  return savingThrowOutcomeFill(hole, [
    { targetId: spellTargetId, succeeded, withoutRoll: true },
  ]);
}

/** Cast at the beast, which a hostile caster's allies may be fighting. */
function castAtBeast(
  session: BattleRuntimeSession,
  act: SpellCastAct,
  {
    succeeded,
    hostile = false,
    fills = [],
  }: {
    readonly succeeded: boolean;
    readonly hostile?: boolean;
    readonly fills?: readonly BattleFill[];
  },
): { readonly state: BattleState; readonly saveHole: SavingThrowHole } {
  const castFills = [
    spellTargetListFill(
      requireHole(act.initialHoles, "spellTargetList"),
      spellCasterId,
      dominateBeastUnitId,
      [spellTargetId],
      [
        {
          kind: "spellTargetIsHostileToCaster",
          casterId: spellCasterId,
          targetId: spellTargetId,
          sourceProcedureRef: act.subject.procedureRef,
          targetIsHostileToCaster: hostile,
        },
      ],
    ),
    ...fills,
  ];
  const resolve = (...more: readonly BattleFill[]) =>
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [...castFills, ...more],
    });
  const saveHole = requireResultHole(resolve(), "savingThrowOutcome");
  return {
    saveHole,
    state: requireResolved(resolve(saveFill(saveHole, succeeded))),
  };
}

function dominatedBeast(session = beastBattle()): BattleState {
  return castAtBeast(
    session,
    spellAct({ session, spellId: dominateBeastUnitId, slotLevel: 4 }),
    { succeeded: false },
  ).state;
}

/** Take both creatures' turns, back to the caster's. */
function nextCasterTurn(state: BattleState): BattleState {
  const beastTurn = requireResolved(endTurn({ state, actorId: spellCasterId }));
  return requireResolved(endTurn({ state: beastTurn, actorId: spellTargetId }));
}

/** The caster's Longsword hits the beast for this much. */
function strikeBeast(state: BattleState, damage: number) {
  const subject = weaponAttackSubject(
    battleRuntimeSessionForTest({ ...beastBattle(), state }),
    "Longsword",
  );
  const resolve = (...fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state, subject, fills });
  const targetFill = attackTargetFill(
    requireResultHole(resolve(), "targetChoice"),
    spellCasterId,
    spellTargetId,
  );
  const rollFill = attackRollFill(
    requireResultHole(resolve(targetFill), "attackRoll"),
    { total: 18, naturalD20: 12 },
  );
  const damageFill = damageRollFillWithGroups(
    requireResultHole(resolve(targetFill, rollFill), "rolledDice"),
    [[damage]],
  );
  return (...fills: readonly BattleFill[]) =>
    resolve(targetFill, rollFill, damageFill, ...fills);
}

function isCharmed(state: BattleState): boolean {
  return (
    optionalCombatantConditions(state.combatants.get(spellTargetId))
      ?.charmed === true
  );
}

describe("Dominate Beast", () => {
  test("the admitted domination effect identifies the controller's Reaction cost", () => {
    const state = dominatedBeast();
    expect(state.combatants.get(spellTargetId)?.activeEffects).toContainEqual(
      expect.objectContaining({
        kind: "condition",
        sourceCombatantId: spellCasterId,
        end: expect.objectContaining({
          kind: "damageSave",
          commandReactionCost: "controllerReaction",
        }),
      }),
    );
  });

  test("offers one Beast whatever the slot, with Advantage on the save while it is being fought", () => {
    const session = beastBattle({
      spellSlots: [
        { spellLevel: 4, count: 1 },
        { spellLevel: 7, count: 1 },
      ],
      statBlockTargets: [
        {
          combatantId: humanoidId,
          statBlock: statBlockWithCreatureType("humanoid"),
          initiative: 8,
        },
      ],
    });
    for (const slotLevel of [4, 7]) {
      expect(
        requireHole(
          spellAct({ session, spellId: dominateBeastUnitId, slotLevel })
            .initialHoles,
          "spellTargetList",
        ),
      ).toMatchObject({
        choices: [spellTargetId],
        minTargets: 1,
        maxTargets: 1,
      });
    }

    const act = spellAct({
      session,
      spellId: dominateBeastUnitId,
      slotLevel: 4,
    });
    expect(
      castAtBeast(session, act, { succeeded: true, hostile: true }).saveHole,
    ).toMatchObject({
      ability: "wis",
      targetRollModes: [{ targetId: spellTargetId, rollMode: "advantage" }],
    });
    expect(
      castAtBeast(session, act, { succeeded: true }).saveHole.targetRollModes,
    ).toEqual([]);
  });

  test.each([
    { slotLevel: 4, minutes: 1 },
    { slotLevel: 5, minutes: 10 },
    { slotLevel: 6, minutes: 60 },
    { slotLevel: 7, minutes: 480 },
    { slotLevel: 9, minutes: 480 },
  ] as const)(
    "a level $slotLevel slot charms the beast for up to $minutes minutes of Concentration",
    ({ slotLevel, minutes }) => {
      const session = beastBattle({
        spellSlots: [{ spellLevel: slotLevel, count: 1 }],
      });
      const act = spellAct({
        session,
        spellId: dominateBeastUnitId,
        slotLevel,
      });
      const { state } = castAtBeast(session, act, { succeeded: false });

      expect(isCharmed(state)).toBe(true);
      expect(requireCombatant(state, spellTargetId).activeEffects).toEqual([
        expect.objectContaining({
          kind: "condition",
          sourceProcedureRef: act.subject.procedureRef,
          sourceCombatantId: spellCasterId,
          conditions: ["charmed"],
          end: {
            kind: "damageSave",
            commandReactionCost: "controllerReaction",
            save: { ability: "wis", dc: { kind: "caster_spell_save_dc" } },
            heightenedSpellTargetDisadvantage: null,
          },
          expiresAt: {
            kind: "concentration",
            combatantId: spellCasterId,
            durationTicks: elapsedTimeTicks(minutes * 10),
          },
        }),
      ]);
      expect(requireCombatant(state, spellCasterId).concentration).toEqual(
        expect.objectContaining({
          sourceProcedureRef: act.subject.procedureRef,
        }),
      );
    },
  );

  test("a successful save leaves the beast free and the caster not concentrating", () => {
    const session = beastBattle();
    const { state } = castAtBeast(
      session,
      spellAct({ session, spellId: dominateBeastUnitId, slotLevel: 4 }),
      { succeeded: true },
    );

    expect(requireCombatant(state, spellTargetId).activeEffects).toEqual([]);
    expect(requireCombatant(state, spellCasterId).concentration).toBeNull();
  });

  test("the beast saves again each time it takes damage, not at the end of its turn", () => {
    const afterItsTurn = nextCasterTurn(dominatedBeast());
    expect(isCharmed(afterItsTurn)).toBe(true);

    const firstStrike = strikeBeast(afterItsTurn, 1);
    const firstSave = requireResultHole(firstStrike(), "savingThrowOutcome");
    expect(firstSave).toMatchObject({
      ability: "wis",
      saveGatedConditionRepeatSave: { targetId: spellTargetId },
      targetRollModes: [],
    });
    const stillDominated = requireResolved(
      firstStrike(saveFill(firstSave, false)),
    );
    expect(isCharmed(stillDominated)).toBe(true);
    expect(
      requireCombatant(stillDominated, spellCasterId).concentration,
    ).not.toBeNull();

    const secondStrike = strikeBeast(nextCasterTurn(stillDominated), 1);
    const freed = requireResolved(
      secondStrike(
        saveFill(requireResultHole(secondStrike(), "savingThrowOutcome"), true),
      ),
    );
    expect(requireCombatant(freed, spellTargetId).activeEffects).toEqual([]);
    expect(isCharmed(freed)).toBe(false);
    expect(requireCombatant(freed, spellCasterId).concentration).toBeNull();
  });

  test("Heightened Spell gives the beast Disadvantage on the saves damage brings too", () => {
    const session = beastBattle({
      casterClassLevels: [{ className: "sorcerer", level: 7 }],
      casterResources: [
        {
          unit: unitLibrary.requireUnit("sorcerer_font_of_magic"),
          pointsRemaining: resourceCount(4),
        },
      ],
      casterMetamagic: {
        sorceryPointResourceUnitId: parseSharedUnitId("sorcerer_font_of_magic"),
        spellUseLimit: "one_per_spell_unless_option_allows_stacking",
        knownOptions: [
          {
            effectKind: HEIGHTENED_METAMAGIC_EFFECT_KIND,
            stackingMode: "one_per_spell",
            sorceryPointCost: resourceCount(2),
          },
        ],
      },
    });
    const act = discoverBattleActs(session).find(
      (candidate): candidate is SpellCastAct =>
        candidate.subject.tag === "actionSpell" &&
        battleActSpellPresentation(candidate)?.invocation.spellId ===
          dominateBeastUnitId &&
        candidate.subject.metamagic?.some(
          ({ effectKind }) => effectKind === HEIGHTENED_METAMAGIC_EFFECT_KIND,
        ) === true,
    );
    if (act === undefined) {
      throw new Error("Expected a Heightened Dominate Beast act.");
    }
    const heightenedHole = requireHole(act.initialHoles, "targetChoice");
    const { state, saveHole } = castAtBeast(session, act, {
      succeeded: false,
      fills: [
        {
          kind: "targetChoice",
          holeId: heightenedHole.holeId,
          value: spellTargetId,
          spatialFacts: [],
        },
      ],
    });
    const disadvantage = [
      { targetId: spellTargetId, rollMode: "disadvantage" },
    ];

    expect(saveHole.targetRollModes).toEqual(disadvantage);
    expect(
      requireResultHole(
        strikeBeast(nextCasterTurn(state), 1)(),
        "savingThrowOutcome",
      ).targetRollModes,
    ).toEqual(disadvantage);
  });
});
