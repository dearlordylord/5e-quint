# Independent Rust MBT bridge run

- Revision `052f5625967932887355f2a387fc0b371552be8e`; remote reported the same SHA. Dedicated 16-core ARM server, Node `v24.22.3`, pnpm `10.29.3`, Vitest `4.1.11`; normal MBT resource lock acquired.
- Exit 0: one test file, three tests passed. Each generated one Rust trace and replayed it through the Runtime driver: `initOrdinaryHit`, `initBufferedHit`, `initNaturalMiss`. Seed 1349, one sample and trace per scenario.
- Three reach records were pulled to `/tmp/1349-structured-ray-final/docs/design/battle-execution/experiments/admitted-step-boundary/independent-052-rust-reach.jsonl`. Each reaches restore, reject, correct attack and End Turn; the two hit scenarios also reach Ray damage. Full log: `/tmp/1349-structured-ray-rust-run.log`.
- This covers the three existing modeled scenarios, not MBT coverage of the new A/B variants or general Spark. Specs, driver, budgets and production route were unchanged. The earlier 46-test result remains separately recorded in `/tmp/1349-structured-ray-final-receipt.md`.
