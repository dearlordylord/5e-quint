// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L3-REMOVE-CURSE remove_curse
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-curse-removal
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CURSE_REMOVAL
//
// RAW: .references/srd-5.2.1/spells.md, "Remove Curse": "At your touch, all
// curses affecting one creature or object end."
import { Hp } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { catalogStatBlock } from "./animate-dead.test-support.ts";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import {
  askedHole,
  begun,
  openedPlay,
  submitToBattle,
  tryAnswer,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { SPELL_CAST_REACTION_FACTS_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { applyBattleHitPointDamage } from "./battle-reducer/damage-apply.ts";
import { curseRemovalProfile } from "./battle-reducer/spell-procedure-profiles/curse-removal.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { expendedSlotsForSpellLevel } from "./battle-runtime.test-support.ts";
import {
  battleWithLaid,
  bystanderId,
  castAt,
  curseRemovalBattle,
  laidSpells,
  lays,
  movesHex,
  removeCurseAct,
  removeCurseUnitId,
  removesCurses,
  roundEnded,
  turnEnded,
} from "./curse-removal.test-support.ts";
import {
  battleFrontierInterruptDecisionForState,
  battleObjectId,
  combatantId,
  discoverBattleActs,
  type BattleFill,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  interruptDecisionFill,
  requireCombatant,
  requireHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  counterspellSeesCasterFact,
  counterspellTargetSpellcasting,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellTargetFill,
  spellTouchedObjectTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  decodeSpellRecordForTest,
  spellAdmissionSource,
  spellRecord,
} from "./unit-profile-admission-spell-record.test-support.ts";

const concentrates = (state: BattleState, id: CombatantId) =>
  requireCombatant(state, id).concentration !== null;

/** The battle once damage has dropped the creature to 0 Hit Points, or killed it. */
function withDroppedCreature(
  { session }: BattlePlay,
  id: CombatantId,
  excessDamage = 0,
): BattlePlay {
  const { state } = session;
  const target = requireCombatant(state, id);
  return openedPlay(
    battleRuntimeSessionForTest({
      ...session,
      state: applyBattleHitPointDamage({
        saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
        state,
        target,
        damageAmount: Number(target.hp) + excessDamage,
        damageTypes: ["slashing"],
        deathFailuresAtZeroHp: 1,
        damageSourceId: spellCasterId,
      }),
    }),
  );
}

function objectFill(play: BattlePlay) {
  return spellTouchedObjectTargetFill({
    hole: askedHole(play, "objectTargetChoice"),
    spellId: removeCurseUnitId,
    casterId: spellCasterId,
  });
}

function creatureFill(play: BattlePlay, targetId: CombatantId) {
  return spellTargetFill(
    askedHole(play, "targetChoice"),
    removeCurseUnitId,
    spellCasterId,
    targetId,
  );
}

describe("Remove Curse", () => {
  test("asks for one creature or one object within reach, and takes the Magic action and a level 3 slot", () => {
    const play = openedPlay(curseRemovalBattle());
    const act = removeCurseAct(play);
    expect(battleActSpellPresentation(act)?.invocation).toMatchObject({
      procedure: "curseRemoval",
    });
    const asked = begun(play, act);
    expect(askedHole(asked, "targetChoice")).toMatchObject({
      choices: [spellCasterId, spellTargetId, bystanderId],
      spellTargetSpatialFactRequest: {
        rangeFeet: 5,
        visibility: "notSpecifiedByProcedure",
      },
    });
    expect(askedHole(asked, "objectTargetChoice")).toMatchObject({
      targetSpatialFactRequest: { kind: "spellTouchedObjectTarget" },
    });

    const { state } = removesCurses(play, spellTargetId).session;
    expect(expendedSlotsForSpellLevel(state, spellCasterId, 3)).toBe(1);
    expect(state.currentTurnResources.actionResources).toEqual([]);
  });

  test.each([
    ["a Bestow Curse kept up by Concentration", "bestowCurse"],
    ["a Bestow Curse that needs no Concentration", "longBestowCurse"],
    ["Hex", "hex"],
  ] as const)("ends %s", (_curse, cast) => {
    const cursed = roundEnded(battleWithLaid([cast]));
    expect(laidSpells(cursed.session.state)).toHaveLength(1);
    const { state } = removesCurses(cursed, spellTargetId).session;
    expect(laidSpells(state)).toEqual([]);
    expect(concentrates(state, spellCasterId)).toBe(false);
  });

  test("lets a cursed creature free itself, which ends its foe's Concentration", () => {
    const cursed = turnEnded(battleWithLaid(["bestowCurse"]));
    expect(concentrates(cursed.session.state, spellCasterId)).toBe(true);
    const { state } = removesCurses(cursed, spellTargetId).session;
    expect(laidSpells(state)).toEqual([]);
    expect(concentrates(state, spellCasterId)).toBe(false);
  });

  test("ends every curse on the creature, and its caster goes on concentrating on what is left", () => {
    const cursed = roundEnded(
      battleWithLaid(["longBestowCurse", "longBestowCurse", "huntersMark"]),
    );
    expect(laidSpells(cursed.session.state)).toHaveLength(3);
    const { state } = removesCurses(cursed, spellTargetId).session;
    expect(laidSpells(state)).toEqual([
      {
        casterId: spellCasterId,
        targetId: spellTargetId,
        isCurse: false,
        concentration: true,
      },
    ]);
    expect(concentrates(state, spellCasterId)).toBe(true);
  });

  test.each([
    ["Hex", spellTargetId, bystanderId, true],
    ["Bestow Curse", bystanderId, spellTargetId, false],
  ] as const)(
    "leaves the %s on another creature",
    (_curse, freedId, stillCursedId, concentrating) => {
      const play = roundEnded(
        lays(
          roundEnded(battleWithLaid(["longBestowCurse"])),
          "hex",
          bystanderId,
        ),
      );
      const freed = removesCurses(play, freedId).session.state;
      expect(laidSpells(freed)).toMatchObject([{ targetId: stillCursedId }]);
      expect(concentrates(freed, spellCasterId)).toBe(concentrating);
    },
  );

  test("ends a Hex that has moved to a new creature", () => {
    const killed = withDroppedCreature(
      battleWithLaid(["hex"]),
      spellTargetId,
      40,
    );
    // The dead creature's turn passes on its own.
    const casterTurn = turnEnded(turnEnded(killed));
    const moved = movesHex(casterTurn, bystanderId);
    expect(laidSpells(moved.session.state)).toMatchObject([
      { targetId: bystanderId },
    ]);
    const { state } = removesCurses(moved, bystanderId).session;
    expect(laidSpells(state)).toEqual([]);
    expect(concentrates(state, spellCasterId)).toBe(false);
  });

  test("ends a Hex that is waiting to move from a creature at 0 Hit Points", () => {
    const dropped = withDroppedCreature(
      roundEnded(battleWithLaid(["hex"])),
      spellTargetId,
    );
    expect(laidSpells(dropped.session.state)).toHaveLength(1);
    const { state } = removesCurses(dropped, spellTargetId).session;
    expect(requireCombatant(state, spellTargetId).hp).toBe(Hp(0));
    expect(laidSpells(state)).toEqual([]);
    expect(concentrates(state, spellCasterId)).toBe(false);
  });

  test("can be cast at a creature without a curse", () => {
    const { state } = removesCurses(
      openedPlay(curseRemovalBattle()),
      bystanderId,
    ).session;
    expect(expendedSlotsForSpellLevel(state, spellCasterId, 3)).toBe(1);
  });

  test("spends the casting on an object, whose curses the table keeps", () => {
    const cursed = roundEnded(battleWithLaid(["hex"]));
    const asked = begun(cursed, removeCurseAct(cursed, 5));
    const answer = tryAnswer(asked, objectFill(asked));
    if (answer.tag === "refused") throw new Error(answer.message);
    const { pending, session } = answer.play;
    expect(pending).toBeNull();
    expect(expendedSlotsForSpellLevel(session.state, spellCasterId, 5)).toBe(1);
    expect(laidSpells(session.state)).toHaveLength(1);
  });

  test.each([
    [
      "a creature out of reach",
      (asked: BattlePlay): BattleFill => ({
        ...creatureFill(asked, spellTargetId),
        spatialFacts: [],
      }),
    ],
    [
      "an object that the caster doesn't touch",
      (asked: BattlePlay): BattleFill => ({
        ...objectFill(asked),
        spatialFacts: [],
      }),
    ],
    [
      "an object when the caster touches another one",
      (asked: BattlePlay): BattleFill => ({
        ...objectFill(asked),
        value: battleObjectId("untouched-object"),
      }),
    ],
  ])("refuses %s, and spends nothing", (_target, fill) => {
    const play = openedPlay(curseRemovalBattle());
    const asked = begun(play, removeCurseAct(play));
    const answer = tryAnswer(asked, fill(asked));
    expect(answer).toMatchObject({ tag: "refused", reason: "invalidFill" });
    expect(
      expendedSlotsForSpellLevel(answer.play.session.state, spellCasterId, 3),
    ).toBe(0);
  });

  test("refuses a creature and an object together", () => {
    const play = openedPlay(curseRemovalBattle());
    const act = removeCurseAct(play);
    const asked = begun(play, act);
    expect(
      submitToBattle(play.session, null, {
        kind: "ordinarySubject",
        subject: act.subject,
        fills: [creatureFill(asked, spellTargetId), objectFill(asked)],
      }),
    ).toMatchObject({
      tag: "invalid",
      resolution: {
        message:
          "A curse removal spell uses one creature or one object target fill.",
      },
    });
  });

  test("isn't offered to be readied", () => {
    const modes = discoverBattleActs(curseRemovalBattle()).flatMap((act) =>
      act.subject.tag === "actionSpell" &&
      battleActSpellPresentation(act)?.invocation.procedure === "curseRemoval"
        ? [act.subject.mode.tag]
        : [],
    );
    expect(new Set(modes)).toEqual(new Set(["cast"]));
  });

  test("ends no curse until Counterspell has been answered", () => {
    const { session } = roundEnded(
      battleWithLaid(["hex"], {
        targetSpellcasting: counterspellTargetSpellcasting(),
      }),
    );
    const { subject, initialHoles } = removeCurseAct(openedPlay(session));
    const opened = submitToBattle(session, null, {
      kind: "ordinarySubject",
      subject,
      fills: [
        spellTargetFill(
          requireHole(initialHoles, "targetChoice"),
          removeCurseUnitId,
          spellCasterId,
          spellTargetId,
        ),
        {
          kind: "targetSpatialFacts",
          holeId: SPELL_CAST_REACTION_FACTS_HOLE_ID,
          spatialFacts: [counterspellSeesCasterFact(session)],
        },
      ],
    });
    if (opened.tag !== "needsHoles")
      throw new Error("Expected Counterspell's window.");
    const window = opened.resolution.session;
    expect(laidSpells(window.state)).toHaveLength(1);
    const decision = battleFrontierInterruptDecisionForState(window.state);
    if (decision === null) throw new Error("Expected Counterspell's window.");
    const declined = submitToBattle(window, opened.transaction, {
      kind: "interruptDecision",
      fill: interruptDecisionFill(decision.decisionHole, {
        kind: "decline",
        responderId: spellTargetId,
      }),
    });
    if (declined.tag !== "settled") throw new Error("Expected the cast.");
    expect(laidSpells(declined.resolution.session.state)).toEqual([]);
  });
});

type ActivationMechanics = Extract<
  ReturnType<typeof spellRecord>["mechanics"],
  { readonly family: "activation" }
>;

function admissionOf(
  change: (mechanics: ActivationMechanics) => unknown,
  spellId = removeCurseUnitId,
) {
  const base = spellRecord(spellId);
  if (base.mechanics.family !== "activation")
    throw new Error("Expected activation mechanics.");
  const { mechanics, spellDefinitionRuleFacts } = spellAdmissionSource(
    decodeSpellRecordForTest({
      ...base,
      id: "synthetic_curse_removal",
      name: "Synthetic Curse Removal",
      provenance: {
        kind: "synthetic-test",
        section: "synthetic_curse_removal",
      },
      mechanics: change(base.mechanics),
    }),
  );
  return curseRemovalProfile.admitMechanics({
    mechanics,
    spellDefinitionRuleFacts,
  });
}

function withPhase(
  mechanics: ActivationMechanics,
  change: (phase: object) => object,
) {
  const [phase, ...others] = mechanics.phases;
  return { ...mechanics, phases: [change(phase), ...others] };
}

describe("curseRemoval admission", () => {
  test("admits the mechanics whatever the spell is called", () => {
    expect(admissionOf((mechanics) => mechanics).tag).toBe("supported");
  });

  test("leaves spells that end no curses to others", () => {
    expect(admissionOf((mechanics) => mechanics, "cure_wounds").tag).toBe(
      "notRepresented",
    );
  });

  test.each([
    [
      "castingTime",
      (mechanics: ActivationMechanics) => ({
        ...mechanics,
        castingTime: { kind: "bonus_action" },
      }),
    ],
    [
      "range",
      (mechanics: ActivationMechanics) => ({
        ...mechanics,
        range: { kind: "point", feet: 30 },
      }),
    ],
    [
      "duration",
      (mechanics: ActivationMechanics) => ({
        ...mechanics,
        duration: { kind: "timed", value: { amount: 1, unit: "minute" } },
      }),
    ],
    [
      "phases",
      (mechanics: ActivationMechanics) => ({
        ...mechanics,
        phases: [...mechanics.phases, ...mechanics.phases],
      }),
    ],
    [
      "attachment",
      (mechanics: ActivationMechanics) =>
        withPhase(mechanics, (phase) => ({
          ...phase,
          attachment: { kind: "self" },
        })),
    ],
    [
      "attachment",
      (mechanics: ActivationMechanics) =>
        withPhase(mechanics, (phase) => ({
          ...phase,
          attachment: {
            kind: "hole",
            holeId: "synthetic_target",
            value: {
              kind: "target",
              selection: { mode: "one", targetKinds: ["creature"] },
            },
          },
        })),
    ],
    [
      "effects",
      (mechanics: ActivationMechanics) =>
        withPhase(mechanics, (phase) => ({
          ...phase,
          effects: [
            {
              kind: "end_all_curses",
              cursedMagicItem: "curse_remains_attunement_ends",
            },
            { kind: "none" },
          ],
        })),
    ],
  ])("rejects another %s", (failedFact, change) => {
    expect(admissionOf(change)).toMatchObject({
      tag: "unsupported",
      issues: [{ failedFact }],
    });
  });
});

// RAW: .references/srd-5.2.1/monsters-A-Z.md:5027, "Divine Aid (2/Day)".
test("a Deva lifts a curse with its Bonus Action, twice a day", () => {
  const devaId = combatantId("curse-removal-deva");
  const curseRemovalActs = (play: BattlePlay) =>
    discoverBattleActs(play.session).filter(
      (act) =>
        battleActSpellPresentation(act)?.invocation.procedure ===
        "curseRemoval",
    );
  let play = battleWithLaid(["hex"], {
    statBlockTargets: [
      {
        combatantId: devaId,
        statBlock: catalogStatBlock("stat_block_deva"),
        initiative: 9,
      },
    ],
  });
  const toDevaTurn = (from: BattlePlay): BattlePlay =>
    currentActorId(from.session.state) === devaId
      ? from
      : toDevaTurn(turnEnded(from));

  for (const castsLeft of [1, 0]) {
    play = toDevaTurn(play);
    const [act] = curseRemovalActs(play);
    if (act === undefined) throw new Error("Expected Divine Aid.");
    play = castAt(play, act, removeCurseUnitId, spellTargetId);
    const { state } = play.session;
    expect(laidSpells(state)).toEqual([]);
    expect(concentrates(state, spellCasterId)).toBe(false);
    expect(state.currentTurnResources.actionTakenThisTurn).toBe(false);
    expect(curseRemovalActs(play)).toEqual([]);
    play = turnEnded(play);
    expect(curseRemovalActs(toDevaTurn(play))).toHaveLength(
      castsLeft === 0 ? 0 : 1,
    );
  }
});
