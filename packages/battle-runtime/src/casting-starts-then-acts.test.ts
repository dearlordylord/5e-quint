// What is judged before a casting ends its caster's old spell, and what after?
//
// What must be true for a casting to start is judged on the battle before it.
// What the spell then does is judged on the battle after.
//
// rules-glossary.md:455: "You lose Concentration on an effect the moment you
// start casting a spell that requires Concentration". So the old spell is gone
// when the caster picks its targets (spells.md:228: "To target something with a
// spell, a caster must have a clear path to it"), and when somebody reacts to
// the casting. casting-refused-ends-nothing.test.ts has the other half: what
// the old spell itself forbids is never started.
import { describe, expect, test } from "vitest";
import {
  battleActSpellPresentation,
  discoverBattleActs,
} from "./battle-act-composition.ts";
import {
  answered,
  askedHole,
  begun,
  cancelled,
  openedPlay,
  submitToBattle,
} from "./battle-play.test-support.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  battleId,
  characterSeed,
  simultaneousEffectOrderFill,
  startBattleSessionRight,
  triggeredUseDecisionFill,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { battleStateWithFlySpeedGrantEndFallCleanupFrames } from "./battle-reducer/granted-flight-end-fall-cleanup.ts";
import { needsHolesResultCommitsState } from "./battle-reducer/needs-holes-result.ts";
import { admitBattleResolutionInput } from "./battle-reducer/resolution-admission.ts";
import { resolveSpellAct } from "./battle-reducer/spell-act-questions.ts";
import { spellProcedureExecutionRegistry } from "./battle-reducer/spell-procedure-profiles/execution-composition.ts";
import { collectedArmorClass } from "./battle-reducer/armor-class-collector.ts";
import { battleMovementBudgetForActor } from "./battle-reducer/movement-speed.ts";
import { combatantConditions } from "./battle-reducer/combatant-conditions.ts";
import { combatantIsAwayFromBattlefield } from "./battle-reducer/away-from-battlefield.ts";
import { combatantIsEnclosed } from "./battle-reducer/enclosing-barrier.ts";
import {
  CASTING_ROUTES,
  isCast,
  offeredCasting,
  routeTargetId,
  sorcererWith,
  type CastingRouteName,
} from "./casting-routes.test-support.ts";
import { withState } from "./confusion.test-support.ts";
import {
  askedOf,
  attack,
  concentrates,
  dice,
  endTurn,
  play,
  saves,
  type Answers,
  type Ask,
} from "./hunt-concentration-table.test-support.ts";
import { battleAreaId, combatantId, type CombatantId } from "./identity.ts";
import { snapshotBattle, type BattleHole } from "./index.ts";
import { reactorSeesCastingFill } from "./reaction-spell-battle.test-support.ts";
import { silencedBy } from "./soundless-area.test-support.ts";
import {
  attackTargetFill,
  requireCombatant,
  zeroAbilityWeaponAttackWithSyntheticMastery,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  knownWillingSpellTargetFill,
  spellTargetFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";

const casterId = combatantId("caster");
const otherId = combatantId("other-caster");
const targetId = combatantId("target");

type Seed = Parameters<typeof characterSeed>[0];

const creature = (
  id: CombatantId,
  initiative: number,
  spells: readonly string[],
  className: NonNullable<Seed["classLevels"]>[number]["className"] = "wizard",
  weapon: Seed["attack"] = null,
  slotLevels: readonly (1 | 2 | 3 | 4)[] = [1, 2, 3, 4],
) =>
  characterSeed({
    combatantId: id,
    displayName: id,
    initiative,
    attack: weapon,
    currentHp: 40,
    maxHp: 40,
    classLevels: [{ className, level: 7 }],
    spellcasting: wizardSpellcasting({
      className,
      cantrips: [],
      preparedSpells: spells.map(spellRecord),
      spellSlots: slotLevels.map((spellLevel) => ({ spellLevel, count: 3 })),
    }),
  });

type Tail<Items extends readonly unknown[]> = Items extends readonly [
  unknown,
  unknown,
  unknown,
  ...infer Rest,
]
  ? Rest
  : [];

const table = (
  spells: readonly string[],
  others: readonly string[] = [],
  ...caster: Tail<Parameters<typeof creature>>
): BattleRuntimeSession =>
  startBattleSessionRight({
    battleId: battleId("casting-starts-then-acts"),
    combatants: [
      creature(casterId, 20, spells, ...caster),
      creature(otherId, 15, others),
      creature(targetId, 10, [], "fighter"),
    ],
  });

const maybeCastAct = (
  session: BattleRuntimeSession,
  spellId: string,
  mode: "cast" | "ready" = "cast",
) =>
  discoverBattleActs(session).find((candidate) => {
    const invocation = battleActSpellPresentation(candidate)?.invocation;
    return (
      invocation?.tag === "spellSlot" &&
      invocation.spellId === spellId &&
      (candidate.subject.tag === "actionSpell" ||
        candidate.subject.tag === "bonusActionSpell") &&
      candidate.subject.mode.tag === mode
    );
  });

const castAct = (...act: Parameters<typeof maybeCastAct>) => {
  const offered = maybeCastAct(...act);
  if (offered === undefined) throw new Error(`Expected ${act[1]}.`);
  return offered;
};

/** The creature whose turn it is fails the save that ends its turn. */
const failsItsSave: Answers = {
  savingThrowOutcome: (hole, _nth, state) =>
    saves(hole, [
      { targetId: snapshotBattle(state).currentActorId, succeeded: false },
    ]),
};

const at = (
  sourceId: CombatantId,
  spellId: string,
  who: CombatantId,
): Answers => ({
  targetChoice: (hole) =>
    (spellId === "haste" ? knownWillingSpellTargetFill : spellTargetFill)(
      hole,
      spellId,
      sourceId,
      who,
    ),
  spellTargetList: (hole) =>
    spellTargetListFill(hole, sourceId, spellId, [who]),
  savingThrowOutcome: (hole) =>
    saves(hole, [{ targetId: who, succeeded: false }]),
});

const casts = (
  session: BattleRuntimeSession,
  sourceId: CombatantId,
  spellId: string,
  who: CombatantId,
) =>
  play(session, castAct(session, spellId).subject, at(sourceId, spellId, who))
    .session;

const turnOf = (session: BattleRuntimeSession, id: CombatantId) => {
  let next = session;
  while (snapshotBattle(next.state).currentActorId !== id)
    next = endTurn(next, failsItsSave).session;
  return next;
};
const nextTurnOf = (session: BattleRuntimeSession, id: CombatantId) =>
  turnOf(endTurn(session, failsItsSave).session, id);

const targetsOf = (holes: readonly BattleHole[]) =>
  holes.flatMap((hole) =>
    hole.kind === "spellTargetList" || hole.kind === "targetChoice"
      ? hole.choices
      : [],
  );

const has = (
  { state }: BattleRuntimeSession,
  id: CombatantId,
  condition: "paralyzed" | "incapacitated",
) =>
  hasCondition(
    combatantConditions(state, requireCombatant(state, id)),
    condition,
  );

const MODES = [
  ["live", false],
  ["restored", true],
] as const;

describe.each(MODES)("the caster's own old spell, %s", (_mode, restore) => {
  // spells.md:4608: "Nothing... can pass through the barrier, in or out".
  test.each([
    ["the target", targetId],
    ["the caster", casterId],
  ])(
    "Resilient Sphere around %s is gone when Hold Person picks its target",
    (_who, enclosedId) => {
      const spells = ["resilient_sphere", "hold_person"];
      const turn = nextTurnOf(
        casts(table(spells), casterId, "resilient_sphere", enclosedId),
        casterId,
      );
      expect(combatantIsEnclosed(turn.state, enclosedId)).toBe(true);
      const act = castAct(turn, "hold_person");
      const everybody = [casterId, otherId, targetId];
      expect(targetsOf(act.initialHoles)).toEqual(everybody);
      const played = play(
        turn,
        act.subject,
        at(casterId, "hold_person", targetId),
        { restore },
      );
      expect(targetsOf(askedOf(played, "spellTargetList"))).toEqual(everybody);
      expect(combatantIsEnclosed(played.session.state, enclosedId)).toBe(false);
      expect(has(played.session, targetId, "paralyzed")).toBe(true);
    },
  );

  test("Resilient Sphere is still there while the questions are open, and after the casting is taken back", () => {
    const turn = nextTurnOf(
      casts(
        table(["resilient_sphere", "hold_person"]),
        casterId,
        "resilient_sphere",
        targetId,
      ),
      casterId,
    );
    const open = begun(openedPlay(turn), castAct(turn, "hold_person"));
    expect(open.session.state).toEqual(turn.state);
    expect(cancelled(open).session.state).toEqual(turn.state);
    const targeted = answered(
      open,
      spellTargetListFill(
        askedHole(open, "spellTargetList"),
        casterId,
        "hold_person",
        [targetId],
      ),
    );
    expect(askedHole(targeted, "savingThrowOutcome")).toBeDefined();
    expect(targeted.session.state).toEqual(turn.state);
  });

  // The old sphere goes on: this spell doesn't end it.
  test("Resilient Sphere keeps its creature from a spell without Concentration", () => {
    const turn = nextTurnOf(
      casts(
        table(["resilient_sphere", "charm_person"]),
        casterId,
        "resilient_sphere",
        targetId,
      ),
      casterId,
    );
    expect(targetsOf(castAct(turn, "charm_person").initialHoles)).toEqual([
      casterId,
      otherId,
    ]);
    expect(() => casts(turn, casterId, "charm_person", targetId)).toThrow(
      "Nothing passes the barrier around a creature",
    );
  });

  test("another caster's Resilient Sphere keeps its creature from Hold Person", () => {
    const opened = table(["hold_person", "bane"], ["resilient_sphere"]);
    const own = casts(opened, casterId, "bane", targetId);
    const enclosed = casts(
      turnOf(own, otherId),
      otherId,
      "resilient_sphere",
      targetId,
    );
    const turn = nextTurnOf(enclosed, casterId);
    expect(targetsOf(castAct(turn, "hold_person").initialHoles)).toEqual([
      casterId,
      otherId,
    ]);
    expect(() => casts(turn, casterId, "hold_person", targetId)).toThrow(
      "Nothing passes the barrier around a creature",
    );
    expect(concentrates(turn, casterId)).toBe(true);
  });

  test("Resilient Sphere around the caster lets Darkness out", () => {
    const turn = nextTurnOf(
      casts(
        table(["resilient_sphere", "darkness"]),
        casterId,
        "resilient_sphere",
        casterId,
      ),
      casterId,
    );
    const played = play(
      turn,
      castAct(turn, "darkness").subject,
      {
        spellAreaChoice: (hole) => ({
          kind: "spellAreaChoice",
          holeId: hole.holeId,
          value: {
            kind: "magicalDarknessArea",
            areaId: battleAreaId("darkness"),
            originAnchor: { kind: "tableSelectedPoint" },
            spellCreatedLightOverlaps: [],
          },
        }),
      },
      { restore },
    ).session;
    expect(combatantIsEnclosed(played.state, casterId)).toBe(false);
    expect(
      requireCombatant(played.state, casterId).activeEffects.map(
        ({ kind }) => kind,
      ),
    ).toEqual(["magicalDarknessPointOrigin"]);
  });

  // spells.md, "Banishment": "When the spell ends, the target reappears in the
  // space it left".
  test("Banishment has brought its target back when Hold Person picks one", () => {
    const turn = nextTurnOf(
      casts(
        table(["banishment", "hold_person"], [], "sorcerer"),
        casterId,
        "banishment",
        targetId,
      ),
      casterId,
    );
    const away = (session: BattleRuntimeSession) =>
      combatantIsAwayFromBattlefield(session.state.combatants.get(targetId));
    expect(away(turn)).toBe(true);
    const act = castAct(turn, "hold_person");
    expect(targetsOf(act.initialHoles)).toContain(targetId);
    const played = play(
      turn,
      act.subject,
      at(casterId, "hold_person", targetId),
      { restore },
    ).session;
    expect(away(played)).toBe(false);
    expect(has(played, targetId, "paralyzed")).toBe(true);
  });

  // spells.md:3083: "When the spell ends, the target is Incapacitated and has a
  // Speed of 0 until the end of its next turn". rules-glossary.md:459: "Your
  // Concentration ends if you have the Incapacitated condition or you die."
  // The casting has started, so it goes on and is paid for (ASSUMPTIONS.md A190),
  // but nothing of the new spell lasts.
  test.each([
    ["hold_person", targetId, ["spellTargetList", "savingThrowOutcome"]],
    ["bless", casterId, ["spellTargetList"]],
    ["haste", casterId, ["targetChoice"]],
  ])(
    "Haste on its caster ends as it starts %s, and leaves it too tired to hold that",
    (spellId, who, questions) => {
      const tired = {
        incapacitated: true,
        concentrates: false,
        effects: ["condition", "speedModifier"],
        armorClass: 10,
        speed: 0,
      };
      const seen = (session: BattleRuntimeSession) => {
        const { state } = session;
        const caster = requireCombatant(state, casterId);
        return {
          incapacitated: has(session, casterId, "incapacitated"),
          concentrates: concentrates(session, casterId),
          effects: [
            ...new Set(caster.activeEffects.map(({ kind }) => kind)),
          ].sort(),
          armorClass: Number(collectedArmorClass(state, caster)),
          speed: Number(
            battleMovementBudgetForActor(state, casterId).remainingFeet,
          ),
        };
      };
      const spells = [...new Set(["haste", spellId])];
      const turn = nextTurnOf(
        casts(table(spells), casterId, "haste", casterId),
        casterId,
      );
      expect(seen(turn)).toMatchObject({
        incapacitated: false,
        concentrates: true,
        armorClass: 12,
        speed: 60,
      });
      const played = play(
        turn,
        castAct(turn, spellId).subject,
        at(casterId, spellId, who),
        { restore },
      );
      expect(played.log).toEqual(questions);
      expect(seen(played.session)).toEqual(tired);
      expect(
        requireCombatant(played.session.state, targetId).activeEffects,
      ).toEqual([]);
      const { origin } = requireCombatant(played.session.state, casterId);
      if (origin.kind !== "character") throw new Error("Expected a character.");
      expect(
        origin.spellcasting?.spellSlots.reduce(
          (spent, { expended }) => spent + Number(expended),
          0,
        ),
      ).toBe(2);
      // Neither the action nor the one that Haste gave is left.
      expect(
        discoverBattleActs(played.session).map(({ subject }) =>
          subject.tag === "runtimeCommand" ? subject.command : subject.tag,
        ),
      ).toEqual(["endTurn"]);
      // "Until the end of its next turn".
      const next = nextTurnOf(played.session, casterId);
      expect(seen(next)).toEqual(tired);
      expect(seen(endTurn(next, failsItsSave).session)).toMatchObject({
        incapacitated: false,
        concentrates: false,
        effects: [],
        armorClass: 10,
      });
    },
  );

  test("Haste on somebody else leaves its caster able to hold Hold Person", () => {
    const turn = nextTurnOf(
      casts(table(["haste", "hold_person"]), casterId, "haste", otherId),
      casterId,
    );
    const played = casts(turn, casterId, "hold_person", targetId);
    expect(has(played, otherId, "incapacitated")).toBe(true);
    expect(concentrates(played, casterId)).toBe(true);
    expect(has(played, targetId, "paralyzed")).toBe(true);
  });
});

const COUNTERED = [
  ["withstood", true],
  ["succeeds", false],
] as const;

/** Plays the act. The other caster counters it, and the caster makes this save. */
const underCounterspell = (
  session: BattleRuntimeSession,
  subject: Parameters<typeof play>[1],
  answers: Answers,
  options: { readonly restore: boolean; readonly saves: boolean },
  opening: Parameters<typeof play>[3] = {},
) => {
  const seen: Ask<"savingThrowOutcome">[] = [];
  const played = play(session, subject, answers, {
    ...opening,
    restore: options.restore,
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
        (hole): hole is Ask<"savingThrowOutcome"> =>
          hole.kind === "savingThrowOutcome",
      );
      if (save === undefined) throw new Error("Expected Counterspell's save.");
      seen.push(save);
      return {
        kind: "resolve",
        responderId: otherId,
        choice: {
          kind: "castTriggeredReactionSpell",
          procedureRef: choice.subject.procedureRef,
          fills: [
            saves(save, [{ targetId: casterId, succeeded: options.saves }]),
          ],
        },
      };
    },
  });
  return { ...played, counterspellSaves: seen };
};

