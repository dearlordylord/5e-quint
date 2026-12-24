// A monster's hit that a Reaction could answer is finished as one no Reaction
// could: what it does to its target happens once, with its damage, and doesn't
// refuse the attack that did it.
// RAW: .references/srd-5.2.1/monsters-A-Z.md:16482, Stirge, "Proboscis": "the
// stirge attaches to the target. While attached, the stirge can't make
// Proboscis attacks".
import { movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import { fighterId, goblinId } from "./battle-runtime.test-support.ts";
import type { BattleState } from "./index.ts";
import {
  combatantHasCondition,
  hpLost,
} from "./stat-block-attack-rider.test-support.ts";
import {
  playedAttack,
  type AttackRoute,
  type PlayedAttack,
} from "./stat-block-attack-reaction-window.test-support.ts";

type HitCase = Omit<PlayedAttack, "route" | "shield"> & {
  readonly hit: string;
  readonly routes: readonly AttackRoute[];
  /** The Hit Points the lowest damage roll takes. */
  readonly damage: number;
  /** What the hit leaves besides its damage, each thing once. */
  readonly leaves: readonly string[];
};

const ON_ITS_TURN = ["own turn", "Opportunity Attack"] as const;
const ANY_ROUTE = [...ON_ITS_TURN, "Multiattack"] as const;

const HITS: readonly HitCase[] = [
  {
    hit: "a Stirge attaches, and can't make the attack again",
    slug: "stirge",
    attackName: "Proboscis",
    routes: ON_ITS_TURN,
    damage: 1 + 3,
    leaves: ["attachedMonster"],
  },
  {
    hit: "a Cloaker attaches, and can make the attack against its target only",
    slug: "cloaker",
    attackName: "Attach",
    routes: ANY_ROUTE,
    damage: 3 + 3,
    leaves: ["attachedMonster", "blinded"],
  },
  {
    hit: "a Darkmantle attaches, and has Advantage on its target",
    slug: "darkmantle",
    attackName: "Crush",
    routes: ON_ITS_TURN,
    damage: 1 + 3,
    leaves: ["attachedMonster"],
  },
  {
    hit: "a Giant Crocodile's Bite holds, and keeps its Tail off the target",
    slug: "giant_crocodile",
    attackName: "Bite",
    routes: ANY_ROUTE,
    damage: 3 + 5,
    leaves: ["grapple", "grappled", "restrained"],
  },
  {
    hit: "a Tarrasque's Bite holds, and can target no one else",
    slug: "tarrasque",
    attackName: "Bite",
    onlyItsActions: true,
    routes: ANY_ROUTE,
    damage: 4 + 10,
    leaves: ["grapple", "grappled", "restrained"],
  },
  {
    hit: "a rug smothers, and can't make the attack again",
    slug: "animated_rug_of_smothering",
    attackName: "Smother",
    smothers: true,
    routes: ON_ITS_TURN,
    damage: 0,
    leaves: [
      "smotheringGrapple",
      "grapple",
      "blinded",
      "grappled",
      "restrained",
    ],
  },
  {
    hit: "a rug deals its damage instead",
    slug: "animated_rug_of_smothering",
    attackName: "Smother",
    routes: ON_ITS_TURN,
    damage: 2 + 3,
    leaves: [],
  },
  {
    hit: "an Allosaurus's Claws knock Prone and grant one Bite",
    slug: "allosaurus",
    attackName: "Claws",
    facts: [
      {
        kind: "attackerMovedStraightTowardTarget",
        attackerId: goblinId,
        targetId: fighterId,
        movedFeet: movementFeet(30),
      },
    ],
    routes: ["own turn"],
    damage: 1 + 4,
    leaves: ["prone", "statBlockHitGrantedAttack"],
  },
  {
    hit: "a Fire Elemental sets its target on fire",
    slug: "fire_elemental",
    attackName: "Burn",
    routes: ANY_ROUTE,
    damage: 2 + 3,
    leaves: ["burning"],
  },
  {
    hit: "a Dire Wolf knocks its target Prone",
    slug: "dire_wolf",
    attackName: "Bite",
    routes: ON_ITS_TURN,
    damage: 1 + 3,
    leaves: ["prone"],
  },
];

/** What the monster's hit left, each thing as often as it is there. */
const left = (state: BattleState): readonly string[] => [
  ...(state.combatants.get(fighterId)?.activeEffects ?? []).flatMap(
    ({ kind, sourceCombatantId }) =>
      sourceCombatantId === goblinId ? [kind] : [],
  ),
  ...state.grapples.map(() => "grapple"),
  ...(["blinded", "grappled", "prone", "restrained"] as const).filter(
    (condition) => combatantHasCondition(state, condition),
  ),
  ...state.currentTurnResources.actionResources.flatMap(({ source }) =>
    source === "statBlockHitGrantedAttack" ? [source] : [],
  ),
];

describe.each(HITS)("$hit", ({ routes, damage, leaves, ...attack }) => {
  // Any Shield cast during a Multiattack is refused, whatever the attack does.
  test.each(
    routes.flatMap((route) =>
      route === "Multiattack"
        ? [
            { route, shield: "none" as const },
            { route, shield: "declined" as const },
          ]
        : [
            { route, shield: "none" as const },
            { route, shield: "declined" as const },
            { route, shield: "cast" as const },
          ],
    ),
  )("$route, Shield $shield", ({ route, shield }) => {
    const { before, after, offered } = playedAttack({
      ...attack,
      route,
      shield,
    });

    expect(offered).toBe(shield !== "none");
    expect(hpLost(before, after)).toBe(damage);
    expect(left(after)).toEqual(leaves);
  });
});
