import path from "node:path";
import { fileURLToPath } from "node:url";
import coverage from "./rules-kernel-coverage-check.cjs";

export function runtimeEvidenceForPaths(matrix, runtimePaths) {
  return [...new Set(runtimePaths)].map((runtimePath) => {
    const obligations = matrix.obligations
      .filter((obligation) => obligation.runtimeOwners.includes(runtimePath))
      .map(({ id, status, qntOwners, parityWitnesses }) => ({
        id,
        status,
        qntOwners,
        parityWitnesses,
      }));
    return obligations.length === 0
      ? { kind: "unmapped", runtimePath }
      : { kind: "mapped", runtimePath, obligations };
  });
}

export function repositoryPaths(root, inputs) {
  if (inputs.length === 0)
    throw new Error("Provide at least one runtime owner path.");
  return inputs.map((input) => {
    if (input.startsWith("-")) throw new Error(`Unknown option: ${input}`);
    const relative = path.relative(root, path.resolve(root, input));
    if (
      !relative ||
      relative === ".." ||
      relative.startsWith(`..${path.sep}`)
    ) {
      throw new Error(`Expected a file inside the repository: ${input}`);
    }
    return relative.split(path.sep).join("/");
  });
}

function main() {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const runtimePaths = repositoryPaths(root, process.argv.slice(2));
  const { matrix, issues } = coverage.buildKernelCoverage({ root });
  if (issues.length > 0) {
    console.log(JSON.stringify({ kind: "invalid-registry", issues }, null, 2));
    process.exitCode = 1;
    return;
  }
  const owners = runtimeEvidenceForPaths(matrix, runtimePaths);
  console.log(
    JSON.stringify(
      {
        scope:
          "Declared file ownership and evidence routes; semantic change completeness requires review.",
        owners,
      },
      null,
      2,
    ),
  );
  if (owners.some((owner) => owner.kind === "unmapped")) process.exitCode = 1;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main();
}
