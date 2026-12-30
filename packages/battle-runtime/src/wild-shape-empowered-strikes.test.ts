// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.unarmed-strike-damage-type-choice
import { expect, test } from "vitest";
import type { StatBlockAttackActionOption } from "./battle-action-options.ts";
import { attackActionOptionsForActor } from "./battle-reducer/attack-damage-apply.ts";
import { activeDruidWildShape } from "./battle-reducer/druid-wild-shape.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  battleResolutionHolesForTest,
  discoverBattleActs,
  fighterId,
  goblinId,
  requireHole,
  requireResolved,
  resolveBattleSubject,
} from "./battle-runtime.test-support.ts";
import type { BattleState } from "./battle-runtime.test-support.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import type { AvailableBattleAct, BattleFill, BattleHole } from "./index.ts";
import { isCharacterBattleCreatureState } from "./battle-reducer/creature-state-queries.ts";
import { statBlockProcedureBinding } from "./stat-block-execution-state.ts";
import {
  assumeWolfForm,
  wolfMonkBattle,
} from "./wild-shape-empowered-strikes.test-support.ts";

/** The Wolf form's Unarmed Strike options. */
function wolfUnarmedStrikes(
  state: BattleState,
): readonly StatBlockAttackActionOption[] {
  const actor = state.combatants.get(fighterId);
  if (!isCharacterBattleCreatureState(actor)) {
    throw new Error("Expected the Druid Monk.");
  }
  const wildShape = activeDruidWildShape(state, actor);
  if (wildShape === null) throw new Error("Expected the Wolf form.");
  return attackActionOptionsForActor(state, fighterId).filter(
    (attack): attack is StatBlockAttackActionOption =>
      attack.kind === "statBlockAttack" &&
      statBlockProcedureBinding(
        wildShape.admission.execution,
        attack.procedureRef,
      )?.procedure.kind === "unarmedStrike",
  );
}

function damageTypes(
  attacks: readonly StatBlockAttackActionOption[],
): readonly (readonly string[])[] {
  return attacks.map((attack) =>
    attack.attack.onHit.damage.baseComponents.map(
      (component) => component.damageType,
    ),
  );
}

test.each([
  { empoweredStrikes: false, expected: [["bludgeoning"]] },
  { empoweredStrikes: true, expected: [["bludgeoning"], ["force"]] },
])(
  "a Druid 2 / Monk 6 in Wolf form with Empowered Strikes $empoweredStrikes is offered $expected Unarmed Strikes",
  ({ empoweredStrikes, expected }) => {
    const state = assumeWolfForm(wolfMonkBattle(empoweredStrikes));
    expect(damageTypes(wolfUnarmedStrikes(state))).toEqual(expected);
  },
);

/** The Wolf form's Unarmed Strike acts, named as discovery names them. */
function wolfUnarmedStrikeActs(
  session: ReturnType<typeof wolfMonkBattle>,
  state: BattleState,
): readonly AvailableBattleAct[] {
  return discoverBattleActs(
    battleRuntimeSessionForTest({ ...session, state }),
  ).filter(
    (act) =>
      act.subject.tag === "action" &&
      act.subject.action === "attack" &&
      attackActName(act).startsWith("Unarmed Strike"),
  );
}

function attackActName(act: AvailableBattleAct): string {
  return act.presentation.kind === "attack" ? act.presentation.name : "";
}

function requireAct(
  acts: readonly AvailableBattleAct[],
  label: string,
): AvailableBattleAct {
  const act = acts.find((candidate) => attackActName(candidate) === label);
  if (act === undefined) throw new Error(`Expected the ${label} act.`);
  return act;
}

/** Takes the ordinary answer to each question after the attack roll. */
function ordinaryHitFill(hole: BattleHole | undefined): BattleFill {
  if (hole?.kind === "triggeredUseDecision") {
    return {
      kind: "triggeredUseDecision",
      holeId: hole.holeId,
      value: "decline",
    };
  }
  if (hole?.kind === "attackDamageDisposition") {
    return {
      kind: "attackDamageDisposition",
      holeId: hole.holeId,
      value: { kind: "ordinaryDamage" },
    };
  }
  throw new Error(`Unexpected Unarmed Strike hole: ${hole?.kind}.`);
}

