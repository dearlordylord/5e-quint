// The readied Ray of Frost, answered by rules that were read from files. Its
// implementation ID names the kernel and the files, so another kernel or
// another file is another implementation. A battle that began on one of them
// can go on only with the same.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { ruleReactions } from "../battle-reducer/rule-reactions.ts";
import { ruleKernel } from "../rule-kernel.ts";
import { publishedRule } from "../rule-words.ts";
import { resolveRuleReadiedSpell } from "./candidate-ray.ts";

const read = (url: URL) => readFileSync(url, "utf8");
const kernelFiles = ["../rule-kernel.ts", "../rule-words.ts"].map((file) =>
  read(new URL(file, import.meta.url)),
);

export type RuleFile = {
  readonly text: string;
  /** The places that Runtime can't carry. Naming them is the only way past. */
  readonly leftOut: readonly string[];
};

export function ruleRay(files: readonly RuleFile[]) {
  const rules = files.map(({ text, leftOut }) =>
    publishedRule(JSON.parse(text), leftOut),
  );
  const reactions = ruleReactions(ruleKernel(rules));
  const digest = createHash("sha256")
    .update(JSON.stringify([kernelFiles, files]))
    .digest("hex")
    .slice(0, 32);
  return {
    implementationId: `lab1349/rule-ray/${digest}`,
    resolve: (
      input: Parameters<typeof resolveRuleReadiedSpell>[0],
      options: Parameters<typeof resolveRuleReadiedSpell>[1],
    ) => resolveRuleReadiedSpell(input, options, reactions),
  };
}

/**
 * Shield as published. Runtime can't say "no damage from this spell", and this
 * Ray proposes no casting of another spell, so both places are left out.
 */
export const shieldRuleFile: RuleFile = {
  text: read(
    new URL(
      "../../../../docs/design/battle-execution/experiments/rule-contract/prototype/rules/shield.json",
      import.meta.url,
    ),
  ),
  leftOut: ["/statements/0/do/0/statements/1", "/statements/1"],
};

export const shieldRay = ruleRay([shieldRuleFile]);
