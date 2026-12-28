// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.ongoing-feature-metamagic-options-per-spell
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.METAMAGIC_OPTIONS_PER_SPELL
import {
  battleActSpellPresentation,
  battleActSpellSlotPresentation,
  combatantId,
  discoverBattleActs,
  endTurn,
  resolveBattleRuntimeSubject,
  resolveBattleSubject,
  type AvailableBattleAct,
  type BattleFill,
  type BattleRuntimeResolutionResult,
  type BattleRuntimeSession,
  type BattleSubject,
  type CombatantId,
} from "@dnd/battle-runtime";
import { battleRuntimeSessionForTest } from "@dnd/battle-runtime/test-support";
import {
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testProgression,
  testUnitChoiceSourceKey,
} from "@dnd/character-creation-runtime/test-support";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";

import { silencedBy } from "../../battle-runtime/src/soundless-area.test-support.ts";
import { SUBTLE_METAMAGIC_EFFECT_KIND } from "../../battle-runtime/src/battle-reducer/metamagic.ts";
import { metamagicOptionsPerSpell } from "../../battle-runtime/src/battle-reducer/ongoing-feature-augment.ts";
import {
  areaSavingThrowOutcomeFill,
  battleSessionFromSheets,
  characterSheet,
  damageRollFillWithGroups,
  levelFiveWizardBuild,
  monsterBattleInput,
  requireHole,
  requireResolved,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const sorcererId = combatantId("sorcerer:sorcery-incarnate");
const wizardId = combatantId("wizard:sorcery-incarnate-witness");
const skeletonA = combatantId("skeleton:sorcery-incarnate-a");
const skeletonB = combatantId("skeleton:sorcery-incarnate-b");

function sorcererBattle(
  level: number,
  metamagicOptionIds: readonly string[] = [],
  witnessPreparedSpellIds: readonly string[] = [],
) {
  const sorcerer = unitId("class_sorcerer");
  const draft = completeSupportedProgressionDraft({
    draftId: `draft:sorcery-incarnate-${level}`,
    unitLibrary,
    progression: testProgression(unitLibrary, sorcerer, level),
    preferredOptionIdsBySource: {
      [testUnitChoiceSourceKey(sorcerer, "class_subclass_choice")]: [
        creationChoiceOptionId("subclass_sorcerer_draconic_sorcery"),
      ],
      ...(metamagicOptionIds.length === 0
        ? {}
        : {
            [testUnitChoiceSourceKey(
              unitId("sorcerer_metamagic"),
              "sorcerer_metamagic_options",
            )]: metamagicOptionIds.map((optionId) =>
              creationChoiceOptionId(optionId),
            ),
          }),
    },
  });
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  if (finalized.tag !== "ready")
    throw new Error(
      `Expected a level ${level} Sorcerer, got ${finalized.tag}.`,
    );
  return battleSessionFromSheets({
    battleIdText: `sorcery-incarnate-sdk-${level}`,
    characters: [
      characterSheet({
        characterIdText: `character:sorcery-incarnate-${level}`,
        combatantId: sorcererId,
        initiative: 20,
        build: finalized.build,
      }),
      characterSheet({
        characterIdText: "character:sorcery-incarnate-witness",
        combatantId: wizardId,
        initiative: 10,
        build: levelFiveWizardBuild({
          preparedSpells: witnessPreparedSpellIds.map((id) => unitId(id)),
        }),
      }),
    ],
    monsters: [
      monsterBattleInput(
        skeletonA,
        8,
        srdStatBlock(statBlockId("stat_block_skeleton")),
      ),
      monsterBattleInput(
        skeletonB,
        7,
        srdStatBlock(statBlockId("stat_block_skeleton")),
      ),
    ],
  });
}

function resolve(result: BattleRuntimeResolutionResult) {
  if (result.tag !== "resolved")
    throw new Error(`Expected resolved Battle act, got ${result.tag}.`);
  return result.session;
}

function activateInnateSorcery(session: BattleRuntimeSession) {
  const procedureRef = session.context.characters
    .get(sorcererId)
    ?.unitProcedureOwnership.find(
      ({ unitId }) => unitId === "sorcerer_innate_sorcery",
    )?.procedureRef;
  const act = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "unitFeature" && subject.procedureRef === procedureRef,
  );
  if (act === undefined) throw new Error("Expected bound Innate Sorcery act.");
  return resolve(
    resolveBattleRuntimeSubject({ session, subject: act.subject, fills: [] }),
  );
}

