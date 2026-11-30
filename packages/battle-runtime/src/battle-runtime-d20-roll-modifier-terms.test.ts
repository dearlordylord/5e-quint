// KERNEL-COVERAGE: parity-witness BATTLE.D20_TEST.ROLL_MODIFIER_TERMS
// The roll modifier effects on a creature reach its attack rolls, saving
// throws and ability checks as terms on the hole the table fills. RAW:
// .references/srd-5.2.1/spells.md, "Bless" ("the target adds 1d4 to the
// attack roll or save"), "Bane" ("must subtract 1d4 from the attack roll or
// save"), "Guidance" ("adds 1d4 to any ability check using the chosen
// skill") and "Pass without Trace" ("a +10 bonus to Dexterity (Stealth)
// checks").
import { describe, expect, test } from "vitest";

import {
  assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest,
  attackInitialTargetHole,
  battleProcedureExecutionRefForTest,
  battleResolutionHolesForTest,
  battleStateWithAllocatedEffectOccurrencesForTest,
  elapsedTimeTicks,
  fighterAttackSubject,
  fighterId,
  fighterVsGoblinBattle,
  goblinId,
  hidePrerequisites,
  requireCharacterSpellProcedureRefForTest,
  resolveBattleSubject,
  targetFill,
  type BattleState,
  type BattleSubject,
} from "./battle-runtime.test-support.ts";
import type { BattleActiveEffectOccurrenceTemplate } from "./effect-execution-ref.ts";
import type { BattleD20RollModifierTerm } from "./battle-state-execution.ts";
import type { CombatantId } from "./identity.ts";
import {
  d20RollModifierTermFixedNumber,
  d20RollModifierTerms,
} from "./battle-reducer/d20-roll-modifier-terms.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  baneUnitId,
  blessUnitId,
  rayOfFrostUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  spellTargetFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { spellSlotInvocationRef } from "./unit-profile-admission.test-support.ts";

type RollModifierFixture = Pick<
  Extract<
    BattleActiveEffectOccurrenceTemplate,
    { readonly kind: "d20RollModifier" }
  >,
  "on" | "delta" | "skillFilter"
>;

const bless: RollModifierFixture = {
  on: ["attack_roll", "saving_throw"],
  delta: { dice: 1, dieSize: 4, sign: "+" },
  skillFilter: { kind: "none" },
};
const bane: RollModifierFixture = {
  on: ["attack_roll", "saving_throw"],
  delta: { dice: 1, dieSize: 4, sign: "-" },
  skillFilter: { kind: "none" },
};
const stealthGuidance: RollModifierFixture = {
  on: ["ability_check"],
  delta: { dice: 1, dieSize: 4, sign: "+" },
  skillFilter: { kind: "fixed", skill: "stealth" },
};
const perceptionGuidance: RollModifierFixture = {
  on: ["ability_check"],
  delta: { dice: 1, dieSize: 4, sign: "+" },
  skillFilter: { kind: "fixed", skill: "perception" },
};
const passWithoutTrace: RollModifierFixture = {
  on: ["ability_check"],
  delta: { dice: 10, dieSize: 1, sign: "+" },
  skillFilter: { kind: "fixed", skill: "stealth" },
};

function sourceRef(name: string) {
  return battleProcedureExecutionRefForTest(`${name}-roll-modifier-fixture`);
}

function withRollModifiers(
  state: BattleState,
  ownerId: CombatantId,
  sourceCombatantId: CombatantId,
  effects: readonly (readonly [string, RollModifierFixture])[],
): BattleState {
  return battleStateWithAllocatedEffectOccurrencesForTest({
    state,
    occurrences: effects.map(([name, effect]) => ({
      kind: "activeEffect" as const,
      ownerId,
      effect: {
        kind: "d20RollModifier" as const,
        sourceProcedureRef: sourceRef(name),
        sourceCombatantId,
        ...effect,
        expiresAt: {
          kind: "duration" as const,
          durationTicks: elapsedTimeTicks(600),
        },
      },
    })),
  }).state;
}

function term(
  name: string,
  effect: RollModifierFixture,
  sourceCombatantId: CombatantId = goblinId,
): BattleD20RollModifierTerm {
  return {
    sourceCombatantId,
    sourceProcedureRef: sourceRef(name),
    delta: effect.delta,
  };
}

function fighterWithEveryModifier(): BattleState {
  return withRollModifiers(
    fighterVsGoblinBattle({
      hidePrerequisites: hidePrerequisites([
        [fighterId, { kind: "heavilyObscuredOutOfEnemyLineOfSight" }],
      ]),
    }),
    fighterId,
    goblinId,
    [
      ["bless", bless],
      ["stealth-guidance", stealthGuidance],
      ["perception-guidance", perceptionGuidance],
      ["pass-without-trace", passWithoutTrace],
    ],
  );
}

const hide = {
  tag: "action",
  actorId: fighterId,
  action: "hide",
} satisfies BattleSubject;

