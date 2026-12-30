// A new process that knows nothing but the save. It reads one from stdin with
// the inputs that follow, and prints everything the table would see.
import { readFileSync } from "node:fs";
import { inputs } from "./table";
import * as core from "./core";

const { save, rest } = JSON.parse(readFileSync(0, "utf8"));
console.log(JSON.stringify(inputs(core, save, rest)));
