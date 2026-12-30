// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-soundless-area
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.metamagic-cast-component-suppression
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SOUNDLESS_AREA
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { Hp } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  antimagicFieldFill,
  atNextTurnOf,
  castSilence,
  onlySilence,
  reportInside,
  requireSettled,
  silenceBattle,
  silenceFill,
  silencedBy,
  sorceryPointsLeft,
  subtleSorcerer,
  withSilence,
} from "./soundless-area.test-support.ts";
import { soundlessAreas } from "./battle-reducer/soundless-area.ts";
import { SOUNDLESS_AREA_CAST_MESSAGE } from "./battle-reducer/soundless-area-spellcasting.ts";
import { combatantConditions } from "./battle-reducer/combatant-conditions.ts";
import { removeCombatantsFromBattle } from "./battle-reducer/combatant-removal.ts";
import { SUBTLE_METAMAGIC_EFFECT_KIND } from "./battle-reducer/metamagic.ts";
import { supportedSpellActs } from "./battle-reducer/supported-spell-acts.ts";
import {
  assertBattleSnapshotCodecRoundTripForTest,
  attackDamageSpellUseHoles,
  battleEffectExecutionRefForTest,
  interruptDecisionFill,
  requireResolved,
  spellTargetAllocationFill,
} from "./battle-runtime.test-support.ts";
import {
  CALL_LIGHTNING_TARGET_FAILS,
  callLightningBoltAct,
  callLightningCasterTurnAfter,
  callLightningCloudFill,
  callLightningSaveFill,
} from "./call-lightning.test-support.ts";
import { submitToBattle } from "./battle-play.test-support.ts";
import { withState } from "./confusion.test-support.ts";
import { battleAreaId, combatantId, type CombatantId } from "./identity.ts";
import {
  SPELL_CAST_REACTION_FACTS_HOLE_ID,
  type BattleFill,
  type BattleRuntimeSession,
  type BattleState,
} from "./index.ts";
import { advanceToActorNextTurnForTest } from "./spell-effect-fixture.test-support.ts";
import {
  castingAction,
  longCastingActorId,
  longCastingBattle,
  longCastingReactorId,
} from "./long-casting-lifecycle.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
  requireResultHole,
  weaponAttackSubject,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  counterspellSeesCasterFact,
  counterspellTargetSpellcasting,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  bonusSpellAct,
  maybeBonusSpellAct,
  maybeSpellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  bonusActionDashSpellAct,
  discoverBattleActCandidates,
  requireCombatant,
  requireHole,
  resolveBattleSubject,
  spellAct,
  spellCasterId,
  spellRecord,
  spellTargetId,
} from "./unit-profile-admission.test-support.ts";

const CAST_REFUSED = {
  tag: "invalid",
  reason: "staleSubject",
  message: SOUNDLESS_AREA_CAST_MESSAGE,
} as const;

function deafened(state: BattleState, creatureId: CombatantId): boolean {
  return hasCondition(
    combatantConditions(state, requireCombatant(state, creatureId)),
    "deafened",
  );
}

/** What a Shatter whose save the target fails, for 9 Thunder, costs it. */
function hitPointsLostToShatter(session: BattleRuntimeSession): number {
  const act = spellAct({ session, spellId: "shatter", slotLevel: 2 });
  const saves = {
    kind: "savingThrowOutcome",
    holeId: requireHole(act.initialHoles, "savingThrowOutcome").holeId,
    value: {
      area: {
        kind: "pointOriginSphereObjectDamageArea",
        originAnchor: { kind: "combatant", combatantId: spellTargetId },
        affectedTargetIds: [spellTargetId],
        nonmagicalUnattendedObjectDamageFacts: [],
      },
      outcomes: [
        { targetId: spellTargetId, succeeded: false, withoutRoll: true },
      ],
    },
  } as const;
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state: session.state, subject: act.subject, fills });
  const damage = requireResultHole(resolve([saves]), "rolledDice");
  const { state } = requireResolved(
    resolve([saves, damageRollFillWithGroups(damage, [[3, 3, 3]])]),
  );
  return (
    Number(requireCombatant(session.state, spellTargetId).hp) -
    Number(requireCombatant(state, spellTargetId).hp)
  );
}

