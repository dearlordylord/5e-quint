// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK.ROLL_MODE_COLLECTOR
// Whether the attacker sees what it attacks, through the shared sight decision.
// RAW (SRD 5.2.1):
// - spells.md, "Faerie Fire": "Attack rolls against an affected creature or
//   object have Advantage if the attacker can see it."
// - playing-the-game.md, "Unseen Attackers and Targets": "When you make an
//   attack roll against a target you can't see, you have Disadvantage on the
//   roll."
// - spells.md, "Blur": immune "if it perceives you with Blindsight or
//   Truesight".
// - rules-glossary.md, "Blinded": "your attack rolls have Disadvantage."
import { armorClass } from "@dnd/shared-algebras/armor-class-algebra";
import { Hp, movementFeet } from "@dnd/shared/types";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import { firstMeleeAttack } from "./attack-roll-spatial.test-support.ts";
import { attackRollModeContributions } from "./battle-reducer/attack-roll-mode-collector.ts";
import { BattleFillSchema } from "./battle-reducer/battle-codecs.ts";
import type { ObserverSightLineFacts } from "./battle-reducer/observer-sight.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  attackInitialTargetHole,
  attackTargetFill,
  battleId,
  battleObjectId,
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
  characterSeed,
  fighterAttackSubject,
  fighterId,
  goblinId,
  startBattleSessionRight,
  statBlockCreatureInit,
} from "./battle-runtime.test-support.ts";
import { battleTable } from "./battle-table.test-support.ts";
import {
  DARK,
  LIT,
  SENSE_RANGE_FEET,
  senseUnitRefs,
  withSightConditions,
  type Sense,
  type SightCase,
} from "./creature-sight-cases.test-support.ts";
import type {
  BattleFill,
  BattleRuntimeSession,
  BattleState,
  BattleTargetSpatialFact,
  CombatantId,
} from "./index.ts";
import {
  fireBoltUnitId,
  shockingGraspUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireCombatant,
  requireHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  spellObjectTargetFill,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const MAGICAL_DARKNESS = {
  ...LIT,
  obscuredBy: "magicalDarkness",
} satisfies ObserverSightLineFacts;
const FOG = {
  ...LIT,
  obscuredBy: "heavyObscurement",
} satisfies ObserverSightLineFacts;
const NO_LINE = {
  ...LIT,
  hasSightLine: false,
} satisfies ObserverSightLineFacts;

type RollMode = "advantage" | "disadvantage" | "normal" | undefined;

type AttackSightCase = Pick<
  SightCase,
  "name" | "blinded" | "targetInvisible" | "sense"
> & {
  readonly line?: ObserverSightLineFacts;
  /** The table says outright that the attacker can't see the target. */
  readonly denied?: true;
  /** Against a target that Faerie Fire outlines. */
  readonly outlined: RollMode;
  /** Against the same target without the outline. */
  readonly plain: RollMode;
};

// Every target here is within the sense's range.
const ATTACK_SIGHT_CASES: readonly AttackSightCase[] = [
  { name: "no facts", outlined: "advantage", plain: undefined },
  { name: "good light", line: LIT, outlined: "advantage", plain: undefined },
  {
    name: "Darkness",
    line: DARK,
    outlined: "disadvantage",
    plain: "disadvantage",
  },
  {
    name: "Darkness with Darkvision",
    line: DARK,
    sense: "darkvision",
    outlined: "advantage",
    plain: undefined,
  },
  {
    name: "magical Darkness with Darkvision",
    line: MAGICAL_DARKNESS,
    sense: "darkvision",
    outlined: "disadvantage",
    plain: "disadvantage",
  },
  {
    name: "magical Darkness with Truesight",
    line: MAGICAL_DARKNESS,
    sense: "truesight",
    outlined: "advantage",
    plain: undefined,
  },
  {
    name: "fog with Truesight",
    line: FOG,
    sense: "truesight",
    outlined: "disadvantage",
    plain: "disadvantage",
  },
  {
    name: "fog with Blindsight",
    line: FOG,
    sense: "blindsight",
    outlined: "advantage",
    plain: undefined,
  },
  {
    name: "fog with Tremorsense, which isn't sight",
    line: FOG,
    sense: "tremorsense",
    outlined: "disadvantage",
    plain: "disadvantage",
  },
  {
    name: "no line",
    line: NO_LINE,
    outlined: "disadvantage",
    plain: "disadvantage",
  },
  {
    name: "the table's denial",
    denied: true,
    outlined: "disadvantage",
    plain: "disadvantage",
  },
  {
    name: "the table's denial over a lit line",
    denied: true,
    line: LIT,
    outlined: "disadvantage",
    plain: "disadvantage",
  },
  {
    name: "the table's denial with Truesight",
    denied: true,
    sense: "truesight",
    outlined: "disadvantage",
    plain: "disadvantage",
  },
  {
    name: "the table's denial with Blindsight",
    denied: true,
    sense: "blindsight",
    outlined: "advantage",
    plain: undefined,
  },
  {
    name: "a Blinded attacker",
    blinded: true,
    outlined: "disadvantage",
    plain: "disadvantage",
  },
  // Blinded's own Disadvantage stays, and the outline's Advantage cancels it.
  {
    name: "a Blinded attacker with Blindsight",
    blinded: true,
    sense: "blindsight",
    outlined: "normal",
    plain: "disadvantage",
  },
  {
    name: "a Blinded attacker with Truesight",
    blinded: true,
    sense: "truesight",
    outlined: "disadvantage",
    plain: "disadvantage",
  },
  // The outline takes away the Invisible condition's benefit.
  {
    name: "an Invisible target",
    targetInvisible: true,
    outlined: "advantage",
    plain: "disadvantage",
  },
  {
    name: "an Invisible target in Darkness with Darkvision",
    targetInvisible: true,
    line: DARK,
    sense: "darkvision",
    outlined: "advantage",
    plain: "disadvantage",
  },
  {
    name: "an Invisible target in Darkness with Truesight",
    targetInvisible: true,
    line: DARK,
    sense: "truesight",
    outlined: "advantage",
    plain: undefined,
  },
];

function outlinedByFaerieFire(
  state: BattleState,
  targetId: CombatantId,
  casterId: CombatantId,
): BattleState {
  return battleStateWithAllocatedEffectForTest({
    state,
    ownerId: targetId,
    effect: {
      kind: "saveGatedTargetProjection",
      sourceProcedureRef: battleProcedureExecutionRefForTest("faerie-fire"),
      sourceCombatantId: casterId,
      expiresAt: { kind: "concentration", combatantId: casterId },
    },
  });
}

function withOutline(
  session: BattleRuntimeSession,
  outline: { readonly targetId: CombatantId; readonly casterId: CombatantId },
): BattleRuntimeSession {
  return battleRuntimeSessionForTest({
    ...session,
    state: outlinedByFaerieFire(
      session.state,
      outline.targetId,
      outline.casterId,
    ),
  });
}

/** The fill as a host sends it, through the public schema. */
function throughCodec(fill: BattleFill): BattleFill {
  return Schema.decodeUnknownSync(BattleFillSchema)(
    Schema.encodeSync(BattleFillSchema)(fill),
  );
}

type AttackSightInput = Pick<
  AttackSightCase,
  "blinded" | "targetInvisible" | "sense" | "line" | "denied"
> & { readonly outlined: boolean };

function fighterSession(sense: Sense | undefined): BattleRuntimeSession {
  return startBattleSessionRight({
    battleId: battleId("battle:attacker-sight"),
    combatants: [
      characterSeed({
        initiative: 20,
        characterUnitRefs: senseUnitRefs(sense, "fighter"),
      }),
      statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
    ],
  });
}

function denial(
  attackerId: CombatantId,
  targetId: CombatantId,
): BattleTargetSpatialFact {
  return { kind: "attackAttackerCannotSeeTarget", attackerId, targetId };
}

function weaponRollMode(input: AttackSightInput): RollMode {
  const seen = withSightConditions(fighterSession(input.sense), input, {
    observerId: fighterId,
    targetId: goblinId,
  });
  const table = battleTable(
    input.outlined
      ? withOutline(seen, { targetId: goblinId, casterId: fighterId })
      : seen,
  );
  const subject = fighterAttackSubject(table.state(), "Longsword");
  const fill = attackTargetFill(
    attackInitialTargetHole(table.state(), subject),
    fighterId,
    goblinId,
    undefined,
    input.denied === true ? [denial(fighterId, goblinId)] : [],
  );
  return table.hole(
    table.answer(
      subject,
      throughCodec({
        ...fill,
        spatialFacts: (fill.spatialFacts ?? []).map((fact) =>
          fact.kind === "attackTargetDistance" && input.line !== undefined
            ? { ...fact, targetSightFacts: input.line }
            : fact,
        ),
      }),
    ),
    "attackRoll",
  ).rollMode;
}

function casterSession(
  spellId: string,
  sense: Sense | undefined,
): BattleRuntimeSession {
  return spellBattle({
    cantrips: [spellRecord(spellId)],
    casterClassLevels: [{ className: "wizard", level: 1 }],
    casterUnitRefs: senseUnitRefs(sense, "wizard"),
  });
}

type SpellAttackInput = AttackSightInput & {
  readonly spellId: string;
  readonly distanceFeet: number | undefined;
};

function spellAttack(input: SpellAttackInput) {
  const seen = withSightConditions(
    casterSession(input.spellId, input.sense),
    input,
    {
      observerId: spellCasterId,
      targetId: spellTargetId,
    },
  );
  const session = input.outlined
    ? withOutline(seen, { targetId: spellTargetId, casterId: spellCasterId })
    : seen;
  const act = spellAct({ session, spellId: input.spellId });
  const fill = spellTargetFill(
    requireHole(act.initialHoles, "targetChoice"),
    input.spellId,
    spellCasterId,
    spellTargetId,
  );
  return {
    table: battleTable(session),
    subject: act.subject,
    fill: throughCodec({
      ...fill,
      spatialFacts: [
        ...(fill.spatialFacts ?? []).map((fact): BattleTargetSpatialFact => {
          if (fact.kind !== "spellTarget") return fact;
          const { distanceFeet: _distance, ...rest } = fact;
          return {
            ...rest,
            cover: "none",
            ...(input.distanceFeet === undefined
              ? {}
              : { distanceFeet: movementFeet(input.distanceFeet) }),
            ...(input.line === undefined
              ? {}
              : { targetSightFacts: input.line }),
          };
        }),
        ...(input.denied === true
          ? [denial(spellCasterId, spellTargetId)]
          : []),
      ],
    }),
  };
}

function spellRollMode(input: SpellAttackInput): RollMode {
  const { table, subject, fill } = spellAttack(input);
  return table.hole(table.answer(subject, fill), "attackRoll").rollMode;
}

describe("the attacker's sight of a creature it attacks", () => {
  test.each(ATTACK_SIGHT_CASES)(
    "a weapon attack with $name rolls $outlined at an outlined target, else $plain",
    ({ outlined, plain, ...input }) => {
      expect(weaponRollMode({ ...input, outlined: true })).toBe(outlined);
      expect(weaponRollMode({ ...input, outlined: false })).toBe(plain);
    },
  );

  test.each(ATTACK_SIGHT_CASES)(
    "a spell attack with $name rolls $outlined at an outlined target, else $plain",
    ({ outlined, plain, ...input }) => {
      const near = {
        ...input,
        spellId: fireBoltUnitId,
        distanceFeet: SENSE_RANGE_FEET,
      };
      expect(spellRollMode({ ...near, outlined: true })).toBe(outlined);
      expect(spellRollMode({ ...near, outlined: false })).toBe(plain);
    },
  );

  test.each([
    { sense: "darkvision", line: DARK },
    { sense: "truesight", line: MAGICAL_DARKNESS },
    { sense: "blindsight", line: FOG },
  ] as const)(
    "a target past the range of the attacker's $sense isn't seen",
    (input) => {
      expect(
        spellRollMode({
          ...input,
          spellId: fireBoltUnitId,
          outlined: true,
          distanceFeet: SENSE_RANGE_FEET + 5,
        }),
      ).toBe("disadvantage");
    },
  );

  // Fire Bolt always needs its exact distance. Shocking Grasp needs only touch.
  test("sight facts on a melee spell attack need the exact distance", () => {
    const grasp = {
      outlined: true,
      spellId: shockingGraspUnitId,
      distanceFeet: undefined,
    } as const;
    expect(spellRollMode(grasp)).toBe("advantage");
    const { table, subject, fill } = spellAttack({ ...grasp, line: DARK });
    expect(table.tryAnswer(subject, fill)).toMatchObject({
      tag: "invalid",
      resolution: {
        reason: "invalidFill",
        message: "Sight facts on a spell attack require exact distanceFeet.",
      },
    });
  });
});

type BlurSightCase = {
  readonly sense: "blindsight" | "truesight" | "darkvision";
  readonly place: string;
  readonly line: ObserverSightLineFacts;
  readonly immune: boolean;
};

const BLUR_SIGHT_CASES: readonly BlurSightCase[] = [
  { sense: "truesight", place: "good light", line: LIT, immune: true },
  {
    sense: "truesight",
    place: "magical Darkness",
    line: MAGICAL_DARKNESS,
    immune: true,
  },
  { sense: "truesight", place: "fog", line: FOG, immune: false },
  { sense: "truesight", place: "no line", line: NO_LINE, immune: false },
  { sense: "blindsight", place: "fog", line: FOG, immune: true },
  { sense: "blindsight", place: "no line", line: NO_LINE, immune: true },
  // Seeing the caster another way is no immunity.
  { sense: "darkvision", place: "Darkness", line: DARK, immune: false },
];

// Not seeing the target gives Disadvantage too, so the roll mode alone doesn't
// show whether Blur's applies: read its own contribution.
test.each(BLUR_SIGHT_CASES)(
  "an attacker with $sense at a Blurred target in $place is immune: $immune",
  ({ sense, line, immune }) => {
    const { state: started } = fighterSession(undefined);
    const state = battleStateWithAllocatedEffectForTest({
      state: started,
      ownerId: goblinId,
      effect: {
        kind: "perceptionGatedAttackRollDefense",
        sourceProcedureRef: battleProcedureExecutionRefForTest("blur"),
        sourceCombatantId: goblinId,
        expiresAt: { kind: "concentration", combatantId: goblinId },
      },
    });
    const contributions = attackRollModeContributions(state, {
      attackerId: fighterId,
      target: { kind: "creature", creature: requireCombatant(state, goblinId) },
      means: {
        kind: "attack",
        attack: firstMeleeAttack(state, fighterId),
        opportunityAttack: false,
      },
      targetSpatialFacts: [],
      ranged: { longRange: false, closeCombat: false },
      attackerSight: {
        senses: [{ kind: sense, rangeFeet: SENSE_RANGE_FEET }],
        place: { distanceFeet: movementFeet(5), cover: "none" },
        line,
      },
    });
    expect(
      contributions.filter(({ source }) => source === "activeEffect"),
    ).toEqual(immune ? [] : [{ source: "activeEffect", mode: "disadvantage" }]);
  },
);

const objectId = battleObjectId("outlined-object");

function withOutlinedObject(
  session: BattleRuntimeSession,
  casterId: CombatantId,
): BattleRuntimeSession {
  return battleRuntimeSessionForTest({
    ...session,
    state: {
      ...session.state,
      objectOutlines: [
        {
          kind: "saveGatedTargetProjectionObject",
          objectId,
          sourceProcedureRef: battleProcedureExecutionRefForTest("faerie-fire"),
          sourceCombatantId: casterId,
          expiresAt: { kind: "concentration", combatantId: casterId },
        },
      ],
    },
  });
}

type ObjectSightCase = {
  readonly name: string;
  readonly blinded?: true;
  readonly sense?: Sense;
  readonly attackerCanSeeObject: boolean;
  readonly rollMode: RollMode;
};

// The table answers for the object; the battle still owns Blinded and senses.
const OBJECT_SIGHT_CASES: readonly ObjectSightCase[] = [
  { name: "seen", attackerCanSeeObject: true, rollMode: "advantage" },
  { name: "unseen", attackerCanSeeObject: false, rollMode: "disadvantage" },
  {
    name: "seen, by the table's word, by a Blinded attacker",
    blinded: true,
    attackerCanSeeObject: true,
    rollMode: "disadvantage",
  },
  {
    name: "seen by a Blinded attacker with Blindsight",
    blinded: true,
    sense: "blindsight",
    attackerCanSeeObject: true,
    rollMode: "normal",
  },
  {
    name: "unseen by a Blinded attacker with Blindsight",
    blinded: true,
    sense: "blindsight",
    attackerCanSeeObject: false,
    rollMode: "disadvantage",
  },
  {
    name: "seen, by the table's word, by a Blinded attacker with Truesight",
    blinded: true,
    sense: "truesight",
    attackerCanSeeObject: true,
    rollMode: "disadvantage",
  },
];

function weaponRollModeAtObject(input: ObjectSightCase): RollMode {
  const table = battleTable(
    withOutlinedObject(
      withSightConditions(fighterSession(input.sense), input, {
        observerId: fighterId,
        targetId: goblinId,
      }),
      fighterId,
    ),
  );
  const subject = fighterAttackSubject(table.state(), "Longsword");
  return table.hole(
    table.answer(subject, {
      kind: "objectTargetChoice",
      holeId: attackInitialTargetHole(table.state(), subject).holeId,
      value: objectId,
      spatialFacts: [
        {
          kind: "attackObjectTarget",
          actorId: fighterId,
          objectId,
          range: { kind: "meleeReach" },
          attackerCanSeeObject: input.attackerCanSeeObject,
          cover: "none",
          armorClass: armorClass(15),
          damageDisposition: { kind: "hitPoints", hitPoints: Hp(30) },
        },
      ],
    }),
    "attackRoll",
  ).rollMode;
}

function spellRollModeAtObject(
  input: ObjectSightCase & {
    readonly spellId: string;
    readonly distanceFeet: number;
  },
): RollMode {
  const session = withOutlinedObject(
    withSightConditions(casterSession(input.spellId, input.sense), input, {
      observerId: spellCasterId,
      targetId: spellTargetId,
    }),
    spellCasterId,
  );
  const act = spellAct({ session, spellId: input.spellId });
  const table = battleTable(session);
  return table.hole(
    table.answer(
      act.subject,
      spellObjectTargetFill({
        hole: requireHole(act.initialHoles, "objectTargetChoice"),
        objectId,
        spellId: input.spellId,
        casterId: spellCasterId,
        rangeFeet: movementFeet(120),
        distanceFeet: movementFeet(input.distanceFeet),
        enemies: [],
        attackerCanSeeObject: input.attackerCanSeeObject,
        ...(input.spellId === fireBoltUnitId
          ? { ignitionDisposition: { kind: "notFlammable" as const } }
          : {}),
      }),
    ),
    "attackRoll",
  ).rollMode;
}

describe("the attacker's sight of an outlined object", () => {
  test.each(OBJECT_SIGHT_CASES)(
    "a weapon attack at an object $name rolls $rollMode",
    (input) => {
      expect(weaponRollModeAtObject(input)).toBe(input.rollMode);
    },
  );

  describe.each([fireBoltUnitId, "eldritch_blast"])("%s", (spellId) => {
    test.each(OBJECT_SIGHT_CASES)(
      "at an object $name rolls $rollMode",
      (input) => {
        expect(
          spellRollModeAtObject({
            ...input,
            spellId,
            distanceFeet: SENSE_RANGE_FEET,
          }),
        ).toBe(input.rollMode);
      },
    );

    test("a Blinded caster's Blindsight stops at its range", () => {
      expect(
        spellRollModeAtObject({
          name: "past Blindsight",
          blinded: true,
          sense: "blindsight",
          attackerCanSeeObject: true,
          rollMode: "disadvantage",
          spellId,
          distanceFeet: SENSE_RANGE_FEET + 5,
        }),
      ).toBe("disadvantage");
    });
  });
});