function optionsPerSpell(session: BattleRuntimeSession) {
  return metamagicOptionsPerSpell(
    session.state,
    session.state.combatants.get(sorcererId),
  );
}

describe("Sorcery Incarnate's Metamagic limit", () => {
  test("allows two Metamagic options on each spell only while Innate Sorcery is active", () => {
    const session = sorcererBattle(7);
    expect(optionsPerSpell(session)).toBe(1);
    expect(optionsPerSpell(activateInnateSorcery(session))).toBe(2);
  });

  test("leaves a Sorcerer without Sorcery Incarnate at one option during Innate Sorcery", () => {
    const session = sorcererBattle(6);
    expect(optionsPerSpell(activateInnateSorcery(session))).toBe(1);
  });

  test("Careful Spell and Heightened Spell both modify one Burning Hands while Innate Sorcery is active", () => {
    const session = activateInnateSorcery(
      sorcererBattle(7, [
        "sorcerer_careful_spell",
        "sorcerer_heightened_spell",
      ]),
    );
    const subject = burningHandsWith(session, [
      { effectKind: "saving_throw_protection" },
      { effectKind: "saving_throw_disadvantage" },
    ]);
    const resolveWith = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state: session.state, subject, fills });

    const protectedTargets = requireHole(resolveWith([]), "spellTargetList");
    const protectedFill: BattleFill = {
      kind: "spellTargetList",
      holeId: protectedTargets.holeId,
      value: { targetIds: [skeletonA] },
      spatialFacts: [],
    };
    const heightenedTarget = requireHole(
      resolveWith([protectedFill]),
      "targetChoice",
    );
    const heightenedFill: BattleFill = {
      kind: "targetChoice",
      holeId: heightenedTarget.holeId,
      value: skeletonB,
    };
    const saveHole = requireHole(
      resolveWith([protectedFill, heightenedFill]),
      "savingThrowOutcome",
    );
    expect(saveHole.targetRollModes).toContainEqual({
      targetId: skeletonB,
      rollMode: "disadvantage",
    });
    const saveFill = areaSavingThrowOutcomeFill(saveHole, sorcererId, [
      { targetId: skeletonA, succeeded: true, withoutRoll: true },
      { targetId: skeletonB, succeeded: false, withoutRoll: true },
    ]);
    const damageHole = requireHole(
      resolveWith([protectedFill, heightenedFill, saveFill]),
      "rolledDice",
    );
    const resolved = requireResolved(
      resolveWith([
        protectedFill,
        heightenedFill,
        saveFill,
        damageRollFillWithGroups(damageHole, [[4, 3, 2]]),
      ]),
    );

    // Careful: the protected creature succeeds and takes no damage.
    expect(resolved.state.combatants.get(skeletonA)?.hp).toBe(13);
    expect(resolved.state.combatants.get(skeletonB)?.hp).toBe(4);
    expect(sorceryPointsSpent(session, resolved.state)).toBe(3);
  });

  // ASSUMPTIONS.md A164.
  test("Careful Spell and Heightened Spell refuse a wrong choice as it is given, and the cast finishes without the creatures it missed", () => {
    const session = activateInnateSorcery(
      sorcererBattle(7, [
        "sorcerer_careful_spell",
        "sorcerer_heightened_spell",
      ]),
    );
    const subject = burningHandsWith(session, [
      { effectKind: "saving_throw_protection" },
      { effectKind: "saving_throw_disadvantage" },
    ]);
    const resolveWith = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state: session.state, subject, fills });
    const stranger = combatantId("skeleton a");

    const careful = requireHole(resolveWith([]), "spellTargetList");
    const protects = (targetIds: readonly CombatantId[]): BattleFill => ({
      kind: "spellTargetList",
      holeId: careful.holeId,
      value: { targetIds },
      spatialFacts: [],
    });
    for (const wrong of [[], [stranger], [sorcererId], [wizardId, skeletonA]]) {
      expect(resolveWith([protects(wrong)])).toMatchObject({
        tag: "invalid",
        message: `Choose 1 creature from: ${wizardId}, ${skeletonA}, ${skeletonB}.`,
      });
    }

    const protection = protects([wizardId]);
    const heightened = requireHole(resolveWith([protection]), "targetChoice");
    const disadvantages = (value: CombatantId): BattleFill => ({
      kind: "targetChoice",
      holeId: heightened.holeId,
      value,
    });
    expect(resolveWith([protection, disadvantages(stranger)])).toMatchObject({
      tag: "invalid",
      message: `Choose 1 creature from: ${wizardId}, ${skeletonA}, ${skeletonB}.`,
    });

    // The Cone then reaches neither the protected Wizard nor Skeleton B.
    const choices = [protection, disadvantages(skeletonB)];
    const save = areaSavingThrowOutcomeFill(
      requireHole(resolveWith(choices), "savingThrowOutcome"),
      sorcererId,
      [{ targetId: skeletonA, succeeded: false, withoutRoll: true }],
    );
    const damage = requireHole(resolveWith([...choices, save]), "rolledDice");
    const { state } = requireResolved(
      resolveWith([
        ...choices,
        save,
        damageRollFillWithGroups(damage, [[4, 3, 2]]),
      ]),
    );
    expect(state.combatants.get(skeletonA)?.hp).toBe(4);
    expect(state.combatants.get(skeletonB)?.hp).toBe(13);
    expect(sorceryPointsSpent(session, state)).toBe(3);
  });

  test("Quickened Spell and Careful Spell both modify one Burning Hands on a later turn of Innate Sorcery", () => {
    const session = nextSorcererTurn(
      activateInnateSorcery(
        sorcererBattle(7, [
          "sorcerer_quickened_spell",
          "sorcerer_careful_spell",
        ]),
      ),
    );
    const subject = quickenedBurningHandsWith(session, [
      { effectKind: "saving_throw_protection" },
    ]);
    const resolveWith = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state: session.state, subject, fills });

    const protectedTargets = requireHole(resolveWith([]), "spellTargetList");
    const protectedFill: BattleFill = {
      kind: "spellTargetList",
      holeId: protectedTargets.holeId,
      value: { targetIds: [skeletonA] },
      spatialFacts: [],
    };
    const saveFill = areaSavingThrowOutcomeFill(
      requireHole(resolveWith([protectedFill]), "savingThrowOutcome"),
      sorcererId,
      [
        { targetId: skeletonA, succeeded: true, withoutRoll: true },
        { targetId: skeletonB, succeeded: false, withoutRoll: true },
      ],
    );
    const damageHole = requireHole(
      resolveWith([protectedFill, saveFill]),
      "rolledDice",
    );
    const resolved = requireResolved(
      resolveWith([
        protectedFill,
        saveFill,
        damageRollFillWithGroups(damageHole, [[4, 3, 2]]),
      ]),
    );

    expect(resolved.state.combatants.get(skeletonA)?.hp).toBe(13);
    expect(resolved.state.combatants.get(skeletonB)?.hp).toBe(4);
    expect(sorceryPointsSpent(session, resolved.state)).toBe(3);
    // Quickened: a Bonus Action cast that leaves the Magic action.
    const turn = resolved.state.currentTurnResources;
    expect(turn.currentHasBonusAction).toBe(false);
    expect(turn.actionTakenThisTurn).toBe(false);
    expect(turn.quickenedLevelOnePlusSpellCastsThisTurn).toContain(sorcererId);
  });

  test("Transmuted Spell and Heightened Spell both modify one Burning Hands while Innate Sorcery is active", () => {
    const session = activateInnateSorcery(
      sorcererBattle(7, [
        "sorcerer_transmuted_spell",
        "sorcerer_heightened_spell",
      ]),
    );
    const subject = burningHandsWith(session, [
      { effectKind: "damage_type_substitution", targetDamageType: "poison" },
      { effectKind: "saving_throw_disadvantage" },
    ]);
    const resolveWith = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state: session.state, subject, fills });

    const heightenedFill: BattleFill = {
      kind: "targetChoice",
      holeId: requireHole(resolveWith([]), "targetChoice").holeId,
      value: skeletonB,
    };
    const saveHole = requireHole(
      resolveWith([heightenedFill]),
      "savingThrowOutcome",
    );
    expect(saveHole.targetRollModes).toContainEqual({
      targetId: skeletonB,
      rollMode: "disadvantage",
    });
    const saveFill = areaSavingThrowOutcomeFill(saveHole, sorcererId, [
      { targetId: skeletonA, succeeded: false, withoutRoll: true },
      { targetId: skeletonB, succeeded: false, withoutRoll: true },
    ]);
    const damageHole = requireHole(
      resolveWith([heightenedFill, saveFill]),
      "rolledDice",
    );
    const resolved = requireResolved(
      resolveWith([
        heightenedFill,
        saveFill,
        damageRollFillWithGroups(damageHole, [[4, 3, 2]]),
      ]),
    );

    // Transmuted: Fire becomes Poison, to which Skeletons are immune.
    expect(resolved.state.combatants.get(skeletonA)?.hp).toBe(13);
    expect(resolved.state.combatants.get(skeletonB)?.hp).toBe(13);
    expect(sorceryPointsSpent(session, resolved.state)).toBe(3);
  });

  test("Careful Spell and Subtle Spell both modify one Burning Hands while Innate Sorcery is active", () => {
    const session = activateInnateSorcery(
      sorcererBattle(7, ["sorcerer_careful_spell", "sorcerer_subtle_spell"]),
    );
    const subject = burningHandsWith(session, [
      { effectKind: "saving_throw_protection" },
      { effectKind: "component_suppression" },
    ]);
    const resolveWith = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state: session.state, subject, fills });

    const protectedFill: BattleFill = {
      kind: "spellTargetList",
      holeId: requireHole(resolveWith([]), "spellTargetList").holeId,
      value: { targetIds: [skeletonA] },
      spatialFacts: [],
    };
    const saveFill = areaSavingThrowOutcomeFill(
      requireHole(resolveWith([protectedFill]), "savingThrowOutcome"),
      sorcererId,
      [
        { targetId: skeletonA, succeeded: true, withoutRoll: true },
        { targetId: skeletonB, succeeded: false, withoutRoll: true },
      ],
    );
    const damageHole = requireHole(
      resolveWith([protectedFill, saveFill]),
      "rolledDice",
    );
    const resolved = requireResolved(
      resolveWith([
        protectedFill,
        saveFill,
        damageRollFillWithGroups(damageHole, [[4, 3, 2]]),
      ]),
    );

    expect(resolved.state.combatants.get(skeletonA)?.hp).toBe(13);
    expect(resolved.state.combatants.get(skeletonB)?.hp).toBe(4);
    expect(sorceryPointsSpent(session, resolved.state)).toBe(2);
  });

  test("offers a Burning Hands act with two Metamagic options only while Innate Sorcery is active", () => {
    const session = sorcererBattle(7, [
      "sorcerer_careful_spell",
      "sorcerer_heightened_spell",
    ]);
    expect(burningHandsPairActs(session)).toEqual([]);

    const pairs = burningHandsPairActs(activateInnateSorcery(session));
    expect(pairs.map(({ subject }) => metamagicKinds(subject))).toEqual([
      ["saving_throw_protection", "saving_throw_disadvantage"],
    ]);
    expect(pairs[0]?.subject.tag).toBe("actionSpell");
    // Careful's protected creatures and Heightened's target, asked together.
    expect(pairs[0]?.initialHoles.map(({ kind }) => kind)).toEqual([
      "spellTargetList",
      "targetChoice",
    ]);
  });

  test("offers a Quickened pair as a Bonus Action cast", () => {
    const session = nextSorcererTurn(
      activateInnateSorcery(
        sorcererBattle(7, [
          "sorcerer_quickened_spell",
          "sorcerer_careful_spell",
        ]),
      ),
    );
    const pairs = burningHandsPairActs(session);
    expect(
      pairs.map(({ subject }) => [subject.tag, ...metamagicKinds(subject)]),
    ).toEqual([
      [
        "bonusActionSpell",
        "action_casting_time_to_bonus_action_with_spell_turn_limit",
        "saving_throw_protection",
      ],
    ]);
  });

  test("offers a Quickened pair once the Magic action is spent", () => {
    const session = nextSorcererTurn(
      activateInnateSorcery(
        sorcererBattle(7, [
          "sorcerer_quickened_spell",
          "sorcerer_careful_spell",
        ]),
      ),
    );
    const dodge = discoverBattleActs(session).find(
      ({ subject }) =>
        subject.tag === "action" &&
        subject.action === "dodge" &&
        subject.actorId === sorcererId,
    );
    if (dodge === undefined) throw new Error("Expected the Sorcerer's Dodge.");
    const afterDodge = resolve(
      resolveBattleRuntimeSubject({
        session,
        subject: dodge.subject,
        fills: [],
      }),
    );

    expect(
      burningHandsPairActs(afterDodge).map(({ subject }) => [
        subject.tag,
        ...metamagicKinds(subject),
      ]),
    ).toEqual([
      [
        "bonusActionSpell",
        "action_casting_time_to_bonus_action_with_spell_turn_limit",
        "saving_throw_protection",
      ],
    ]);
  });

  test("offers only casts with Subtle Spell inside a soundless area", () => {
    const session = nextSorcererTurn(
      activateInnateSorcery(
        sorcererBattle(7, [
          "sorcerer_quickened_spell",
          "sorcerer_subtle_spell",
        ]),
      ),
    );
    const silenced = battleRuntimeSessionForTest({
      state: silencedBy(session.state, wizardId, [sorcererId]),
      context: session.context,
    });
    const offers = discoverBattleActs(silenced)
      .filter(
        (act) =>
          battleActSpellSlotPresentation(act)?.invocation.spellId ===
            "burning_hands" &&
          battleActSpellSlotPresentation(act)?.invocation.slotLevel === 1,
      )
      .map(({ subject }) => [subject.tag, ...metamagicKinds(subject)]);
    expect(offers).toEqual([
      ["actionSpell", SUBTLE_METAMAGIC_EFFECT_KIND],
      [
        "bonusActionSpell",
        "action_casting_time_to_bonus_action_with_spell_turn_limit",
        SUBTLE_METAMAGIC_EFFECT_KIND,
      ],
    ]);
  });

  test("asks a pair for the spell-cast Reaction facts a single-option cast asks for", () => {
    const session = activateInnateSorcery(
      sorcererBattle(
        7,
        ["sorcerer_careful_spell", "sorcerer_heightened_spell"],
        ["counterspell"],
      ),
    );
    const reactionFactsHoles = (act: AvailableBattleAct) =>
      act.initialHoles.filter(
        (hole) =>
          hole.kind === "targetSpatialFacts" &&
          hole.label === "Spell-cast Reaction facts",
      );
    const careful = discoverBattleActs(session).find(
      (act) =>
        act.subject.tag === "actionSpell" &&
        act.subject.metamagic?.length === 1 &&
        act.subject.metamagic[0]?.effectKind === "saving_throw_protection" &&
        battleActSpellSlotPresentation(act)?.invocation.spellId ===
          "burning_hands" &&
        battleActSpellSlotPresentation(act)?.invocation.slotLevel === 1,
    );
    if (careful === undefined)
      throw new Error("Expected a Careful Burning Hands cast.");
    expect(reactionFactsHoles(careful)).toHaveLength(1);

    const pairs = burningHandsPairActs(session);
    expect(pairs).toHaveLength(1);
    expect(pairs.map(reactionFactsHoles)).toEqual([
      reactionFactsHoles(careful),
    ]);
  });

  test("pairs Transmuted Spell's damage types only with another option", () => {
    const session = activateInnateSorcery(
      sorcererBattle(7, [
        "sorcerer_transmuted_spell",
        "sorcerer_heightened_spell",
      ]),
    );
    const pairs = burningHandsPairActs(session);
    // One pair per damage type Fire can become, never two Transmuted options.
    expect(pairs.length).toBeGreaterThan(1);
    for (const { subject } of pairs) {
      expect(metamagicKinds(subject)).toEqual([
        "damage_type_substitution",
        "saving_throw_disadvantage",
      ]);
    }
  });

  test("rejects the same pair without Innate Sorcery", () => {
    const session = sorcererBattle(7, [
      "sorcerer_careful_spell",
      "sorcerer_heightened_spell",
    ]);
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: burningHandsWith(session, [
          { effectKind: "saving_throw_protection" },
          { effectKind: "saving_throw_disadvantage" },
        ]),
        fills: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "A spell can use only one Metamagic option unless one selected option explicitly combines with a different Metamagic option.",
    });
  });
});

