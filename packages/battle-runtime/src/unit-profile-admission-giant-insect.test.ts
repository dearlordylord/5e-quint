// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L4-GIANT-INSECT giant_insect
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-creature-summoning
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CREATURE_SUMMONING
// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.SHORT_LIVED_EFFECT_ON_HIT
// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.BONUS_ACTION_EFFECT
//
// RAW: .references/srd-5.2.1/spells.md:2735-2822, "Giant Insect".
import { movementFeet } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import { askedHole, openedPlay } from "./battle-play.test-support.ts";
import { effectiveWalkSpeed } from "./battle-reducer/movement-speed.ts";
import {
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
  transactionHoleForTest,
} from "./battle-runtime.test-support.ts";
import { combatantPerceptionCommunicationProjection } from "./creature-perception-communication.ts";
import {
  actOf,
  answered,
  castSteed,
  concentrationEnded,
  has,
  order,
  settled,
  snapshotOf,
  SPELL_ATTACK_BONUS,
  steedBattle,
  steedId as insectId,
  turnEnded,
  type Placement,
} from "./find-steed.test-support.ts";
import {
  battleActSpellPresentation,
  discoverBattleActs,
  snapshotBattle,
  type BattleRuntimeSession,
} from "./index.ts";
import { withCondition } from "./mounted-combat.test-support.ts";
import { optionalProperty } from "./optional-property.ts";
import { readBack } from "./stat-block-attack-rider.test-support.ts";
import {
  bonusActionAct,
  bonusActionBegun,
  bonusActionTaken,
  ended,
  isPoisoned,
} from "./steed-bonus-actions.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  maybeSpellAct,
  POINT_IN_PLAIN_VIEW,
  spellAct,
  summonedCreaturePlacementFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const giantInsectUnitId = "giant_insect";
const FORMS = { centipede: 1, spider: 2, wasp: 3 } as const;
type Form = keyof typeof FORMS;
/** The caster's view of the space 5 feet away that the tests answer with. */
const SPACE_IN_VIEW = { ...POINT_IN_PLAIN_VIEW, distanceFeet: movementFeet(5) };

const battle = (input: Parameters<typeof steedBattle>[0] = {}) =>
  steedBattle({
    ...input,
    preparedSpells: [spellRecord(giantInsectUnitId)],
    spellSlots: ([4, 5, 6] as const).map((spellLevel) => ({
      spellLevel,
      count: 1,
    })),
  });

const withInsect = (form: Form, slotLevel = 4): BattleRuntimeSession =>
  settled(
    castSteed(
      battle(),
      { formOrdinal: FORMS[form] },
      slotLevel,
      giantInsectUnitId,
    ),
  );

const insectsTurn = (form: Form, slotLevel?: number) =>
  turnEnded(withInsect(form, slotLevel));

const statBlockOf = ({ state }: BattleRuntimeSession) => {
  const { origin } = requireCombatant(state, insectId);
  if (origin.kind !== "statBlock") throw new Error("Expected a Stat Block.");
  return origin;
};

const attackSummaries = (session: BattleRuntimeSession) =>
  discoverBattleActs(session)
    .filter(
      ({ subject }) => subject.tag === "action" && subject.action === "attack",
    )
    .map(({ summary }) => summary);

const multiattackBegun = (session: BattleRuntimeSession) =>
  settled(
    answered(
      session,
      actOf(
        session,
        ({ subject }) =>
          subject.tag === "action" && subject.action === "multiattack",
      ),
      [],
    ),
  );

/** The insect's attack against the target, for these dice when it hits. */
const struck = (
  session: BattleRuntimeSession,
  attackName: string,
  dice: readonly number[] | "miss",
) =>
  settled(
    answered(
      session,
      actOf(
        session,
        ({ summary, subject }) =>
          subject.tag === "action" &&
          subject.action === "attack" &&
          summary.includes(attackName),
      ),
      [
        (result) =>
          attackTargetFill(
            transactionHoleForTest(result, "targetChoice"),
            insectId,
            spellTargetId,
          ),
        (result) => {
          const roll = transactionHoleForTest(result, "attackRoll");
          return attackRollFill(roll, {
            ...(dice === "miss"
              ? { total: 2, naturalD20: 2 }
              : { total: 25, naturalD20: 15 }),
            ...optionalProperty("rollMode", roll.rollMode),
          });
        },
        ...(dice === "miss"
          ? []
          : [
              (result: Parameters<typeof transactionHoleForTest>[0]) =>
                damageRollFillWithGroups(
                  transactionHoleForTest(result, "rolledDice"),
                  dice.map((die) => [die]),
                ),
            ]),
      ],
    ),
  );

