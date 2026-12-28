/**
 * Plays moved and standing spell areas among three creatures who take turns.
 * The area models share how battle questions are read and answered, and how
 * their common Quint records are read. Expected values and the choice of an act
 * stay in the models and the tests.
 */
import { movementFeet } from "@dnd/shared/types";

import {
  answered as answeredInBattle,
  begun as begunInBattle,
  commandAct,
  onlyHole,
  tryAnswer,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import {
  booleanField,
  numberFromQuintInt,
  quintRecordField,
  quintSet,
  quintStateRecord,
  quintVariantMappedValue,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  concentrationSavingThrowFill,
  deathSavingThrowFill,
} from "./battle-runtime.test-support.ts";
import {
  combatantId,
  discoverBattleActs,
  type AvailableBattleAct,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeCommand,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  maybeSpellAct,
  singleTargetSavingThrowOutcomeFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";

/** In Initiative order. */
export const CREATURE_IDS = {
  caster: spellCasterId,
  first: spellTargetId,
  second: combatantId("movable-zone-second-target"),
} as const;
export type Creature = keyof typeof CREATURE_IDS;

/** A success that neither ends the Death Saving Throws nor heals. */
const DEATH_SAVING_THROW_ROLL = 10;

export type ZonePlay = {
  readonly battle: BattlePlay;
  /** How the battle refused the last answer. Null when it took it. */
  readonly refusal: {
    readonly reason: string;
    readonly message: string;
  } | null;
};

type RuntimeCommandSubject = Extract<
  BattleSubject,
  { readonly tag: "runtimeCommand" }
>;

export function begun(
  { battle }: ZonePlay,
  act: AvailableBattleAct | undefined,
  name: string,
): ZonePlay {
  if (act === undefined) throw new Error(`Expected the act: ${name}.`);
  return played(begunInBattle(battle, act));
}

export function begunCommand(
  play: ZonePlay,
  command: BattleRuntimeCommand,
): ZonePlay {
  return begun(play, commandAct(play.battle, command), command);
}

export function answered({ battle }: ZonePlay, fill: BattleFill): ZonePlay {
  return played(answeredInBattle(battle, fill));
}

const played = (battle: BattlePlay): ZonePlay => ({
  battle: pastDeathSaves(battle),
  refusal: null,
});

/** Answers a Death Saving Throw, which no step stands for. */
function pastDeathSaves(battle: BattlePlay): BattlePlay {
  if (battle.pending === null) return battle;
  const [hole] = battle.pending.holes;
  return hole?.kind === "deathSavingThrow"
    ? pastDeathSaves(
        answeredInBattle(
          battle,
          deathSavingThrowFill(onlyHole(battle), DEATH_SAVING_THROW_ROLL),
        ),
      )
    : battle;
}

export function afterCast(
  play: ZonePlay,
  spellId: Parameters<typeof maybeSpellAct>[0]["spellId"],
  slotLevel: number,
  areaFill: (
    hole: Extract<BattleHole, { readonly kind: "spellAreaChoice" }>,
  ) => BattleFill,
): ZonePlay {
  const act = maybeSpellAct({
    session: play.battle.session,
    spellId,
    slotLevel,
  });
  const asked = begun(play, act, `${spellId} with a level ${slotLevel} slot`);
  const hole = onlyHole(asked.battle);
  if (hole.kind !== "spellAreaChoice") throw unexpectedQuestion(hole);
  return answered(asked, areaFill(hole));
}

export function castLevelsOffered(
  play: ZonePlay,
  spellId: Parameters<typeof maybeSpellAct>[0]["spellId"],
  slotLevels: readonly number[],
): readonly number[] {
  return slotLevels.filter(
    (slotLevel) =>
      maybeSpellAct({
        session: play.battle.session,
        spellId,
        slotLevel,
      }) !== undefined,
  );
}

/** The offered acts of a command, each with its subject. */
export function commandActs<Command extends RuntimeCommandSubject["command"]>(
  play: ZonePlay,
  command: Command,
) {
  return discoverBattleActs(play.battle.session).flatMap((act) =>
    act.subject.tag === "runtimeCommand" && act.subject.command === command
      ? [
          {
            act,
            subject: act.subject as Extract<
              RuntimeCommandSubject,
              { readonly command: Command }
            >,
          },
        ]
      : [],
  );
}

/** A distance that the battle may refuse. It then still waits for one. */
export function afterMoveDistance(play: ZonePlay, moveFeet: number): ZonePlay {
  const hole = onlyHole(play.battle);
  if (
    hole.kind !== "movableZoneRepositionMovement" &&
    hole.kind !== "movableZoneRamMovement"
  )
    throw unexpectedQuestion(hole);
  const answer = tryAnswer(play.battle, {
    kind: hole.kind,
    holeId: hole.holeId,
    value: { moveFeet: movementFeet(moveFeet) },
  });
  return answer.tag === "accepted"
    ? played(answer.play)
    : {
        battle: answer.play,
        refusal: { reason: answer.reason, message: answer.message },
      };
}

export function afterSavingThrow(play: ZonePlay, succeeded: boolean): ZonePlay {
  const hole = onlyHole(play.battle);
  if (hole.kind !== "savingThrowOutcome" || !("movableZone" in hole))
    throw unexpectedQuestion(hole);
  return answered(
    play,
    singleTargetSavingThrowOutcomeFill(
      hole,
      hole.movableZone.targetId,
      succeeded,
    ),
  );
}

/** Rolls as many dice as the battle asks for. */
export function afterDamageRoll(
  play: ZonePlay,
  firstDie: number,
  otherDice: number,
): ZonePlay {
  const hole = onlyHole(play.battle);
  if (hole.kind !== "rolledDice") throw unexpectedQuestion(hole);
  const damage =
    "movableZone" in hole
      ? hole.movableZone.damage
      : "persistentAreaSaveDamage" in hole &&
          hole.persistentAreaSaveDamage.topology === "stationary"
        ? hole.persistentAreaSaveDamage.damage
        : undefined;
  if (damage === undefined) throw unexpectedQuestion(hole);
  const others = Array.from({ length: damage.expr.dice - 1 }, () => otherDice);
  return answered(
    play,
    damageRollFillWithGroups(hole, [[firstDie, ...others]]),
  );
}

export function afterConcentrationSave(
  play: ZonePlay,
  succeeded: boolean,
): ZonePlay {
  const hole = onlyHole(play.battle);
  if (hole.kind !== "concentrationSavingThrow") throw unexpectedQuestion(hole);
  return answered(play, concentrationSavingThrowFill(hole, succeeded));
}

/** What changes the d20 of a save. */
export type SaveRoll = {
  /** Each one that the question shows, "normal" when it shows none. */
  readonly rollMode: string;
  /** Terms of the battle's own shape, so that any one differs from none. */
  readonly bonuses: readonly unknown[];
  readonly succeedsAutomatically: boolean;
  readonly failsAutomatically: boolean;
};

export function savingThrowFacts(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
): {
  readonly ability: string;
  readonly dc: number | string;
  readonly roll: SaveRoll;
} {
  return {
    ability: hole.ability,
    dc: hole.dc.kind === "fixed" ? Number(hole.dc.dc) : hole.dc.kind,
    roll: {
      rollMode:
        hole.targetRollModes.map(({ rollMode }) => rollMode).join() || "normal",
      bonuses: hole.targetBonuses,
      succeedsAutomatically: hole.targetAutomaticSuccesses !== undefined,
      failsAutomatically: hole.targetAutomaticFailures.length > 0,
    },
  };
}

export type ZoneQuestion =
  | { readonly kind: "movement"; readonly maxMoveFeet: number }
  | {
      readonly kind: "savingThrow";
      readonly creature: Creature;
      readonly trigger: string;
      readonly ability: string;
      /** What the question shows: a number, not whose spell sets it. */
      readonly dc: number | string;
      readonly roll: SaveRoll;
    }
  | {
      readonly kind: "damage";
      readonly creature: Creature;
      readonly trigger: string;
      readonly dice: number;
      readonly dieSize: number;
      readonly damageType: string;
    }
  | { readonly kind: "concentration"; readonly dc: number };

export function askedQuestion({ battle }: ZonePlay): ZoneQuestion | null {
  if (battle.pending === null) return null;
  const hole = onlyHole(battle);
  if (
    hole.kind === "movableZoneRepositionMovement" ||
    hole.kind === "movableZoneRamMovement"
  )
    return {
      kind: "movement",
      maxMoveFeet: Number(hole.movableZone.maxMoveFeet),
    };
  if (hole.kind === "concentrationSavingThrow")
    return { kind: "concentration", dc: Number(hole.dc) };
  if (hole.kind === "savingThrowOutcome" && "movableZone" in hole)
    return {
      kind: "savingThrow",
      creature: creatureOf(hole.movableZone.targetId),
      trigger: hole.movableZone.trigger,
      ...savingThrowFacts(hole),
    };
  if (hole.kind === "rolledDice" && "movableZone" in hole) {
    const { targetId, trigger, damage } = hole.movableZone;
    return {
      kind: "damage",
      creature: creatureOf(targetId),
      trigger,
      dice: damage.expr.dice,
      dieSize: damage.expr.dieSize,
      damageType: damage.damageType,
    };
  }
  throw unexpectedQuestion(hole);
}

export type HitPoints = Readonly<Record<Creature, number>>;

export type CreatureHitPoints = {
  readonly hitPoints: number;
  readonly temporaryHitPoints: number;
};

export function creatureHitPoints(
  { battle }: ZonePlay,
  creature: Creature,
): CreatureHitPoints {
  const { hp, tempHp } = requireCombatant(
    battle.session.state,
    CREATURE_IDS[creature],
  );
  return { hitPoints: Number(hp), temporaryHitPoints: Number(tempHp) };
}

export type QuintRecord = Readonly<Record<string, unknown>>;

export function quintHitPoints(
  battle: QuintRecord,
  name: string,
): CreatureHitPoints {
  const vitals = quintRecordField(battle, name);
  return {
    hitPoints: numberFromQuintInt(vitals["hitPoints"], "hitPoints"),
    temporaryHitPoints: numberFromQuintInt(
      vitals["temporaryHitPoints"],
      "temporaryHitPoints",
    ),
  };
}

/** A `PersistentAreaSaveRoll` of battle-runtime-persistent-area-core.qnt. */
export function quintSaveRoll(raw: unknown): SaveRoll {
  const roll = quintStateRecord(raw);
  return {
    rollMode: quintVariantMappedValue(
      roll["rollMode"],
      "rollMode",
      {
        NormalD20TestRoll: "normal",
        AdvantageD20TestRoll: "advantage",
        DisadvantageD20TestRoll: "disadvantage",
      },
      "roll mode",
    ),
    bonuses: quintSet(roll["bonuses"], "bonuses").map((bonus) =>
      numberFromQuintInt(bonus, "bonuses"),
    ),
    succeedsAutomatically: booleanField(roll, "succeedsAutomatically"),
    failsAutomatically: booleanField(roll, "failsAutomatically"),
  };
}

export const casterConcentrates = ({ battle }: ZonePlay): boolean =>
  requireCombatant(battle.session.state, spellCasterId).concentration !== null;

/** How many rounds each standing area in the battle still lasts. */
export function zoneDurations({ battle }: ZonePlay): readonly number[] {
  return [...battle.session.state.combatants.values()]
    .flatMap(({ activeEffects }) => activeEffects)
    .flatMap((effect) =>
      effect.kind === "persistentAreaSaveDamage" &&
      effect.expiresAt.kind === "concentration"
        ? [Number(effect.expiresAt.durationTicks)]
        : [],
    );
}

export function creatureOf(id: CombatantId): Creature {
  for (const creature of ["caster", "first", "second"] as const)
    if (CREATURE_IDS[creature] === id) return creature;
  throw new Error(`Unexpected creature ${id}.`);
}

const unexpectedQuestion = ({ kind }: BattleHole) =>
  new Error(`Unexpected question: ${kind}.`);
