// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.magic-action-restore-or-save-damage
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH1256-CLERIC-DIVINE-SPARK cleric_divine_spark
import {
  HEROIC_INSPIRATION_AVAILABLE,
  unitId as parseSharedUnitId,
} from "@dnd/shared/game-facts";
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  DieRollResult,
  PositiveInteger,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type { CharacterBattleClassLevel } from "./character-class-level.ts";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import { battleActUnitPresentation } from "./battle-act-composition.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";
import { HEROIC_INSPIRATION_REROLL_EFFECT_KIND } from "./battle-state-execution.ts";
import { battleCreatureStateWithKnockOutPreservedConditions } from "./battle-reducer/creature-state-execution.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import { SpellCombiningKeySchema } from "./procedure-execution/spell-combining-key.ts";
import {
  attackDamageDispositionFill,
  ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE,
  applyIsolatedHpDamageForTest,
  battleProcedureExecutionRefForTest,
  concentrationSavingThrowFill,
  battleResolutionHolesForTest,
  characterBattleFeatureInitForTest,
  characterSeed,
  requireCharacterUnitProcedureRefForTest,
  rolledDiceGroups,
  savingThrowOutcomeFill,
  testCharacterD20Statistics,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleProcedureExecutionRef,
  BattleResolutionResult,
  BattleRuntimeSession,
  BattleState,
  CombatantId,
} from "./index.ts";
import { withEnclosingBarrier } from "./resilient-sphere.test-support.ts";
import {
  clericChannelDivinityUnitId,
  paladinChannelDivinityUnitId,
  spellCasterId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  characterCreature,
  requireHole,
  statBlockCreature,
  statBlockWithCreatureType,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  battleId,
  battleUnitRefWithSupportProfiles,
  classLevel,
  combatantId,
  discoverBattleActs,
  movementFeet,
  resolveBattleSubject,
  startBattle,
} from "./unit-profile-admission.test-support.ts";
import { battleMagicActionRestoreOrSaveDamageSupportForUnit } from "./unit-feature-support.ts";

const divineSparkUnitId = "cleric_divine_spark";
const divineSparkUnit = unitLibrary.requireUnit(divineSparkUnitId);
const channelDivinityUnit = unitLibrary.requireUnit(
  clericChannelDivinityUnitId,
);
const paladinChannelDivinityUnit = unitLibrary.requireUnit(
  paladinChannelDivinityUnitId,
);
const relentlessEnduranceUnit = unitLibrary.requireUnit(
  "orc_relentless_endurance",
);
const allyId = combatantId("divine-spark-ally");
const goblinId = combatantId("divine-spark-goblin");
const unseenId = combatantId("divine-spark-unseen");
const resistantId = combatantId("divine-spark-radiant-resistant");
const orcId = combatantId("divine-spark-orc");

type Effect = "restoreHitPoints" | "necroticDamage" | "radiantDamage";
type Cleric = {
  readonly level: number;
  readonly wis: number;
  readonly paladinLevel?: number;
  readonly clericUses?: number;
  readonly withOrc?: true;
};
const LEVEL_2_CLERIC: Cleric = { level: 2, wis: 16 };

