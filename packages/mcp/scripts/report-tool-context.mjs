import { readFile, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { readToolContext } from "./tool-context-metrics.ts";

async function captureReport(path) {
  return readToolContext(JSON.parse(await readFile(path, "utf8")))?.metrics;
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      baseline: { type: "string" },
      output: { type: "string" },
    },
  });
  if (positionals.length !== 1) return false;
  const current = await captureReport(positionals[0]);
  if (current === undefined) return false;
  const report = { current };
  if (values.baseline !== undefined) {
    const baseline = await captureReport(values.baseline);
    if (baseline === undefined) return false;
    const oldTools = new Map(baseline.tools.map((tool) => [tool.name, tool]));
    const currentNames = new Set(current.tools.map((tool) => tool.name));
    report.baseline = baseline;
    report.delta = {
      toolCount: current.toolCount - baseline.toolCount,
      totalBytes: current.totalBytes - baseline.totalBytes,
      definitionCount: current.definitionCount - baseline.definitionCount,
      addedNames: current.tools
        .filter((tool) => !oldTools.has(tool.name))
        .map((tool) => tool.name),
      removedNames: baseline.tools
        .filter((tool) => !currentNames.has(tool.name))
        .map((tool) => tool.name),
      tools: current.tools.map((tool) => {
        const previous = oldTools.get(tool.name);
        return {
          name: tool.name,
          ...(previous === undefined
            ? { status: "added" }
            : {
                totalBytes: tool.totalBytes - previous.totalBytes,
                inputBytes: tool.inputBytes - previous.inputBytes,
                outputBytes: tool.outputBytes - previous.outputBytes,
                descriptionBytes:
                  tool.descriptionBytes - previous.descriptionBytes,
                definitionCount:
                  tool.definitionCount - previous.definitionCount,
              }),
        };
      }),
    };
  }
  if (values.output !== undefined) {
    await writeFile(values.output, `${JSON.stringify(report, null, 2)}\n`, {
      flag: "wx",
    });
  }
  console.log(
    `Tools: ${current.toolCount}; JSON bytes: ${current.totalBytes}; $defs entries: ${current.definitionCount}`,
  );
  if (report.baseline !== undefined) {
    console.log(
      `Baseline JSON bytes: ${report.baseline.totalBytes}; delta: ${report.delta.totalBytes}; added: ${report.delta.addedNames.length}; removed: ${report.delta.removedNames.length}`,
    );
  }
  for (const tool of current.tools.slice(0, 10)) {
    console.log(
      `${tool.name}: ${tool.totalBytes} bytes (input ${tool.inputBytes}, output ${tool.outputBytes}, description ${tool.descriptionBytes}, $defs ${tool.definitionCount})`,
    );
  }
  return true;
}

try {
  if (!(await main())) {
    console.error(
      "Invalid tool capture or arguments. Usage: report-tool-context.mjs <capture.json> [--baseline <capture.json>] [--output <report.json>]",
    );
    process.exitCode = 1;
  }
} catch {
  console.error("Unable to read tool capture or write report.");
  process.exitCode = 1;
}