describe("a creature entirely inside a soundless area", () => {
  test("is Deafened and immune to Thunder damage", () => {
    const battle = silenceBattle(["shatter"], {
      targetHp: Hp(20),
      targetMaxHp: Hp(20),
    });
    const outside = withSilence(battle, []);
    const inside = withSilence(battle, [spellTargetId]);
    expect(deafened(outside.state, spellTargetId)).toBe(false);
    expect(deafened(inside.state, spellTargetId)).toBe(true);
    expect(deafened(inside.state, spellCasterId)).toBe(false);
    expect(hitPointsLostToShatter(outside)).toBe(9);
    expect(hitPointsLostToShatter(inside)).toBe(0);
  });

  test("shows the condition in the snapshot", () => {
    const { checkpoint: snapshot } = requireSettled(
      castSilence(silenceBattle(), { insideIds: [spellTargetId] }),
    ).resolution.envelope;
    expect(
      snapshot.combatants.map(({ combatantId: id, conditions }) => [
        id,
        conditions.includes("deafened"),
      ]),
    ).toEqual([
      [spellCasterId, false],
      [spellTargetId, true],
    ]);
    assertBattleSnapshotCodecRoundTripForTest(snapshot);
  });

  test("still takes other damage", () => {
    const session = withSilence(silenceBattle(["magic_missile"]), [
      spellTargetId,
    ]);
    const act = spellAct({ session, spellId: "magic_missile", slotLevel: 1 });
    const allocation = spellTargetAllocationFill(
      requireHole(act.initialHoles, "spellTargetAllocation"),
      [{ targetId: spellTargetId, count: 3 }],
      spellCasterId,
    );
    const resolve = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills,
      });
    const damage = requireResultHole(resolve([allocation]), "rolledDice");
    const { state } = requireResolved(
      resolve([allocation, damageRollFillWithGroups(damage, [[1, 1, 1]])]),
    );
    expect(
      Number(requireCombatant(session.state, spellTargetId).hp) -
        Number(requireCombatant(state, spellTargetId).hp),
    ).toBe(6);
  });
});

