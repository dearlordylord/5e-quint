// KERNEL-COVERAGE: parity-witness BATTLE.D20_TEST.ROLL_MODIFIER_TERMS
// The roll modifier effects on a creature reach its attack rolls, saving
// throws and ability checks as terms on the hole the table fills. RAW:
// .references/srd-5.2.1/spells.md, "Bless" ("the target adds 1d4 to the
// attack roll or save"), "Bane" ("must subtract 1d4 from the attack roll or
// save"), "Guidance" ("adds 1d4 to any ability check using the chosen
// skill") and "Pass without Trace" ("a +10 bonus to Dexterity (Stealth)
// checks").
import { HEROIC_INSPIRATION_AVAILABLE } from "@dnd/shared/game-facts";
import { d20Roll, DieRollResult } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import {
  assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest,
  attackInitialTargetHole,
  attackRollFill,
  battleId,
  battleProcedureExecutionRefForTest,
  battleResolutionHolesForTest,
  battleStateWithAllocatedEffectOccurrencesForTest,
  characterSeed,
  combatantId,
  damageRollFill,
  deathSavingThrowFill,
  elapsedTimeTicks,
  endTurn,
  fighterAttackSubject,
  fighterId,
  fighterVsGoblinBattle,
  findAct,
  findHole,
  goblinId,
  grappleOutcomeFill,
  hidePrerequisites,
  requireCharacterSpellProcedureRefForTest,
  requireResolved,
  resolveBattleSubject,
  startBattleRight,
  startBattleSessionRight,
  withBardicInspirationDie,
  targetFill,
  type BattleState,
  type BattleSubject,
} from "./battle-runtime.test-support.ts";
import type { BattleActiveEffectOccurrenceTemplate } from "./effect-execution-ref.ts";
import {
  BARDIC_INSPIRATION_DIE_EFFECT_KIND,
  HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
  type BattleD20RollModifierDiceRoll,
  type BattleD20RollModifierEffectTerm,
  type BattleD20RollModifierTerm,
  type BattleFill,
} from "./battle-state-execution.ts";
import type { CombatantId } from "./identity.ts";
import type { BattleExhaustionConditionLevel } from "./battle-reducer/exhaustion.ts";
import {
  d20RollModifierTermFixedNumber,
  d20RollModifierTerms,
  d20RollModifierTermsTotal,
} from "./battle-reducer/d20-roll-modifier-terms.ts";
import { passivePerceptionModifierDelta } from "./battle-reducer/hole-helpers.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  spellAdmissionIdentity,
  SpellCombiningKeySchema,
} from "./procedure-execution/spell-combining-key.ts";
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
  "spellCombiningKey" | "on" | "delta" | "skillFilter"
>;

