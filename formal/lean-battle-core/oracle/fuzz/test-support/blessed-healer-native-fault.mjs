import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";

export const hash = (file) => createHash("sha256").update(fs.readFileSync(file)).digest("hex");

/** Restore only the old executable healing-event guard. Normal Lean/proof inputs stay read-only. */
export function buildNoRestorationFault(binary, directory) {
  const build = path.resolve(path.dirname(binary), "..");
  const source = path.join(build, "ir/Dnd/Step.c");
  const leanSource = path.resolve(build, "../../Dnd/Step.lean");
  const sourceGuard = "if ctx.facts.slot.isSome && d.hp < healed.hp then some .healed else none";
  assert.equal(fs.readFileSync(leanSource, "utf8").split(sourceGuard).length - 1, 1);
  const object = `${source}.o.export`;
  const original = fs.readFileSync(source, "utf8");
  // Dnd/Step.lean: resolve's .heal branch calls heal, then emits .healed only if HP increased.
  // Keep the enclosing slot.isSome test; replace only that branch's hp < healed.hp comparison.
  const region = /v_healed_\d+_ = lp_battle_x2dcore_Dnd_heal\([^\n]+\);[\s\S]{0,500}?(v___x_\d+_) = lean_nat_dec_lt\(v_hp_\d+_, v_hp_\d+_\);/g;
  const matches = [...original.matchAll(region)];
  assert.equal(matches.length, 1, "unique emitted heal/HP-increase guard required");
  const [anchor, comparison] = matches[0];
  const prefix = original.slice(matches[0].index - 1800, matches[0].index);
  assert.match(prefix, /if \(lean_obj_tag\(v_slot_\d+_\) == 0\)/, "preserve the enclosing slot-present branch");
  const marker = "F86_NATIVE_RESTORED_NOTHING";
  const planted = `${anchor}\nif (!${comparison}) write(2, "${marker}\\n", sizeof("${marker}\\n") - 1);\n${comparison} = 1;`;
  // The Lean toolchain compiles with -nostdinc; use the host POSIX ABI for an stderr-only marker.
  const changed = `extern long write(int, const void *, unsigned long);\n${original.replace(anchor, planted)}`;
  const cFile = path.join(directory, "Step-f86.c"), oFile = path.join(directory, "Step-f86.o"), fault = path.join(directory, "oracle-lean-f86");
  fs.writeFileSync(cFile, changed);
  const trace = JSON.parse(fs.readFileSync(`${object}.trace`, "utf8"));
  const compile = trace.log.find((entry) => entry.message.startsWith(".> "))?.message.slice(3).split(" ");
  assert.ok(compile?.includes("-c"));
  assert.ok(compile.every((arg) => !/[\"'\\]/.test(arg)), "unsupported compiler trace quoting");
  const compiler = compile.shift();
  assert.equal(compile.filter((arg) => arg.endsWith("/Dnd/Step.c")).length, 1);
  const compileArgs = compile.map((arg, i) => i === compile.indexOf("-o") + 1 ? oFile : arg.endsWith("/Dnd/Step.c") ? cFile : arg);
  const rspSource = `${binary}.rsp`;
  const link = fs.readFileSync(rspSource, "utf8").trim().split("\n").map((line) => JSON.parse(line));
  assert.equal(link.filter((arg) => arg === object).length, 1);
  const inputHashes = Object.fromEntries([leanSource, source, object, rspSource, binary, ...link.filter((arg) => path.isAbsolute(arg) && fs.statSync(arg).isFile())].map((file) => [file, hash(file)]));
  const rsp = path.join(directory, "fault.rsp");
  fs.writeFileSync(rsp, link.map((arg) => JSON.stringify(arg === object ? oFile : arg)).join("\n") + "\n");
  const run = (label, args) => {
    fs.writeFileSync(path.join(directory, `${label}.command.json`), JSON.stringify([compiler, ...args], null, 2));
    const child = spawnSync(compiler, args, { encoding: "utf8", timeout: 180_000, maxBuffer: 4_000_000 });
    fs.writeFileSync(path.join(directory, `${label}.stdout`), child.stdout ?? "");
    fs.writeFileSync(path.join(directory, `${label}.stderr`), child.stderr ?? "");
    assert.equal(child.error, undefined, `${label}: ${child.error}`);
    assert.equal(child.signal, null);
    assert.equal(child.status, 0, `${label}: ${child.stderr}`);
  };
  run("compile-fault", compileArgs);
  run("link-fault", ["-o", fault, `@${rsp}`]);
  const verifyInputs = () => { for (const [file, before] of Object.entries(inputHashes)) assert.equal(hash(file), before, `read-only native input changed: ${file}`); };
  verifyInputs();
  return { binary: fault, marker, verifyInputs, receipt: { leanSource, sourceGuard, source, sourceSha256: hash(source), object, inputHashes, anchor, planted, mutantC: cFile, mutantCSha256: hash(cFile), mutantBinary: fault, mutantBinarySha256: hash(fault), provedMutant: false } };
}