// classes.md:2221 (Divine Spark): "you point your Holy Symbol at another
// creature you can see within 30 feet of yourself and focus divine energy at
// it. Roll 1d8 and add your Wisdom modifier."
// classes.md:2223: "You roll an additional d8 when you reach Cleric levels 7
// (2d8), 13 (3d8), and 18 (4d8)."
describe("Cleric Divine Spark", () => {
  test.each([
    [2, 1],
    [6, 1],
    [7, 2],
    [12, 2],
    [13, 3],
    [17, 3],
    [18, 4],
    [20, 4],
  ] as const)("rolls the right d8s at Cleric %i", (level, dice) => {
    expect(
      battleMagicActionRestoreOrSaveDamageSupportForUnit(divineSparkUnit, [
        { className: "cleric", level: classLevel(level) },
      ]),
    ).toMatchObject({
      kind: "magicActionRestoreOrSaveDamage",
      restoreOrDamage: {
        amount: { dice, dieSize: 8, abilityModifier: "wis" },
        target: { kind: "anotherVisibleCreatureWithinRange", rangeFeet: 30 },
        save: { ability: "con" },
        damageTypes: ["necrotic", "radiant"],
        onSuccess: "halfDamage",
      },
    });
  });

  test("isn't a Cleric 1's feature", () => {
    expect(
      battleMagicActionRestoreOrSaveDamageSupportForUnit(divineSparkUnit, [
        { className: "cleric", level: classLevel(1) },
      ]),
    ).toBe("unsupported");
  });

  test("asks first whether to heal or deal Necrotic or Radiant damage", () => {
    const act = divineSparkAct(divineSparkBattle());

    expect(act.initialHoles).toEqual([
      expect.objectContaining({
        kind: "unitFeatureDecision",
        choices: ["restoreHitPoints", "necroticDamage", "radiantDamage"],
      }),
    ]);
  });

  test("offers another creature the Cleric can see, and asks for range evidence", () => {
    const session = divineSparkBattle();
    const target = targetHole(session, "radiantDamage");

    expect(target).toMatchObject({
      choices: [allyId, goblinId, resistantId],
      targetSightRequest: { kind: "actorSeesTarget", actorId: spellCasterId },
      targetSpatialFactRequest: {
        kind: "unitFeatureVisibleTargetWithinRange",
        actorId: spellCasterId,
        sourceProcedureRef: divineSparkProcedureRef(session),
        rangeFeet: 30,
      },
    });
    expect(target.choices).not.toContain(spellCasterId);
    expect(target.choices).not.toContain(unseenId);
  });

  // spells.md, "Resilient Sphere": nothing can pass through the barrier.
  test("offers no creature on the other side of an enclosing barrier", () => {
    const session = divineSparkBattle();
    const targets = (enclosedId: CombatantId) =>
      targetHole(
        battleRuntimeSessionForTest({
          ...session,
          state: withEnclosingBarrier(session.state, enclosedId),
        }),
        "restoreHitPoints",
      ).choices;
    expect(targets(allyId)).toEqual([goblinId, resistantId]);
    expect(
      divineSparkActs(
        battleRuntimeSessionForTest({
          ...session,
          state: withEnclosingBarrier(session.state, spellCasterId),
        }),
      ),
    ).toEqual([]);
  });

  test("refuses the Cleric, an unseen creature, and a target with no range evidence", () => {
    const session = divineSparkBattle();
    const procedureRef = divineSparkProcedureRef(session);
    const refused = (fill: BattleFill) =>
      resolve(session, [effectFill(session, "radiantDamage"), fill]);

    expect(
      refused(targetFill(session, procedureRef, spellCasterId)),
    ).toMatchObject({ tag: "invalid" });
    expect(refused(targetFill(session, procedureRef, unseenId))).toMatchObject({
      tag: "invalid",
    });
    expect(
      refused({
        ...targetFill(session, procedureRef, goblinId),
        spatialFacts: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "The target requires the table-supplied target evidence its hole asks for.",
    });
  });

  test.each([
    [
      "the Cleric can't see",
      { hasSightLine: false, cover: "none" },
      "The user can't see the target.",
    ],
    // playing-the-game.md, "Cover": Total Cover "Can't be targeted directly".
    [
      "behind Total Cover, such as a window",
      { hasSightLine: true, cover: "total" },
      "The sightFacts put the target behind Total Cover.",
    ],
  ] as const)("refuses a target the table reports %s", (_, place, message) => {
    const session = divineSparkBattle();
    const procedureRef = divineSparkProcedureRef(session);

    expect(
      resolve(session, [
        effectFill(session, "radiantDamage"),
        {
          ...targetFill(session, procedureRef, goblinId),
          spatialFacts: [
            {
              kind: "unitFeatureVisibleTargetWithinRange",
              actorId: spellCasterId,
              targetId: goblinId,
              sourceProcedureRef: procedureRef,
              rangeFeet: movementFeet(30),
              sightFacts: {
                ...place,
                illumination: "brightLight",
                distanceFeet: movementFeet(10),
              },
            },
          ],
        },
      ]),
    ).toMatchObject({ tag: "invalid", message });
  });

  test.each(["half", "threeQuarters"] as const)(
    "takes a target the table reports behind %s cover",
    (cover) => {
      const session = divineSparkBattle();
      const target = targetFill(
        session,
        divineSparkProcedureRef(session),
        goblinId,
      );

      expect(
        pending(
          resolve(session, [
            effectFill(session, "radiantDamage"),
            {
              ...target,
              spatialFacts: (target.spatialFacts ?? []).map((fact) =>
                fact.kind === "unitFeatureVisibleTargetWithinRange"
                  ? {
                      ...fact,
                      sightFacts: {
                        hasSightLine: true,
                        illumination: "brightLight" as const,
                        distanceFeet: movementFeet(10),
                        cover,
                      },
                    }
                  : fact,
              ),
            },
          ]),
        ).map(({ kind }) => kind),
      ).toEqual(["rolledDice"]);
    },
  );

  test("refuses each wrong answer to its questions", () => {
    const session = divineSparkBattle();
    const procedureRef = divineSparkProcedureRef(session);
    const effect = effectFill(session, "radiantDamage");
    const target = targetFill(session, procedureRef, goblinId);
    const roll = rollFill(session, [4]);
    const refusal = (fills: readonly BattleFill[]) =>
      resolve(session, fills).tag;

    expect(refusal([{ ...effect, value: "use" }])).toBe("invalid");
    expect(refusal([effect, effect])).toBe("invalid");
    expect(refusal([{ ...target, holeId: effect.holeId }])).toBe("invalid");
    expect(
      refusal([effect, target, { ...roll, value: rolledDiceGroups([[4, 4]]) }]),
    ).toBe("invalid");
    expect(
      refusal([
        effect,
        target,
        roll,
        savingThrowOutcomeFill(
          requireHole(
            pending(resolve(session, [effect, target, roll])),
            "savingThrowOutcome",
          ),
          [{ targetId: allyId, succeeded: false, withoutRoll: true }],
        ),
      ]),
    ).toBe("invalid");
    expect(
      refusal([
        effectFill(session, "restoreHitPoints"),
        targetFill(session, procedureRef, allyId),
        roll,
        saveFill(session, allyId, false),
      ]),
    ).toBe("invalid");
  });

  test("isn't offered with no other creature the Cleric can see", () => {
    const session = divineSparkBattle();
    const alone = {
      ...session.state,
      combatants: new Map(
        [...session.state.combatants].map(([id, creature]) => [
          id,
          id === spellCasterId
            ? creature
            : battleCreatureStateWithKnockOutPreservedConditions(
                creature,
                applyCondition(creature.standaloneConditions, "invisible"),
              ),
        ]),
      ),
    };

    expect(divineSparkActs(withState(session, alone))).toEqual([]);
  });

  test("asks for 1d8 after the target, and no save for healing", () => {
    const session = divineSparkBattle();
    const holes = pending(
      resolve(session, [
        effectFill(session, "restoreHitPoints"),
        targetFill(session, divineSparkProcedureRef(session), allyId),
      ]),
    );

    expect(holes.map(({ kind }) => kind)).toEqual(["rolledDice"]);
    expect(holes[0]).toMatchObject({
      label: "Healing or damage (1d8 + Wisdom modifier)",
    });
  });

  test("restores 1d8 plus the Wisdom modifier and raises a creature at 0 Hit Points", () => {
    const session = divineSparkBattle();
    const downed = withDownedAlly(session.state);
    const healed = resolved(
      resolve(withState(session, downed), [
        effectFill(session, "restoreHitPoints"),
        targetFill(session, divineSparkProcedureRef(session), allyId),
        rollFill(session, [5]),
      ]),
    );

    expect(requireCombatant(healed, allyId).hp).toBe(8);
    expect(requireCombatant(healed, allyId).zeroHpLifecycle).toMatchObject({
      deathSaves: { deathSaves: { failures: 0 } },
    });
    expect(channelDivinityUsesRemaining(healed, session)).toBe(1);
    expect(healed.currentTurnResources.actionResources).toHaveLength(0);
  });

  test("deals the full total of the chosen type on a failed Constitution save", () => {
    const session = divineSparkBattle();
    const damaged = resolved(
      resolve(session, [
        ...damageFills(session, "necroticDamage", goblinId, [5]),
        saveFill(session, goblinId, false),
      ]),
    );

    expect(requireCombatant(damaged, goblinId).hp).toBe(30 - 8);
  });

  test("deals half the total, rounded down, on a successful save", () => {
    const session = divineSparkBattle();
    const damaged = resolved(
      resolve(session, [
        ...damageFills(session, "radiantDamage", goblinId, [4]),
        saveFill(session, goblinId, true),
      ]),
    );

    expect(requireCombatant(damaged, goblinId).hp).toBe(30 - 3);
  });

  test("deals no less than 0 damage with a Wisdom penalty", () => {
    const session = divineSparkBattle({ level: 2, wis: 6 });
    const damaged = resolved(
      resolve(session, [
        ...damageFills(session, "radiantDamage", goblinId, [1]),
        saveFill(session, goblinId, false),
      ]),
    );

    expect(requireCombatant(damaged, goblinId).hp).toBe(30);
  });

  test("asks for a Constitution save against the spell save DC", () => {
    const session = divineSparkBattle();
    const holes = pending(
      resolve(session, damageFills(session, "radiantDamage", goblinId, [4])),
    );

    expect(holes).toEqual([
      expect.objectContaining({
        kind: "savingThrowOutcome",
        ability: "con",
        dc: { kind: "fixed", dc: 13 },
        targetIds: [goblinId],
      }),
    ]);
  });

  test("applies Resistance to the chosen damage type", () => {
    const session = divineSparkBattle();
    const radiant = resolved(
      resolve(session, [
        ...damageFills(session, "radiantDamage", resistantId, [5]),
        saveFill(session, resistantId, false),
      ]),
    );
    const necrotic = resolved(
      resolve(session, [
        ...damageFills(session, "necroticDamage", resistantId, [5]),
        saveFill(session, resistantId, false),
      ]),
    );

    expect(requireCombatant(radiant, resistantId).hp).toBe(30 - 4);
    expect(requireCombatant(necrotic, resistantId).hp).toBe(30 - 8);
  });

  test("asks a concentrating target for its Concentration save", () => {
    const session = divineSparkBattle();
    const goblin = requireCombatant(session.state, goblinId);
    const concentrating = withState(session, {
      ...session.state,
      combatants: new Map(session.state.combatants).set(goblinId, {
        ...goblin,
        concentration: {
          sourceProcedureRef: battleProcedureExecutionRefForTest(
            "goblin-concentration",
          ),
          effectKind: "spellEffect" as const,
        },
      }),
    });
    const fills = [
      ...damageFills(session, "radiantDamage", goblinId, [5]),
      saveFill(session, goblinId, false),
    ];
    const holes = pending(resolve(concentrating, fills));

    expect(holes.map(({ kind }) => kind)).toEqual(["concentrationSavingThrow"]);
    const kept = resolved(
      resolve(concentrating, [
        ...fills,
        concentrationSavingThrowFill(
          requireHole(holes, "concentrationSavingThrow"),
          {
            succeeded: false,
            withoutRoll: true,
          },
        ),
      ]),
    );
    expect(requireCombatant(kept, goblinId).concentration).toBeNull();
    expect(requireCombatant(kept, goblinId).hp).toBe(30 - 8);
  });

  // spells.md, "Resistance": "When the creature takes damage of the chosen type
  // before the spell ends, the creature reduces the total damage taken by 1d4."
  // spells.md, "Ray of Enfeeblement": "it also subtracts 1d8 from all its
  // damage rolls".
  test.each([
    {
      spell: "Resistance on the target",
      on: goblinId,
      effect: {
        ...CAST_BY_ALLY,
        kind: "spellDamageReduction",
        amount: { dice: 1, dieSize: 4 },
        damageType: "radiant",
        usedThisTurn: false,
      },
      failed: 5,
      saved: 1,
    },
    {
      spell: "Ray of Enfeeblement on the Cleric",
      on: spellCasterId,
      effect: {
        ...CAST_BY_ALLY,
        kind: "sourceDamageRollPenalty",
        amount: { dice: 1, dieSize: 8 },
      },
      failed: 5,
      saved: 2,
    },
  ] as const)(
    "rolls the die of $spell, and takes it off the damage",
    ({ on, effect, failed, saved }) => {
      const session = withEffect(divineSparkBattle(), on, effect);
      const hitPointsLost = (succeeded: boolean) => {
        const fills = [
          ...damageFills(session, "radiantDamage", goblinId, [5]),
          saveFill(session, goblinId, succeeded),
        ];
        const hole = requireHole(
          pending(resolve(session, fills)),
          "rolledDice",
        );
        const die = {
          kind: "rolledDice" as const,
          holeId: hole.holeId,
          value: rolledDiceGroups([[3]]),
        };
        expect(resolve(session, [...fills, die, die]).tag).toBe("invalid");
        const { hp } = requireCombatant(
          resolved(resolve(session, [...fills, die])),
          goblinId,
        );
        return 30 - Number(hp);
      };

      expect(hitPointsLost(false)).toBe(failed);
      expect(hitPointsLost(true)).toBe(saved);
    },
  );

  // spells.md, "Resistance": "A creature can benefit from this spell only once
  // per turn."
  test("uses up Resistance for the turn", () => {
    const session = withEffect(divineSparkBattle(), goblinId, {
      ...CAST_BY_ALLY,
      kind: "spellDamageReduction",
      amount: { dice: 1, dieSize: 4 },
      damageType: "radiant",
      usedThisTurn: false,
    });
    const fills = [
      ...damageFills(session, "radiantDamage", goblinId, [5]),
      saveFill(session, goblinId, false),
    ];
    const { holeId: reduction } = requireHole(
      pending(resolve(session, fills)),
      "rolledDice",
    );
    const damaged = resolved(
      resolve(session, [
        ...fills,
        {
          kind: "rolledDice",
          holeId: reduction,
          value: rolledDiceGroups([[3]]),
        },
      ]),
    );

    expect(requireCombatant(damaged, goblinId).activeEffects).toContainEqual(
      expect.objectContaining({
        kind: "spellDamageReduction",
        usedThisTurn: true,
      }),
    );
  });

  test("reads the save that stands after the target's Heroic Inspiration", () => {
    const session = withInspiredAlly(divineSparkBattle());
    const asked = damageFills(session, "radiantDamage", allyId, [5]);
    const hole = requireHole(
      pending(resolve(session, asked)),
      "savingThrowOutcome",
    );
    const failure = {
      targetId: allyId,
      succeeded: false,
      d20TestRoll: { tag: "single" as const, naturalD20: DieRollResult(4) },
    };
    const fails = savingThrowOutcomeFill(hole, [failure]);

    expect(
      requireHole(
        pending(resolve(session, [...asked, fails])),
        "savingThrowOutcome",
      ),
    ).toMatchObject({ undecidedRollerIds: [allyId] });
    const rerolled = savingThrowOutcomeFill(hole, [
      {
        ...failure,
        d20TestRerolls: [
          {
            kind: "reroll",
            effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
            replacement: {
              succeeded: true,
              d20TestRoll: { tag: "single", naturalD20: DieRollResult(18) },
            },
          },
        ],
      },
    ]);
    expect(
      requireCombatant(resolved(resolve(session, [...asked, rerolled])), allyId)
        .hp,
    ).toBe(20 - 4);
  });

  test("refuses an answer to a question the damage doesn't ask", () => {
    const session = divineSparkBattle();
    const fills = [
      ...damageFills(session, "radiantDamage", goblinId, [5]),
      saveFill(session, goblinId, false),
    ];

    expect(resolve(session, fills).tag).toBe("resolved");
    expect(
      resolve(session, [
        ...fills,
        {
          kind: "rolledDice",
          holeId: holeId("nobody-asked"),
          value: rolledDiceGroups([[3]]),
        },
      ]),
    ).toMatchObject({
      tag: "invalid",
      message: "An answer does not match a question the damage asks.",
    });
  });

  // spells.md, "Bestow Curse": "The target has Disadvantage on ability checks
  // and saving throws made with that ability."
  test.each([
    ["con", [{ targetId: goblinId, rollMode: "disadvantage" }]],
    ["wis", []],
  ] as const)(
    "tells the save of a target whose %s is cursed what reaches it",
    (ability, targetRollModes) => {
      const session = withEffect(divineSparkBattle(), goblinId, {
        ...CAST_BY_ALLY,
        kind: "spellCurse",
        spellCombiningKey: SpellCombiningKeySchema.make("bestow_curse"),
        curse: { kind: "abilityDisadvantage", ability },
      });
      const save = requireHole(
        pending(
          resolve(
            session,
            damageFills(session, "radiantDamage", goblinId, [4]),
          ),
        ),
        "savingThrowOutcome",
      );

      expect(save).toMatchObject({ targetRollModes });
    },
  );

  test("doesn't offer a dead creature as a target", () => {
    const session = divineSparkBattle();
    const goblin = requireCombatant(session.state, goblinId);
    const withDeadGoblin = withState(session, {
      ...session.state,
      combatants: new Map(session.state.combatants).set(
        goblinId,
        applyIsolatedHpDamageForTest(goblin, Number(goblin.hp), {
          deathFailuresAtZeroHp: 1,
        }),
      ),
    });

    expect(targetHole(withDeadGoblin, "restoreHitPoints").choices).toEqual([
      allyId,
      resistantId,
    ]);
  });

  // spells.md, "Beacon of Hope": "regains the maximum number of Hit Points
  // possible from any healing."
  test("counts the healing die as 8 for a creature under Beacon of Hope", () => {
    const session = divineSparkBattle();
    const hopeful = withEffect(session, allyId, {
      ...CAST_BY_ALLY,
      kind: "hitPointRegainMaximized",
    });
    const downed = withDownedAlly(hopeful.state);
    const healed = resolved(
      resolve(withState(session, downed), [
        effectFill(session, "restoreHitPoints"),
        targetFill(session, divineSparkProcedureRef(session), allyId),
        rollFill(session, [2]),
      ]),
    );

    expect(requireCombatant(healed, allyId).hp).toBe(8 + 3);
  });

  test("lets an Orc's Relentless Endurance answer the damage that would drop it", () => {
    const session = divineSparkBattle({ ...LEVEL_2_CLERIC, withOrc: true });
    const fills = [
      ...damageFills(session, "necroticDamage", orcId, [5]),
      saveFill(session, orcId, false),
    ];
    const disposition = requireHole(
      pending(resolve(session, fills)),
      "attackDamageDisposition",
    );
    const endured = resolved(
      resolve(session, [
        ...fills,
        attackDamageDispositionFill(disposition, {
          kind: "zeroHitPointReplacement",
          procedureRef: requireCharacterUnitProcedureRefForTest(
            session,
            orcId,
            "orc_relentless_endurance",
          ),
        }),
      ]),
    );

    expect(requireCombatant(endured, orcId).hp).toBe(1);
  });

  test("asks first for the effect when no answer is given", () => {
    const session = divineSparkBattle();

    expect(pending(resolve(session, [])).map(({ kind }) => kind)).toEqual([
      "unitFeatureDecision",
    ]);
  });

  test("spends the Magic action: no second use in the same turn", () => {
    const session = divineSparkBattle();
    const fills = [
      effectFill(session, "restoreHitPoints"),
      targetFill(session, divineSparkProcedureRef(session), allyId),
      rollFill(session, [1]),
    ];
    const spent = resolved(resolve(session, fills));

    expect(divineSparkActs(withState(session, spent))).toEqual([]);
    expect(
      resolveBattleSubject({
        state: { ...spent, combatants: session.state.combatants },
        subject: divineSparkAct(session).subject,
        fills,
      }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
  });

  test("rolls 2d8 at Cleric 7", () => {
    const session = divineSparkBattle({ level: 7, wis: 16 });
    const holes = pending(
      resolve(session, [
        effectFill(session, "radiantDamage"),
        targetFill(session, divineSparkProcedureRef(session), goblinId),
      ]),
    );

    expect(holes[0]).toMatchObject({
      label: "Healing or damage (2d8 + Wisdom modifier)",
    });
    const damaged = resolved(
      resolve(session, [
        ...damageFills(session, "radiantDamage", goblinId, [2, 6]),
        saveFill(session, goblinId, false, [1, 1]),
      ]),
    );
    expect(requireCombatant(damaged, goblinId).hp).toBe(30 - 11);
  });

  test("isn't offered with no Channel Divinity use left", () => {
    const session = divineSparkBattle();
    const spent = resolved(
      resolve(session, [
        effectFill(session, "restoreHitPoints"),
        targetFill(session, divineSparkProcedureRef(session), allyId),
        rollFill(session, [1]),
      ]),
    );
    const nextTurn = withFreshAction(spent);
    const again = resolved(
      resolve(withState(session, nextTurn), [
        effectFill(session, "restoreHitPoints"),
        targetFill(session, divineSparkProcedureRef(session), allyId),
        rollFill(session, [1]),
      ]),
    );

    expect(channelDivinityUsesRemaining(again, session)).toBe(0);
    expect(divineSparkActs(withState(session, withFreshAction(again)))).toEqual(
      [],
    );
  });

  test("in a Cleric / Paladin, spends only the Cleric's Channel Divinity", () => {
    const session = divineSparkBattle({ level: 2, wis: 16, paladinLevel: 3 });
    const healed = resolved(
      resolve(session, [
        effectFill(session, "restoreHitPoints"),
        targetFill(session, divineSparkProcedureRef(session), allyId),
        rollFill(session, [3]),
      ]),
    );

    expect(channelDivinityUsesRemaining(healed, session)).toBe(1);
    expect(usesRemaining(healed, session, paladinChannelDivinityUnitId)).toBe(
      1,
    );
  });

  test("in a Cleric / Paladin, isn't offered with only the Paladin's Channel Divinity left", () => {
    const session = divineSparkBattle({
      level: 2,
      wis: 16,
      paladinLevel: 3,
      clericUses: 0,
    });

    expect(
      usesRemaining(session.state, session, paladinChannelDivinityUnitId),
    ).toBe(1);
    expect(divineSparkActs(session)).toEqual([]);
  });
});

function divineSparkBattle(
  cleric: Cleric = LEVEL_2_CLERIC,
): BattleRuntimeSession {
  const clericLevel: CharacterBattleClassLevel = {
    className: "cleric",
    level: classLevel(cleric.level),
  };
  const classLevels: ReadonlyNonEmptyArray<CharacterBattleClassLevel> =
    cleric.paladinLevel === undefined
      ? [clericLevel]
      : [
          clericLevel,
          {
            className: "paladin",
            level: classLevel(cleric.paladinLevel),
          },
        ];
  const result = startBattle({
    battleId: battleId("cleric-divine-spark"),
    combatants: [
      characterSeed({
        combatantId: spellCasterId,
        displayName: "Cleric",
        initiative: 20,
        classLevels,
        d20Statistics: testCharacterD20Statistics({ wis: cleric.wis }),
        characterUnitRefs: [requireDivineSparkUnitRef(classLevels)],
        unitFeatures: [
          characterBattleFeatureInitForTest(divineSparkUnit, classLevels),
        ],
        resources: [
          { unit: channelDivinityUnit, usesRemaining: cleric.clericUses ?? 2 },
          ...(cleric.paladinLevel === undefined
            ? []
            : [{ unit: paladinChannelDivinityUnit, usesRemaining: 1 }]),
        ],
        spellcasting: {
          ...wizardSpellcasting(),
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "cleric",
            abilityModifier: 3,
          },
        },
        attack: null,
      }),
      characterCreature({
        combatantId: allyId,
        displayName: "Ally",
        initiative: 9,
        currentHp: 20,
        maxHp: 20,
      }),
      statBlockCreature({
        combatantId: goblinId,
        statBlock: hardyHumanoid(),
        initiative: 8,
      }),
      statBlockCreature({
        combatantId: unseenId,
        statBlock: hardyHumanoid(),
        initiative: 7,
      }),
      statBlockCreature({
        combatantId: resistantId,
        statBlock: radiantResistantHumanoid(),
        initiative: 6,
      }),
      ...(cleric.withOrc === undefined
        ? []
        : [
            characterSeed({
              combatantId: orcId,
              displayName: "Orc",
              initiative: 5,
              currentHp: 3,
              maxHp: 12,
              resources: [{ unit: relentlessEnduranceUnit }],
              characterUnitRefs: [
                {
                  unit: relentlessEnduranceUnit,
                  supportProfiles: [ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE],
                },
              ],
            }),
          ]),
    ],
  });
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  const unseen = requireCombatant(result.success.state, unseenId);
  return battleRuntimeSessionForTest({
    ...result.success,
    state: {
      ...result.success.state,
      combatants: new Map(result.success.state.combatants).set(
        unseenId,
        battleCreatureStateWithKnockOutPreservedConditions(
          unseen,
          applyCondition(unseen.standaloneConditions, "invisible"),
        ),
      ),
    },
  });
}

/** A Humanoid with 30 Hit Points, so the damage totals stay readable. */
function hardyHumanoid(): ReturnType<typeof statBlockWithCreatureType> {
  const humanoid = statBlockWithCreatureType("humanoid");
  return {
    ...humanoid,
    statBlock: {
      ...humanoid.statBlock,
      hp: { kind: "literal", value: PositiveInteger(30) },
    },
  };
}

function radiantResistantHumanoid(): ReturnType<
  typeof statBlockWithCreatureType
> {
  const hardy = hardyHumanoid();
  return {
    ...hardy,
    statBlock: {
      ...hardy.statBlock,
      resistances: { kind: "fixed", damageTypes: ["radiant"] },
    },
  };
}

function requireDivineSparkUnitRef(
  classLevels: ReadonlyNonEmptyArray<CharacterBattleClassLevel>,
) {
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: parseSharedUnitId(divineSparkUnitId) },
    unit: divineSparkUnit,
    classLevels,
  });
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  return unitRef.success;
}