const reactionFactsIn = (holes: readonly BattleHole[]) =>
  holes.flatMap((hole) =>
    hole.kind === "targetSpatialFacts" && "spellCastReactionRequests" in hole
      ? [reactorSeesCastingFill(hole)]
      : [],
  );

const weaponAttackIn = (session: BattleRuntimeSession) => {
  const swing = discoverBattleActs(session).find(
    ({ subject, presentation }) =>
      subject.tag === "action" &&
      subject.action === "attack" &&
      presentation.kind === "attack",
  );
  if (swing === undefined) throw new Error("Expected the attack.");
  return swing.subject;
};

/** The mace hits the target, and the caster takes the spell that the hit offers. */
const hitWith = (...damage: readonly number[][]): Answers => ({
  targetChoice: (hole) => attackTargetFill(hole, casterId, targetId),
  attackRoll: (hole) => attack(hole, 15),
  simultaneousEffectOrder: (hole) => simultaneousEffectOrderFill(hole),
  triggeredUseDecision: (hole) => triggeredUseDecisionFill(hole, "use"),
  targetSpatialFacts: (hole) => reactorSeesCastingFill(hole),
  rolledDice: (hole) => dice(hole, ...damage),
  savingThrowOutcome: (hole) => saves(hole, [{ targetId, succeeded: false }]),
});