type SpellMetamagic = NonNullable<
  Extract<BattleSubject, { readonly tag: "actionSpell" }>["metamagic"]
>;

// The level 1 Burning Hands action cast, with the given Metamagic options.
function burningHandsWith(
  session: BattleRuntimeSession,
  metamagic: SpellMetamagic,
): Extract<BattleSubject, { readonly tag: "actionSpell" }> {
  const act = discoverBattleActs(session).find(
    (candidate) =>
      candidate.subject.tag === "actionSpell" &&
      candidate.subject.metamagic === undefined &&
      battleActSpellPresentation(candidate)?.invocation.spellId ===
        "burning_hands",
  );
  if (act === undefined || act.subject.tag !== "actionSpell")
    throw new Error("Expected a Burning Hands action cast.");
  return { ...act.subject, metamagic };
}

// The level 1 Burning Hands cast that Quickened Spell made a Bonus Action,
// with further Metamagic options.
function quickenedBurningHandsWith(
  session: BattleRuntimeSession,
  metamagic: SpellMetamagic,
): Extract<BattleSubject, { readonly tag: "bonusActionSpell" }> {
  const act = discoverBattleActs(session).find(
    (candidate) =>
      candidate.subject.tag === "bonusActionSpell" &&
      candidate.subject.metamagic?.length === 1 &&
      battleActSpellPresentation(candidate)?.invocation.spellId ===
        "burning_hands",
  );
  if (act === undefined || act.subject.tag !== "bonusActionSpell")
    throw new Error("Expected a Quickened Burning Hands cast.");
  return {
    ...act.subject,
    metamagic: [...(act.subject.metamagic ?? []), ...metamagic],
  };
}