const targetSpeed = ({ state }: BattleRuntimeSession) =>
  Number(effectiveWalkSpeed(state, requireCombatant(state, spellTargetId)));
const targetHp = ({ state }: BattleRuntimeSession) =>
  Number(requireCombatant(state, spellTargetId).hp);

describe("Giant Insect", () => {
  test("asks which insect comes, and where, within 60 feet", () => {
    const act = spellAct({
      session: battle(),
      spellId: giantInsectUnitId,
      slotLevel: 4,
    });
    expect(battleActSpellPresentation(act)?.invocation).toMatchObject({
      procedure: "creatureSummoning",
      slotLevel: 4,
    });
    expect(act.initialHoles).toEqual([
      expect.objectContaining({
        kind: "summonedCreaturePlacement",
        summonerId: spellCasterId,
        rangeFeet: 60,
        requiresCasterSight: true,
        forms: (["centipede", "spider", "wasp"] as const).map((optionId) => ({
          formOrdinal: FORMS[optionId],
          optionId,
          creatureType: "beast",
          size: "large",
        })),
      }),
    ]);
  });

  // "It manifests in an unoccupied space you can see within range."
  test.each<[string, Placement, string]>([
    [
      "a space 65 feet away",
      { distanceFeet: movementFeet(65) },
      "The summoned creature must appear within 60 feet of the caster.",
    ],
    [
      "a space behind a wall",
      { casterSightFacts: { ...SPACE_IN_VIEW, hasSightLine: false } },
      "The caster must see the unoccupied space the summoned creature appears in.",
    ],
    [
      "a space in darkness",
      { casterSightFacts: { ...SPACE_IN_VIEW, illumination: "darkness" } },
      "The caster must see the unoccupied space the summoned creature appears in.",
    ],
    [
      "a space behind a closed window",
      { casterSightFacts: { ...SPACE_IN_VIEW, cover: "total" } },
      "The space the summoned creature appears in can't be behind Total Cover.",
    ],
    [
      "a view of a space at another distance",
      {
        casterSightFacts: { ...SPACE_IN_VIEW, distanceFeet: movementFeet(10) },
      },
      "The caster's view must be of the space the summoned creature appears in, at the same distance.",
    ],
  ])("refuses %s and can be answered again", (_name, placement, message) => {
    const session = battle();
    const refused = castSteed(session, placement, 4, giantInsectUnitId);
    expect(refused).toMatchObject({
      tag: "invalid",
      resolution: { reason: "invalidFill", message },
    });
    expect(refused.resolution.session.state).toBe(session.state);
    expect(
      has(settled(castSteed(session, {}, 4, giantInsectUnitId)), insectId),
    ).toBe(true);
  });

  test("asks for the caster's view of the space when it is left out", () => {
    const session = battle();
    const act = spellAct({
      session,
      spellId: giantInsectUnitId,
      slotLevel: 4,
    });
    expect(
      answered(session, act, [
        (result) => {
          const { value, ...fill } = summonedCreaturePlacementFill(
            transactionHoleForTest(result, "summonedCreaturePlacement"),
          );
          const { casterSightFacts, ...withoutView } = value;
          expect(casterSightFacts).toEqual(SPACE_IN_VIEW);
          return { ...fill, value: withoutView };
        },
      ]),
    ).toMatchObject({
      tag: "invalid",
      resolution: {
        reason: "invalidFill",
        message:
          "The summoned creature must appear in a space its caster sees: supply casterSightFacts.",
      },
    });
  });

  test("a Blinded caster sees no space for it", () => {
    const blinded = battle({ casterConditions: ["blinded"] });
    expect(castSteed(blinded, {}, 4, giantInsectUnitId)).toMatchObject({
      tag: "invalid",
      resolution: {
        reason: "invalidFill",
        message:
          "The caster must see the unoccupied space the summoned creature appears in.",
      },
    });
  });

  // "AC 11 + the spell's level", "HP 30 + 10 for each spell level above 4",
  // "Speed 40 ft., Climb 40 ft., Fly 40 ft. (Wasp only)"
  test.each([
    ["centipede", 4, 15, 30, ["walk", "climb"]],
    ["spider", 5, 16, 40, ["walk", "climb"]],
    ["wasp", 6, 17, 50, ["walk", "climb", "fly"]],
  ] as const)(
    "a %s from a level %i slot has its Stat Block's numbers",
    (form, slotLevel, armorClass, hp, speeds) => {
      const session = withInsect(form, slotLevel);
      expect(requireCombatant(session.state, insectId)).toMatchObject({
        hp,
        maxHp: hp,
        size: "large",
      });
      expect(snapshotOf(session, insectId).armorClass).toBe(armorClass);
      expect(statBlockOf(session).mechanics).toMatchObject({
        creatureType: "beast",
        speeds: speeds.map((kind) => ({ kind, feet: { value: 40 } })),
        passivePerception: 12,
        abilityScores: { str: 17, dex: 13, con: 15, int: 4, wis: 14, cha: 3 },
      });
    },
  );

  // "Senses Darkvision 60 ft.; Passive Perception 12", "Languages Understands
  // the languages you know"
  test("has Darkvision and understands its caster's languages", () => {
    const session = withInsect("wasp");
    expect(
      combatantPerceptionCommunicationProjection(
        session.state,
        requireCombatant(session.state, insectId),
        session.context,
      ),
    ).toEqual({
      specialSenses: [{ kind: "darkvision", rangeFeet: 60 }],
      passivePerception: 12,
      communication: {
        kind: "statBlockCommunicationText",
        languages: { kind: "casterLanguagesReference" },
      },
    });
  });

  test("a spell slot below level 4 doesn't cast it", () => {
    const session = steedBattle({
      preparedSpells: [spellRecord(giantInsectUnitId)],
      spellSlots: [{ spellLevel: 3, count: 1 }],
    });
    expect(
      maybeSpellAct({ session, spellId: giantInsectUnitId }),
    ).toBeUndefined();
  });

  // "The creature disappears when it drops to 0 Hit Points or when the spell
  // ends." "it takes its turn immediately after yours."
  test("acts after its caster, and disappears as Concentration ends", () => {
    const session = withInsect("wasp");
    expect(order(session)).toEqual([spellCasterId, insectId, spellTargetId]);
    expect(snapshotBattle(turnEnded(session).state).currentActorId).toBe(
      insectId,
    );
    expect(has(concentrationEnded(session), insectId)).toBe(false);
  });

  // Summon Dragon also brings a creature for as long as its caster concentrates,
  // but battle can't run that creature.
  test("a caster of a spell whose creature battle can't run can fight", () => {
    const session = steedBattle({
      preparedSpells: [
        spellRecord("summon_dragon"),
        spellRecord(giantInsectUnitId),
      ],
      spellSlots: [{ spellLevel: 5, count: 1 }],
    });
    expect(
      maybeSpellAct({ session, spellId: "summon_dragon" }),
    ).toBeUndefined();
    expect(
      maybeSpellAct({ session, spellId: giantInsectUnitId, slotLevel: 5 }),
    ).toBeDefined();
  });

  test("survives a save", () => {
    const session = insectsTurn("spider");
    const restored = Result.getOrThrow(readBack(session, session.state));
    expect(requireCombatant(restored, insectId)).toEqual(
      requireCombatant(session.state, insectId),
    );
  });
});

