// A push that can take a creature out of Warding Bond. SRD 5.2.1 spells.md:5882:
// "The spell ends if you drop to 0 Hit Points or if you and the target become
// separated by more than 60 feet." equipment.md:104, "Push"; classes.md:9207,
// "Repelling Blast". The attacker orders the push and the damage (ASSUMPTIONS.md
// A88). The engine has no positions, so the push question asks (A204).
import { movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import {
  admittedWeaponMasteryUnitRef,
  battleTablePositionId,
  pushedTargetFill,
  simultaneousEffectOrderFill,
  unitLibrary,
  type BattleFill,
} from "./battle-runtime.test-support.ts";
import {
  aim,
  answer,
  battle,
  bonds,
  caster,
  dice,
  foe,
  hero,
  orc,
  roll,
  second,
  wizard,
  type Answer,
  type Table,
} from "./native-healing.test-support.ts";
import {
  blasted,
  repelling,
  shoved,
  uses,
} from "./native-movement.test-support.ts";
import type { BattleLinkedEffectDistanceRequest } from "./battle-state-execution.ts";
import type { BattleHole, CombatantId } from "./index.ts";

const cleric = second;
const PUSH_FIRST = ["Use Push", "The attack's damage"] as const;
const DAMAGE_FIRST = ["The attack's damage", "Use Push"] as const;

const hammer = () => {
  const weapon = unitLibrary.requireUnit("weapon_warhammer");
  if (weapon.kind !== "weapon") throw new Error("Expected the Warhammer.");
  return {
    weapon: weapon.id,
    seed: {
      characterUnitRefs: [admittedWeaponMasteryUnitRef(weapon.masteryUnitId)],
      weaponMasteries: [{ weaponUnitId: weapon.id }],
    },
  };
};

/** `foe` strikes `orc`, and the Cleric has warded `ward`, by default the Orc. */
function warded(
  ward: CombatantId | null = orc,
  grapple?: Parameters<typeof battle>[1],
): Table {
  const at = battle(
    [
      caster(cleric, 25, "cleric", ["warding_bond"], []),
      hero({ id: foe, initiative: 20, ...hammer() }),
      hero({ id: orc, initiative: 15, maxHp: 30 }),
      hero({ id: wizard, initiative: 10 }),
    ],
    grapple,
  );
  if (ward !== null) at.cast("warding_bond", bonds(ward));
  at.endTurn();
  at.asked();
  return at;
}

const order = (labels: readonly string[]): Answer =>
  answer("simultaneousEffectOrder", (hole) =>
    simultaneousEffectOrderFill(hole, [...labels]),
  );

type Placed = {
  readonly feet: number;
  /** How far apart the push leaves the two of the Bond. */
  readonly apart?: number;
  readonly grappleHolds?: boolean;
};
const pushes = ({ feet, apart, grappleHolds = true }: Placed): Answer =>
  answer("targetChoice", (hole) =>
    pushedTargetFill(
      hole,
      feet === 0
        ? {
            kind: "blocked",
            distanceFeet: movementFeet(0),
            reason: "blocked",
            provokesOpportunityAttacks: false,
          }
        : {
            kind: "pushed",
            distanceFeet: movementFeet(feet),
            destinationId: battleTablePositionId("after-the-push"),
            provokesOpportunityAttacks: false,
          },
      () => grappleHolds,
      () => {
        if (apart === undefined) throw new Error("The Bond is asked about.");
        return apart;
      },
    ),
  );

/** The Bonds that still hold, each by who wears its other ring. */
const bondsOf = (at: Table, id: CombatantId) =>
  at
    .creature(id)
    .activeEffects.filter(
      ({ kind }) => kind === "linkedDefenseResistanceDamageShare",
    ).length;

const after = (at: Table) => ({
  orc: at.hp(orc),
  cleric: at.hp(cleric),
  bonds: bondsOf(at, orc),
});

/** What the push question lists, seen by a refused empty answer. */
function pushRequestOf(at: Table, from: readonly Answer[]) {
  let request: unknown;
  const looks = answer("targetChoice", (hole) => {
    request = hole.pushRequest;
    throw new Error("seen");
  });
  expect(() => at.attack("Warhammer", ...from, looks)).toThrow("seen");
  return request;
}

const hits = [aim(orc), roll(15)] as const;

describe("a Warhammer's Push of a creature warded from afar", () => {
  test("before the damage and past 60 feet, the damage is whole and nobody shares it", () => {
    const at = warded();
    at.attack(
      "Warhammer",
      ...hits,
      order(PUSH_FIRST),
      uses("use"),
      pushes({ feet: 10, apart: 65 }),
      dice([8]),
    );
    expect(after(at)).toEqual({ orc: 19, cleric: 30, bonds: 0 });
  });

  test("to exactly 60 feet, the Bond holds and the damage is halved and shared", () => {
    const at = warded();
    at.attack(
      "Warhammer",
      ...hits,
      order(PUSH_FIRST),
      uses("use"),
      pushes({ feet: 5, apart: 60 }),
      dice([8]),
    );
    expect(after(at)).toEqual({ orc: 25, cleric: 25, bonds: 1 });
  });

  test("after the damage, the damage is halved and shared and then the Bond ends", () => {
    const at = warded();
    at.attack(
      "Warhammer",
      ...hits,
      order(DAMAGE_FIRST),
      dice([8]),
      uses("use"),
      pushes({ feet: 10, apart: 65 }),
    );
    expect(after(at)).toEqual({ orc: 25, cleric: 25, bonds: 0 });
  });

  test("declined, nothing is asked and the Bond holds", () => {
    const at = warded();
    at.attack(
      "Warhammer",
      ...hits,
      order(PUSH_FIRST),
      uses("decline"),
      dice([8]),
    );
    expect(at.asked()).not.toContain("targetChoice + rolledDice");
    expect(after(at)).toEqual({ orc: 25, cleric: 25, bonds: 1 });
  });

  test("blocked, no distance is stated and the Bond holds", () => {
    const at = warded();
    at.attack(
      "Warhammer",
      ...hits,
      order(PUSH_FIRST),
      uses("use"),
      pushes({ feet: 0 }),
      dice([8]),
    );
    expect(after(at)).toEqual({ orc: 25, cleric: 25, bonds: 1 });
  });

  const asked = [...hits, order(PUSH_FIRST), uses("use")] as const;

  test("the question names the Bond and its 60 feet", () => {
    expect(pushRequestOf(warded(), asked)).toEqual({
      pusherId: foe,
      targetId: orc,
      upToFeet: 10,
      linkedEffectDistanceRequests: [
        {
          kind: "linkedEffectCreaturesDistance",
          casterId: cleric,
          targetId: orc,
          sourceProcedureRef: expect.any(String),
          maxDistanceFeet: 60,
        },
      ],
    });
  });

  test.each([
    ["nobody is warded", null],
    ["two others wear the rings", wizard],
  ])("%s: the question asks only where the push ends", (_name, ward) => {
    expect(pushRequestOf(warded(ward), asked)).toEqual({
      pusherId: foe,
      targetId: orc,
      upToFeet: 10,
    });
  });

  test.each([
    ["without the distance", () => []],
    [
      "with the distance of another pair",
      (facts: Facts) =>
        facts.map((fact) =>
          fact.kind === "linkedEffectCreaturesDistance"
            ? { ...fact, casterId: wizard }
            : fact,
        ),
    ],
  ])("is refused %s", (_name, change) => {
    const wrong = answer("targetChoice", (hole) => {
      const fill = pushFill(hole);
      const [moved, ...links] = fill.spatialFacts ?? [];
      return {
        ...fill,
        spatialFacts: [
          ...(moved === undefined ? [] : [moved]),
          ...change(links),
        ],
      };
    });
    expect(() => warded().attack("Warhammer", ...asked, wrong)).toThrow(
      "Push: state one linkedEffectCreaturesDistance fact for each entry of pushRequest.linkedEffectDistanceRequests, and no other.",
    );
  });

  test("a grapple and the Bond are asked about together and settled apart", () => {
    for (const [apart, grappleHolds, bondsLeft, conditions] of [
      [65, true, 0, ["grappled"]],
      [60, false, 1, []],
      [65, false, 0, []],
    ] as const) {
      const at = warded(orc, { by: wizard, of: orc });
      at.attack(
        "Warhammer",
        ...asked,
        pushes({ feet: 10, apart, grappleHolds }),
        dice([8]),
      );
      expect([bondsOf(at, orc), at.conditions(orc)]).toEqual([
        bondsLeft,
        conditions,
      ]);
    }
  });
});

type Facts = NonNullable<
  Extract<BattleFill, { readonly kind: "targetChoice" }>["spatialFacts"]
>;
function pushFill(hole: BattleHole) {
  const fill = pushedTargetFill(
    hole,
    {
      kind: "pushed",
      distanceFeet: movementFeet(10),
      destinationId: battleTablePositionId("after-the-push"),
      provokesOpportunityAttacks: false,
    },
    undefined,
    () => 65,
  );
  if (fill.kind !== "targetChoice") throw new Error("Expected a target.");
  return fill;
}

test("the push of the one who cast the Bond ends it too", () => {
  const at = battle([
    caster(orc, 25, "cleric", ["warding_bond"], []),
    hero({ id: foe, initiative: 20, ...hammer() }),
    hero({ id: wizard, initiative: 10 }),
  ]);
  at.cast("warding_bond", bonds(wizard));
  at.endTurn();
  at.attack(
    "Warhammer",
    ...hits,
    order(PUSH_FIRST),
    uses("use"),
    pushes({ feet: 10, apart: 65 }),
    dice([8]),
  );
  expect([at.hp(orc), bondsOf(at, wizard)]).toEqual([19, 0]);
});

describe("Repelling Blast", () => {
  /** An Eldritch Blast's target at this distance. */
  const aimFrom = (feet: number): Answer => {
    const near = aim(orc);
    if (near.kind !== "targetChoice" || !("fill" in near))
      throw new Error("Expected a target.");
    return {
      ...near,
      fill: (hole, state) => {
        const fill = near.fill(hole, state);
        if (fill.kind !== "targetChoice") throw new Error("Expected a target.");
        return {
          ...fill,
          spatialFacts: (fill.spatialFacts ?? []).map((fact) =>
            fact.kind === "spellTarget"
              ? { ...fact, distanceFeet: movementFeet(feet) }
              : fact,
          ),
        };
      },
    };
  };

  test.each([
    [65, { orc: 16, cleric: 30, bonds: 0 }],
    [60, { orc: 18, cleric: 28, bonds: 1 }],
  ])("that leaves the warded creature %i feet away", (apart, expected) => {
    const at = battle([
      caster(cleric, 25, "cleric", ["warding_bond"], []),
      caster(wizard, 20, "warlock", [], ["eldritch_blast"], repelling),
      hero({ id: orc, initiative: 15 }),
    ]);
    at.cast("warding_bond", bonds(orc));
    at.endTurn();
    at.cast(
      "eldritch_blast",
      aim(orc),
      roll(15),
      uses("use"),
      pushes({ feet: 10, apart }),
      dice([4]),
    );
    expect(after(at)).toEqual(expected);
  });

  test.each([
    [55, { orc: 16, caster: 30, bonds: 0 }],
    [50, { orc: 18, caster: 28, bonds: 1 }],
  ])(
    "by the caster of the Bond, from %i feet, asks no distance",
    (feet, expected) => {
      const at = battle([
        caster(
          wizard,
          20,
          "warlock",
          ["warding_bond"],
          ["eldritch_blast"],
          repelling,
        ),
        hero({ id: orc, initiative: 15 }),
      ]);
      at.cast("warding_bond", bonds(orc));
      at.until(wizard);
      at.cast(
        "eldritch_blast",
        aimFrom(feet),
        roll(15),
        uses("use"),
        pushes({ feet: 10 }),
        dice([4]),
      );
      expect({
        orc: at.hp(orc),
        caster: at.hp(wizard),
        bonds: bondsOf(at, orc),
      }).toEqual(expected);
    },
  );
});

function sixtyFiveFeetApart(
  separationRequest: BattleLinkedEffectDistanceRequest,
): Facts {
  const { maxDistanceFeet: _limit, ...request } = separationRequest;
  return [{ ...request, distanceFeet: movementFeet(65) }];
}

/** The table's report after an act that has moved the two apart. */
const farApart = answer("targetSpatialFacts", (hole) => {
  if (!("linkedEffectSeparation" in hole)) throw new Error("Expected a Bond.");
  return {
    kind: "targetSpatialFacts",
    holeId: hole.holeId,
    spatialFacts: sixtyFiveFeetApart(hole.linkedEffectSeparation),
  };
});

describe("a push outside a weapon's hit is reported after its act", () => {
  test("Shove", () => {
    const at = warded();
    at.play({ tag: "action", action: "shove", actorId: foe }, [
      aim(orc),
      shoved(5),
    ]);
    at.command("linkedDefenseResistanceDamageShareSeparation", farApart);
    expect(after(at)).toEqual({ orc: 30, cleric: 30, bonds: 0 });
  });

  test("Thunderwave's damage comes before its push", () => {
    const at = battle([
      caster(cleric, 25, "cleric", ["warding_bond"], []),
      caster(wizard, 20, "wizard", ["thunderwave"]),
      hero({ id: orc, initiative: 15 }),
    ]);
    at.cast("warding_bond", bonds(orc));
    at.endTurn();
    at.cast("thunderwave", blasted(wizard, orc), dice([5, 4]));
    expect(after(at)).toEqual({ orc: 16, cleric: 26, bonds: 1 });
    at.command("linkedDefenseResistanceDamageShareSeparation", farApart);
    expect(after(at)).toEqual({ orc: 16, cleric: 26, bonds: 0 });
  });
});