const bless: RollModifierFixture = {
  spellCombiningKey: SpellCombiningKeySchema.make("bless"),
  on: ["attack_roll", "saving_throw"],
  delta: { dice: 1, dieSize: 4, sign: "+" },
  skillFilter: { kind: "none" },
};
const bane: RollModifierFixture = {
  spellCombiningKey: SpellCombiningKeySchema.make("bane"),
  on: ["attack_roll", "saving_throw"],
  delta: { dice: 1, dieSize: 4, sign: "-" },
  skillFilter: { kind: "none" },
};
const stealthGuidance: RollModifierFixture = {
  spellCombiningKey: SpellCombiningKeySchema.make("guidance"),
  on: ["ability_check"],
  delta: { dice: 1, dieSize: 4, sign: "+" },
  skillFilter: { kind: "fixed", skill: "stealth" },
};
const perceptionGuidance: RollModifierFixture = {
  spellCombiningKey: SpellCombiningKeySchema.make("guidance"),
  on: ["ability_check"],
  delta: { dice: 1, dieSize: 4, sign: "+" },
  skillFilter: { kind: "fixed", skill: "perception" },
};
const perceptionEnthrall: RollModifierFixture = {
  spellCombiningKey: SpellCombiningKeySchema.make("enthrall"),
  on: ["ability_check"],
  delta: { kind: "fixedNumber", amount: 10, sign: "-" },
  skillFilter: { kind: "fixed", skill: "perception" },
};
const passWithoutTrace: RollModifierFixture = {
  spellCombiningKey: SpellCombiningKeySchema.make("pass-without-trace"),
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
): BattleD20RollModifierEffectTerm {
  return {
    source: "rollModifierEffect",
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
      ["enthrall", perceptionEnthrall],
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
        source: "rollModifierEffect",
        sourceCombatantId: spellCasterId,
        sourceProcedureRef: blessRef,
        delta: bless.delta,
      },
    ]);
    if (awaitingRoll.tag !== "needsHoles") {
      throw new Error("Expected Ray of Frost to await its attack roll.");
    }
    const holes = battleResolutionHolesForTest(awaitingRoll);
    assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest({
      snapshot: awaitingRoll.snapshot,
      subject: act.subject,
      holes,
    });
    // The target doesn't own the caster's Bless procedure.
    const misattributed = holes.map((hole) =>
      hole.kind === "attackRoll" && hole.d20RollModifiers !== undefined
        ? {
            ...hole,
            d20RollModifiers: [
              {
                source: "rollModifierEffect",
                sourceCombatantId: spellTargetId,
                sourceProcedureRef: blessRef,
                delta: bless.delta,
              },
            ] as const,
          }
        : hole,
    );
    expect(() =>
      assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest({
        snapshot: awaitingRoll.snapshot,
        subject: act.subject,
        holes: misattributed,
      }),
    ).toThrow("must be bound to the checkpoint");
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

  test("an escape check carries Guidance only for the escape's skill", () => {
    const rogueId = combatantId("roll-modifier-rogue");
    const session = startBattleSessionRight({
      battleId: battleId("d20-roll-modifier-escape"),
      combatants: [
        characterSeed({ initiative: 20 }),
        characterSeed({
          combatantId: rogueId,
          displayName: "Rogue",
          initiative: 5,
          attack: null,
        }),
      ],
    });
    const grapple: BattleSubject = {
      tag: "action",
      actorId: fighterId,
      action: "grapple",
    };
    const target = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: grapple,
        fills: [],
      }),
      "targetChoice",
    );
    const targetFillValue = targetFill(target, rogueId);
    const outcome = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: grapple,
        fills: [targetFillValue],
      }),
      "grappleOutcome",
    );
    const grappled = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: grapple,
        fills: [targetFillValue, grappleOutcomeFill(outcome, false)],
      }),
    ).state;
    const rogueTurn = withRollModifiers(
      requireResolved(endTurn({ state: grappled, actorId: fighterId })).state,
      rogueId,
      rogueId,
      [
        [
          "athletics-guidance",
          {
            ...stealthGuidance,
            skillFilter: { kind: "fixed", skill: "athletics" },
          },
        ],
      ],
    );
    const escapeHole = (skill: "athletics" | "acrobatics") => {
      const hole = findHole(
        findAct(rogueTurn, {
          tag: "action",
          actorId: rogueId,
          action: "escapeGrapple",
          skill,
        }).initialHoles,
        "grappleOutcome",
      );
      if (hole.mode !== "escapeCheck") {
        throw new Error("Expected an escape check.");
      }
      return hole;
    };

    expect(escapeHole("athletics").d20RollModifiers).toEqual([
      term("athletics-guidance", stealthGuidance, rogueId),
    ]);
    expect(escapeHole("acrobatics")).not.toHaveProperty("d20RollModifiers");
  });

  test("a Concentration save lists Bless's die as a target bonus", () => {
    const base = withRollModifiers(
      fighterVsGoblinBattle(),
      goblinId,
      goblinId,
      [["bless", bless]],
    );
    const goblin = requireCombatant(base, goblinId);
    const state: BattleState = {
      ...base,
      combatants: new Map(base.combatants).set(goblinId, {
        ...goblin,
        concentration: {
          sourceProcedureRef: sourceRef("goblin-concentration"),
          effectKind: "spellEffect",
        },
      }),
    };
    const subject = fighterAttackSubject(state, "Longsword");
    const targetHole = attackInitialTargetHole(state, subject);
    if (targetHole.kind !== "targetChoice") {
      throw new Error("Expected the attack to ask for a target.");
    }
    const target = targetFill(targetHole, goblinId);
    const hit = attackRollFill(
      requireResultHole(
        resolveBattleSubject({ state, subject, fills: [target] }),
        "attackRoll",
      ),
      { total: 20, naturalD20: 10 },
    );
    const damage = damageRollFill(
      requireResultHole(
        resolveBattleSubject({ state, subject, fills: [target, hit] }),
        "rolledDice",
      ),
      1,
    );
    const save = requireResultHole(
      resolveBattleSubject({ state, subject, fills: [target, hit, damage] }),
      "concentrationSavingThrow",
    );

    expect(save.targetBonuses).toEqual([
      { kind: "rollModifier", targetId: goblinId, ...term("bless", bless) },
    ]);
  });
});