describe("D20 Test roll modifier terms", () => {
  test("each roll gets only the effects that name it, and a skill filter narrows checks", () => {
    const fighter = requireCombatant(fighterWithEveryModifier(), fighterId);

    expect(d20RollModifierTerms(fighter, { kind: "attack_roll" })).toEqual([
      term("bless", bless),
    ]);
    expect(d20RollModifierTerms(fighter, { kind: "saving_throw" })).toEqual([
      term("bless", bless),
    ]);
    expect(
      d20RollModifierTerms(fighter, {
        kind: "ability_check",
        skill: "stealth",
      }),
    ).toEqual([
      term("stealth-guidance", stealthGuidance),
      term("pass-without-trace", passWithoutTrace),
    ]);
    expect(d20RollModifierTerms(fighter, { kind: "ability_check" })).toEqual(
      [],
    );
  });

  test("a flat or one-sided term has a fixed number and a die roll has none", () => {
    expect(
      d20RollModifierTermFixedNumber(
        term("pass-without-trace", passWithoutTrace),
      ),
    ).toBe(10);
    expect(
      d20RollModifierTermFixedNumber({
        ...term("enthrall", passWithoutTrace),
        delta: { kind: "fixedNumber", amount: 10, sign: "-" },
      }),
    ).toBe(-10);
    expect(
      d20RollModifierTermFixedNumber(term("bless", bless)),
    ).toBeUndefined();
  });

  test("a weapon attack roll hole carries Bless and Bane", () => {
    const state = withRollModifiers(
      fighterWithEveryModifier(),
      fighterId,
      goblinId,
      [["bane", bane]],
    );
    const subject = fighterAttackSubject(state, "Longsword");
    const targetHole = attackInitialTargetHole(state, subject);
    if (targetHole.kind !== "targetChoice") {
      throw new Error("Expected the attack to ask for a target.");
    }
    const awaitingRoll = resolveBattleSubject({
      state,
      subject,
      fills: [targetFill(targetHole, goblinId)],
    });
    const rollHole = requireResultHole(awaitingRoll, "attackRoll");

    expect(rollHole.d20RollModifiers).toEqual([
      term("bless", bless),
      term("bane", bane),
    ]);
  });

  test("a spell attack roll hole carries the caster's Bless, and the frontier codec keeps it", () => {
    const base = spellBattle({
      preparedSpells: [spellRecord(blessUnitId)],
      cantrips: [spellRecord(rayOfFrostUnitId)],
    });
    const blessRef = requireCharacterSpellProcedureRefForTest(
      base,
      spellCasterId,
      spellSlotInvocationRef(blessUnitId, 1, "rollModifier"),
    );
    const session = battleRuntimeSessionForTest({
      ...base,
      state: battleStateWithAllocatedEffectOccurrencesForTest({
        state: base.state,
        occurrences: [
          {
            kind: "activeEffect",
            ownerId: spellCasterId,
            effect: {
              kind: "d20RollModifier",
              sourceProcedureRef: blessRef,
              sourceCombatantId: spellCasterId,
              ...bless,
              expiresAt: {
                kind: "duration",
                durationTicks: elapsedTimeTicks(600),
              },
            },
          },
        ],
      }).state,
    });
    const act = spellAct({ session, spellId: rayOfFrostUnitId });
    const targetFillValue = spellTargetFill(
      requireResultHole(
        resolveBattleSubject({
          state: session.state,
          subject: act.subject,
          fills: [],
        }),
        "targetChoice",
      ),
      rayOfFrostUnitId,
      spellCasterId,
      spellTargetId,
    );
    const awaitingRoll = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [targetFillValue],
    });

    expect(
      requireResultHole(awaitingRoll, "attackRoll").d20RollModifiers,
    ).toEqual([
      {
        sourceCombatantId: spellCasterId,
        sourceProcedureRef: blessRef,
        delta: bless.delta,
      },
    ]);
    if (awaitingRoll.tag !== "needsHoles") {
      throw new Error("Expected Ray of Frost to await its attack roll.");
    }
    assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest({
      snapshot: awaitingRoll.snapshot,
      subject: act.subject,
      holes: battleResolutionHolesForTest(awaitingRoll),
    });
  });

  test("an attack roll with no roll modifier effect has no terms", () => {
    const state = fighterVsGoblinBattle();
    const subject = fighterAttackSubject(state, "Longsword");
    const targetHole = attackInitialTargetHole(state, subject);
    if (targetHole.kind !== "targetChoice") {
      throw new Error("Expected the attack to ask for a target.");
    }
    const rollHole = requireResultHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [targetFill(targetHole, goblinId)],
      }),
      "attackRoll",
    );

    expect(rollHole).not.toHaveProperty("d20RollModifiers");
  });

  test("a Stealth check hole carries Guidance's die and Pass without Trace's bonus", () => {
    const hideHole = requireResultHole(
      resolveBattleSubject({
        state: fighterWithEveryModifier(),
        subject: hide,
        fills: [],
      }),
      "abilityCheck",
    );

    expect(hideHole.d20RollModifiers).toEqual([
      term("stealth-guidance", stealthGuidance),
      term("pass-without-trace", passWithoutTrace),
    ]);
  });

  test("a saving throw hole lists Bless's die as a target bonus", () => {
    const base = spellBattle({ preparedSpells: [spellRecord(baneUnitId)] });
    const session = battleRuntimeSessionForTest({
      ...base,
      state: withRollModifiers(base.state, spellTargetId, spellCasterId, [
        ["bless", bless],
      ]),
    });
    const act = spellAct({ session, spellId: baneUnitId });
    const saveHole = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          spellTargetListFill(
            requireHole(act.initialHoles, "spellTargetList"),
            spellCasterId,
            baneUnitId,
            [spellTargetId],
          ),
        ],
      }),
      "savingThrowOutcome",
    );

    expect(saveHole.targetBonuses).toEqual([
      {
        kind: "rollModifier",
        targetId: spellTargetId,
        ...term("bless", bless, spellCasterId),
      },
    ]);
  });
});
