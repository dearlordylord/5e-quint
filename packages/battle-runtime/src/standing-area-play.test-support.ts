/**
 * Plays an area that stays where it was cast, such as Insect Plague's Sphere,
 * among three creatures who take turns. The model-based tests of such spells
 * share how the battle's reports, questions and movement are read and answered,
 * and how battle-runtime-standing-area-turn.qnt is read. Expected values and the
 * choice of an act stay in the tests.
 */
import {
  begun as begunInBattle,
  cancelled,
  commandAct,
  onlyHole,
  tryAnswer,
} from "./battle-play.test-support.ts";
import {
  numberFromQuintInt,
  quintList,
  quintSet,
  quintVariantMappedValue,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { testMovementPath } from "./battle-runtime.test-support.ts";
import {
  battleObscurementZones,
  discoverBattleActs,
  type AvailableBattleAct,
  type BattleHole,
} from "./index.ts";
import {
  answered,
  begun,
  begunCommand,
  creatureOf,
  type Creature,
  type SaveRoll,
  type ZonePlay,
} from "./movable-zone-play.test-support.ts";
import { movementFill } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { singleTargetSavingThrowOutcomeFill } from "./unit-profile-admission-spell-fill.test-support.ts";

export type AreaTrigger = "appears" | "enters" | "startsTurn" | "endsTurn";

/** How the battle's subjects and questions name the triggers. */
const TRIGGER_BY_BATTLE_NAME: Readonly<Record<string, AreaTrigger>> = {
  appearsInArea: "appears",
  firstEntryOnTurn: "enters",
  entersArea: "enters",
  turnStartInArea: "startsTurn",
  startsTurnInArea: "startsTurn",
  turnEndInArea: "endsTurn",
  endsTurnInArea: "endsTurn",
};
const TRIGGER_BY_QUINT_TAG = {
  AreaAppearsInSpace: "appears",
  CreatureEntersArea: "enters",
  CreatureStartsTurnInArea: "startsTurn",
  CreatureEndsTurnInArea: "endsTurn",
} as const satisfies Readonly<Record<string, AreaTrigger>>;

/** The model's three creatures, in Initiative order. */
const CREATURE_BY_QUINT_TAG = {
  AreaCaster: "caster",
  FirstCreature: "first",
  SecondCreature: "second",
} as const satisfies Readonly<Record<string, Creature>>;

export type AreaReport = {
  readonly creature: Creature;
  readonly trigger: AreaTrigger;
};

export function afterReport(
  play: ZonePlay,
  { creature, trigger }: AreaReport,
): ZonePlay {
  const act = discoverBattleActs(play.battle.session).find((candidate) => {
    const report = offeredReport(candidate);
    return report?.creature === creature && report.trigger === trigger;
  });
  return begun(play, act, `report that ${creature}: ${trigger}`);
}

/** The reports that the battle offers, sorted by name. */
export const offeredReports = ({ battle }: ZonePlay): readonly string[] =>
  discoverBattleActs(battle.session)
    .flatMap((act) => offeredReport(act) ?? [])
    .map(reportName)
    .sort();

const reportName = ({ creature, trigger }: AreaReport) =>
  `${creature}: ${trigger}`;

function offeredReport({
  subject,
}: AvailableBattleAct): AreaReport | undefined {
  if (subject.tag !== "runtimeCommand") return undefined;
  if (
    subject.command === "persistentAreaSaveDamageSave" ||
    subject.command === "persistentAreaSaveCompositeSave"
  )
    return {
      creature: creatureOf(subject.actorId),
      trigger: triggerNamed(subject.areaMembershipTrigger.kind),
    };
  return subject.command === "persistentAreaSaveConditionEscapeSave"
    ? {
        creature: creatureOf(subject.actorId),
        trigger: triggerNamed(subject.trigger),
      }
    : undefined;
}

function triggerNamed(name: string): AreaTrigger {
  const trigger = TRIGGER_BY_BATTLE_NAME[name];
  if (trigger === undefined) throw new Error(`Unexpected trigger ${name}.`);
  return trigger;
}

type SavingThrowHole = Extract<
  BattleHole,
  { readonly kind: "savingThrowOutcome" }
>;

/** What a question about a standing area's save or damage says of the save. */
function areaSaveFacts(hole: BattleHole) {
  if ("persistentAreaSaveDamage" in hole) return hole.persistentAreaSaveDamage;
  if ("persistentAreaSaveComposite" in hole)
    return hole.persistentAreaSaveComposite;
  if ("persistentAreaSaveConditionEscape" in hole)
    return hole.persistentAreaSaveConditionEscape;
  throw unexpectedQuestion(hole);
}

export function areaSave(hole: BattleHole): AreaReport {
  const { targetId, trigger } = areaSaveFacts(hole);
  return { creature: creatureOf(targetId), trigger: triggerNamed(trigger) };
}

export function afterSavingThrow(play: ZonePlay, succeeded: boolean): ZonePlay {
  const hole = onlyHole(play.battle);
  if (hole.kind !== "savingThrowOutcome") throw unexpectedQuestion(hole);
  return answered(
    play,
    singleTargetSavingThrowOutcomeFill(
      hole,
      areaSaveFacts(hole).targetId,
      succeeded,
    ),
  );
}

export type SavingThrowQuestion = AreaReport & {
  readonly kind: "savingThrow";
  readonly ability: string;
  /** What the question shows: a number, not whose spell sets it. */
  readonly dc: number | string;
  readonly roll: SaveRoll;
};

export function savingThrowQuestion(
  hole: SavingThrowHole,
): SavingThrowQuestion {
  return {
    kind: "savingThrow",
    ...areaSave(hole),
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

/** Nobody does anything for as many turns. */
export function afterTurns(play: ZonePlay, turns: number): ZonePlay {
  let current = play;
  for (let ended = 0; ended < turns; ended += 1)
    current = begunCommand(current, "endTurn");
  return current;
}

export const dodgeAct = ({ battle }: ZonePlay) =>
  discoverBattleActs(battle.session).find(
    ({ subject }) => subject.tag === "action" && subject.action === "dodge",
  );

export const afterDodge = (play: ZonePlay): ZonePlay =>
  begun(play, dodgeAct(play), "dodge");

/** What the battle offers the acting creature to move. */
export type MovementOffer = {
  /** 0 when it offers no movement. */
  readonly leftFeet: number;
  /** Whether it asks for the part of the path in a spell's Difficult Terrain. */
  readonly asksForAreaTerrain: boolean;
};

export function movementOffer({ battle }: ZonePlay): MovementOffer {
  const act = commandAct(battle, "move");
  if (act === undefined) return { leftFeet: 0, asksForAreaTerrain: false };
  const [hole] = act.initialHoles;
  if (hole?.kind !== "movement") throw new Error("Expected a movement.");
  return {
    leftFeet: Number(hole.movementBudgetFeet),
    asksForAreaTerrain: areaTerrainRequest(hole) !== undefined,
  };
}

type MovementHole = Extract<BattleHole, { readonly kind: "movement" }>;

const areaTerrainRequest = (hole: MovementHole) =>
  hole.factRequests.find((request) => request.kind === "areaDifficultTerrain");

/**
 * Moves some feet through the area and then some outside it. A movement that the
 * battle refuses is dropped again, the way a host does.
 */
export function afterMovement(
  { battle }: ZonePlay,
  {
    areaFeet,
    openFeet,
    crawls,
  }: {
    readonly areaFeet: number;
    readonly openFeet: number;
    readonly crawls: boolean;
  },
): ZonePlay {
  const act = commandAct(battle, "move");
  if (act === undefined) throw new Error("Expected the act: move.");
  const asked = begunInBattle(battle, act);
  const hole = onlyHole(asked);
  if (hole.kind !== "movement") throw unexpectedQuestion(hole);
  const request = areaTerrainRequest(hole);
  if (request === undefined)
    throw new Error("Expected a question about Difficult Terrain.");
  const activity = crawls ? ("crawling" as const) : ("ordinary" as const);
  const inArea = {
    distanceFeet: areaFeet,
    activity,
    difficultTerrain: "areaDifficultTerrain",
  } as const;
  const [source, ...others] = request.sources;
  const { kind, ...area } = source;
  if (kind === "areaMovementDistanceDamage" || others.length > 0)
    throw new Error("Expected Difficult Terrain from one standing area.");
  const answer = tryAnswer(
    asked,
    movementFill(hole, {
      path:
        openFeet > 0
          ? testMovementPath(inArea, { distanceFeet: openFeet, activity })
          : testMovementPath(inArea),
      provokedOpportunityAttacks: [],
      areaDifficultTerrain: { ...request, sources: [{ kind, ...area }] },
    }),
  );
  return answer.tag === "accepted"
    ? { battle: answer.play, refusal: null }
    : {
        battle: cancelled(answer.play),
        refusal: { reason: answer.reason, message: answer.message },
      };
}

/** How the battle refuses a movement that costs more than is left. */
export const TOO_LITTLE_MOVEMENT = {
  reason: "invalidFill",
  message: "Movement cost exceeds the combatant's remaining Movement.",
} as const;

/** The areas that hide what is in them, without where they are. */
export const obscuredAreas = ({ battle }: ZonePlay): readonly unknown[] =>
  battleObscurementZones(battle.session.state).map((zone) => {
    if (zone.kind !== "spellObscurementZone")
      throw new Error(`Unexpected obscured area: ${JSON.stringify(zone)}.`);
    const { areaId: _areaId, ...shape } = zone.area;
    return { obscurement: zone.obscurement, ...shape };
  });

/** How many rounds each effect of the kind in the battle still lasts. */
export const areaDurations = (
  { battle }: ZonePlay,
  kind:
    | "persistentAreaSaveDamage"
    | "persistentAreaSaveComposite"
    | "persistentAreaSaveConditionEscape",
): readonly (number | string)[] =>
  [...battle.session.state.combatants.values()]
    .flatMap(({ activeEffects }) => activeEffects)
    .flatMap((effect) =>
      effect.kind === kind
        ? [
            effect.expiresAt.kind === "concentration"
              ? Number(effect.expiresAt.durationTicks)
              : effect.expiresAt.kind,
          ]
        : [],
    );

export const unexpectedQuestion = ({ kind }: BattleHole) =>
  new Error(`Unexpected question: ${kind}.`);

export const quintCreature = (raw: unknown): Creature =>
  quintVariantMappedValue(raw, "creature", CREATURE_BY_QUINT_TAG, "creature");

export const quintTrigger = (raw: unknown): AreaTrigger =>
  quintVariantMappedValue(raw, "trigger", TRIGGER_BY_QUINT_TAG, "trigger");

export function quintReport(raw: unknown): AreaReport {
  const [creature, trigger] = quintList(raw, "report");
  return { creature: quintCreature(creature), trigger: quintTrigger(trigger) };
}

export const quintReports = (raw: unknown): readonly string[] =>
  quintSet(raw, "reports").map(quintReport).map(reportName).sort();

export const quintLevels = (raw: unknown): readonly number[] =>
  quintSet(raw, "slot levels")
    .map((level) => numberFromQuintInt(level, "slot level"))
    .sort((left, right) => left - right);
