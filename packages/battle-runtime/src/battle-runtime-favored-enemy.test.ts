import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { battleProcedureExecutionRefForTest } from "./battle-runtime.test-support.ts";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-CLASS-PALADINS-SMITE paladin_paladins_smite
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-after-hit-damage spell.invocation-marked-damage-rider
import { describe, expect, test } from "vitest";
import { spellProcedureExecutionRegistry } from "./battle-reducer/spell-procedure-profiles/execution-composition.ts";
import { spellProcedureExecutionFor } from "./battle-reducer/spell-procedure-profiles/execution-registry.ts";
import { characterSpellProcedure } from "./character-execution-admission.ts";
import {
  characterBattleResourceInitFromAdmissionInput,
  unitIsSupportedClassFeatureSpellFreeCastResource,
  classFeatureSpellFreeCastGrantsForUnit,
  characterBattleResourceForUnit,
} from "./character-battle-resources.ts";
import type {
  BattleRuntimeSession,
  BattleState,
  CombatantId,
} from "./battle-runtime.test-support.ts";
import {
  attackDamageDispositionFill,
  attackDamageSpellUseHoles,
  attackRollFill,
  attackTargetFill,
  battleId,
  characterBattleResourceIsUnlimited,
  characterBattleResourceIsUseCount,
  characterBattleResourceSupportedForUnit,
  characterSeed,
  characterSpellInvocationRefForProcedureRefForTest,
  spellAccessFreeCastSpellInvocationRef,
  damageRollFillWithGroups,
  discoverBattleActs,
  elapsedTimeTicks,
  fighterAttackSubject,
  fighterId,
  findAct,
  findHole,
  goblinId,
  paladinsSmiteResource,
  rangerFavoredEnemyResource,
  collectedAbilityCheckRollMode,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  resourceCount,
  snapshotBattle,
  spellFillSet,
  spellRecord,
  spellSlotInvocationRef,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
  unitLibrary,
  withAttackDamageUseDecisions,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";

describe("battle runtime: Favored Enemy", () => {
  test("Favored Enemy casts Hunter's Mark without expending a Spell Slot", () => {
    const favoredEnemy = rangerFavoredEnemyResource();
    const session = startBattleSessionRight({
      battleId: battleId("battle-favored-enemy-hunters-mark"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "ranger", level: 1 }],
          resources: [favoredEnemy],
          spellcasting: {
            ...wizardSpellcasting({
              preparedSpells: [],
              spellSlots: [{ spellLevel: 1, count: 1 }],
            }),
            featurePreparedSpells: [
              {
                sourceUnitId:
                  characterBattleResourceInitFromAdmissionInput(favoredEnemy)
                    .unit.id,
                spell: spellRecord("hunters_mark"),
              },
            ],
            spellcastingSource: {
              tag: "classSpellcasting",
              className: "ranger",
              abilityModifier: 3,
            },
          },
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;
    const subject = {
      tag: "bonusActionSpell" as const,
      actorId: fighterId,
      invocation: spellAccessFreeCastSpellInvocationRef(
        "hunters_mark",
        characterResourcePoolRefForUnit(
          session,
          fighterId,
          "ranger_favored_enemy",
        ),
        "markedDamageRider",
      ),
      mode: { tag: "cast" as const },
    };
    const act = findAct(session, subject);
    if (act.subject.tag !== "bonusActionSpell") {
      throw new Error("Expected Favored Enemy bonus-action spell subject.");
    }
    const markTarget = findHole(act.initialHoles, "targetChoice");
    const marked = requireResolved(
      resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [
          targetFill(markTarget, goblinId, [
            {
              kind: "spellTarget",
              casterId: fighterId,
              targetId: goblinId,
              sourceProcedureRef: act.subject.procedureRef,
            },
          ]),
        ],
      }),
    );
    const markedSession = battleRuntimeSessionForTest({
      ...session,
      state: marked.state,
    });
    const ranger = markedSession.state.combatants.get(fighterId);

    expect(ranger?.origin.kind).toBe("character");
    if (ranger?.origin.kind !== "character") {
      throw new Error("Expected Ranger caster.");
    }
    expect(
      characterResourceForUnit(markedSession, fighterId, "ranger_favored_enemy")
        ?.usesRemaining,
    ).toBe(resourceCount(1));
    expect(ranger.origin.spellcasting?.spellSlots).toEqual([
      { slotPool: "spellcasting", spellLevel: 1, count: 1, expended: 0 },
    ]);
    expect(
      markedSession.state.currentTurnResources.spellSlotUsesThisTurn.some(
        (use) => use.kind === "committed",
      ),
    ).toBe(false);
    expect(
      markedSession.state.currentTurnResources.levelOnePlusSpellCastsThisTurn,
    ).toContain(fighterId);
    expect(ranger.concentration).toEqual({
      sourceProcedureRef: expect.any(String),
      effectKind: "spellEffect",
    });
    expect(ranger.activeEffects).toEqual([
      expect.objectContaining({
        kind: "spellMarkedDamageRider",
        targetCombatantId: goblinId,
        expiresAt: {
          kind: "concentration",
          combatantId: fighterId,
          durationTicks: elapsedTimeTicks(600),
        },
      }),
    ]);
    expect(
      collectedAbilityCheckRollMode(markedSession.state, fighterId, "wis", {
        skill: "survival",
        targetId: goblinId,
      }),
    ).toBe("advantage");
  });

  test("stale Favored Enemy Hunter's Mark free-cast resolution preserves turn resources and Concentration", () => {
    const favoredEnemy = rangerFavoredEnemyResource();
    const session = startBattleSessionRight({
      battleId: battleId("battle-favored-enemy-stale-hunters-mark"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "ranger", level: 1 }],
          resources: [favoredEnemy],
          spellcasting: {
            ...wizardSpellcasting({
              preparedSpells: [],
              spellSlots: [{ spellLevel: 1, count: 1 }],
            }),
            featurePreparedSpells: [
              {
                sourceUnitId:
                  characterBattleResourceInitFromAdmissionInput(favoredEnemy)
                    .unit.id,
                spell: spellRecord("hunters_mark"),
              },
            ],
            spellcastingSource: {
              tag: "classSpellcasting",
              className: "ranger",
              abilityModifier: 3,
            },
          },
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;
    const subject = {
      tag: "bonusActionSpell" as const,
      actorId: fighterId,
      invocation: spellAccessFreeCastSpellInvocationRef(
        "hunters_mark",
        characterResourcePoolRefForUnit(
          session,
          fighterId,
          "ranger_favored_enemy",
        ),
        "markedDamageRider",
      ),
      mode: { tag: "cast" as const },
    };
    const act = findAct(session, subject);
    if (act.subject.tag !== "bonusActionSpell") {
      throw new Error("Expected Hunter's Mark Bonus Action spell.");
    }
    const markTarget = findHole(act.initialHoles, "targetChoice");
    const ranger = state.combatants.get(fighterId);
    if (ranger?.origin.kind !== "character") {
      throw new Error("Expected Ranger caster.");
    }
    if (act.subject.tag !== "bonusActionSpell") {
      throw new Error("Expected bound Favored Enemy Bonus Action spell.");
    }
    const invocation = characterSpellProcedure(
      ranger.origin.execution,
      act.subject.procedureRef,
    );
    if (
      invocation === undefined ||
      invocation.procedure !== "markedDamageRider" ||
      invocation.resource.tag !== "spellAccessFreeCast"
    ) {
      throw new Error("Expected Favored Enemy Hunter's Mark invocation.");
    }
    const existingConcentration = {
      sourceProcedureRef: battleProcedureExecutionRefForTest(
        String("existing_concentration"),
      ),
      effectKind: "spellEffect",
    } as const;
    const favoredEnemyResource = characterResourceForUnit(
      session,
      fighterId,
      "ranger_favored_enemy",
    );
    if (
      favoredEnemyResource === undefined ||
      !characterBattleResourceIsUseCount(favoredEnemyResource) ||
      characterBattleResourceIsUnlimited(favoredEnemyResource)
    ) {
      throw new Error("Expected Favored Enemy to be a limited resource.");
    }
    const staleState: BattleState = {
      ...state,
      combatants: new Map(state.combatants).set(fighterId, {
        ...ranger,
        concentration: existingConcentration,
        origin: {
          ...ranger.origin,
          resources: [
            { ...favoredEnemyResource, usesRemaining: resourceCount(0) },
            ...ranger.origin.resources.filter(
              (resource) => resource !== favoredEnemyResource,
            ),
          ],
        },
      }),
    };
    const staleSnapshot = snapshotBattle(staleState);
    const fills = [
      targetFill(markTarget, goblinId, [
        {
          kind: "spellTarget",
          casterId: fighterId,
          targetId: goblinId,
          sourceProcedureRef: act.subject.procedureRef,
        },
      ]),
    ];
    const fillSet = spellFillSet(
      fills,
      invocation,
      act.subject.procedureRef,
      fighterId,
      staleState,
    );
    if (fillSet.tag === "invalid") {
      throw new Error(fillSet.message);
    }

    const executionRegistry = spellProcedureExecutionRegistry();
    const result = spellProcedureExecutionFor(
      executionRegistry,
      invocation.procedure,
    ).resolve({
      input: {
        state: staleState,
        subject: act.subject,
        fills,
      },
      actorId: fighterId,
      invocation,
      fillSet,
    });

    expect(result).toMatchObject({ tag: "invalid", reason: "staleSubject" });
    expect(result.snapshot).toEqual(staleSnapshot);
    expect(staleState.currentTurnResources.currentHasBonusAction).toBe(true);
    expect(staleState.combatants.get(fighterId)?.concentration).toEqual(
      existingConcentration,
    );
  });

  test.each([
    [1, 2],
    [4, 2],
    [5, 3],
    [8, 3],
    [9, 4],
    [12, 4],
    [13, 5],
    [16, 5],
    [17, 6],
    [20, 6],
  ])(
    "Favored Enemy starts with %i Ranger levels and %i free casts",
    (level, count) => {
      const session = startBattleSessionRight({
        battleId: battleId("battle-favored-enemy-long-rest-cap"),
        combatants: [
          characterSeed({
            initiative: 20,
            classLevels: [{ className: "ranger", level }],
            resources: [rangerFavoredEnemyResource()],
          }),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      });
      const ranger = session.state.combatants.get(fighterId);

      expect(ranger?.origin.kind).toBe("character");
      if (ranger?.origin.kind !== "character") {
        throw new Error("Expected Ranger caster.");
      }
      expect(
        characterResourceForUnit(session, fighterId, "ranger_favored_enemy")
          ?.usesRemaining,
      ).toBe(resourceCount(count));
    },
  );

  test("Favored Enemy free-cast support requires Hunter's Mark grant identity", () => {
    const favoredEnemy = unitLibrary.requireUnit("ranger_favored_enemy");
    if (
      favoredEnemy.kind !== "class_feature" ||
      favoredEnemy.mechanics.family !== "passive"
    ) {
      throw new Error("Expected Ranger Favored Enemy passive class feature.");
    }
    const mismatchedFreeCast = {
      ...favoredEnemy,
      mechanics: {
        ...favoredEnemy.mechanics,
        grants: favoredEnemy.mechanics.grants.map((grant) =>
          grant.kind === "grant_spell_free_casts"
            ? { ...grant, spellId: parseUnitId("magic_missile") }
            : grant,
        ),
      },
    };

    expect(unitIsSupportedClassFeatureSpellFreeCastResource(favoredEnemy)).toBe(
      true,
    );
    expect(
      unitIsSupportedClassFeatureSpellFreeCastResource(mismatchedFreeCast),
    ).toBe(false);
    expect(characterBattleResourceSupportedForUnit(mismatchedFreeCast)).toBe(
      false,
    );
  });

  test("free-cast resource admission consumes authored counts and rejects ambiguous resources", () => {
    const feature = unitLibrary.requireUnit("ranger_favored_enemy");
    if (
      feature.kind !== "class_feature" ||
      feature.mechanics.family !== "passive"
    ) {
      throw new Error("Expected passive free-cast resource fixture");
    }
    const renamed = {
      ...feature,
      id: parseUnitId("synthetic_prepared_free_cast"),
      name: "Synthetic Prepared Free Cast",
      provenance: {
        kind: "synthetic-test" as const,
        section: "Synthetic/Prepared Free Cast",
      },
      mechanics: {
        ...feature.mechanics,
        grants: feature.mechanics.grants.map((grant) =>
          grant.kind === "grant_spell_free_casts"
            ? { ...grant, count: 7 }
            : grant,
        ),
      },
    };
    expect(
      classFeatureSpellFreeCastGrantsForUnit(renamed)?.freeCastGrant.count,
    ).toBe(7);
    expect(characterBattleResourceForUnit(renamed)).toMatchObject({
      kind: "use_count",
      cap: { kind: "threshold_tiers", axis: "class", base: 7 },
    });
    const duplicateGrants = {
      ...feature,
      mechanics: {
        ...feature.mechanics,
        grants: [...feature.mechanics.grants, ...feature.mechanics.grants],
      },
    };
    expect(
      unitIsSupportedClassFeatureSpellFreeCastResource(duplicateGrants),
    ).toBe(false);
    const shortRest = {
      ...feature,
      mechanics: {
        ...feature.mechanics,
        grants: feature.mechanics.grants.map((grant) =>
          grant.kind === "grant_spell_free_casts"
            ? { ...grant, resetCadence: "short_or_long_rest" as const }
            : grant,
        ),
      },
    };
    expect(unitIsSupportedClassFeatureSpellFreeCastResource(shortRest)).toBe(
      false,
    );
  });

  test("Favored Enemy falls back to normal Hunter's Mark Spell Slot casting when free casts are exhausted", () => {
    const favoredEnemy = rangerFavoredEnemyResource({ usesRemaining: 0 });
    const session = startBattleSessionRight({
      battleId: battleId("battle-favored-enemy-hunters-mark-slot-fallback"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "ranger", level: 1 }],
          resources: [favoredEnemy],
          spellcasting: {
            ...wizardSpellcasting({
              preparedSpells: [],
              spellSlots: [{ spellLevel: 1, count: 1 }],
            }),
            featurePreparedSpells: [
              {
                sourceUnitId:
                  characterBattleResourceInitFromAdmissionInput(favoredEnemy)
                    .unit.id,
                spell: spellRecord("hunters_mark"),
              },
            ],
            spellcastingSource: {
              tag: "classSpellcasting",
              className: "ranger",
              abilityModifier: 3,
            },
          },
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });

    expect(
      discoverBattleActs(session).some(
        (candidate) =>
          candidate.subject.tag === "bonusActionSpell" &&
          battleActSpellPresentation(candidate)?.invocation.tag ===
            "spellAccessFreeCast" &&
          battleActSpellPresentation(candidate)?.invocation.spellId ===
            "hunters_mark",
      ),
    ).toBe(false);

    const subject = {
      tag: "bonusActionSpell" as const,
      actorId: fighterId,
      invocation: spellSlotInvocationRef(
        "hunters_mark",
        1,
        "markedDamageRider",
      ),
      mode: { tag: "cast" as const },
    };
    const act = findAct(session, subject);
    if (act.subject.tag !== "bonusActionSpell") {
      throw new Error("Expected Hunter's Mark Bonus Action spell.");
    }
    const markTarget = findHole(act.initialHoles, "targetChoice");
    const marked = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          targetFill(markTarget, goblinId, [
            {
              kind: "spellTarget",
              casterId: fighterId,
              targetId: goblinId,
              sourceProcedureRef: act.subject.procedureRef,
            },
          ]),
        ],
      }),
    );
    const markedSession = battleRuntimeSessionForTest({
      ...session,
      state: marked.state,
    });
    const ranger = markedSession.state.combatants.get(fighterId);

    expect(ranger?.origin.kind).toBe("character");
    if (ranger?.origin.kind !== "character") {
      throw new Error("Expected Ranger caster.");
    }
    expect(
      characterResourceForUnit(markedSession, fighterId, "ranger_favored_enemy")
        ?.usesRemaining,
    ).toBe(resourceCount(0));
    expect(ranger.origin.spellcasting?.spellSlots).toEqual([
      { slotPool: "spellcasting", spellLevel: 1, count: 1, expended: 1 },
    ]);
    expect(
      markedSession.state.currentTurnResources.spellSlotUsesThisTurn.some(
        (use) => use.kind === "committed",
      ),
    ).toBe(true);
  });
});