describe("casting inside a soundless area", () => {
  const battle = silenceBattle([
    "command",
    "expeditious_retreat",
    "misty_step",
  ]);
  const outside = withSilence(battle, []);
  const inside = requireSettled(reportInside(outside, [spellCasterId])).session;

  test("a Magic action spell with a Verbal component isn't offered, and is refused", () => {
    const { subject } = spellAct({ session: outside, spellId: "command" });
    expect(
      maybeSpellAct({ session: inside, spellId: "command" }),
    ).toBeUndefined();
    expect(
      resolveBattleSubject({ state: inside.state, subject, fills: [] }),
    ).toMatchObject(CAST_REFUSED);
  });

  test("nor is it readied", () => {
    const { subject } = spellAct({ session: outside, spellId: "command" });
    const readied = {
      ...subject,
      mode: { tag: "ready", trigger: "spellCast" },
    } as const;
    expect(
      discoverBattleActCandidates(inside.state).filter(
        (act) =>
          act.subject.tag === "actionSpell" && act.subject.mode.tag === "ready",
      ),
    ).toEqual([]);
    expect(
      resolveBattleSubject({
        state: inside.state,
        subject: readied,
        fills: [],
      }),
    ).toMatchObject(CAST_REFUSED);
  });

  test("a Bonus Action spell with a Verbal component isn't offered, and is refused", () => {
    const step = { spellId: "misty_step" };
    const { subject } = bonusSpellAct({ session: outside, ...step });
    expect(maybeBonusSpellAct({ session: inside, ...step })).toBeUndefined();
    expect(
      resolveBattleSubject({ state: inside.state, subject, fills: [] }),
    ).toMatchObject(CAST_REFUSED);
  });

  test("Expeditious Retreat, cast as its Dash is taken, is refused", () => {
    const { subject } = bonusActionDashSpellAct({
      session: outside,
      spellId: "expeditious_retreat",
    });
    expect(
      resolveBattleSubject({ state: inside.state, subject, fills: [] }),
    ).toMatchObject(CAST_REFUSED);
    expect(
      discoverBattleActCandidates(inside.state).map((act) => act.subject),
    ).not.toContainEqual(subject);
  });

  test("a spell without a Verbal component is still cast", () => {
    const session = withSilence(silenceBattle(["hypnotic_pattern"]), [
      spellCasterId,
    ]);
    const act = spellAct({ session, spellId: "hypnotic_pattern" });
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [],
      }),
    ).toMatchObject({ tag: "needsHoles" });
  });

  test("a smite isn't offered at the hit", () => {
    const smitesOffered = (insideIds: readonly CombatantId[]) => {
      const session = withSilence(
        silenceBattle(["divine_smite"], {
          attack: zeroAbilityWeaponAttack("weapon_longsword"),
          spellSlots: [{ spellLevel: 2, count: 2 }],
        }),
        insideIds,
      );
      const { state } = session;
      const subject = weaponAttackSubject(session, "Longsword");
      const target = attackTargetFill(
        requireResultHole(
          resolveBattleSubject({ state, subject, fills: [] }),
          "targetChoice",
        ),
        spellCasterId,
        spellTargetId,
      );
      const roll = attackRollFill(
        requireResultHole(
          resolveBattleSubject({ state, subject, fills: [target] }),
          "attackRoll",
        ),
        { total: 15, naturalD20: 10 },
      );
      return attackDamageSpellUseHoles(
        resolveBattleSubject({ state, subject, fills: [target, roll] }),
      ).length;
    };
    expect(smitesOffered([])).toBe(1);
    expect(smitesOffered([spellCasterId])).toBe(0);
  });

  test("a spell with a long casting time is neither started nor continued", () => {
    const { state } = longCastingBattle({ counterspell: true });
    const started = requireResolved(
      resolveBattleSubject({
        state,
        subject: castingAction(state).subject,
        fills: [
          {
            kind: "targetSpatialFacts",
            holeId: SPELL_CAST_REACTION_FACTS_HOLE_ID,
            spatialFacts: [],
          },
        ],
      }),
    ).state;
    const nextTurn = advanceToActorNextTurnForTest(started, longCastingActorId);
    for (const battleState of [state, nextTurn]) {
      const { subject } = castingAction(battleState);
      const silenced = silencedBy(battleState, longCastingReactorId, [
        longCastingActorId,
      ]);
      expect(
        discoverBattleActCandidates(silenced).map((act) => act.subject),
      ).not.toContainEqual(subject);
      expect(
        resolveBattleSubject({ state: silenced, subject, fills: [] }).tag,
      ).toBe("invalid");
    }
  });

  test("an ongoing spell's later Magic actions aren't casting", () => {
    const session = silenceBattle(["call_lightning"]);
    const cast = spellAct({
      session,
      spellId: "call_lightning",
      slotLevel: 3,
    });
    const cloud = callLightningCloudFill(
      requireHole(cast.initialHoles, "spellAreaChoice"),
      battleAreaId("storm-cloud"),
    );
    const resolve = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: session.state,
        subject: cast.subject,
        fills,
      });
    const saves = callLightningSaveFill(
      requireResultHole(resolve([cloud]), "savingThrowOutcome"),
      CALL_LIGHTNING_TARGET_FAILS,
    );
    const damage = requireResultHole(resolve([cloud, saves]), "rolledDice");
    const later = callLightningCasterTurnAfter(
      requireResolved(
        resolve([cloud, saves, damageRollFillWithGroups(damage, [[1, 1, 1]])]),
      ).state,
    );
    const silenced = silencedBy(later, spellTargetId, [spellCasterId]);
    expect(callLightningBoltAct(silenced)).toBeDefined();
  });
});

type ReactionChoice = Extract<
  Parameters<typeof interruptDecisionFill>[1],
  { readonly kind: "resolve" }
>["choice"];

/** Magic Missile cast at the target, and what the target can answer with. */
function missilesAt(
  session: BattleRuntimeSession,
  facts: readonly BattleFill[] = [],
) {
  const act = spellAct({ session, spellId: "magic_missile", slotLevel: 1 });
  const result = submitToBattle(session, null, {
    kind: "ordinarySubject",
    subject: act.subject,
    fills: [
      spellTargetAllocationFill(
        requireHole(act.initialHoles, "spellTargetAllocation"),
        [{ targetId: spellTargetId, count: 3 }],
        spellCasterId,
      ),
      ...facts,
    ],
  });
  if (result.tag !== "needsHoles") throw new Error("Expected holes.");
  const { envelope, session: asked } = result.resolution;
  const window =
    envelope.frontier.kind === "interruptDecision" ? envelope.frontier : null;
  return {
    choices: window?.choices ?? [],
    decide: (choice: ReactionChoice) => {
      if (window === null) throw new Error("Expected a Reaction window.");
      return submitToBattle(asked, result.transaction, {
        kind: "interruptDecision",
        fill: interruptDecisionFill(window.decisionHole, {
          kind: "resolve",
          responderId: spellTargetId,
          choice,
        }),
      });
    },
  };
}

