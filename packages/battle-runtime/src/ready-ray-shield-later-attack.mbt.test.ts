import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { expect, it } from "vitest";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintRecordField,
  quintStateRecord,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { resolveCoreReadiedSpell } from "./lab1349-paid-owner/candidate-ray.ts";
import {
  DEFENDER,
  READY,
  rayFight,
  type RayImplementation,
} from "./lab1349-paid-owner/rule-ray-fight.test-support.ts";
import { shieldRay } from "./lab1349-paid-owner/rule-ray.ts";

const actions = {
  initMiss: {},
  initShieldMakesItMiss: {},
  initShieldTooLow: {},
  initShieldDeclined: {},
  initCriticalHit: {},
  rollRay: { natural: mbtPickSchemas.int },
  castShield: {},
  declineShield: {},
  rollRayDamage: { cold: mbtPickSchemas.int },
  rollTurnRay: { natural: mbtPickSchemas.int },
  declineTurnShield: {},
  rollTurnDamage: { cold: mbtPickSchemas.int },
  endTurn: {},
  endDefenderTurn: {},
  castNextRay: {},
  rollNextRay: { natural: mbtPickSchemas.int },
} as const;

const implementations = [
  {
    name: "Core with native Shield",
    ray: {
      implementationId: "lab1349/ready-ray-shield-later-attack-core",
      resolve: resolveCoreReadiedSpell,
    },
  },
  { name: "Shield from its rule file", ray: shieldRay },
] satisfies readonly { name: string; ray: RayImplementation }[];

function createDriver(ray: RayImplementation) {
  let fight = rayFight({ ray });
  let critical = false;
  function start() {
    fight = rayFight({ ray });
    fight.openRayRoll();
    critical = false;
  }
  const roll = ({ natural }: { readonly natural: number }) => {
    fight.roll(natural);
  };
  return {
    initMiss: start,
    initShieldMakesItMiss: start,
    initShieldTooLow: start,
    initShieldDeclined: start,
    initCriticalHit: start,
    rollRay({ natural }: { readonly natural: number }) {
      critical = natural === 20;
      roll({ natural });
    },
    castShield() {
      // The save is reopened where only the rule knows who may answer.
      fight.restart();
      fight.castShield();
    },
    declineShield: () => fight.decline(DEFENDER),
    rollRayDamage: ({ cold }: { readonly cold: number }) =>
      fight.damage(...(critical ? [cold, cold] : [cold])),
    rollTurnRay: roll,
    declineTurnShield: () => fight.decline(DEFENDER),
    rollTurnDamage: ({ cold }: { readonly cold: number }) => fight.damage(cold),
    endTurn: () => fight.endTurn(),
    endDefenderTurn: () => fight.endTurn(),
    castNextRay: () => fight.castAtDefender(READY),
    rollNextRay: roll,
    getState() {
      const { offers, ...view } = fight.view();
      return {
        ...view,
        shieldOffered: offers.includes("defender:castTriggeredReactionSpell"),
      };
    },
  };
}

function quintView(raw: unknown) {
  const view = quintRecordField(quintStateRecord(raw), "view");
  const count = (field: string) => numberFromQuintInt(view[field], field);
  const word = (field: string) => {
    const value = view[field];
    if (typeof value !== "string")
      throw new Error(`Expected a string at ${field}.`);
    return value;
  };
  return {
    turn: word("turn"),
    asks: word("asks"),
    shieldOffered: booleanField(view, "shieldOffered"),
    armorClass: count("armorClass"),
    hp: count("hp"),
    reaction: booleanField(view, "reaction"),
    slotsSpent: count("slotsSpent"),
  };
}

const runs = [
  { init: "initMiss", maxSteps: 8 },
  { init: "initShieldMakesItMiss", maxSteps: 7 },
  { init: "initShieldTooLow", maxSteps: 8 },
  { init: "initShieldDeclined", maxSteps: 10 },
  { init: "initCriticalHit", maxSteps: 8 },
] as const;

for (const { name, ray } of implementations)
  for (const { init, maxSteps } of runs)
    it(
      `matches Quint for a readied Ray, Shield and the attacks after it (${init}, ${name})`,
      async () => {
        await runMbt({
          spec: mbtSpecPath(
            import.meta.dirname,
            "battle-runtime-ready-ray-shield-later-attack.mbt.qnt",
          ),
          init,
          step: "step",
          driver: defineDriver(actions, () => createDriver(ray)),
          maxSteps,
          needsAllSteps: true,
          stateCheck: stateCheck(quintView, (expected, actual) => {
            expect(actual).toEqual(expected);
            return true;
          }),
        });
      },
      MBT_TEST_TIMEOUT_MS,
    );
