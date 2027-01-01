import {
  withMovement,
  battleWith,
  kernelOf,
  battle,
  documents,
  held,
} from "./host.mjs";

const dodge = "rogue_uncanny_dodge";
const weapon = "blade";
const price = { pay: ["use"] };
const reaction = { pay: ["reaction"] };

export function start(plan) {
  const feature = {
    ...documents.get("mastery_graze"),
    id: "synthetic_rider",
    name: "Synthetic rider",
    srd: [
      {
        at: "synthetic",
        quote: "Private experiment with a Graze fallback on miss.",
      },
    ],
  };
  const save = battle({
    creatures: {
      A: {
        spellSaveDc: 13,
        uses: { [feature.id]: 1 },
        weapons: {
          [weapon]: {
            attackBonus: 4,
            abilityModifier: 0,
            dice: { count: 1, sides: 8 },
            type: "slashing",
            melee: true,
          },
        },
      },
      B: { hp: 30, maxHp: 30, at: [5, 0] },
    },
    published: new Map([
      [dodge, documents.get(dodge)],
      [feature.id, feature],
    ]),
    rules: [
      {
        ...held("A", feature.id, weapon),
        plan,
        destinations: [
          [10, 0],
          [5, 5],
        ],
      },
      held("B", dodge),
    ],
  });
  return {
    ...save,
    action: { kind: "attack", attacker: "A", target: "B", weapon },
  };
}

export function experiment(control, extend = false) {
  const makeBattle = extend ? withMovement : battleWith;
  return makeBattle((rules, host) => {
    const native = kernelOf(rules, host);
    let pending;
    return {
      ...native,
      *happened(path, events, own) {
        const event = events[0];
        const base = () => native.happened(path, events, own);
        if (event.kind === "attack_hit" && !pending) {
          const grant = host
            .rulesInForce()
            .find(
              (g) =>
                g.plan &&
                g.on === event.who.attacker[0] &&
                g.item === event.weapon.name,
            );
          if (!grant || !host.canPay(grant.on, price, grant))
            return yield* base();
          const cause = { path: [...path, grant.id], instance: grant };
          const ask = (about) =>
            host.ask({
              cause: [...cause.path, about],
              decider: grant.on,
              kind: "yes_no",
              about,
            });
          if (!(yield* ask("pay for this hit"))) return yield* base();
          let owed;
          yield* host.pay(cause, grant.on, price, function* () {
            const target = event.who.target[0];
            pending = {
              grant,
              hit: event.happening,
              before: host.canPay(target, reaction, grant),
            };
            if (yield* ask("insert another attack")) {
              yield* host.attack(cause, {
                attacker: grant.on,
                target,
                weapon: grant.item,
                withoutModifier: false,
              });
            }
            owed = yield* base();
            pending = undefined;
          });
          return owed;
        }
        const owed = yield* base();
        if (!pending || event.kind !== "damage_taken") return owed;
        const { grant, hit, before } = pending;
        const who = event.who.target[0];
        const facts = {
          damageDealt: event.amount > 0,
          paidForHit: control === "anyHit" || event.happening === hit,
          reactionAvailable:
            control === "stale" ? before : host.canPay(who, reaction, grant),
        };
        let steps = grant.plan.table;
        for (const key of grant.plan.facts) {
          if (typeof facts[key] !== "boolean")
            throw Error("Unknown fact " + key);
          steps = steps[Number(facts[key])];
        }
        const cause = { path: [...path, grant.id, "after"], instance: grant };
        for (const step of steps) {
          if (step === "dexSave") {
            yield* host.savingThrow(cause, {
              who,
              ability: "dex",
              dcOf: grant.on,
            });
          } else if (step === "useReactionToMove") {
            if (!host.moveOutsideTurn)
              throw Error("Missing host operation: reaction movement");
            if (!host.canPay(who, reaction, grant))
              throw Error("Reaction already spent");
            yield* host.pay(cause, who, reaction, () =>
              host.moveOutsideTurn(cause, who, grant.destinations),
            );
          } else if (step === "reactionPush") {
            if (!host.canPay(who, reaction, grant))
              throw Error("Reaction already spent");
            yield* host.pay(cause, who, reaction, function* () {
              yield* host.push(cause, {
                who,
                awayFrom: grant.on,
                upTo: 5,
                by: who,
              });
            });
          } else throw Error("Unknown step " + step);
        }
        return owed;
      },
    };
  });
}