/** The Hit Points the Skeleton loses to a hit with the act's Unarmed Strike. */
function skeletonHpLost(state: BattleState, act: AvailableBattleAct): number {
  const subject = act.subject;
  const target = attackTargetFill(
    requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    ),
    fighterId,
    goblinId,
  );
  let fills: BattleFill[] = [
    target,
    attackRollFill(
      requireHole(
        resolveBattleSubject({ state, subject, fills: [target] }),
        "attackRoll",
      ),
      { total: 20, naturalD20: 15 },
    ),
  ];
  let result = resolveBattleSubject({ state, subject, fills });
  while (result.tag === "needsHoles") {
    const [hole] = battleResolutionHolesForTest(result);
    fills = [...fills, ordinaryHitFill(hole)];
    result = resolveBattleSubject({ state, subject, fills });
  }
  const resolved = requireResolved(result);
  const before = state.combatants.get(goblinId);
  const after = resolved.state.combatants.get(goblinId);
  if (before === undefined || after === undefined) {
    throw new Error("Expected the Skeleton.");
  }
  return Number(before.hp) - Number(after.hp);
}

test("the Wolf form names each Unarmed Strike with its damage type", () => {
  const session = wolfMonkBattle(true);
  const state = assumeWolfForm(session);
  expect(wolfUnarmedStrikeActs(session, state).map(attackActName)).toEqual([
    "Unarmed Strike (bludgeoning)",
    "Unarmed Strike (force)",
  ]);
});

test("a Force Unarmed Strike in Wolf form skips the Skeleton's Bludgeoning Vulnerability", () => {
  const session = wolfMonkBattle(true);
  const state = assumeWolfForm(session);
  const acts = wolfUnarmedStrikeActs(session, state);
  const bludgeoning = skeletonHpLost(
    state,
    requireAct(acts, "Unarmed Strike (bludgeoning)"),
  );
  const force = skeletonHpLost(
    state,
    requireAct(acts, "Unarmed Strike (force)"),
  );
  expect(force).toBeGreaterThan(0);
  expect(bludgeoning).toBe(force * 2);
});

type StatBlockAttackSubject = Extract<
  BattleSubject,
  {
    readonly tag: "action";
    readonly action: "attack";
    readonly statBlockDamageSelection: unknown;
  }
>;

function isStatBlockAttackSubject(
  subject: BattleSubject,
): subject is StatBlockAttackSubject {
  return (
    subject.tag === "action" &&
    subject.action === "attack" &&
    subject.statBlockDamageSelection !== undefined
  );
}

/** The act's Stat Block attack subject, which a Wild Shape form's attack has. */
function requireStatBlockAttackSubject(
  act: AvailableBattleAct,
): StatBlockAttackSubject {
  const subject = act.subject;
  if (!isStatBlockAttackSubject(subject)) {
    throw new Error("Expected the Wolf form's Unarmed Strike subject.");
  }
  return subject;
}

test.each([
  { empoweredStrikes: false, forged: "force" },
  { empoweredStrikes: true, forged: "fire" },
] as const)(
  "a Wolf form Unarmed Strike with Empowered Strikes $empoweredStrikes rejects a forged $forged damage type",
  ({ empoweredStrikes, forged }) => {
    const session = wolfMonkBattle(empoweredStrikes);
    const state = assumeWolfForm(session);
    const [act] = wolfUnarmedStrikeActs(session, state);
    if (act === undefined) throw new Error("Expected an Unarmed Strike act.");
    const subject = requireStatBlockAttackSubject(act);
    expect(
      resolveBattleSubject({
        state,
        subject: { ...subject, attackDamageType: forged },
        fills: [],
      }).tag,
    ).toBe("invalid");
  },
);

test("a Wolf form Unarmed Strike with a choice is refused without a damage type", () => {
  const session = wolfMonkBattle(true);
  const state = assumeWolfForm(session);
  const [act] = wolfUnarmedStrikeActs(session, state);
  if (act === undefined) throw new Error("Expected an Unarmed Strike act.");
  const subject = requireStatBlockAttackSubject(act);
  const { attackDamageType, ...withoutDamageType } = subject;
  expect(attackDamageType).toBe("bludgeoning");
  expect(
    resolveBattleSubject({ state, subject: withoutDamageType, fills: [] }).tag,
  ).toBe("invalid");
});

test("a Wolf form Monk can Ready either Unarmed Strike damage type", () => {
  const session = wolfMonkBattle(true);
  const state = assumeWolfForm(session);
  const ready = discoverBattleActs(
    battleRuntimeSessionForTest({ ...session, state }),
  ).find(
    (act) => act.subject.tag === "action" && act.subject.action === "ready",
  );
  const declaration = ready?.initialHoles[0];
  if (declaration?.kind !== "readyDeclaration") {
    throw new Error("Expected the Ready declaration.");
  }
  const unarmedStrikeRefs = new Set<string>(
    wolfUnarmedStrikes(state).map((attack) => attack.procedureRef),
  );
  expect(
    declaration.responseChoices.flatMap((choice) =>
      choice.kind === "attack" &&
      unarmedStrikeRefs.has(choice.selection.procedureRef)
        ? [choice.selection.attackDamageType]
        : [],
    ),
  ).toEqual(["bludgeoning", "force"]);
});