describe("Reactions inside a soundless area", () => {
  const battle = silenceBattle(["magic_missile"], {
    targetSpellcasting: {
      ...counterspellTargetSpellcasting(),
      preparedSpells: [spellRecord("shield"), spellRecord("counterspell")],
      spellSlots: [{ spellLevel: 3, count: 1 }],
    },
  });
  const reactionsAt = (session: BattleRuntimeSession) =>
    missilesAt(session, [
      {
        kind: "targetSpatialFacts",
        holeId: SPELL_CAST_REACTION_FACTS_HOLE_ID,
        spatialFacts: [counterspellSeesCasterFact(session)],
      },
    ]);

  test("Shield, with a Verbal component, isn't offered and is refused, unlike Counterspell", () => {
    const outside = reactionsAt(withSilence(battle, []));
    const inside = reactionsAt(withSilence(battle, [spellTargetId]));
    const [shield, counterspell, ...others] = outside.choices;
    expect(others).toEqual([]);
    expect(inside.choices).toEqual([counterspell]);
    if (
      shield?.kind !== "nestedProcedure" ||
      shield.subject.command !== "castTriggeredReactionSpell"
    ) {
      throw new Error("Expected Shield's Reaction.");
    }
    const { procedureRef } = shield.subject;
    const castsShield = {
      kind: "castTriggeredReactionSpell",
      procedureRef,
      fills: [],
    } as const;
    expect(outside.decide(castsShield)).toMatchObject({ tag: "needsHoles" });
    expect(inside.decide(castsShield)).toMatchObject({
      tag: "invalid",
      resolution: { reason: "invalidFill" },
    });
  });
});

describe("a spell readied before the silence came", () => {
  test("is still released", () => {
    const session = withSilence(
      silenceBattle(["magic_missile"], {
        targetSpellcasting: {
          ...counterspellTargetSpellcasting(),
          cantrips: [spellRecord("ray_of_frost")],
          preparedSpells: [],
        },
      }),
      [],
    );
    const targetTurn = atNextTurnOf(session, spellTargetId);
    const { subject } = spellAct({
      session: targetTurn,
      spellId: "ray_of_frost",
    });
    const { state } = requireResolved(
      resolveBattleSubject({
        state: targetTurn.state,
        subject: { ...subject, mode: { tag: "ready", trigger: "spellCast" } },
        fills: [],
      }),
    );
    const readied = atNextTurnOf(withState(session, state), spellCasterId);
    const silenced = requireSettled(
      reportInside(readied, [spellTargetId]),
    ).session;
    const { choices, decide } = missilesAt(silenced);
    expect(choices).toMatchObject([
      { subject: { command: "releaseReadiedSpell" } },
    ]);
    const released = decide({
      kind: "releaseReadiedSpell",
      procedureRef: subject.procedureRef,
      fills: [],
    });
    expect(released.tag).toBe("needsHoles");
  });
});