const blessed = (session: BattleRuntimeSession) =>
  requireCombatant(session.state, casterId).activeEffects.some(
    ({ kind }) => kind === "d20RollModifier",
  );

describe.each(MODES)("a Reaction to the casting, %s", (_mode, restore) => {
  // A Paralyzed creature is Incapacitated (rules-glossary.md, "Paralyzed") and
  // takes no Reactions. It is free as the new casting starts.
  test("a creature that the old Hold Person held can counter the next one", () => {
    const opened = table(["hold_person", "bane"], ["counterspell"]);
    const held = nextTurnOf(
      casts(opened, casterId, "hold_person", otherId),
      casterId,
    );
    expect(has(held, otherId, "paralyzed")).toBe(true);
    const act = castAct(held, "bane");
    const opening = reactionFactsIn(act.initialHoles);
    expect(opening).toHaveLength(1);
    const played = underCounterspell(
      held,
      act.subject,
      at(casterId, "bane", targetId),
      { restore, saves: false },
      { opening },
    );
    expect(played.counterspellSaves).toHaveLength(1);
    expect(concentrates(played.session, casterId)).toBe(false);
    expect(has(played.session, otherId, "paralyzed")).toBe(false);
  });

  test("a creature that the old Hold Person holds can't counter a spell without Concentration", () => {
    const opened = table(["hold_person", "charm_person"], ["counterspell"]);
    const held = nextTurnOf(
      casts(opened, casterId, "hold_person", otherId),
      casterId,
    );
    expect(reactionFactsIn(castAct(held, "charm_person").initialHoles)).toEqual(
      [],
    );
  });

  test("a creature that the old Hold Person held can counter Ensnaring Strike", () => {
    const opened = table(
      ["hold_person", "ensnaring_strike"],
      ["counterspell"],
      "ranger",
      zeroAbilityWeaponAttackWithSyntheticMastery("weapon_mace"),
      [2],
    );
    const held = nextTurnOf(
      casts(opened, casterId, "hold_person", otherId),
      casterId,
    );
    const played = underCounterspell(held, weaponAttackIn(held), hitWith([1]), {
      restore,
      saves: false,
    });
    expect(played.counterspellSaves).toHaveLength(1);
    expect(has(played.session, otherId, "paralyzed")).toBe(false);
  });

  // spells.md:2114 and 4950: a Bonus Action "immediately after hitting".
  describe.each([
    ["ensnaring_strike", "ranger", [1]],
    // spells.md:4950: 2d6 more damage from the attack.
    ["shining_smite", "paladin", [2]],
  ] as const)("against %s at a hit", (spellId, className, slotLevels) => {
    test.each(COUNTERED)(
      "the old Bless is gone when the Counterspell %s",
      (_result, withstands) => {
        const opened = table(
          ["bless", spellId],
          ["counterspell"],
          className,
          zeroAbilityWeaponAttackWithSyntheticMastery("weapon_mace"),
          slotLevels,
        );
        const turn = nextTurnOf(
          casts(opened, casterId, "bless", casterId),
          casterId,
        );
        expect(blessed(turn)).toBe(true);
        const played = underCounterspell(
          turn,
          weaponAttackIn(turn),
          // The mace, and Shining Smite's 2d6 when it isn't countered.
          spellId === "shining_smite" && withstands
            ? hitWith([1], [1, 1])
            : hitWith([1]),
          { restore, saves: withstands },
        );
        // The attack roll came before the casting, and had the old spell's d4.
        expect(askedOf(played, "attackRoll")[0]?.d20RollModifiers).toHaveLength(
          1,
        );
        expect(
          played.counterspellSaves.map(({ targetBonuses }) => targetBonuses),
        ).toEqual([[]]);
        expect(blessed(played.session)).toBe(false);
        expect(concentrates(played.session, casterId)).toBe(withstands);
      },
    );
  });

  // rules-glossary.md:1208: "holding on to the spell's magic requires
  // Concentration". Guiding Bolt itself needs none, and a countered one is
  // never held.
  test.each(COUNTERED)(
    "a Counterspell that %s against a Readied Guiding Bolt meets the old Bless",
    (_result, withstands) => {
      const opened = table(["bless", "guiding_bolt"], ["counterspell"], "bard");
      const turn = nextTurnOf(
        casts(opened, casterId, "bless", casterId),
        casterId,
      );
      const act = castAct(turn, "guiding_bolt", "ready");
      const played = underCounterspell(
        turn,
        act.subject,
        {},
        { restore, saves: withstands },
        { opening: reactionFactsIn(act.initialHoles) },
      );
      expect(
        played.counterspellSaves.map(
          ({ targetBonuses }) => targetBonuses.length,
        ),
      ).toEqual([1]);
      expect(blessed(played.session)).toBe(!withstands);
      expect(concentrates(played.session, casterId)).toBe(true);
    },
  );
});