describe("the insect's attacks", () => {
  test("only the spider has Web Bolt", () => {
    const names = (form: Form) =>
      new Set(
        attackSummaries(insectsTurn(form)).flatMap((summary) =>
          ["Poison Jab", "Web Bolt"].filter((name) => summary.includes(name)),
        ),
      );
    expect(names("centipede")).toEqual(new Set(["Poison Jab"]));
    expect(names("wasp")).toEqual(new Set(["Poison Jab"]));
    expect(names("spider")).toEqual(new Set(["Poison Jab", "Web Bolt"]));
  });

  // "Bonus equals your spell attack modifier, reach 10 ft. Hit: 1d6 + 3 plus
  // the spell's level Piercing damage plus 1d4 Poison damage." "range 60 ft.
  // Hit: 1d10 + 3 plus the spell's level Bludgeoning damage"
  test.each([
    [4, 7],
    [6, 9],
  ])("a level %i slot adds %i to their damage", (slotLevel, flat) => {
    const attacks = statBlockOf(
      withInsect("spider", slotLevel),
    ).execution.procedureBindings.flatMap(({ procedure }) =>
      procedure.kind === "attack" ? [procedure.attack] : [],
    );
    const attackBonus = { value: SPELL_ATTACK_BONUS };
    expect(attacks).toMatchObject([
      {
        attackType: "melee",
        reachFeet: 10,
        attackBonus,
        onHit: [
          {
            damageType: "piercing",
            amount: { expr: { dice: 1, dieSize: 6, flat } },
          },
          { damageType: "poison", amount: { expr: { dice: 1, dieSize: 4 } } },
        ],
      },
      {
        attackType: "ranged",
        rangeFeet: { normal: 60, long: 60 },
        attackBonus,
        onHit: [
          {
            damageType: "bludgeoning",
            amount: { expr: { dice: 1, dieSize: 10, flat } },
          },
          { kind: "reduce_speed_to_zero" },
        ],
      },
    ]);
  });

  test("a hit with Poison Jab deals both kinds of damage", () => {
    const session = insectsTurn("wasp");
    expect(targetHp(struck(session, "Poison Jab", [5, 3]))).toBe(
      targetHp(session) - (5 + 7) - 3,
    );
  });

  // "The insect makes a number of attacks equal to half this spell's level
  // (round down)."
  test.each([
    [4, 2],
    [5, 2],
    [6, 3],
  ])("Multiattack at level %i is %i attacks", (slotLevel, attacks) => {
    let session = multiattackBegun(insectsTurn("wasp", slotLevel));
    let made = 0;
    while (attackSummaries(session).length > 0) {
      session = struck(session, "Poison Jab", "miss");
      made += 1;
    }
    expect(made).toBe(attacks);
  });

  test("the spider's Multiattack mixes its two attacks", () => {
    const begun = multiattackBegun(insectsTurn("spider"));
    const mixed = struck(struck(begun, "Web Bolt", [10]), "Poison Jab", [6, 4]);
    expect(targetHp(mixed)).toBe(targetHp(begun) - 17 - 17);
    expect(attackSummaries(mixed)).toEqual([]);
    const bolts = struck(struck(begun, "Web Bolt", [1]), "Web Bolt", [1]);
    expect(targetHp(bolts)).toBe(targetHp(begun) - 8 - 8);
  });
});

