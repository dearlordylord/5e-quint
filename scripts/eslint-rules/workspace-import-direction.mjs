import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import policy from "./workspace-import-direction-policy.json" with { type: "json" };

const root = fileURLToPath(new URL("../../", import.meta.url));
export function workspaceManifests(directory = root) {
  return readdirSync(join(directory, "packages"), { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() &&
        entry.name !== "node_modules" &&
        existsSync(join(directory, "packages", entry.name, "package.json")),
    )
    .map((entry) => {
      const path = join(directory, "packages", entry.name);
      return {
        path,
        ...JSON.parse(readFileSync(join(path, "package.json"), "utf8")),
      };
    });
}

export function dependencyPolicyIssues(manifests) {
  const names = new Set(manifests.map(({ name }) => name));
  const issues = [];
  for (const manifest of manifests) {
    const allowed = Object.hasOwn(policy, manifest.name)
      ? policy[manifest.name]
      : undefined;
    if (!allowed) {
      issues.push(`${manifest.name}: declare its workspace dependency policy`);
      continue;
    }
    for (const name of new Set([
      ...Object.keys(manifest.dependencies ?? {}),
      ...Object.keys(manifest.optionalDependencies ?? {}),
      ...Object.keys(manifest.peerDependencies ?? {}),
    ])) {
      if (
        (names.has(name) || name.startsWith("@dnd/")) &&
        !allowed.includes(name)
      )
        issues.push(
          `${manifest.name} -> ${name}: forbidden runtime dependency`,
        );
    }
  }
  for (const [name, allowed] of Object.entries(policy)) {
    if (!names.has(name))
      issues.push(`${name}: policy has no workspace package`);
    for (const target of allowed)
      if (!names.has(target))
        issues.push(`${name}: unknown policy target ${target}`);
  }
  return issues;
}

const manifests = workspaceManifests();
const issues = dependencyPolicyIssues(manifests);
if (issues.length > 0)
  throw new Error(`Workspace dependency direction:\n${issues.join("\n")}`);

function isWithinDirectory(directory, path) {
  const inside = relative(directory, path);
  return (
    inside === "" ||
    (!isAbsolute(inside) && inside !== ".." && !inside.startsWith(`..${sep}`))
  );
}

function packageAt(path) {
  return manifests.find((manifest) => isWithinDirectory(manifest.path, path));
}

function importedPackage(specifier, filename) {
  if (specifier.startsWith(".") || isAbsolute(specifier))
    return packageAt(resolve(dirname(filename), specifier))?.name;
  return manifests.find(
    ({ name }) => specifier === name || specifier.startsWith(`${name}/`),
  )?.name;
}

function staticModuleSpecifier(source) {
  if (typeof source?.value === "string") return source.value;
  if (source?.type === "TemplateLiteral" && source.expressions.length === 0)
    return source.quasis[0]?.value.cooked;
  return undefined;
}

const surfaceFreeReducerAlgebras = new Set([
  "src/action-economy-algebra.ts",
  "src/conditions-algebra.ts",
  "src/death-saves-algebra.ts",
  "src/initiative-algebra.ts",
]);

export default {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      direction:
        "{{owner}} must not depend on {{target}}. Keep composition in its owning higher package and pass lower-layer facts through the owned API.",
      planningArtifact:
        "Runtime packages must not import Stat Block planning artifacts. Derive execution facts from their owning runtime or Surface API.",
      surfaceFree:
        "This pure reducer algebra must not import Surface. Put shared reducer facts in @dnd/shared and keep Surface translation in its adapter.",
    },
  },
  create(context) {
    const owner = packageAt(context.filename);
    if (!owner || /\.(?:test|spec)\.[cm]?[jt]sx?$/.test(context.filename))
      return {};
    const inspect = (source) => {
      const specifier = staticModuleSpecifier(source);
      if (typeof specifier !== "string") return;
      if (
        (specifier.startsWith(".") || isAbsolute(specifier)) &&
        [
          "stat-block-procedure-pressure",
          "stat-block-execution-reconciliation",
        ].some((directory) =>
          isWithinDirectory(
            join(root, "plans", directory),
            resolve(dirname(context.filename), specifier),
          ),
        )
      ) {
        context.report({ node: source, messageId: "planningArtifact" });
        return;
      }
      const target = importedPackage(specifier, context.filename);
      if (
        owner.name === "@dnd/shared-algebras" &&
        target === "@dnd/surface" &&
        surfaceFreeReducerAlgebras.has(
          relative(owner.path, context.filename).split(sep).join("/"),
        )
      ) {
        context.report({ node: source, messageId: "surfaceFree" });
        return;
      }
      if (
        target &&
        target !== owner.name &&
        !policy[owner.name].includes(target)
      )
        context.report({
          node: source,
          messageId: "direction",
          data: { owner: owner.name, target },
        });
    };
    return {
      ImportDeclaration(node) {
        inspect(node.source);
      },
      ExportNamedDeclaration(node) {
        inspect(node.source);
      },
      ExportAllDeclaration(node) {
        inspect(node.source);
      },
      ImportExpression(node) {
        inspect(node.source);
      },
      TSImportType(node) {
        inspect(node.source);
      },
      TSExternalModuleReference(node) {
        inspect(node.expression);
      },
      CallExpression(node) {
        if (
          node.callee.type === "Identifier" &&
          node.callee.name === "require" &&
          node.arguments.length === 1
        )
          inspect(node.arguments[0]);
      },
    };
  },
};