// What the casting asks before it is made is a question of the battle as it
// was, whatever else that battle waits for.
describe("a casting while the battle waits for something else", () => {
  /** Somebody else's Fly ended, and the table hasn't said where it falls. */
  const waiting = (session: BattleRuntimeSession) => {
    const opened = table(["fly"]);
    const flying = casts(opened, casterId, "fly", casterId);
    const effect = requireCombatant(flying.state, casterId).activeEffects.find(
      ({ kind }) => kind === "specialSpeedGrant",
    );
    if (effect?.kind !== "specialSpeedGrant" || effect.speedKind !== "fly")
      throw new Error("Expected Fly.");
    return withState(
      session,
      battleStateWithFlySpeedGrantEndFallCleanupFrames(session.state, [
        {
          kind: "grantedFlightEndFallCleanup",
          targetId: routeTargetId,
          endedGrant: { kind: "activeEffect", effect },
        },
      ]),
    );
  };
  const silenced = ({
    session,
    casterId: id,
  }: {
    readonly session: BattleRuntimeSession;
    readonly casterId: CombatantId;
  }) => withState(session, silencedBy(session.state, id, []));

  test("its question doesn't end the old spell", () => {
    const route = sorcererWith("hold_person", isCast);
    const free = silenced(route);
    const act = offeredCasting(free, route);
    if (act?.subject.tag !== "actionSpell")
      throw new Error("Expected Hold Person.");
    const { state } = waiting(free);
    const admission = admitBattleResolutionInput({
      state,
      subject: act.subject,
      fills: [],
    });
    if (admission.tag !== "admitted") throw new Error("Expected admission.");
    const asked = resolveSpellAct(
      { ...admission.input, subject: act.subject },
      spellProcedureExecutionRegistry(),
    );
    if (asked.tag !== "needsHoles") throw new Error("Expected a question.");
    // The session would keep this state, and the casting couldn't be taken back.
    expect(needsHolesResultCommitsState(state, asked)).toBe(true);
    expect(asked.state).toEqual(state);
  });

  test.each(Object.keys(CASTING_ROUTES) as readonly CastingRouteName[])(
    "a casting by %s doesn't start",
    (name) => {
      const route = CASTING_ROUTES[name]();
      const free = silenced(route);
      const act = offeredCasting(free, route);
      if (act === undefined) throw new Error("Expected the casting.");
      const busy = waiting(free);
      expect(offeredCasting(busy, route)).toBeUndefined();
      const refused = submitToBattle(busy, null, {
        kind: "ordinarySubject",
        subject: act.subject,
        fills: [],
      });
      expect(refused.tag).toBe("invalid");
      expect(refused.resolution.session.state).toEqual(busy.state);
    },
  );
});
