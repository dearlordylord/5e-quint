// When does a caster's old Concentration spell end?
//
// rules-glossary.md:455: "You lose Concentration on an effect the moment you
// start casting a spell that requires Concentration or activate another effect
// that requires Concentration."
//
// So every roll of the new casting already happens without the old spell, and
// the old spell stays gone when the new one is countered (spells.md:1497: "the
// spell dissipates with no effect") or resisted. A casting that is refused, or
// still only a question, has not started: nothing ends.
//
// The model battle-runtime-concentration-break-teardown.mbt.qnt replays the
// same rule for Bless and Hold Person over whole battles.
import { describe, expect, test } from "vitest";
import {
  battleActSpellPresentation,
  discoverBattleActs,
} from "./battle-act-composition.ts";
import { soundlessAreas } from "./battle-reducer/soundless-area.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import { settleBattleRuntimeTransaction } from "./battle-runtime-transaction.ts";
import {
  battleId,
  characterSeed,
  simultaneousEffectOrderFill,
  startBattleSessionRight,
  targetFill,
  triggeredUseDecisionFill,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  answersFor,
  CASTING_ROUTES,
  offeredCasting,
  routeTargetId,
} from "./casting-routes.test-support.ts";
import type { BattleHole, BattleState } from "./battle-state-execution.ts";
import {
  askedOf,
  attack,
  concentrates,
  dice,
  endTurn,
  play,
  saves,
  type Ask,
} from "./hunt-concentration-table.test-support.ts";
import { withState } from "./confusion.test-support.ts";
import { combatantId, type CombatantId } from "./identity.ts";
import { snapshotBattle } from "./index.ts";
import { reactorSeesCastingFill } from "./reaction-spell-battle.test-support.ts";
import { silencedBy } from "./soundless-area.test-support.ts";
import {
  attackTargetFill,
  requireCombatant,
  zeroAbilityWeaponAttackWithSyntheticMastery,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  spatialMeleeSpellAttackProxyPositionFill,
  spatialMeleeSpellAttackProxyTargetFill,
  spellTargetFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const casterId = combatantId("caster");
const otherId = combatantId("other-caster");
const targetId = combatantId("target");

type Seed = Parameters<typeof characterSeed>[0];

const creature = (
  id: CombatantId,
  initiative: number,
  spells: readonly string[],
  className: NonNullable<Seed["classLevels"]>[number]["className"] = "bard",
  weapon: Seed["attack"] = null,
  slotLevels: readonly (1 | 2 | 3)[] = [1, 2, 3],
) =>
  characterSeed({
    combatantId: id,
    displayName: id,
    initiative,
    attack: weapon,
    currentHp: 40,
    maxHp: 40,
    classLevels: [{ className, level: 5 }],
    spellcasting: wizardSpellcasting({
      className,
      cantrips: [],
      preparedSpells: spells.map(spellRecord),
      spellSlots: slotLevels.map((spellLevel) => ({ spellLevel, count: 3 })),
    }),
  });

const table = (
  spells: readonly string[],
  others: readonly string[] = [],
): BattleRuntimeSession =>
  startBattleSessionRight({
    battleId: battleId("casting-ends-concentration"),
    combatants: [
      creature(casterId, 20, spells),
      creature(otherId, 15, others),
      creature(targetId, 10, [], "fighter"),
    ],
  });

type CastMode = "cast" | "ready";

const castAct = (
  session: BattleRuntimeSession,
  spellId: string,
  mode: CastMode = "cast",
) => {
  const act = discoverBattleActs(session).find((candidate) => {
    const invocation = battleActSpellPresentation(candidate)?.invocation;
    return (
      invocation?.tag === "spellSlot" &&
      invocation.spellId === spellId &&
      (candidate.subject.tag === "actionSpell" ||
        candidate.subject.tag === "bonusActionSpell") &&
      candidate.subject.mode.tag === mode &&
      (candidate.subject.mode.tag !== "ready" ||
        candidate.subject.mode.trigger === "attackHit")
    );
  });
  if (act === undefined) throw new Error(`Expected ${spellId} to be offered.`);
  return act;
};

const turnOf = (session: BattleRuntimeSession, id: CombatantId) => {
  let next = session;
  while (snapshotBattle(next.state).currentActorId !== id)
    next = endTurn(next, failsAnySave).session;
  return next;
};

const nextTurnOf = (session: BattleRuntimeSession, id: CombatantId) =>
  turnOf(endTurn(session, failsAnySave).session, id);

const fails = (hole: BattleHole) =>
  saves(hole, [{ targetId, succeeded: false }]);
const failsAnySave = { savingThrowOutcome: fails };

const holds = (
  session: BattleRuntimeSession,
  sourceId: CombatantId,
  spellId: string,
) =>
  play(session, castAct(session, spellId).subject, {
    spellTargetList: (hole) =>
      spellTargetListFill(hole, sourceId, spellId, [targetId]),
    ...failsAnySave,
  }).session;

/** What the battle adds to a save, and how it is rolled. */
const changes = ({
  targetBonuses,
  targetRollModes,
}: Ask<"savingThrowOutcome">) => ({
  dice: targetBonuses.length,
  modes: targetRollModes.map(({ rollMode }) => rollMode),
});
const UNCHANGED = { dice: 0, modes: [] };

const effectsFrom = (
  { state }: { readonly state: BattleState },
  sourceId: CombatantId,
) =>
  requireCombatant(state, targetId).activeEffects.filter(
    (effect) =>
      "sourceCombatantId" in effect && effect.sourceCombatantId === sourceId,
  ).length;

const slotsSpent = (session: BattleRuntimeSession, id: CombatantId) => {
  const { origin } = requireCombatant(session.state, id);
  return origin.kind === "character"
    ? (origin.spellcasting?.spellSlots ?? []).reduce(
        (total, { expended }) => total + Number(expended),
        0,
      )
    : 0;
};

const MODES = [
  ["live", false],
  ["restored", true],
] as const;

describe.each(MODES)("a new Concentration casting, %s", (_mode, restore) => {
  const targetsAndFails = (spellId: string) => ({
    spellTargetList: (hole: Ask<"spellTargetList">) =>
      spellTargetListFill(hole, casterId, spellId, [targetId]),
    ...failsAnySave,
  });

  // Bless adds 1d4 to the save and Bane subtracts it, and both have ended.
  test.each([
    ["bane", "hideous_laughter"],
    ["bane", "hold_person"],
    ["bless", "hold_person"],
    ["bless", "bane"],
    ["bane", "bane"],
  ])("%s then %s: the save has no d4", (held, cast) => {
    const holding = holds(table([held, cast]), casterId, held);
    const turn = nextTurnOf(holding, casterId);
    const played = play(
      turn,
      castAct(turn, cast).subject,
      targetsAndFails(cast),
      {
        restore,
      },
    );
    expect(askedOf(played, "savingThrowOutcome").map(changes)).toEqual([
      UNCHANGED,
    ]);
    expect(effectsFrom(played.session, casterId)).toBe(1);
    expect(concentrates(played.session, casterId)).toBe(true);
    expect(slotsSpent(played.session, casterId)).toBe(2);
  });

  test("another caster's Bane still takes its d4", () => {
    const opened = table(["bane", "hold_person"], ["bane"]);
    const own = holds(opened, casterId, "bane");
    const both = holds(turnOf(own, otherId), otherId, "bane");
    const turn = nextTurnOf(both, casterId);
    const played = play(
      turn,
      castAct(turn, "hold_person").subject,
      targetsAndFails("hold_person"),
      { restore },
    );
    const [save] = askedOf(played, "savingThrowOutcome");
    expect(
      save?.targetBonuses.map((bonus) =>
        "sourceCombatantId" in bonus ? bonus.sourceCombatantId : bonus.kind,
      ),
    ).toEqual([otherId]);
    expect(effectsFrom(played.session, otherId)).toBe(1);
  });

  // rules-glossary.md:1222: a Restrained creature has "Disadvantage on
  // Dexterity saving throws". Faerie Fire asks its save first.
  test("Entangle then Faerie Fire: the Dexterity save is rolled normally", () => {
    const area = (kind: "projection" | "plants") => (hole: BattleHole) => {
      const fill = fails(hole);
      return {
        ...fill,
        value: {
          ...fill.value,
          area:
            kind === "projection"
              ? {
                  kind: "saveGatedTargetProjectionArea" as const,
                  originAnchorId: casterId,
                  affectedTargetIds: [targetId],
                  affectedObjectIds: [],
                }
              : { originAnchorId: casterId, affectedTargetIds: [targetId] },
        },
      };
    };
    const opened = table(["entangle", "faerie_fire"]);
    const entangled = play(opened, castAct(opened, "entangle").subject, {
      savingThrowOutcome: area("plants"),
    }).session;
    const turn = nextTurnOf(entangled, casterId);
    const act = castAct(turn, "faerie_fire");
    // The offer shows the same save that the casting then asks.
    expect(
      act.initialHoles.flatMap((hole) =>
        hole.kind === "savingThrowOutcome" ? [changes(hole)] : [],
      ),
    ).toEqual([UNCHANGED]);
    const played = play(
      turn,
      act.subject,
      { savingThrowOutcome: area("projection") },
      { restore },
    );
    expect(askedOf(played, "savingThrowOutcome").map(changes)).toEqual([
      UNCHANGED,
    ]);
  });

  // spells.md, "Spiritual Weapon": the caster attacks as the force appears.
  const strikes = (held: "bless" | "hold_person", spellId: string) => {
    const opened = table([held, spellId]);
    const holding = play(opened, castAct(opened, held).subject, {
      spellTargetList: (hole) =>
        spellTargetListFill(hole, casterId, held, [
          held === "bless" ? casterId : targetId,
        ]),
      ...failsAnySave,
    }).session;
    const turn = nextTurnOf(holding, casterId);
    const played = play(
      turn,
      castAct(turn, spellId).subject,
      {
        spatialMeleeSpellAttackProxyPosition: (hole) =>
          spatialMeleeSpellAttackProxyPositionFill({ hole }),
        targetChoice: (hole) =>
          spellId === "spiritual_weapon"
            ? spatialMeleeSpellAttackProxyTargetFill(
                hole,
                spellId,
                casterId,
                targetId,
              )
            : targetFill(hole, targetId),
        attackRoll: (hole) => attack(hole, 2),
      },
      { restore },
    );
    const [roll] = askedOf(played, "attackRoll");
    return {
      dice: roll?.d20RollModifiers?.length ?? 0,
      mode: roll?.rollMode ?? "normal",
      stillHolds:
        requireCombatant(played.session.state, casterId).activeEffects.some(
          ({ kind }) => kind === "d20RollModifier",
        ) || effectsFrom(played.session, casterId) > 0,
    };
  };

  test("Bless then Spiritual Weapon: the attack has no d4", () => {
    expect(strikes("bless", "spiritual_weapon")).toEqual({
      dice: 0,
      mode: "normal",
      stillHolds: false,
    });
  });

  test("Hold Person then Spiritual Weapon: the attack has no Advantage", () => {
    expect(strikes("hold_person", "spiritual_weapon")).toEqual({
      dice: 0,
      mode: "normal",
      stillHolds: false,
    });
  });

  test("Guiding Bolt needs no Concentration, so Bless stays", () => {
    expect(strikes("bless", "guiding_bolt")).toEqual({
      dice: 1,
      mode: "normal",
      stillHolds: true,
    });
  });

  // spells.md, "Ensnaring Strike": cast as the weapon hits, and the target
  // makes its save then. The attack roll before it still had the old spell.
  test("Bane then Ensnaring Strike at a hit: the save has no d4", () => {
    const opened = startBattleSessionRight({
      battleId: battleId("casting-ends-concentration-at-a-hit"),
      combatants: [
        creature(
          casterId,
          20,
          ["bane", "ensnaring_strike"],
          "ranger",
          zeroAbilityWeaponAttackWithSyntheticMastery("weapon_mace"),
          [1],
        ),
        creature(targetId, 10, [], "fighter"),
      ],
    });
    const turn = nextTurnOf(holds(opened, casterId, "bane"), casterId);
    const swing = discoverBattleActs(turn).find(
      ({ subject, presentation }) =>
        subject.tag === "action" &&
        subject.action === "attack" &&
        presentation.kind === "attack",
    );
    if (swing === undefined) throw new Error("Expected the mace's attack.");
    const played = play(
      turn,
      swing.subject,
      {
        targetChoice: (hole) => attackTargetFill(hole, casterId, targetId),
        attackRoll: (hole) => attack(hole, 15),
        simultaneousEffectOrder: (hole) => simultaneousEffectOrderFill(hole),
        triggeredUseDecision: (hole) => triggeredUseDecisionFill(hole, "use"),
        rolledDice: (hole) => dice(hole, [1]),
        ...failsAnySave,
      },
      { restore },
    );
    expect(askedOf(played, "savingThrowOutcome").map(changes)).toEqual([
      UNCHANGED,
    ]);
    expect(effectsFrom(played.session, casterId)).toBe(1);
  });

  // spells.md, "Silence": a spell with a Verbal component can't be cast there.
  // The hit offers its spells while the caster's old spell still stands.
  test.each([
    ["elsewhere", [], 1],
    ["around the caster", [casterId], 0],
  ] as const)("own Silence %s, then a hit", (_where, insideIds, offers) => {
    const opened = startBattleSessionRight({
      battleId: battleId("silence-at-a-hit"),
      combatants: [
        creature(
          casterId,
          20,
          ["ensnaring_strike"],
          "ranger",
          zeroAbilityWeaponAttackWithSyntheticMastery("weapon_mace"),
          [1],
        ),
        creature(targetId, 10, [], "fighter"),
      ],
    });
    const silenced = withState(
      opened,
      silencedBy(opened.state, casterId, insideIds),
    );
    const swing = discoverBattleActs(silenced).find(
      ({ subject, presentation }) =>
        subject.tag === "action" &&
        subject.action === "attack" &&
        presentation.kind === "attack",
    );
    if (swing === undefined) throw new Error("Expected the mace's attack.");
    const played = play(
      silenced,
      swing.subject,
      {
        targetChoice: (hole) => attackTargetFill(hole, casterId, targetId),
        attackRoll: (hole) => attack(hole, 15),
        simultaneousEffectOrder: (hole) => simultaneousEffectOrderFill(hole),
        triggeredUseDecision: (hole) => triggeredUseDecisionFill(hole, "use"),
        rolledDice: (hole) => dice(hole, [1]),
        ...failsAnySave,
      },
      { restore },
    );
    expect(askedOf(played, "triggeredUseDecision")).toHaveLength(offers);
    expect(soundlessAreas(played.session.state)).toHaveLength(1 - offers);
  });

  // rules-glossary.md:1208: a readied spell is cast when it is readied.
  test("a Readied Mind Spike ends Bane as it is readied", () => {
    const opened = table(["bane", "mind_spike"]);
    const turn = nextTurnOf(holds(opened, casterId, "bane"), casterId);
    const readied = play(
      turn,
      castAct(turn, "mind_spike", "ready").subject,
      {},
      { restore },
    ).session;
    expect(effectsFrom(readied, casterId)).toBe(0);
    expect(concentrates(readied, casterId)).toBe(true);
  });

  test("Bane then a cast Mind Spike: the save has no d4", () => {
    const opened = table(["bane", "mind_spike"]);
    const turn = nextTurnOf(holds(opened, casterId, "bane"), casterId);
    const played = play(
      turn,
      castAct(turn, "mind_spike").subject,
      {
        targetChoice: (hole) =>
          spellTargetFill(hole, "mind_spike", casterId, targetId),
        ...failsAnySave,
        rolledDice: (hole) => dice(hole, [1, 1, 1]),
      },
      { restore },
    );
    expect(askedOf(played, "savingThrowOutcome").map(changes)).toEqual([
      UNCHANGED,
    ]);
  });

  // The question is asked before anything is paid, so the table can still take
  // the casting back: until its answer the battle stands as it was.
  test("while the save is only asked, the battle still has Bane", () => {
    const turn = nextTurnOf(
      holds(table(["bane", "hideous_laughter"]), casterId, "bane"),
      casterId,
    );
    let atSave:
      | { readonly effects: number; readonly concentrates: boolean }
      | undefined;
    play(
      turn,
      castAct(turn, "hideous_laughter").subject,
      {
        ...targetsAndFails("hideous_laughter"),
        savingThrowOutcome: (hole, _nth, state) => {
          atSave = {
            effects: effectsFrom({ state }, casterId),
            concentrates:
              requireCombatant(state, casterId).concentration !== null,
          };
          return fails(hole);
        },
      },
      { restore },
    );
    expect(atSave).toEqual({ effects: 1, concentrates: true });
  });

  // spells.md, "Fly": "When the spell ends, the target falls if it is still
  // aloft, unless it can stop the fall."
  test("Fly then Hold Person: the save comes first, then the fall is asked", () => {
    const opened = table(["fly", "hold_person"]);
    const flying = play(opened, castAct(opened, "fly").subject, {
      targetChoice: (hole) => spellTargetFill(hole, "fly", casterId, casterId),
      spellTargetList: (hole) =>
        spellTargetListFill(hole, casterId, "fly", [casterId]),
    }).session;
    const turn = nextTurnOf(flying, casterId);
    const played = play(
      turn,
      castAct(turn, "hold_person").subject,
      targetsAndFails("hold_person"),
      { restore },
    );
    expect(played.log).toEqual(["spellTargetList", "savingThrowOutcome"]);
    expect(effectsFrom(played.session, casterId)).toBe(1);
    expect(played.session.state.interruptStack.map(({ kind }) => kind)).toEqual(
      ["grantedFlightEndFallCleanup"],
    );
  });

  // The same spell, cast in the other ways there are.
  test.each([
    ["charged item", 1],
    ["Quickened Spell", 1],
    ["Stat Block", 1],
    // Hunter's Mark lets its target make no save.
    ["free use", 0],
  ] as const)("Bane then a casting by %s: Bane is gone", (name, savesMade) => {
    const route = CASTING_ROUTES[name]();
    const { casterId: id, session } = route;
    const bane = discoverBattleActs(session).find(
      (act) => battleActSpellPresentation(act)?.invocation.spellId === "bane",
    );
    if (bane === undefined) throw new Error("Expected Bane.");
    const holding = play(
      session,
      bane.subject,
      answersFor({ ...route, spellId: "bane" }),
    ).session;
    const effects = (battle: BattleRuntimeSession) =>
      requireCombatant(battle.state, routeTargetId).activeEffects.map(
        ({ kind }) => kind,
      );
    expect(effects(holding)).toContain("d20RollModifier");
    const turn = nextTurnOf(holding, id);
    const act = offeredCasting(turn, route);
    if (act === undefined) throw new Error("Expected the casting.");
    const played = play(turn, act.subject, answersFor(route), {
      // This synthetic Stat Block's battle can't be restored, even at its start.
      restore: restore && name !== "Stat Block",
    });
    expect(askedOf(played, "savingThrowOutcome").map(changes)).toEqual(
      Array.from({ length: savesMade }, () => UNCHANGED),
    );
    expect(effects(played.session)).not.toContain("d20RollModifier");
    expect(
      requireCombatant(played.session.state, id).concentration
        ?.sourceProcedureRef,
    ).toBe(
      "procedureRef" in act.subject ? act.subject.procedureRef : undefined,
    );
    expect(slotsSpent(played.session, id)).toBe(
      {
        "charged item": 1,
        "Quickened Spell": 2,
        "Stat Block": 0,
        "free use": 1,
      }[name],
    );
  });

  // Not Hold Person: nobody is asked for a Counterspell against it (#1240).
  describe("under a Counterspell", () => {
    const against = (spellId: string, counters: boolean) => {
      const opened = table(["bless", spellId], ["counterspell"]);
      const turn = nextTurnOf(holds(opened, casterId, "bless"), casterId);
      const act = castAct(turn, spellId);
      const facts = act.initialHoles.flatMap((hole) =>
        "spellCastReactionRequests" in hole
          ? [reactorSeesCastingFill(hole)]
          : [],
      );
      return play(
        turn,
        act.subject,
        {
          ...targetsAndFails(spellId),
          targetChoice: (hole) => targetFill(hole, targetId),
        },
        {
          restore,
          opening: facts,
          onWindow: ({ choices }) => {
            const choice = choices.find(
              (candidate) =>
                candidate.kind === "nestedProcedure" &&
                candidate.subject.command === "castTriggeredReactionSpell",
            );
            if (
              choice?.kind !== "nestedProcedure" ||
              choice.subject.command !== "castTriggeredReactionSpell"
            )
              throw new Error("Expected Counterspell.");
            const save = choice.initialHoles.find(
              ({ kind }) => kind === "savingThrowOutcome",
            );
            if (save === undefined)
              throw new Error("Expected Counterspell's save.");
            return {
              kind: "resolve",
              responderId: otherId,
              choice: {
                kind: "castTriggeredReactionSpell",
                procedureRef: choice.subject.procedureRef,
                fills: [
                  saves(save, [{ targetId: casterId, succeeded: !counters }]),
                ],
              },
            };
          },
        },
      );
    };

    test("the old spell is gone though the new one is countered", () => {
      const played = against("bane", true);
      expect(askedOf(played, "savingThrowOutcome")).toEqual([]);
      expect(effectsFrom(played.session, casterId)).toBe(0);
      expect(concentrates(played.session, casterId)).toBe(false);
      // spells.md:1497: "the slot isn't expended". Bless's one is.
      expect(slotsSpent(played.session, casterId)).toBe(1);
    });

    test("the new spell's save has no d4 when it survives", () => {
      const played = against("bane", false);
      expect(askedOf(played, "savingThrowOutcome").map(changes)).toEqual([
        UNCHANGED,
      ]);
      expect(effectsFrom(played.session, casterId)).toBe(1);
    });

    test("a countered spell without Concentration ends nothing", () => {
      const played = against("guiding_bolt", true);
      expect(effectsFrom(played.session, casterId)).toBe(1);
      expect(concentrates(played.session, casterId)).toBe(true);
    });
  });
});

test("an illegal target is refused and nothing ends", () => {
  const turn = nextTurnOf(
    holds(table(["bane", "hold_person"]), casterId, "bane"),
    casterId,
  );
  const { subject } = castAct(turn, "hold_person");
  const asked = settleBattleRuntimeTransaction({
    session: turn,
    transaction: null,
    operation: { kind: "ordinarySubject", subject, fills: [] },
  });
  if (
    asked.tag !== "needsHoles" ||
    asked.resolution.envelope.frontier.kind !== "holes"
  )
    throw new Error("Expected Hold Person to ask for its target.");
  const [hole] = asked.resolution.envelope.frontier.holes;
  if (hole.kind !== "spellTargetList")
    throw new Error("Expected a target list.");
  const legal = spellTargetListFill(hole, casterId, "hold_person", [targetId]);
  const refused = settleBattleRuntimeTransaction({
    session: asked.resolution.session,
    transaction: asked.transaction,
    operation: {
      kind: "ordinarySubject",
      subject: asked.resolution.envelope.frontier.replaySubject,
      fills: [
        {
          ...legal,
          value: { ...legal.value, targetIds: [combatantId("nobody")] },
        },
      ],
    },
  });
  expect(refused.tag).toBe("invalid");
  if (refused.tag !== "invalid") throw new Error("Expected a refusal.");
  const { session } = refused.resolution;
  expect(effectsFrom(session, casterId)).toBe(1);
  expect(concentrates(session, casterId)).toBe(true);
  expect(slotsSpent(session, casterId)).toBe(1);
});
