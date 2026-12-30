import fs from "node:fs";
import { createHash } from "node:crypto";
import base from "./nearest-caller.config.mjs";

const hitFile = process.env.NEAREST_CALLER_FAULT_HIT_FILE;
const receiptFile = process.env.NEAREST_CALLER_FAULT_PATCH_RECEIPT;
if (!hitFile || !receiptFile)
  throw new Error("Nearest-caller fault requires hit and source receipt files");
fs.writeFileSync(
  hitFile,
  JSON.stringify({ fault: "skip-accepted-lr-burn", count: 0, hits: [] }) + "\n",
);

const owner =
  "/packages/battle-runtime/src/battle-reducer/triggered-reaction-spell-procedures.ts";
const from = `    return needsHolesResult(input.state, input.subject, [
      saveGatedDamageRollHole(
        input.state.combatants.get(input.subject.reactorId),
        input.invocation,
        curseRiders,
      ),
    ]);`;
const to = `    if (
      input.subject.actorId === "nearest-attacker" &&
      input.subject.reactorId === "nearest-warlock" &&
      input.frame.damageSourceId === "nearest-attacker" &&
      input.invocation.procedure === "saveGatedDamage" &&
      input.invocation.successDamage === "half" &&
      savingThrowOutcome.targetId === "nearest-attacker" &&
      savingThrowOutcome.succeeded &&
      savingThrowOutcome.failedSavingThrowSuccess?.kind === "succeed"
    ) {
      const receipt = JSON.parse(
        __nearestCallerFaultFs.readFileSync(${JSON.stringify(hitFile)}, "utf8"),
      );
      receipt.hits.push({
        source: ${JSON.stringify(owner)},
        subject: input.subject,
        rollerId: savingThrowOutcome.targetId,
        savingThrowOutcome,
        fills: input.fills,
        invocation: input.invocation,
        combatants: [...input.state.combatants.values()].map(creature => ({
          combatantId: creature.combatantId,
          hp: creature.hp,
          reactionAvailable: creature.reactionAvailable,
          execution: creature.origin.execution,
        })),
        interruptStack: input.state.interruptStack,
      });
      receipt.count = receipt.hits.length;
      __nearestCallerFaultFs.writeFileSync(
        ${JSON.stringify(hitFile)},
        JSON.stringify(
          receipt,
          (_key, value) => value instanceof Map ? [...value] : value,
          2,
        ) + "\\n",
      );
      return __nearestCallerPrematureResolved(input.state);
    }
${from}`;

export default {
  ...base,
  plugins: [
    ...(base.plugins ?? []),
    {
      name: "nearest-caller-premature-return",
      enforce: "pre",
      transform(source, id) {
        if (!id.split("?")[0].endsWith(owner)) return;
        const matches = source.split(from).length - 1;
        if (matches !== 1)
          throw new Error(
            `Nearest-caller fault expected one source seam, got ${matches}`,
          );
        const code =
          'import __nearestCallerFaultFs from "node:fs";\n' +
          'import { resolvedResult as __nearestCallerPrematureResolved } from "./result-helpers.ts";\n' +
          source.replace(from, to);
        const hash = (text) => createHash("sha256").update(text).digest("hex");
        fs.writeFileSync(
          receiptFile,
          JSON.stringify(
            {
              source: id,
              matches,
              originalSha256: hash(source),
              mutatedSha256: hash(code),
            },
            null,
            2,
          ) + "\n",
        );
        if (process.env.NEAREST_CALLER_FAULT_TRANSFORMED_FILE)
          fs.writeFileSync(process.env.NEAREST_CALLER_FAULT_TRANSFORMED_FILE, code);
        return { code, map: null };
      },
    },
  ],
};