function divineSparkActs(session: BattleRuntimeSession) {
  return discoverBattleActs(session).filter(
    (candidate) =>
      candidate.subject.tag === "unitFeature" &&
      candidate.subject.actorId === spellCasterId &&
      battleActUnitPresentation(candidate)?.unitId === divineSparkUnitId,
  );
}

function divineSparkAct(session: BattleRuntimeSession) {
  const [act] = divineSparkActs(session);
  if (act === undefined) {
    throw new Error("Expected the Divine Spark act.");
  }
  return act;
}

function divineSparkProcedureRef(
  session: BattleRuntimeSession,
): BattleProcedureExecutionRef {
  return requireCharacterUnitProcedureRefForTest(
    session,
    spellCasterId,
    divineSparkUnitId,
  );
}

function resolve(
  session: BattleRuntimeSession,
  fills: readonly BattleFill[],
): BattleResolutionResult {
  return resolveBattleSubject({
    state: session.state,
    subject: divineSparkAct(session).subject,
    fills,
  });
}

function pending(result: BattleResolutionResult): readonly BattleHole[] {
  if (result.tag !== "needsHoles") {
    throw new Error(
      `Expected open questions, got ${result.tag}: ${"message" in result ? result.message : ""}`,
    );
  }
  return battleResolutionHolesForTest(result);
}