// RAW: .references/srd-5.2.1/spells.md, "Combining Spell Effects": "the
// effects of the same spell cast multiple times don't combine. Instead, the
// most potent effect ... applies while their durations overlap. The most
// recent effect applies if the castings are equally potent".
describe("Combining Spell Effects", () => {
  const strongerBless: RollModifierFixture = {
    ...bless,
    delta: { dice: 2, dieSize: 4, sign: "+" },
  };

  function fighterWith(
    effects: readonly (readonly [string, RollModifierFixture, CombatantId])[],
  ): BattleState {
    return effects.reduce(
      (state, [name, effect, sourceCombatantId]) =>
        withRollModifiers(state, fighterId, sourceCombatantId, [
          [name, effect],
        ]),
      fighterVsGoblinBattle(),
    );
  }

  test("two casters' Bless give one term, the most recent, while Bane still applies", () => {
    const fighter = requireCombatant(
      fighterWith([
        ["goblin-bless", bless, goblinId],
        ["bane", bane, goblinId],
        ["fighter-bless", bless, fighterId],
      ]),
      fighterId,
    );

    for (const kind of ["attack_roll", "saving_throw"] as const) {
      expect(d20RollModifierTerms(fighter, { kind })).toEqual([
        term("bane", bane),
        term("fighter-bless", bless, fighterId),
      ]);
    }
  });

  test("once the more recent Bless ends, the other casting applies", () => {
    const fighter = requireCombatant(
      fighterWith([
        ["goblin-bless", bless, goblinId],
        ["fighter-bless", bless, fighterId],
      ]),
      fighterId,
    );
    const laterBlessRef = sourceRef("fighter-bless");
    const afterItEnds = {
      ...fighter,
      activeEffects: fighter.activeEffects.filter(
        (effect) =>
          effect.kind !== "d20RollModifier" ||
          effect.sourceProcedureRef !== laterBlessRef,
      ),
    };

    expect(d20RollModifierTerms(afterItEnds, { kind: "attack_roll" })).toEqual([
      term("goblin-bless", bless),
    ]);
  });

  test("the most potent casting applies whichever began first", () => {
    for (const [first, second] of [
      [
        ["stronger-bless", strongerBless, goblinId],
        ["bless", bless, fighterId],
      ],
      [
        ["bless", bless, fighterId],
        ["stronger-bless", strongerBless, goblinId],
      ],
    ] as const) {
      const fighter = requireCombatant(fighterWith([first, second]), fighterId);

      expect(d20RollModifierTerms(fighter, { kind: "attack_roll" })).toEqual([
        term("stronger-bless", strongerBless),
      ]);
    }
  });

  // ASSUMPTIONS A79: castings combine before any roll is matched.
  test("the more recent Guidance applies, even to checks only the earlier one reaches", () => {
    function guidedFighter(
      effects: readonly (readonly [string, RollModifierFixture])[],
    ) {
      return requireCombatant(
        withRollModifiers(
          fighterVsGoblinBattle(),
          fighterId,
          goblinId,
          effects,
        ),
        fighterId,
      );
    }
    const stealthCheck = { kind: "ability_check", skill: "stealth" } as const;
    const perceptionCheck = {
      kind: "ability_check",
      skill: "perception",
    } as const;
    const perceptionLast = guidedFighter([
      ["stealth-guidance", stealthGuidance],
      ["perception-guidance", perceptionGuidance],
    ]);
    const stealthLast = guidedFighter([
      ["perception-guidance", perceptionGuidance],
      ["stealth-guidance", stealthGuidance],
    ]);

    expect(d20RollModifierTerms(perceptionLast, stealthCheck)).toEqual([]);
    expect(d20RollModifierTerms(perceptionLast, perceptionCheck)).toEqual([
      term("perception-guidance", perceptionGuidance),
    ]);
    expect(d20RollModifierTerms(stealthLast, stealthCheck)).toEqual([
      term("stealth-guidance", stealthGuidance),
    ]);
    expect(d20RollModifierTerms(stealthLast, perceptionCheck)).toEqual([]);
  });

  // ASSUMPTIONS A79: castings combine before any roll is matched.
  describe("castings for different skills", () => {
    const stealthCheck = { kind: "ability_check", skill: "stealth" } as const;
    const perceptionCheck = {
      kind: "ability_check",
      skill: "perception",
    } as const;
    const strongerStealthGuidance: RollModifierFixture = {
      ...stealthGuidance,
      delta: { dice: 2, dieSize: 4, sign: "+" },
    };

    test("a more potent earlier casting stops a later, weaker one for another skill", () => {
      const fighter = requireCombatant(
        withRollModifiers(fighterVsGoblinBattle(), fighterId, goblinId, [
          ["stronger-stealth-guidance", strongerStealthGuidance],
          ["perception-guidance", perceptionGuidance],
        ]),
        fighterId,
      );

      expect(d20RollModifierTerms(fighter, stealthCheck)).toEqual([
        term("stronger-stealth-guidance", strongerStealthGuidance),
      ]);
      expect(d20RollModifierTerms(fighter, perceptionCheck)).toEqual([]);
    });

    test("once the later casting ends, the earlier one applies to its skill again", () => {
      const fighter = requireCombatant(
        withRollModifiers(fighterVsGoblinBattle(), fighterId, goblinId, [
          ["stealth-guidance", stealthGuidance],
          ["perception-guidance", perceptionGuidance],
        ]),
        fighterId,
      );
      const laterRef = sourceRef("perception-guidance");
      const afterItEnds = {
        ...fighter,
        activeEffects: fighter.activeEffects.filter(
          (effect) =>
            effect.kind !== "d20RollModifier" ||
            effect.sourceProcedureRef !== laterRef,
        ),
      };

      expect(d20RollModifierTerms(fighter, stealthCheck)).toEqual([]);
      expect(d20RollModifierTerms(afterItEnds, stealthCheck)).toEqual([
        term("stealth-guidance", stealthGuidance),
      ]);
    });

    test("a Stealth check hole drops a Guidance a later Perception Guidance stops", () => {
      const hideHole = requireResultHole(
        resolveBattleSubject({
          state: withRollModifiers(
            fighterVsGoblinBattle({
              hidePrerequisites: hidePrerequisites([
                [fighterId, { kind: "heavilyObscuredOutOfEnemyLineOfSight" }],
              ]),
            }),
            fighterId,
            goblinId,
            [
              ["stealth-guidance", stealthGuidance],
              ["pass-without-trace", passWithoutTrace],
              ["perception-guidance", perceptionGuidance],
            ],
          ),
          subject: hide,
          fills: [],
        }),
        "abilityCheck",
      );

      expect(hideHole.d20RollModifiers).toEqual([
        term("pass-without-trace", passWithoutTrace),
      ]);
    });

    // A synthetic spell that gives a flat bonus to a chosen skill, since
    // Passive Perception counts only fixed numbers.
    test("Passive Perception drops a flat bonus a later casting for another skill stops", () => {
      const perceptionFocus: RollModifierFixture = {
        spellCombiningKey: SpellCombiningKeySchema.make("synthetic-focus"),
        on: ["ability_check"],
        delta: { kind: "fixedNumber", amount: 5, sign: "+" },
        skillFilter: { kind: "fixed", skill: "perception" },
      };
      const stealthFocus: RollModifierFixture = {
        ...perceptionFocus,
        skillFilter: { kind: "fixed", skill: "stealth" },
      };
      function passivePerceptionDelta(
        effects: readonly (readonly [string, RollModifierFixture])[],
      ): number {
        return passivePerceptionModifierDelta(
          withRollModifiers(
            fighterVsGoblinBattle(),
            fighterId,
            goblinId,
            effects,
          ),
          fighterId,
        );
      }

      expect(
        passivePerceptionDelta([["perception-focus", perceptionFocus]]),
      ).toBe(5);
      expect(
        passivePerceptionDelta([
          ["perception-focus", perceptionFocus],
          ["stealth-focus", stealthFocus],
        ]),
      ).toBe(0);
    });
  });

  test("casting Bless on a creature another caster blessed leaves it one Bless term", () => {
    const base = spellBattle({ preparedSpells: [spellRecord(blessUnitId)] });
    const session = battleRuntimeSessionForTest({
      ...base,
      state: withRollModifiers(base.state, spellTargetId, spellTargetId, [
        [
          "other-caster-bless",
          {
            ...bless,
            spellCombiningKey: spellAdmissionIdentity(spellRecord(blessUnitId))
              .spellCombiningKey,
          },
        ],
      ]),
    });
    const act = spellAct({ session, spellId: blessUnitId });
    const resolved = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          spellTargetListFill(
            requireHole(act.initialHoles, "spellTargetList"),
            spellCasterId,
            blessUnitId,
            [spellTargetId],
          ),
        ],
      }),
    );
    const target = requireCombatant(resolved.state, spellTargetId);

    expect(
      target.activeEffects.filter(
        (effect) => effect.kind === "d20RollModifier",
      ),
    ).toHaveLength(2);
    expect(d20RollModifierTerms(target, { kind: "attack_roll" })).toEqual([
      {
        source: "rollModifierEffect",
        sourceCombatantId: spellCasterId,
        sourceProcedureRef: act.subject.procedureRef,
        delta: bless.delta,
      },
    ]);
  });
});