// "and the target's Speed is reduced to 0 until the start of the insect's next
// turn."
describe("Web Bolt", () => {
  test("holds its target through the round, to the insect's next turn", () => {
    const start = insectsTurn("spider");
    const speed = targetSpeed(start);
    expect(speed).toBeGreaterThan(0);
    const webbed = struck(start, "Web Bolt", [4]);
    expect(targetSpeed(webbed)).toBe(0);
    const targetsTurn = turnEnded(webbed);
    expect(snapshotBattle(targetsTurn.state).currentActorId).toBe(
      spellTargetId,
    );
    expect(targetSpeed(targetsTurn)).toBe(0);
    const castersTurn = turnEnded(targetsTurn);
    expect(targetSpeed(castersTurn)).toBe(0);
    expect(targetSpeed(turnEnded(castersTurn))).toBe(speed);
  });

  // ASSUMPTIONS.md A222: an insect that is gone has no next turn.
  test("lets its target go when the spell ends", () => {
    const start = insectsTurn("spider");
    const castersTurn = turnEnded(turnEnded(struck(start, "Web Bolt", [4])));
    expect(targetSpeed(castersTurn)).toBe(0);
    expect(targetSpeed(concentrationEnded(castersTurn))).toBe(
      targetSpeed(start),
    );
  });

  test("does nothing to the target's Speed on a miss", () => {
    const start = insectsTurn("spider");
    expect(targetSpeed(struck(start, "Web Bolt", "miss"))).toBe(
      targetSpeed(start),
    );
  });

  test("a save keeps the web", () => {
    const webbed = struck(insectsTurn("spider"), "Web Bolt", [4]);
    const restored = Result.getOrThrow(readBack(webbed, webbed.state));
    expect(requireCombatant(restored, spellTargetId)).toEqual(
      requireCombatant(webbed.state, spellTargetId),
    );
  });
});