// The discovered Burning Hands casts with a level 1 slot that use two
// Metamagic options.
function burningHandsPairActs(session: BattleRuntimeSession) {
  return discoverBattleActs(session).filter(
    (act) =>
      (act.subject.tag === "actionSpell" ||
        act.subject.tag === "bonusActionSpell") &&
      act.subject.metamagic?.length === 2 &&
      battleActSpellSlotPresentation(act)?.invocation.spellId ===
        "burning_hands" &&
      battleActSpellSlotPresentation(act)?.invocation.slotLevel === 1,
  );
}

function metamagicKinds(subject: BattleSubject): readonly string[] {
  return subject.tag === "actionSpell" || subject.tag === "bonusActionSpell"
    ? (subject.metamagic ?? []).map(({ effectKind }) => effectKind)
    : [];
}

// Ends every turn until the Sorcerer's next one.
function nextSorcererTurn(session: BattleRuntimeSession): BattleRuntimeSession {
  let state = session.state;
  for (const actorId of [sorcererId, wizardId, skeletonA, skeletonB]) {
    state = requireResolved(endTurn({ state, actorId })).state;
  }
  return battleRuntimeSessionForTest({ state, context: session.context });
}

function sorceryPoints(state: BattleRuntimeSession["state"]): number {
  const sorcerer = state.combatants.get(sorcererId);
  if (sorcerer?.origin.kind !== "character")
    throw new Error("Expected the Sorcerer character.");
  const pool = sorcerer.origin.resources.find(
    (resource) => "pointsRemaining" in resource,
  );
  if (pool === undefined || !("pointsRemaining" in pool))
    throw new Error("Expected the Sorcery Point pool.");
  return Number(pool.pointsRemaining);
}

function sorceryPointsSpent(
  before: BattleRuntimeSession,
  after: BattleRuntimeSession["state"],
): number {
  return sorceryPoints(before.state) - sorceryPoints(after);
}