function resolved(result: BattleResolutionResult): BattleState {
  if (result.tag !== "resolved") {
    throw new Error(
      `Expected Divine Spark to resolve, got ${result.tag}: ${"message" in result ? result.message : JSON.stringify(battleResolutionHolesForTest(result).map(({ kind }) => kind))}`,
    );
  }
  return result.state;
}

function effectFill(
  session: BattleRuntimeSession,
  effect: Effect,
): Extract<BattleFill, { readonly kind: "unitFeatureDecision" }> {
  const hole = requireHole(
    divineSparkAct(session).initialHoles,
    "unitFeatureDecision",
  );
  return { kind: "unitFeatureDecision", holeId: hole.holeId, value: effect };
}

function targetHole(
  session: BattleRuntimeSession,
  effect: Effect,
): Extract<BattleHole, { readonly kind: "targetChoice" }> {
  return requireHole(
    pending(resolve(session, [effectFill(session, effect)])),
    "targetChoice",
  );
}

function targetFill(
  session: BattleRuntimeSession,
  procedureRef: BattleProcedureExecutionRef,
  targetId: CombatantId,
): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  const hole = targetHole(session, "radiantDamage");
  return {
    kind: "targetChoice",
    holeId: hole.holeId,
    value: targetId,
    spatialFacts: [
      {
        kind: "unitFeatureVisibleTargetWithinRange",
        actorId: spellCasterId,
        targetId,
        sourceProcedureRef: procedureRef,
        rangeFeet: movementFeet(30),
      },
    ],
  };
}