const dyingFighterId = combatantId("dying-fighter");

function dyingFighterBattle(
  effects: readonly (readonly [string, RollModifierFixture])[],
  options: {
    readonly heroicInspiration?: boolean;
    readonly exhaustionLevel?: BattleExhaustionConditionLevel;
  } = {},
): BattleState {
  const dyingFighter = characterSeed({
    combatantId: dyingFighterId,
    displayName: "Dying Fighter",
    initiative: 10,
    currentHp: 0,
    attack: null,
    ...(options.heroicInspiration === true
      ? { heroicInspiration: HEROIC_INSPIRATION_AVAILABLE }
      : {}),
  });
  return withRollModifiers(
    startBattleRight({
      battleId: battleId("battle-death-save-roll-modifier-terms"),
      combatants: [
        characterSeed({ initiative: 20 }),
        options.exhaustionLevel === undefined
          ? dyingFighter
          : {
              ...dyingFighter,
              creatureInit: {
                ...dyingFighter.creatureInit,
                exhaustionLevel: options.exhaustionLevel,
              },
            },
      ],
    }),
    dyingFighterId,
    fighterId,
    effects,
  );
}

const endFighterTurn = {
  tag: "runtimeCommand",
  actorId: fighterId,
  command: "endTurn",
} satisfies BattleSubject;

