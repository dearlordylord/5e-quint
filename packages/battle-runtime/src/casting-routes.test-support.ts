/**
 * A caster for each way to cast a spell that requires Concentration: the act
 * that casts it, and what the players say to its questions.
 */
import { OwnedItemInstanceIdSchema, resourceCount } from "@dnd/shared/types";
import { unitId } from "@dnd/shared/game-facts";
import { HELD_ITEM_LAST_CHARGE_DESTRUCTION } from "@dnd/surface/surface/schema";
import {
  battleActSpellPresentation,
  discoverBattleActs,
} from "./battle-act-composition.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import { QUICKENED_METAMAGIC_EFFECT_KIND } from "./battle-reducer/metamagic.ts";
import {
  battleId,
  characterSeed,
  rangerFavoredEnemyResource,
  startBattleSessionRight,
  statBlockCreatureInit,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import type { BattleHole } from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import {
  dice,
  saves,
  type Answers,
} from "./hunt-concentration-table.test-support.ts";
import { combatantId, type CombatantId } from "./identity.ts";
import {
  longCastingActorId,
  longCastingBattle,
} from "./long-casting-lifecycle.test-support.ts";
import { statBlockConcentrationCasterRecord } from "./stat-block-spell-concentration.test-support.ts";
import {
  spellTargetFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

export const routeCasterId = combatantId("route-caster");
export const routeTargetId = combatantId("route-target");

type Seed = Parameters<typeof characterSeed>[0];

export type CastingRoute = {
  readonly session: BattleRuntimeSession;
  readonly casterId: CombatantId;
  readonly spellId: string;
  readonly casts: (subject: BattleSubject) => boolean;
};

const battleOf = (
  casterSeed: ReturnType<typeof characterSeed>,
): BattleRuntimeSession =>
  startBattleSessionRight({
    battleId: battleId("casting-routes"),
    combatants: [
      casterSeed,
      characterSeed({
        combatantId: routeTargetId,
        initiative: 10,
        attack: null,
        currentHp: 40,
        maxHp: 40,
      }),
    ],
  });

const casterSeed = (seed: Partial<Seed>) =>
  characterSeed({
    combatantId: routeCasterId,
    initiative: 20,
    attack: null,
    ...seed,
  });

/** A Sorcerer who knows Quickened Spell and has prepared these spells. */
export const sorcererWith = (
  spellId: string,
  casts: CastingRoute["casts"],
): CastingRoute => ({
  casterId: routeCasterId,
  spellId,
  casts,
  session: battleOf(
    casterSeed({
      classLevels: [{ className: "sorcerer", level: 7 }],
      resources: [
        {
          unit: unitLibrary.requireUnit("sorcerer_font_of_magic"),
          pointsRemaining: resourceCount(4),
        },
      ],
      metamagic: {
        sorceryPointResourceUnitId: unitId("sorcerer_font_of_magic"),
        spellUseLimit: "one_per_spell_unless_option_allows_stacking",
        knownOptions: [
          {
            effectKind: QUICKENED_METAMAGIC_EFFECT_KIND,
            stackingMode: "one_per_spell",
            sorceryPointCost: resourceCount(2),
          },
        ],
      },
      spellcasting: wizardSpellcasting({
        className: "sorcerer",
        cantrips: [],
        preparedSpells: [spellRecord("bane"), spellRecord(spellId)],
        spellSlots: ([1, 2, 3, 4] as const).map((spellLevel) => ({
          spellLevel,
          count: 3,
        })),
      }),
    }),
  ),
});

export const isQuickened = (subject: BattleSubject) =>
  subject.tag === "bonusActionSpell" &&
  subject.metamagic?.some(
    ({ effectKind }) => effectKind === QUICKENED_METAMAGIC_EFFECT_KIND,
  ) === true;

/** Favored Enemy casts Hunter's Mark without a Spell Slot. */
function favoredEnemy(): CastingRoute {
  const resource = rangerFavoredEnemyResource();
  return {
    casterId: routeCasterId,
    spellId: "hunters_mark",
    casts: ({ tag }) => tag === "bonusActionSpell",
    session: battleOf(
      casterSeed({
        classLevels: [{ className: "ranger", level: 1 }],
        resources: [resource],
        spellcasting: {
          ...wizardSpellcasting({
            className: "ranger",
            cantrips: [],
            preparedSpells: [spellRecord("bane")],
            spellSlots: [{ spellLevel: 1, count: 3 }],
          }),
          featurePreparedSpells: [
            {
              sourceUnitId: resource.unit.id,
              spell: spellRecord("hunters_mark"),
            },
          ],
        },
      }),
    ),
  };
}

function wandOfFear(): CastingRoute {
  const wand = unitLibrary.requireUnit("magic_item_wand_of_fear");
  if (
    wand.kind !== "magic_item" ||
    !("mechanics" in wand) ||
    wand.mechanics.family !== "spellcasting_charge_pool"
  )
    throw new Error("Expected the Wand of Fear.");
  const casting = { id: wand.id, mechanics: wand.mechanics };
  const seed = casterSeed({
    selectedLoadout: {
      heldItem: {
        instanceId: OwnedItemInstanceIdSchema.make("wand:held"),
        hand: "left",
      },
    },
    spellcasting: {
      ...wizardSpellcasting({
        cantrips: [],
        preparedSpells: [spellRecord("bane")],
        spellSlots: [{ spellLevel: 1, count: 3 }],
      }),
      spellAccesses: [
        {
          source: { tag: "heldItem", sourceUnit: casting },
          spellcastingAbilityModifier: 0,
          spells: [spellRecord("command"), spellRecord("fear")],
        },
      ],
    },
  });
  return {
    casterId: routeCasterId,
    spellId: "fear",
    casts: ({ tag }) => tag === "actionSpell",
    session: battleOf({
      ...seed,
      creatureInit: {
        ...seed.creatureInit,
        heldItemChargePool: {
          definitionId: casting.id,
          mechanics: casting.mechanics,
          lastChargeDestruction: HELD_ITEM_LAST_CHARGE_DESTRUCTION,
          remaining: resourceCount(7),
        },
      },
    }),
  };
}

const statBlockCaster = (): CastingRoute => ({
  casterId: routeCasterId,
  spellId: "hold_monster",
  casts: ({ tag }) => tag === "actionSpell",
  session: startBattleSessionRight({
    battleId: battleId("casting-routes-stat-block"),
    combatants: [
      statBlockCreatureInit({
        combatantId: routeCasterId,
        initiative: 20,
        statBlock: statBlockConcentrationCasterRecord(
          unitId("hold_monster"),
          unitId("bane"),
        ),
      }),
      characterSeed({
        combatantId: routeTargetId,
        initiative: 10,
        attack: null,
        currentHp: 40,
        maxHp: 40,
      }),
    ],
  }),
});

export const isCast = (subject: BattleSubject) =>
  (subject.tag === "actionSpell" || subject.tag === "bonusActionSpell") &&
  subject.mode.tag === "cast" &&
  !isQuickened(subject);

export const CASTING_ROUTES = {
  "Magic action": () => sorcererWith("hold_person", isCast),
  "Bonus Action": () => sorcererWith("shield_of_faith", isCast),
  "Bonus Action that Dashes": () =>
    sorcererWith(
      "expeditious_retreat",
      ({ tag }) => tag === "bonusActionDashSpell",
    ),
  "Quickened Spell": () => sorcererWith("hold_person", isQuickened),
  "Ready action": () =>
    sorcererWith(
      "phantasmal_killer",
      (subject) =>
        subject.tag === "actionSpell" && subject.mode.tag === "ready",
    ),
  "free use": favoredEnemy,
  "charged item": wandOfFear,
  "Stat Block": statBlockCaster,
  "1 minute": () => ({
    casterId: longCastingActorId,
    spellId: "synthetic_slow_vitality",
    casts: (subject: BattleSubject) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "startSpellCasting",
    session: longCastingBattle({ baseSpellId: "fly" }),
  }),
} satisfies Readonly<Record<string, () => CastingRoute>>;

export type CastingRouteName = keyof typeof CASTING_ROUTES;

/** The act that casts the route's spell, when the battle offers it. */
export const offeredCasting = (
  session: BattleRuntimeSession,
  { spellId, casts }: CastingRoute,
) =>
  discoverBattleActs(session).find((act) => {
    const invocation = battleActSpellPresentation(act)?.invocation;
    return (
      casts(act.subject) &&
      (invocation === undefined ||
        (invocation.spellId === spellId &&
          // Hunter's Mark also takes a slot.
          (spellId !== "hunters_mark" || invocation.tag !== "spellSlot")))
    );
  });

/** The casting's targets, each of whom fails its save. */
export const answersFor = ({ spellId, casterId }: CastingRoute): Answers => ({
  targetChoice: (hole) =>
    spellTargetFill(hole, spellId, casterId, routeTargetId),
  spellTargetList: (hole) =>
    spellTargetListFill(hole, casterId, spellId, [routeTargetId]),
  savingThrowOutcome: (hole) => failedSave(hole, casterId, spellId),
  rolledDice: (hole) => dice(hole, [1, 1, 1, 1]),
});

function failedSave(hole: BattleHole, casterId: CombatantId, spellId: string) {
  const fill = saves(hole, [{ targetId: routeTargetId, succeeded: false }]);
  return spellId !== "fear"
    ? fill
    : {
        ...fill,
        value: {
          ...fill.value,
          area: {
            originAnchorId: casterId,
            affectedTargetIds: [routeTargetId],
          },
        },
      };
}