function rollFill(
  session: BattleRuntimeSession,
  dice: readonly number[],
): Extract<BattleFill, { readonly kind: "rolledDice" }> {
  const hole = requireHole(
    pending(
      resolve(session, [
        effectFill(session, "restoreHitPoints"),
        targetFill(session, divineSparkProcedureRef(session), allyId),
      ]),
    ),
    "rolledDice",
  );
  return {
    kind: "rolledDice",
    holeId: hole.holeId,
    value: rolledDiceGroups([dice]),
  };
}

function damageFills(
  session: BattleRuntimeSession,
  effect: Exclude<Effect, "restoreHitPoints">,
  targetId: CombatantId,
  dice: readonly number[],
): readonly BattleFill[] {
  return [
    effectFill(session, effect),
    targetFill(session, divineSparkProcedureRef(session), targetId),
    rollFill(session, dice),
  ];
}

function saveFill(
  session: BattleRuntimeSession,
  targetId: CombatantId,
  succeeded: boolean,
  dice: readonly number[] = [1],
): BattleFill {
  const hole = requireHole(
    pending(
      resolve(session, damageFills(session, "radiantDamage", targetId, dice)),
    ),
    "savingThrowOutcome",
  );
  return savingThrowOutcomeFill(hole, [
    { targetId, succeeded, withoutRoll: true },
  ]);
}