function dice(
  name: string,
  ...faces: readonly [number, ...number[]]
): BattleD20RollModifierDiceRoll {
  const [first, ...rest] = faces;
  return {
    sourceCombatantId: fighterId,
    sourceProcedureRef: sourceRef(name),
    results: [DieRollResult(first), ...rest.map(DieRollResult)],
  };
}

function deathSaveWithDice(
  state: BattleState,
  roll: number,
  d20RollModifierDice?: readonly [
    BattleD20RollModifierDiceRoll,
    ...BattleD20RollModifierDiceRoll[],
  ],
) {
  const hole = requireResultHole(
    endTurn({ state, actorId: fighterId }),
    "deathSavingThrow",
  );
  const fill: BattleFill = {
    ...deathSavingThrowFill(hole, roll),
    ...(d20RollModifierDice === undefined ? {} : { d20RollModifierDice }),
  };
  return resolveBattleSubject({
    state,
    subject: endFighterTurn,
    fills: [fill],
  });
}

function dyingFighterAfter(result: ReturnType<typeof deathSaveWithDice>) {
  return requireCombatant(requireResolved(result).state, dyingFighterId);
}

describe("Death Saving Throw roll modifier terms", () => {
  test("a Blessed dying creature's hole lists Bless and the fill gives its die", () => {
    const state = dyingFighterBattle([["bless", bless]]);

    expect(
      requireResultHole(
        endTurn({ state, actorId: fighterId }),
        "deathSavingThrow",
      ).d20RollModifiers,
    ).toEqual([term("bless", bless, fighterId)]);
    expect(
      dyingFighterAfter(deathSaveWithDice(state, 8, [dice("bless", 2)]))
        .zeroHpLifecycle,
    ).toMatchObject({
      deathSaves: { tag: "dying", deathSaves: { successes: 1, failures: 0 } },
    });
    expect(
      dyingFighterAfter(deathSaveWithDice(state, 7, [dice("bless", 2)]))
        .zeroHpLifecycle,
    ).toMatchObject({
      deathSaves: { tag: "dying", deathSaves: { successes: 0, failures: 1 } },
    });
  });

  test("a 1 or a 20 on the d20 decides first, whatever Bless or Bane adds", () => {
    const blessed = dyingFighterBattle([["bless", bless]]);
    const baned = dyingFighterBattle([["bane", bane]]);

    expect(
      dyingFighterAfter(deathSaveWithDice(blessed, 1, [dice("bless", 4)]))
        .zeroHpLifecycle,
    ).toMatchObject({
      deathSaves: { tag: "dying", deathSaves: { successes: 0, failures: 2 } },
    });
    expect(
      dyingFighterAfter(deathSaveWithDice(baned, 20, [dice("bane", 4)])).hp,
    ).toBe(1);
  });

  test("a Heroic Inspiration reroll keeps Bless's die", () => {
    const state = dyingFighterBattle([["bless", bless]], {
      heroicInspiration: true,
    });
    const hole = requireResultHole(
      endTurn({ state, actorId: fighterId }),
      "deathSavingThrow",
    );
    const fill = (
      d20TestRerolls?: Extract<
        BattleFill,
        { readonly kind: "deathSavingThrow" }
      >["d20TestRerolls"],
    ): BattleFill => ({
      kind: "deathSavingThrow",
      holeId: hole.holeId,
      value: d20Roll(2),
      ...(d20TestRerolls === undefined ? {} : { d20TestRerolls }),
      d20RollModifierDice: [dice("bless", 3)],
    });

    expect(
      requireResultHole(
        resolveBattleSubject({
          state,
          subject: endFighterTurn,
          fills: [fill()],
        }),
        "deathSavingThrow",
      ),
    ).toMatchObject({
      heroicInspirationRerolls: [
        { effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND },
      ],
    });
    expect(
      dyingFighterAfter(
        resolveBattleSubject({
          state,
          subject: endFighterTurn,
          fills: [
            fill([
              {
                kind: "reroll",
                effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
                replacement: d20Roll(7),
              },
            ]),
          ],
        }),
      ).zeroHpLifecycle,
    ).toMatchObject({
      deathSaves: { tag: "dying", deathSaves: { successes: 1, failures: 0 } },
    });
  });

  test("a Bardic Inspiration die is offered only while the save with Bless fails", () => {
    const state = withBardicInspirationDie(
      dyingFighterBattle([["bless", bless]]),
      dyingFighterId,
    );

    expect(
      dyingFighterAfter(deathSaveWithDice(state, 8, [dice("bless", 2)]))
        .zeroHpLifecycle,
    ).toMatchObject({
      deathSaves: { tag: "dying", deathSaves: { successes: 1, failures: 0 } },
    });
    expect(
      requireResultHole(
        deathSaveWithDice(state, 6, [dice("bless", 2)]),
        "deathSavingThrow",
      ),
    ).toMatchObject({
      bardicInspirationDice: [
        { effectKind: BARDIC_INSPIRATION_DIE_EFFECT_KIND, dieSize: 6 },
      ],
    });
  });

  test("Bane subtracts its die from the total", () => {
    expect(
      dyingFighterAfter(
        deathSaveWithDice(dyingFighterBattle([["bane", bane]]), 10, [
          dice("bane", 1),
        ]),
      ).zeroHpLifecycle,
    ).toMatchObject({
      deathSaves: { tag: "dying", deathSaves: { successes: 0, failures: 1 } },
    });
  });

  test("a fixed-number term needs no dice", () => {
    const fixedBonus: RollModifierFixture = {
      spellCombiningKey: SpellCombiningKeySchema.make("fixed-bonus"),
      on: ["saving_throw"],
      delta: { kind: "fixedNumber", amount: 2, sign: "+" },
      skillFilter: { kind: "none" },
    };
    expect(
      dyingFighterAfter(
        deathSaveWithDice(dyingFighterBattle([["fixed", fixedBonus]]), 8),
      ).zeroHpLifecycle,
    ).toMatchObject({
      deathSaves: { tag: "dying", deathSaves: { successes: 1, failures: 0 } },
    });
  });

  test("missing, extra, short or oversized dice are an invalid fill", () => {
    const state = dyingFighterBattle([["bless", bless]]);
    const invalid = {
      tag: "invalid",
      reason: "invalidFill",
    };

    expect(deathSaveWithDice(state, 8)).toMatchObject(invalid);
    expect(
      deathSaveWithDice(state, 8, [dice("bless", 2), dice("bane", 2)]),
    ).toMatchObject(invalid);
    expect(deathSaveWithDice(state, 8, [dice("bless", 5)])).toMatchObject(
      invalid,
    );
    expect(
      deathSaveWithDice(state, 8, [dice("bless", 1), dice("bless", 1)]),
    ).toMatchObject(invalid);
    expect(
      d20RollModifierTermsTotal(
        [
          term(
            "bless",
            { ...bless, delta: { dice: 2, dieSize: 4, sign: "+" } },
            fighterId,
          ),
        ],
        [dice("bless", 3)],
      ),
    ).toMatchObject({ tag: "invalid" });
    expect(
      d20RollModifierTermsTotal(
        [
          term("bless", bless, fighterId),
          term("bane", bane, fighterId),
          term("pass-without-trace", passWithoutTrace, fighterId),
        ],
        [dice("bless", 3), dice("bane", 1)],
      ),
    ).toEqual({ tag: "total", total: 12 });
  });

  test("a death save hole with the caster's Bless passes the frontier codec", () => {
    const base = spellBattle({
      preparedSpells: [spellRecord(blessUnitId)],
      targetHp: 0,
    });
    const blessRef = requireCharacterSpellProcedureRefForTest(
      base,
      spellCasterId,
      spellSlotInvocationRef(blessUnitId, 1, "rollModifier"),
    );
    const state = battleStateWithAllocatedEffectOccurrencesForTest({
      state: base.state,
      occurrences: [
        {
          kind: "activeEffect",
          ownerId: spellTargetId,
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
    }).state;
    const awaitingSave = endTurn({ state, actorId: spellCasterId });
    if (awaitingSave.tag !== "needsHoles") {
      throw new Error("Expected End Turn to await the Death Saving Throw.");
    }

    expect(
      requireResultHole(awaitingSave, "deathSavingThrow").d20RollModifiers,
    ).toEqual([
      {
        source: "rollModifierEffect",
        sourceCombatantId: spellCasterId,
        sourceProcedureRef: blessRef,
        delta: bless.delta,
      },
    ]);
    assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest({
      snapshot: awaitingSave.snapshot,
      subject: {
        tag: "runtimeCommand",
        actorId: spellCasterId,
        command: "endTurn",
      },
      holes: battleResolutionHolesForTest(awaitingSave),
    });
  });
});

describe("Exhaustion on D20 Tests", () => {
  // rules-glossary.md, "Exhaustion [Condition]": "When you make a D20 Test,
  // the roll is reduced by 2 times your Exhaustion level."
  const exhaustionTwo: BattleD20RollModifierTerm = {
    source: "exhaustion",
    delta: { kind: "fixedNumber", sign: "-", amount: 4 },
  };

  function exhaustedFighterAttack(
    effects: readonly (readonly [string, RollModifierFixture])[],
  ) {
    const base = fighterVsGoblinBattle();
    const fighter = requireCombatant(base, fighterId);
    const exhausted = withRollModifiers(
      {
        ...base,
        combatants: new Map(base.combatants).set(fighterId, {
          ...fighter,
          exhaustionLevel: 2,
        }),
      },
      fighterId,
      goblinId,
      effects,
    );
    const subject = fighterAttackSubject(exhausted, "Longsword");
    const targetHole = attackInitialTargetHole(exhausted, subject);
    if (targetHole.kind !== "targetChoice") {
      throw new Error("Expected the attack to ask for a target.");
    }
    return {
      subject,
      awaitingRoll: resolveBattleSubject({
        state: exhausted,
        subject,
        fills: [targetFill(targetHole, goblinId)],
      }),
    };
  }

  test("a weapon attack roll hole carries Bless and then Exhaustion", () => {
    const { awaitingRoll } = exhaustedFighterAttack([["bless", bless]]);

    expect(
      requireResultHole(awaitingRoll, "attackRoll").d20RollModifiers,
    ).toEqual([term("bless", bless), exhaustionTwo]);
  });

  test("the frontier codec keeps an Exhaustion term, which names no source creature", () => {
    const { subject, awaitingRoll } = exhaustedFighterAttack([]);

    expect(
      requireResultHole(awaitingRoll, "attackRoll").d20RollModifiers,
    ).toEqual([exhaustionTwo]);
    if (awaitingRoll.tag !== "needsHoles") {
      throw new Error("Expected the attack to await its attack roll.");
    }
    assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest({
      snapshot: awaitingRoll.snapshot,
      subject,
      holes: battleResolutionHolesForTest(awaitingRoll),
    });
  });

  test("a saving throw hole lists an exhausted target's Exhaustion as a target bonus", () => {
    const base = spellBattle({ preparedSpells: [spellRecord(baneUnitId)] });
    const target = requireCombatant(base.state, spellTargetId);
    const session = battleRuntimeSessionForTest({
      ...base,
      state: {
        ...base.state,
        combatants: new Map(base.state.combatants).set(spellTargetId, {
          ...target,
          exhaustionLevel: 2,
        }),
      },
    });
    const act = spellAct({ session, spellId: baneUnitId });
    const awaitingSave = resolveBattleSubject({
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
    });

    expect(
      requireResultHole(awaitingSave, "savingThrowOutcome").targetBonuses,
    ).toEqual([
      { kind: "rollModifier", targetId: spellTargetId, ...exhaustionTwo },
    ]);
    if (awaitingSave.tag !== "needsHoles") {
      throw new Error("Expected Bane to await its saving throws.");
    }
    assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest({
      snapshot: awaitingSave.snapshot,
      subject: act.subject,
      holes: battleResolutionHolesForTest(awaitingSave),
    });
  });

  test("an exhausted dying creature's Death Saving Throw is reduced with no dice to give", () => {
    const state = dyingFighterBattle([], { exhaustionLevel: 1 });

    expect(
      requireResultHole(
        endTurn({ state, actorId: fighterId }),
        "deathSavingThrow",
      ).d20RollModifiers,
    ).toEqual([
      {
        source: "exhaustion",
        delta: { kind: "fixedNumber", sign: "-", amount: 2 },
      },
    ]);
    expect(
      dyingFighterAfter(deathSaveWithDice(state, 11)).zeroHpLifecycle,
    ).toMatchObject({
      deathSaves: { tag: "dying", deathSaves: { successes: 0, failures: 1 } },
    });
    expect(
      dyingFighterAfter(deathSaveWithDice(state, 12)).zeroHpLifecycle,
    ).toMatchObject({
      deathSaves: { tag: "dying", deathSaves: { successes: 1, failures: 0 } },
    });
  });

  test("Bless's die and Exhaustion's penalty both count toward 10", () => {
    const state = dyingFighterBattle([["bless", bless]], {
      exhaustionLevel: 2,
    });

    expect(
      dyingFighterAfter(deathSaveWithDice(state, 12, [dice("bless", 1)]))
        .zeroHpLifecycle,
    ).toMatchObject({
      deathSaves: { tag: "dying", deathSaves: { successes: 0, failures: 1 } },
    });
    expect(
      dyingFighterAfter(deathSaveWithDice(state, 12, [dice("bless", 2)]))
        .zeroHpLifecycle,
    ).toMatchObject({
      deathSaves: { tag: "dying", deathSaves: { successes: 1, failures: 0 } },
    });
  });
});