// "Constitution Saving Throw: Your spell save DC, one creature the insect can see
// within 10 feet. Failure: The target has the Poisoned condition until the start
// of the insect's next turn."
describe("Venomous Spew", () => {
  const centipedesTurn = () => openedPlay(insectsTurn("centipede"));

  test("only the centipede has it", () => {
    const has = (form: Form) =>
      bonusActionAct(openedPlay(insectsTurn(form))) !== undefined;
    expect([has("centipede"), has("spider"), has("wasp")]).toEqual([
      true,
      false,
      false,
    ]);
  });

  test("asks for a Constitution save against the caster's spell save DC", () => {
    expect(
      askedHole(bonusActionBegun(centipedesTurn()), "savingThrowOutcome"),
    ).toMatchObject({
      ability: "con",
      dc: { kind: "fixed", dc: 13 },
      targetIds: [spellCasterId, spellTargetId],
      targetSpatialFactRequest: {
        kind: "unitFeatureVisibleTargetWithinRange",
        actorId: insectId,
        rangeFeet: 10,
      },
    });
  });

  test("poisons until the insect's next turn, when it can be used again", () => {
    const spewed = bonusActionTaken(centipedesTurn());
    expect(isPoisoned(spewed, spellTargetId)).toBe(true);
    expect(bonusActionAct(spewed)).toBeUndefined();
    const castersTurn = ended(ended(spewed));
    expect(isPoisoned(castersTurn, spellTargetId)).toBe(true);
    const next = ended(castersTurn);
    expect(isPoisoned(next, spellTargetId)).toBe(false);
    expect(isPoisoned(bonusActionTaken(next), spellTargetId)).toBe(true);
  });

  // "one creature the insect can see within 10 feet of itself."
  test("needs a creature that the insect can see", () => {
    expect(
      bonusActionAct(withCondition(centipedesTurn(), insectId, "blinded")),
    ).toBeUndefined();
    const hidden = withCondition(centipedesTurn(), spellTargetId, "invisible");
    expect(
      askedHole(bonusActionBegun(hidden), "savingThrowOutcome"),
    ).toMatchObject({ targetIds: [spellCasterId] });
  });

  test("leaves the insect its action", () => {
    const { session } = bonusActionTaken(centipedesTurn());
    expect(targetHp(struck(session, "Poison Jab", [3, 2]))).toBeLessThan(
      targetHp(session),
    );
  });

  test("does nothing to a creature that saves, and is used for the turn", () => {
    const saved = bonusActionTaken(centipedesTurn(), { succeeded: true });
    expect(isPoisoned(saved, spellTargetId)).toBe(false);
    expect(bonusActionAct(saved)).toBeUndefined();
  });

  // ASSUMPTIONS.md A222: an insect that is gone has no next turn.
  test("poisons nobody any longer when the spell ends", () => {
    const castersTurn = ended(ended(bonusActionTaken(centipedesTurn())));
    expect(
      isPoisoned(
        openedPlay(concentrationEnded(castersTurn.session)),
        spellTargetId,
      ),
    ).toBe(false);
  });

  test("a save keeps the poison", () => {
    const { session } = bonusActionTaken(centipedesTurn());
    const restored = Result.getOrThrow(readBack(session, session.state));
    expect(requireCombatant(restored, spellTargetId)).toEqual(
      requireCombatant(session.state, spellTargetId),
    );
  });
});