type CastEffect = Parameters<
  typeof battleStateWithAllocatedEffectForTest
>[0]["effect"];
/** An effect the ally's spell put on a creature, not cast in this battle. */
const CAST_BY_ALLY = {
  sourceProcedureRef: battleProcedureExecutionRefForTest("ally-spell"),
  sourceCombatantId: allyId,
  expiresAt: { kind: "concentration", combatantId: allyId },
} as const;

function withEffect(
  session: BattleRuntimeSession,
  ownerId: CombatantId,
  effect: CastEffect,
): BattleRuntimeSession {
  return withState(
    session,
    battleStateWithAllocatedEffectForTest({
      state: session.state,
      ownerId,
      effect,
    }),
  );
}

function withInspiredAlly(session: BattleRuntimeSession): BattleRuntimeSession {
  const ally = requireCombatant(session.state, allyId);
  if (ally.origin.kind !== "character") {
    throw new Error("Expected a character ally.");
  }
  return withState(session, {
    ...session.state,
    combatants: new Map(session.state.combatants).set(allyId, {
      ...ally,
      origin: {
        ...ally.origin,
        heroicInspiration: HEROIC_INSPIRATION_AVAILABLE,
      },
    }),
  });
}

function withDownedAlly(state: BattleState): BattleState {
  const ally = requireCombatant(state, allyId);
  return {
    ...state,
    combatants: new Map(state.combatants).set(
      allyId,
      applyIsolatedHpDamageForTest(ally, Number(ally.hp), {
        deathFailuresAtZeroHp: 1,
      }),
    ),
  };
}