describe("Subtle Spell inside a soundless area", () => {
  const commandActs = (session: BattleRuntimeSession) => {
    const plain = spellAct({
      session: requireSettled(reportInside(session, [])).session,
      spellId: "command",
    }).subject;
    const acts = discoverBattleActCandidates(session.state).filter(
      ({ subject }) =>
        "procedureRef" in subject &&
        subject.procedureRef === plain.procedureRef,
    );
    return { plain, acts };
  };

  test("is the only way to cast a spell with a Verbal component", () => {
    const session = withSilence(
      silenceBattle(["command"], {
        ...subtleSorcerer(1),
        spellSlots: [{ spellLevel: 2, count: 2 }],
      }),
      [spellCasterId],
    );
    const { plain, acts } = commandActs(session);
    expect(acts.map(({ subject }) => subject)).toEqual([
      { ...plain, metamagic: [{ effectKind: SUBTLE_METAMAGIC_EFFECT_KIND }] },
    ]);
    const [act] = acts;
    if (act === undefined) throw new Error("Expected the Subtle act.");
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [],
      }),
    ).toMatchObject({ tag: "needsHoles" });
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: plain,
        fills: [],
      }),
    ).toMatchObject(CAST_REFUSED);
  });

  test("doesn't get a Reaction spell or a smite around it", () => {
    const procedures = (insideIds: readonly CombatantId[]) => {
      const { state } = withSilence(
        silenceBattle(["command", "shield", "searing_smite"], {
          ...subtleSorcerer(1),
        }),
        insideIds,
      );
      const caster = requireCombatant(state, spellCasterId);
      return new Set(
        supportedSpellActs(state, caster).map(({ procedure }) => procedure),
      );
    };
    const subtle = ["soundlessArea", "compelledNextTurnBehavior"];
    expect(procedures([spellCasterId])).toEqual(new Set(subtle));
    expect(procedures([])).toEqual(
      new Set([
        ...subtle,
        "triggeredArmorDefense",
        "afterHitTimedDamageAndSave",
      ]),
    );
  });

  // SRD 5.2.1 spells.md, "Counterspell": a Reaction "when you see a creature
  // within 60 feet of yourself casting a spell with Verbal, Somatic, or Material
  // components".
  test("leaves Counterspell nothing to react to", () => {
    const session = withSilence(
      silenceBattle(["blur"], {
        ...subtleSorcerer(1),
        spellSlots: [{ spellLevel: 2, count: 2 }],
        targetSpellcasting: counterspellTargetSpellcasting(),
      }),
      [],
    );
    const castsBlur = (
      battle: BattleRuntimeSession,
      spatialFacts:
        | readonly ReturnType<typeof counterspellSeesCasterFact>[]
        | undefined,
    ) =>
      submitToBattle(battle, null, {
        kind: "ordinarySubject",
        subject: spellAct({ session: battle, spellId: "blur" }).subject,
        fills:
          spatialFacts === undefined
            ? []
            : [
                {
                  kind: "targetSpatialFacts",
                  holeId: SPELL_CAST_REACTION_FACTS_HOLE_ID,
                  spatialFacts,
                },
              ],
      });
    const seen = [counterspellSeesCasterFact(session)];
    expect(castsBlur(session, seen).tag).toBe("needsHoles");
    const silenced = requireSettled(
      reportInside(session, [spellCasterId]),
    ).session;
    expect(castsBlur(silenced, seen).tag).toBe("invalid");
    // Nobody is asked, so even an empty report answers no question.
    expect(castsBlur(silenced, []).tag).toBe("invalid");
    expect(castsBlur(silenced, undefined).tag).toBe("settled");
  });

  test("costs a Sorcery Point for a spell without a Verbal component too", () => {
    const session = withSilence(
      silenceBattle([], {
        ...subtleSorcerer(1),
        cantrips: [spellRecord("true_strike")],
        attack: zeroAbilityWeaponAttack("weapon_dagger"),
        casterWeaponProficiencies: [
          { kind: "weapon_category", category: "simple" },
        ],
      }),
      [spellCasterId],
    );
    const { state } = session;
    const subject = {
      ...spellAct({ session, spellId: "true_strike" }).subject,
      metamagic: [{ effectKind: SUBTLE_METAMAGIC_EFFECT_KIND }] as const,
    };
    const asks = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state, subject, fills });
    const damageType: BattleFill = {
      kind: "damageTypeChoice",
      holeId: requireResultHole(asks([]), "damageTypeChoice").holeId,
      value: "radiant",
    };
    const target = attackTargetFill(
      requireResultHole(asks([damageType]), "targetChoice"),
      spellCasterId,
      spellTargetId,
    );
    const miss = attackRollFill(
      requireResultHole(asks([damageType, target]), "attackRoll"),
      { total: 2, naturalD20: 1 },
    );
    const cast = requireResolved(asks([damageType, target, miss]));
    expect(sorceryPointsLeft(state, spellCasterId)).toBe(1);
    expect(sorceryPointsLeft(cast.state, spellCasterId)).toBe(0);
  });

  test("needs a Sorcery Point", () => {
    const session = withSilence(
      silenceBattle(["command"], {
        ...subtleSorcerer(0),
        spellSlots: [{ spellLevel: 2, count: 2 }],
      }),
      [spellCasterId],
    );
    expect(commandActs(session).acts).toEqual([]);
  });
});

