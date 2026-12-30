import { orders, reports } from "./scenes";

const failures = reports.filter(({ result, wanted }) => result !== wanted);
for (const { name, result, wanted } of reports) {
  const status = result === wanted ? "ok  " : "FAIL";
  console.log(`${status} ${name}${result === "pass" ? "" : `: ${result}`}`);
  if (result !== wanted) console.log(`     wanted: ${wanted}`);
}
console.log(
  JSON.stringify({
    layer: "prototype attack contract on the fixture Core",
    reports: reports.length,
    failures: failures.length,
    registrationOrders: orders,
  }),
);
if (failures.length > 0) process.exitCode = 1;