function withFreshAction(state: BattleState): BattleState {
  return {
    ...state,
    currentTurnResources: {
      ...state.currentTurnResources,
      actionResources: [{ kind: "action", source: "turn" }],
    },
  };
}

function requireCombatant(state: BattleState, id: CombatantId) {
  const combatant = state.combatants.get(id);
  if (combatant === undefined) {
    throw new Error(`Expected combatant ${id}.`);
  }
  return combatant;
}

function channelDivinityUsesRemaining(
  state: BattleState,
  session: BattleRuntimeSession,
): number {
  return usesRemaining(state, session, clericChannelDivinityUnitId);
}

function usesRemaining(
  state: BattleState,
  session: BattleRuntimeSession,
  unitId: string,
): number {
  const actor = state.combatants.get(spellCasterId);
  const resourcePoolRef = session.context.characters
    .get(spellCasterId)
    ?.resourceOwnership.find(
      (ownership) => ownership.unit.id === unitId,
    )?.resourcePoolRef;
  if (actor?.origin.kind !== "character" || resourcePoolRef === undefined) {
    throw new Error(`Expected the Cleric's ${unitId}.`);
  }
  const resource = actor.origin.resources.find(
    (candidate) => candidate.resourcePoolRef === resourcePoolRef,
  );
  if (resource === undefined || !("usesRemaining" in resource)) {
    throw new Error("Expected a use count.");
  }
  return Number(resource.usesRemaining);
}

function withState(
  session: BattleRuntimeSession,
  state: BattleState,
): BattleRuntimeSession {
  return battleRuntimeSessionForTest({ context: session.context, state });
}
