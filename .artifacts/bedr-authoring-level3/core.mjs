import { decode } from "./library.mts";

function requireFact(ok, message) {
  if (!ok) throw Error(message);
}

// The host supplies capabilities, active grants and instance keys.
export function prepare(json, grants, caller = "attack") {
  const p = decode(json);
  requireFact(caller === "attack", "attack required");
  requireFact(
    new Set(grants.map((g) => g.key)).size === grants.length,
    "duplicate grant",
  );
  function bind(ref, spend = false) {
    const matches = grants.filter(
      (g) => g.source === ref.source && g.faces === ref.faces,
    );
    requireFact(matches.length === 1, "missing or ambiguous pool");
    const [grant] = matches;
    requireFact(!spend || grant.spendable, "wrong pool role");
    return grant.key;
  }
  const parts = p.parts.map((part) => {
    requireFact(part.options.length > 0, "empty choice");
    return { ...part, key: bind(part.pool) };
  });
  requireFact(
    new Set(parts.map((x) => x.key)).size === parts.length,
    "duplicate choice",
  );
  const fees = p.before.map((o) => {
    requireFact(
      Number.isSafeInteger(o.cost) && o.cost > 0 && o.after.length,
      "bad offer",
    );
    return { ...o, key: bind(o.from, true) };
  });
  const repeat = p.repeatOn && bind(p.repeatOn);
  return { parts, fees, repeat, grants };
}

import {
  ask,
  yesNo,
  resolveAttack,
  read,
  update,
} from "../../docs/design/battle-execution/experiments/ordered-hit/core.ts";

function* choose(part, id) {
  return yield* ask(id + " " + part.scope + " " + part.key, (answer) =>
    part.options.includes(answer),
  );
}

export function* play(plan, scene, log) {
  const { parts, fees, repeat, grants } = plan;
  const cast = new Map();
  for (const part of parts)
    if (part.scope === "cast") {
      cast.set(part.key, yield* choose(part, scene.id));
    }
  const seen = new Set();
  for (const step of scene.attacks) {
    const { id, target, active, baseDamage, flatDamage } = step;
    requireFact(!seen.has(target), "used target");
    seen.add(target);
    const types = new Map(cast);
    const rules = grants
      .filter((g) => active.includes(g.key))
      .map((g) => ({
        *damage(hit) {
          const part = parts.find((t) => t.key === g.key);
          if (part?.scope === "attack")
            types.set(g.key, yield* choose(part, id));
          let count = g.count;
          const due = [];
          for (const fee of fees) {
            if (fee.key !== g.key || count < fee.cost) continue;
            if (!(yield* yesNo(id + " spend " + fee.cost + " " + g.key)))
              continue;
            count -= fee.cost;
            log.push(["pay", id, g.key, fee.cost]);
            due.push(...fee.after);
          }
          return {
            source: { name: g.key, dice: { count, sides: g.faces } },
            *afterDamage() {
              for (const save of due) {
                const hp = yield* read(
                  (w) => w.creatures[hit.attack.target].hp,
                );
                log.push(["save", id, save.ability, hp]);
                if (!(yield* yesNo(id + " save " + save.ability))) {
                  yield* update(hit.attack.target, (c) => ({
                    ...c,
                    [save.onFailure]: true,
                  }));
                }
              }
            },
          };
        },
      }));
    rules.push({
      *damageTaken(_, loss) {
        log.push(["response", id, loss]);
        if (step.nested) yield* play(plan, step.nested, log);
      },
    });
    const pair = yield* resolveAttack(
      { id, target, attacker: "owner", bonus: 0, baseDamage, flatDamage },
      rules,
      (_, sources) => {
        for (const { name, dice } of sources)
          log.push(["summary", id, name, types.get(name), dice]);
        const dice = sources.find((s) => s.name === repeat)?.dice;
        return dice && new Set(dice).size < dice.length;
      },
    );
    if (!pair || seen.size > scene.budget) break;
    log.push(["repeat", repeat]);
  }
}