describe("reporting who is inside a soundless area", () => {
  const session = withSilence(silenceBattle(), [spellTargetId]);

  test("is offered with the creatures last reported", () => {
    const { effectRef } = onlySilence(session.state);
    expect(
      discoverBattleActCandidates(session.state).filter(
        ({ subject }) =>
          subject.tag === "runtimeCommand" &&
          subject.command === "reportSoundlessAreaOccupants",
      ),
    ).toEqual([
      {
        subject: {
          tag: "runtimeCommand",
          actorId: spellCasterId,
          command: "reportSoundlessAreaOccupants",
          effectOwnerId: spellCasterId,
          effectRef,
          insideIds: [spellTargetId],
        },
        initialHoles: [],
      },
    ]);
  });

  test("moves the silence, on any creature's turn", () => {
    const targetTurn = atNextTurnOf(session, spellTargetId);
    const { state } = requireSettled(
      reportInside(targetTurn, [spellCasterId]),
    ).session;
    expect(onlySilence(state).insideIds).toEqual([spellCasterId]);
    expect(deafened(state, spellTargetId)).toBe(false);
    expect(deafened(state, spellCasterId)).toBe(true);
  });

  test("names creatures on the battlefield once each, without fills", () => {
    expect(reportInside(session, [spellTargetId, spellTargetId])).toMatchObject(
      { tag: "invalid", resolution: { reason: "unsupportedActOption" } },
    );
    expect(reportInside(session, [combatantId("nobody")])).toMatchObject({
      tag: "invalid",
      resolution: { reason: "missingCombatant" },
    });
    expect(
      reportInside(session, [], [silenceFill(session).fill]),
    ).toMatchObject({ tag: "invalid", resolution: { reason: "invalidFill" } });
    const away = withState(session, {
      ...session.state,
      combatants: new Map(session.state.combatants).set(spellTargetId, {
        ...requireCombatant(session.state, spellTargetId),
        onAnotherPlane: true,
      }),
    });
    expect(reportInside(away, [spellTargetId])).toMatchObject({
      tag: "invalid",
      resolution: {
        message:
          "The creatures inside a soundless area must be on the battlefield.",
      },
    });
  });

  test("is stale for an area that isn't in the battle", () => {
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: {
          tag: "runtimeCommand",
          actorId: spellCasterId,
          command: "reportSoundlessAreaOccupants",
          effectOwnerId: spellCasterId,
          effectRef: battleEffectExecutionRefForTest("another-area"),
          insideIds: [],
        },
        fills: [],
      }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
  });

  test("a creature that leaves the battle is no longer inside", () => {
    const removed = Result.getOrThrow(
      removeCombatantsFromBattle({
        state: session.state,
        combatantIds: [spellTargetId],
      }),
    );
    expect(onlySilence(removed).insideIds).toEqual([]);
  });
});

describe("other magic against a soundless area", () => {
  test("Dispel Magic ends it", () => {
    const session = withSilence(silenceBattle(["dispel_magic"]), [
      spellTargetId,
    ]);
    const act = spellAct({ session, spellId: "dispel_magic", slotLevel: 3 });
    const hole = requireHole(act.initialHoles, "ongoingSpellTargetChoice");
    const target = {
      kind: "magicalEffect",
      effect: {
        kind: "spellActiveEffect",
        activeEffectKind: "soundlessArea",
        effectRef: onlySilence(session.state).effectRef,
      },
    } as const;
    expect(hole.choices).toContainEqual(target);
    const { state } = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          {
            kind: "ongoingSpellTargetChoice",
            holeId: hole.holeId,
            value: target,
            spatialFacts: [{ ...hole.targetSpatialFactRequest, target }],
          },
        ],
      }),
    );
    expect(soundlessAreas(state)).toEqual([]);
  });

  // SRD 5.2.1 spells.md, "Antimagic Field": "Areas of effect created by spells or
  // other magic can't extend into the aura".
  test.each([
    { inAura: [spellTargetId], deafenedIds: [spellCasterId] },
    { inAura: [spellTargetId, spellCasterId], deafenedIds: [] },
  ])(
    "it does nothing to a creature in an Antimagic Field: $inAura",
    ({ inAura, deafenedIds }) => {
      const targetTurn = atNextTurnOf(
        withSilence(
          silenceBattle(["antimagic_field"], {
            targetSpellcasting: {
              ...counterspellTargetSpellcasting(),
              preparedSpells: [spellRecord("antimagic_field")],
              spellSlots: [{ spellLevel: 8, count: 1 }],
            },
          }),
          [spellCasterId],
        ),
        spellTargetId,
      );
      const act = spellAct({
        session: targetTurn,
        spellId: "antimagic_field",
        slotLevel: 8,
      });
      const cast = requireSettled(
        submitToBattle(targetTurn, null, {
          kind: "ordinarySubject",
          subject: act.subject,
          fills: [
            antimagicFieldFill(
              requireHole(act.initialHoles, "spellAreaChoice"),
              inAura.filter((id) => id !== spellTargetId),
            ),
          ],
        }),
      );
      const bothInside = [spellCasterId, spellTargetId];
      const { state } = requireSettled(
        reportInside(cast.session, bothInside),
      ).session;
      expect(bothInside.filter((id) => deafened(state, id))).toEqual(
        deafenedIds,
      );
    },
  );
});