describe("battle runtime: Paladin's Smite", () => {
  test("Paladin's Smite casts Divine Smite after a melee hit without expending a Spell Slot", () => {
    const paladinsSmite = paladinsSmiteResource();
    const session = paladinsSmiteBattleSession(paladinsSmite);
    const hit = paladinLongswordHit(session, session.state);
    const freeCast = hit.offeredSmites.find(
      (smite) => smite.invocation.tag === "spellAccessFreeCast",
    );
    if (freeCast === undefined) {
      throw new Error("Expected Paladin's Smite free-cast use.");
    }
    expect(freeCast.invocation).toEqual(
      spellAccessFreeCastSpellInvocationRef(
        "divine_smite",
        characterResourcePoolRefForUnit(
          session,
          fighterId,
          "paladin_paladins_smite",
        ),
        "afterHitDamage",
      ),
    );

    const afterSmite = withAttackDamageUseDecisions(
      { state: hit.state, subject: hit.subject, fills: hit.fills },
      [freeCast.useRef],
    );
    if (afterSmite.result.tag !== "needsHoles") {
      throw new Error("Expected Paladin's Smite to leave the damage roll.");
    }
    const damage = findHole(
      battleResolutionHolesForTest(afterSmite.result),
      "rolledDice",
    );
    expect(damage).toEqual(
      expect.objectContaining({
        spellWeaponDamageRiders: [
          expect.objectContaining({
            sourceProcedureRef: expect.any(String),
            damage: {
              expr: { dice: 2, dieSize: 8 },
              damageType: "radiant",
            },
          }),
        ],
      }),
    );

    const damageFills = [
      ...afterSmite.fills,
      damageRollFillWithGroups(damage, [[4], [3, 4]]),
    ];
    const disposition = requireHole(
      resolveBattleSubject({
        state: hit.state,
        subject: hit.subject,
        fills: damageFills,
      }),
      "attackDamageDisposition",
    );
    const resolved = requireResolved(
      resolveBattleSubject({
        state: hit.state,
        subject: hit.subject,
        fills: [
          ...damageFills,
          attackDamageDispositionFill(disposition, { kind: "ordinaryDamage" }),
        ],
      }),
    );
    const paladin = resolved.state.combatants.get(fighterId);
    expect(paladin?.origin.kind).toBe("character");
    if (paladin?.origin.kind !== "character") {
      throw new Error("Expected Paladin caster.");
    }
    const resourcePoolRef = session.context.characters
      .get(fighterId)
      ?.resourceOwnership.find(
        (resource) => resource.unit.id === "paladin_paladins_smite",
      )?.resourcePoolRef;
    const paladinsSmiteResourceState = paladin.origin.resources.find(
      (resource) => resource.resourcePoolRef === resourcePoolRef,
    );
    if (
      paladinsSmiteResourceState === undefined ||
      !characterBattleResourceIsUseCount(paladinsSmiteResourceState) ||
      characterBattleResourceIsUnlimited(paladinsSmiteResourceState)
    ) {
      throw new Error("Expected Paladin's Smite limited resource state.");
    }
    expect(paladinsSmiteResourceState.usesRemaining).toBe(resourceCount(0));
    expect(paladin.origin.spellcasting?.spellSlots).toEqual([
      { slotPool: "spellcasting", spellLevel: 1, count: 1, expended: 0 },
    ]);
    expect(
      resolved.state.currentTurnResources.spellSlotUsesThisTurn.some(
        (use) => use.kind === "committed",
      ),
    ).toBe(false);
    expect(
      resolved.state.currentTurnResources.levelOnePlusSpellCastsThisTurn,
    ).toContain(fighterId);
  });

  test("Paladin's Smite falls back to ordinary Divine Smite Spell Slot casting when the free cast is exhausted", () => {
    const session = paladinsSmiteBattleSession(
      paladinsSmiteResource({ usesRemaining: 0 }),
    );
    const hit = paladinLongswordHit(session, session.state);

    expect(
      hit.offeredSmites.map((smite) => [
        smite.invocation.tag,
        smite.invocation.spellId,
      ]),
    ).toEqual([["spellSlot", "divine_smite"]]);
  });

  test("Paladin's Smite free cast remains available after a Spell Slot use without offering slot Smite", () => {
    const session = paladinsSmiteBattleSession(paladinsSmiteResource());
    const baseState = session.state;
    const state: BattleState = {
      ...baseState,
      currentTurnResources: {
        ...baseState.currentTurnResources,
        spellSlotUsesThisTurn: [{ kind: "committed", combatantId: fighterId }],
        levelOnePlusSpellCastsThisTurn: [fighterId],
      },
    };
    const hit = paladinLongswordHit(session, state);

    expect(
      hit.offeredSmites.map((smite) => [
        smite.invocation.tag,
        smite.invocation.spellId,
      ]),
    ).toEqual([["spellAccessFreeCast", "divine_smite"]]);
  });

  test("Paladin's Smite and a Spell Slot Divine Smite are not both cast at one hit", () => {
    const session = paladinsSmiteBattleSession(paladinsSmiteResource());
    const hit = paladinLongswordHit(session, session.state);
    expect(hit.offeredSmites).toHaveLength(2);

    expect(
      withAttackDamageUseDecisions(
        { state: hit.state, subject: hit.subject, fills: hit.fills },
        hit.offeredSmites.map((smite) => smite.useRef),
      ).result,
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("Paladin's Smite free-cast support requires Divine Smite grant identity", () => {
    const paladinsSmite = unitLibrary.requireUnit("paladin_paladins_smite");
    if (
      paladinsSmite.kind !== "class_feature" ||
      paladinsSmite.mechanics.family !== "passive"
    ) {
      throw new Error("Expected Paladin's Smite passive class feature.");
    }
    const mismatchedFreeCast = {
      ...paladinsSmite,
      mechanics: {
        ...paladinsSmite.mechanics,
        grants: paladinsSmite.mechanics.grants.map((grant) =>
          grant.kind === "grant_spell_free_casts"
            ? { ...grant, spellId: parseUnitId("magic_missile") }
            : grant,
        ),
      },
    };

    expect(characterBattleResourceSupportedForUnit(mismatchedFreeCast)).toBe(
      false,
    );
  });
});

function paladinsSmiteBattleSession(
  resource: ReturnType<typeof paladinsSmiteResource>,
) {
  return startBattleSessionRight({
    battleId: battleId("battle-paladins-smite-divine-smite"),
    combatants: [
      characterSeed({
        initiative: 20,
        classLevels: [{ className: "paladin", level: 2 }],
        resources: [resource],
        spellcasting: {
          ...wizardSpellcasting({
            preparedSpells: [],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
          featurePreparedSpells: [
            {
              sourceUnitId:
                characterBattleResourceInitFromAdmissionInput(resource).unit.id,
              spell: spellRecord("divine_smite"),
            },
          ],
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "paladin",
            abilityModifier: 3,
          },
        },
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
}

/**
 * The Paladin's Longsword hit on the Goblin, the fills that got it there, and
 * the Divine Smite castings the hit offers to join its damage.
 */
function paladinLongswordHit(
  session: BattleRuntimeSession,
  state: BattleState,
) {
  const subject = paladinLongswordAttackSubject(state);
  const target = findHole(findAct(state, subject).initialHoles, "targetChoice");
  const targetFillValue = attackTargetFill(target, fighterId, goblinId);
  const roll = requireHole(
    resolveBattleSubject({ state, subject, fills: [targetFillValue] }),
    "attackRoll",
  );
  const fills = [
    targetFillValue,
    attackRollFill(roll, { total: 15, naturalD20: 10 }),
  ];
  const afterHit = resolveBattleSubject({ state, subject, fills });
  const offeredSmites = attackDamageSpellUseHoles(afterHit).map((hole) => ({
    useRef: hole.useRef,
    invocation: characterSpellInvocationRefForProcedureRefForTest(
      battleRuntimeSessionForTest({ state, context: session.context }),
      hole.actorId,
      hole.useRef,
    ),
  }));
  return { state, subject, fills, offeredSmites };
}

function paladinLongswordAttackSubject(state: BattleState) {
  return fighterAttackSubject(state, "Longsword");
}

function characterResourceForUnit(
  session: BattleRuntimeSession,
  actorId: CombatantId,
  unitId: string,
) {
  const resourcePoolRef = session.context.characters
    .get(actorId)
    ?.resourceOwnership.find(
      (ownership) => ownership.unit.id === unitId,
    )?.resourcePoolRef;
  const actor = session.state.combatants.get(actorId);
  const resource =
    actor?.origin.kind === "character"
      ? actor.origin.resources.find(
          (candidate) => candidate.resourcePoolRef === resourcePoolRef,
        )
      : undefined;
  return resource !== undefined && characterBattleResourceIsUseCount(resource)
    ? resource
    : undefined;
}

function characterResourcePoolRefForUnit(
  session: BattleRuntimeSession,
  actorId: CombatantId,
  unitId: string,
) {
  const resource = characterResourceForUnit(session, actorId, unitId);
  if (resource === undefined) {
    throw new Error(`Expected character resource for ${unitId}.`);
  }
  return resource.resourcePoolRef;
}
import { unitId as parseUnitId } from "@dnd/shared/game-facts";
